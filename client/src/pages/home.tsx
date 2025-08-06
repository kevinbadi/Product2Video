import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Upload, X, FileImage, Video, Clock, CheckCircle, AlertCircle, Play } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { VideoGeneration } from "@shared/schema";

export default function Home() {
  const [text, setText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Query to fetch all video generations
  const { data: allVideoGenerations = [], isLoading: isLoadingVideos } = useQuery<VideoGeneration[]>({
    queryKey: ['/api/video-generations'],
    refetchInterval: 5000, // Refetch every 5 seconds to get updates
  });

  // Filter to only show videos that have actual video files
  const videoGenerations = allVideoGenerations.filter((generation: VideoGeneration) => {
    if (!generation.resultUrls) return false;
    
    // Handle array of URLs
    if (Array.isArray(generation.resultUrls) && generation.resultUrls.length > 0) {
      return generation.resultUrls.some((url: any) => 
        url && typeof url === 'string' && (url.includes('.mp4') || url.includes('.webm') || url.includes('.mov'))
      );
    }
    
    // Handle single URL or string
    if (typeof generation.resultUrls === 'string') {
      return generation.resultUrls.includes('.mp4') || 
             generation.resultUrls.includes('.webm') || 
             generation.resultUrls.includes('.mov');
    }
    
    return false;
  });

  const handleFileSelect = (file: File) => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid file type",
        description: "Please select a valid image file.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "File size must be less than 10MB.",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const removeImage = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadImageMutation = useMutation({
    mutationFn: async (file: File): Promise<string> => {
      // Get upload URL
      const uploadResponse = await apiRequest('POST', '/api/objects/upload');
      const uploadData = await uploadResponse.json();
      const { uploadURL } = uploadData;
      
      // Upload file to object storage
      await fetch(uploadURL, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });
      
      // Normalize the URL to get our public URL
      const normalizeResponse = await apiRequest('POST', '/api/objects/normalize', { uploadURL });
      const normalizeData = await normalizeResponse.json();
      
      return normalizeData.publicURL;
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!text.trim()) {
      toast({
        title: "Text required",
        description: "Please enter some text.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      let imageURL: string | null = null;
      let imageMetadata: any = null;

      // Upload image if selected
      if (selectedFile) {
        console.log('Uploading image:', selectedFile.name);
        imageURL = await uploadImageMutation.mutateAsync(selectedFile);
        
        // Generate metadata
        const fileId = `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        imageMetadata = {
          fileId: fileId,
          filename: selectedFile.name,
          size: selectedFile.size,
          type: selectedFile.type,
          uploadedAt: new Date().toISOString(),
          url: imageURL
        };
        
        console.log('Image uploaded successfully:', imageMetadata);
      }

      // Submit to our backend API which handles database storage and n8n webhook
      const submissionData = {
        text: text.trim(),
        imageUrl: imageURL,
        imageFileId: imageMetadata?.fileId,
        imageFilename: imageMetadata?.filename,
        imageSize: imageMetadata?.size,
        imageType: imageMetadata?.type,
      };

      console.log('Submitting data to backend:', submissionData);
      const response = await apiRequest('POST', '/api/submit', submissionData);
      
      if (response.ok) {
        const responseData = await response.json();
        console.log('Submission successful:', responseData);
        
        toast({
          title: "Success!",
          description: "Your data has been submitted and is being processed.",
        });
        
        // Reset form
        setText("");
        removeImage();
        
        // Refetch video generations to show the new submission
        queryClient.invalidateQueries({ queryKey: ['/api/video-generations'] });
      } else {
        const errorData = await response.json();
        console.log('Error response:', errorData);
        throw new Error(errorData.error || `Server responded with status: ${response.status}`);
      }
    } catch (error) {
      toast({
        title: "Submission failed",
        description: error instanceof Error ? error.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Left Side - Submission Form */}
          <div className="space-y-8">
            <div>
              <h1 className="text-3xl font-semibold text-gray-900 mb-2">
                Kevs Product to Video Machine
              </h1>
              <p className="text-gray-600 text-lg">
                Transform your text and images into stunning videos
              </p>
            </div>
            
            <Card className="shadow-sm border border-gray-200 bg-white overflow-hidden">
              <div className="px-6 py-6">
                <h2 className="text-xl font-medium text-gray-900 mb-6">
                  Create Video
                </h2>

                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Text Input */}
                  <div className="space-y-2">
                    <Label htmlFor="text" className="text-sm font-medium text-gray-700">
                      Text Prompt
                    </Label>
                    
                    {/* Prompting Tips */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-3">
                      <h4 className="text-sm font-medium text-blue-900 mb-2">💡 Prompting Tips</h4>
                      <p className="text-sm text-blue-800 mb-2">
                        For best results, include these 4 elements in your prompt:
                      </p>
                      <div className="space-y-1 text-sm text-blue-700">
                        <div className="flex items-start gap-2">
                          <span className="font-medium min-w-fit">1. Product:</span>
                          <span>What are you advertising? (e.g., "Celsius energy drink")</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="font-medium min-w-fit">2. Message:</span>
                          <span>What should the video communicate? (e.g., "energizing fruit explosion")</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="font-medium min-w-fit">3. Style:</span>
                          <span>Video format and tone (e.g., "Gen Z voice, high energy")</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="font-medium min-w-fit">4. Dimensions:</span>
                          <span>Vertical (9:16) for mobile or horizontal (16:9) for desktop</span>
                        </div>
                      </div>
                    </div>
                    
                    <Textarea
                      id="text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Example: Create a Celsius energy drink advertisement with a fruit explosion theme, featuring a Gen Z voice with high energy saying 'Celsius - breathe energy into your life!' in vertical dimensions (9:16)"
                      className="min-h-[120px] resize-none border-gray-200 focus:border-blue-500 focus:ring-blue-500"
                      required
                      data-testid="input-text"
                    />
                  </div>

                  {/* Image Upload */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">
                      Image (Optional)
                    </Label>
                    
                    {previewUrl ? (
                      <div className="relative inline-block">
                        <img
                          src={previewUrl}
                          alt="Preview"
                          className="w-32 h-32 object-cover rounded-lg border border-gray-200"
                          data-testid="img-preview"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="absolute -top-2 -right-2 w-6 h-6 rounded-full p-0"
                          onClick={removeImage}
                          data-testid="button-remove-image"
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <div
                        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                          isDragOver
                            ? 'border-blue-400 bg-blue-50'
                            : 'border-gray-300 hover:border-gray-400'
                        }`}
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onClick={() => fileInputRef.current?.click()}
                        data-testid="dropzone-upload"
                      >
                        <FileImage className="mx-auto h-8 w-8 text-gray-400 mb-2" />
                        <p className="text-sm text-gray-600 mb-1">
                          Click to upload or drag and drop
                        </p>
                        <p className="text-xs text-gray-500">
                          PNG, JPG, GIF up to 10MB
                        </p>
                      </div>
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileInputChange}
                      className="hidden"
                      data-testid="input-file"
                    />
                  </div>

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    disabled={isSubmitting || !text.trim()}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3"
                    data-testid="button-submit"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                        Creating Video...
                      </>
                    ) : (
                      <>
                        <Play className="mr-2 h-4 w-4" />
                        Generate Video
                      </>
                    )}
                  </Button>
                </form>
              </div>
            </Card>
          </div>

          {/* Right Side - Video Results */}
          <div>
            <Card className="shadow-sm border border-gray-200 bg-white h-full">
              {/* Results Header */}
              <div className="px-6 py-6 border-b border-gray-100">
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3"></div>
                  <h2 className="text-xl font-medium text-gray-900">Video Results</h2>
                </div>
                <p className="text-gray-600 mt-1">Completed videos will appear here</p>
              </div>

              {/* Results Content */}
              <CardContent className="p-6">
                {isLoadingVideos ? (
                  <div className="text-center py-12">
                    <div className="animate-spin h-8 w-8 border-2 border-gray-300 border-t-blue-600 rounded-full mx-auto mb-4" />
                    <p className="text-gray-600">Loading results...</p>
                  </div>
                ) : videoGenerations.length === 0 ? (
                  <div className="text-center py-12">
                    <Video className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No videos yet</h3>
                    <p className="text-gray-600">Submit your text and image to see generated videos</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {videoGenerations.map((generation, index) => (
                      <div key={generation.id} className="bg-gray-50 rounded-lg p-4" data-testid={`video-generation-${index}`}>
                        {/* Status Header */}
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center">
                            <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                            <span className="text-sm font-medium text-gray-900">
                              "{generation.originalText}"
                            </span>
                          </div>
                          <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-700">
                            'Completed'
                          </span>
                        </div>

                        {/* Images Section */}
                        {(generation.originalImageUrl || generation.imageGenerationUrl) && (
                          <div className="mb-4 flex gap-6">
                            {/* Original Image */}
                            {generation.originalImageUrl && (
                              <div>
                                <p className="text-xs text-gray-600 mb-2">Original Image:</p>
                                <img 
                                  src={generation.originalImageUrl} 
                                  alt="Original" 
                                  className="w-20 h-20 object-cover rounded border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                                  data-testid="img-original-image"
                                  onClick={() => generation.originalImageUrl && window.open(generation.originalImageUrl, '_blank')}
                                />
                              </div>
                            )}
                            
                            {/* Generated Image */}
                            {generation.imageGenerationUrl && (
                              <div>
                                <p className="text-xs text-gray-600 mb-2">Image Generation:</p>
                                <img 
                                  src={generation.imageGenerationUrl} 
                                  alt="Generated Image" 
                                  className="w-20 h-20 object-cover rounded border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                                  data-testid="img-generated-image"
                                  onClick={() => generation.imageGenerationUrl && window.open(generation.imageGenerationUrl, '_blank')}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {/* Video Results */}
                        {generation.resultUrls && Array.isArray(generation.resultUrls) && generation.resultUrls.length > 0 && (
                          <div className="space-y-3">
                            {generation.resultUrls.map((url, videoIndex) => (
                              <div key={videoIndex} className="bg-white rounded-lg p-3 border border-gray-200">
                                <video 
                                  controls 
                                  className="w-full rounded-lg mb-2"
                                  preload="metadata"
                                  data-testid={`video-result-${videoIndex}`}
                                >
                                  <source src={url} type="video/mp4" />
                                  Your browser does not support the video tag.
                                </video>
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-gray-600">Generated Video</span>
                                  <Button 
                                    variant="outline" 
                                    size="sm"
                                    onClick={() => window.open(url, '_blank')}
                                    className="text-xs"
                                  >
                                    Open
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Handle single video URL from n8n */}
                        {generation.resultUrls && !Array.isArray(generation.resultUrls) && (
                          (() => {
                            const resultStr = typeof generation.resultUrls === 'string' 
                              ? generation.resultUrls 
                              : JSON.stringify(generation.resultUrls);
                            
                            // Check if the result contains video URLs
                            const isVideoUrl = resultStr.includes('.mp4') || 
                                             resultStr.includes('.webm') || 
                                             resultStr.includes('.mov') ||
                                             resultStr.includes('tempfile.aiquickdraw.com') ||
                                             resultStr.includes('storage.googleapis.com');
                            
                            if (isVideoUrl) {
                              // Extract video URL from the result
                              const urlMatch = resultStr.match(/(https?:\/\/[^\s"',]+\.(?:mp4|webm|mov)[^\s"',]*)/i) ||
                                             resultStr.match(/(https?:\/\/[^\s"',]+)/i);
                              const videoUrl = urlMatch ? urlMatch[1] : resultStr.trim();
                              
                              return (
                                <div className="bg-white rounded-lg p-3 border border-gray-200">
                                  <video 
                                    controls 
                                    className="w-full rounded-lg mb-2"
                                    preload="metadata"
                                    data-testid="video-result-single"
                                  >
                                    <source src={videoUrl} type="video/mp4" />
                                    Your browser does not support the video tag.
                                  </video>
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-gray-600">Generated Video</span>
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      onClick={() => window.open(videoUrl, '_blank')}
                                      className="text-xs"
                                    >
                                      Open
                                    </Button>
                                  </div>
                                </div>
                              );
                            } else {
                              // Show processing info
                              return (
                                <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                                  <p className="text-xs text-blue-700 mb-2">Processing Info:</p>
                                  <pre className="text-xs text-blue-600 whitespace-pre-wrap">
                                    {resultStr}
                                  </pre>
                                </div>
                              );
                            }
                          })()
                        )}

                        {/* Timestamp */}
                        <div className="text-xs text-gray-400 mt-3 pt-3 border-t border-gray-200">
                          Task: {generation.taskId.slice(0, 8)}... • {new Date(generation.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}