import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Upload, X, FileImage, Zap, Lock, Smartphone, Settings, Video, Clock, CheckCircle, AlertCircle } from "lucide-react";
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
  const { data: videoGenerations = [], isLoading: isLoadingVideos } = useQuery<VideoGeneration[]>({
    queryKey: ['/api/video-generations'],
    refetchInterval: 5000, // Refetch every 5 seconds to get updates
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
      let imageURL = null;
      let imageMetadata = null;

      // Upload image to object storage if provided
      if (selectedFile) {
        console.log('Uploading image to object storage...');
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
    <div className="bg-slate-50 min-h-screen font-inter">
      {/* Header Section */}
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-slate-800 mb-2 flex items-center justify-center">
              <Upload className="text-primary mr-3 h-8 w-8" />
              Data Submission Portal
            </h1>
            <p className="text-slate-600 text-lg">Submit your text and image data to generate video content</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Side - Submission Form */}
          <div className="space-y-6">
            <Card className="shadow-lg border border-slate-200 overflow-hidden">
              {/* Form Header */}
              <div className="bg-gradient-to-r from-primary/5 to-blue-50 px-6 py-4 border-b border-slate-200">
                <h2 className="text-xl font-semibold text-slate-800 flex items-center">
                  <FileImage className="text-primary mr-2 h-5 w-5" />
                  Submit Your Data
                </h2>
                <p className="text-slate-600 mt-1">Fill out the form below to send your information</p>
              </div>

              {/* Form Content */}
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6" data-testid="submission-form">
              {/* Text Input Section */}
              <div className="space-y-2">
                <Label htmlFor="textInput" className="text-sm font-medium text-slate-700 flex items-center">
                  <span className="text-slate-500 mr-2">✎</span>
                  Text Message
                </Label>
                <Textarea
                  id="textInput"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={4}
                  className="resize-none"
                  placeholder="Enter your message here..."
                  required
                  data-testid="input-text"
                />
                <p className="text-sm text-slate-500 flex items-center">
                  <span className="mr-1">ℹ</span>
                  Share your thoughts, feedback, or any information you'd like to submit
                </p>
              </div>

              {/* Image Upload Section */}
              <div className="space-y-4">
                <Label className="text-sm font-medium text-slate-700 flex items-center">
                  <FileImage className="text-slate-500 mr-2 h-4 w-4" />
                  Upload Image
                </Label>
                
                {/* File Input Area */}
                <div className="relative">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileInputChange}
                    className="hidden"
                    data-testid="input-file"
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                      isDragOver
                        ? 'border-primary bg-primary/5'
                        : 'border-slate-300 hover:border-primary/40 hover:bg-primary/5'
                    }`}
                    data-testid="drop-zone"
                  >
                    {!previewUrl ? (
                      <div className="space-y-3">
                        <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                          <Upload className="text-primary h-6 w-6" />
                        </div>
                        <div>
                          <p className="text-lg font-medium text-slate-700">Click to upload image</p>
                          <p className="text-sm text-slate-500">or drag and drop your file here</p>
                        </div>
                        <p className="text-xs text-slate-400">PNG, JPG, GIF up to 10MB</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <img 
                          src={previewUrl} 
                          alt="Preview" 
                          className="max-w-full max-h-48 mx-auto rounded-lg shadow-md"
                          data-testid="image-preview"
                        />
                        <div className="flex items-center justify-center space-x-4">
                          <p className="text-sm font-medium text-slate-700" data-testid="text-filename">
                            {selectedFile?.name}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeImage();
                            }}
                            className="text-red-500 hover:text-red-700 h-auto p-1"
                            data-testid="button-remove-image"
                          >
                            <X className="h-4 w-4 mr-1" />
                            Remove
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-3 sm:space-y-0">
                  {/* Validation Info */}
                  <div className="text-sm text-slate-500 flex items-center">
                    <Lock className="mr-1 h-4 w-4" />
                    Your data will be securely transmitted
                  </div>
                  
                  {/* Submit Button */}
                  <Button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="w-full sm:w-auto px-8 py-3"
                    data-testid="button-submit"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        Submit Data
                      </>
                    )}
                  </Button>
                </div>
              </div>
                </form>
              </CardContent>
            </Card>

            {/* Features Section */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="text-center">
                <CardContent className="p-4">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Zap className="text-blue-500 h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-slate-800 mb-1">Fast Upload</h3>
                  <p className="text-xs text-slate-600">Quick image processing</p>
                </CardContent>
              </Card>
              
              <Card className="text-center">
                <CardContent className="p-4">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Lock className="text-green-500 h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-slate-800 mb-1">Secure</h3>
                  <p className="text-xs text-slate-600">Protected transmission</p>
                </CardContent>
              </Card>
              
              <Card className="text-center">
                <CardContent className="p-4">
                  <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Smartphone className="text-purple-500 h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-slate-800 mb-1">Mobile Ready</h3>
                  <p className="text-xs text-slate-600">Works on all devices</p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Right Side - Video Results */}
          <div className="space-y-6">
            <Card className="shadow-lg border border-slate-200 overflow-hidden h-full">
              {/* Results Header */}
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 px-6 py-4 border-b border-slate-200">
                <h2 className="text-xl font-semibold text-slate-800 flex items-center">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3 animate-pulse"></div>
                  Video Results
                </h2>
                <p className="text-slate-600 mt-1">Generated videos will appear here</p>
              </div>

              {/* Results Content */}
              <CardContent className="p-6">
                {isLoadingVideos ? (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <div className="animate-spin h-8 w-8 border-2 border-slate-400 border-t-transparent rounded-full" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-700 mb-2">Loading Results</h3>
                    <p className="text-slate-500">Fetching video generations...</p>
                  </div>
                ) : videoGenerations.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Video className="text-slate-400 h-8 w-8" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-700 mb-2">No Videos Yet</h3>
                    <p className="text-slate-500 mb-6">Submit your text and image to see the generated video results</p>
                    
                    {/* Placeholder for video player */}
                    <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-lg p-8 text-slate-400">
                      <div className="text-4xl mb-4">📹</div>
                      <p className="text-sm">Video content will be displayed here</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-96 overflow-y-auto">
                    {videoGenerations.map((generation, index) => (
                      <Card key={generation.id} className="border border-slate-200" data-testid={`video-generation-${index}`}>
                        <CardContent className="p-4">
                          <div className="flex items-start space-x-3">
                            {/* Status Icon */}
                            <div className="flex-shrink-0 mt-1">
                              {generation.status === 'processing' && (
                                <Clock className="h-5 w-5 text-yellow-500" data-testid="status-processing" />
                              )}
                              {generation.status === 'completed' && (
                                <CheckCircle className="h-5 w-5 text-green-500" data-testid="status-completed" />
                              )}
                              {generation.status === 'failed' && (
                                <AlertCircle className="h-5 w-5 text-red-500" data-testid="status-failed" />
                              )}
                            </div>
                            
                            {/* Content */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex-1 mr-3">
                                  <p className="text-sm font-medium text-slate-700 mb-1" data-testid="text-original-text">
                                    "{generation.originalText}"
                                  </p>
                                  <p className="text-xs text-slate-500" data-testid="text-task-id">
                                    Task: {generation.taskId.slice(0, 8)}...
                                  </p>
                                </div>
                                <span className={`px-3 py-1 text-xs font-medium rounded-full capitalize ${
                                  generation.status === 'processing' ? 'bg-yellow-100 text-yellow-700 border border-yellow-200' :
                                  generation.status === 'completed' ? 'bg-green-100 text-green-700 border border-green-200' :
                                  'bg-red-100 text-red-700 border border-red-200'
                                }`} data-testid="status-badge">
                                  {generation.status}
                                </span>
                              </div>
                              
                              {/* Original Image */}
                              {generation.originalImageUrl && (
                                <div className="mb-4 p-3 bg-slate-50 rounded-lg border">
                                  <p className="text-xs font-medium text-slate-600 mb-2">Original Image:</p>
                                  <img 
                                    src={generation.originalImageUrl} 
                                    alt="Original" 
                                    className="w-24 h-24 object-cover rounded-lg border border-slate-200 shadow-sm"
                                    data-testid="img-original-image"
                                  />
                                </div>
                              )}
                              
                              {/* Result Videos */}
                              {generation.resultUrls && Array.isArray(generation.resultUrls) && generation.resultUrls.length > 0 && (
                                <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                                  <div className="flex items-center mb-3">
                                    <Video className="h-4 w-4 text-green-600 mr-2" />
                                    <p className="text-sm font-medium text-green-800">Generated Videos</p>
                                  </div>
                                  <div className="space-y-3">
                                    {generation.resultUrls.map((url, videoIndex) => (
                                      <div key={videoIndex} className="bg-white p-3 rounded-lg border border-green-100 shadow-sm">
                                        <video 
                                          controls 
                                          className="w-full max-w-sm rounded-lg shadow-sm mb-2"
                                          poster="" 
                                          preload="metadata"
                                          data-testid={`video-result-${videoIndex}`}
                                        >
                                          <source src={url} type="video/mp4" />
                                          Your browser does not support the video tag.
                                        </video>
                                        <div className="flex items-center justify-between">
                                          <p className="text-xs text-slate-600" data-testid={`text-video-url-${videoIndex}`}>
                                            Video {videoIndex + 1}
                                          </p>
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
                                </div>
                              )}
                              
                              {/* Handle non-array resultUrls (raw data) */}
                              {generation.resultUrls && !Array.isArray(generation.resultUrls) && (
                                <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                  <div className="flex items-center mb-3">
                                    <Settings className="h-4 w-4 text-blue-600 mr-2" />
                                    <p className="text-sm font-medium text-blue-800">Processing Result</p>
                                  </div>
                                  <div className="bg-white p-3 rounded-lg border border-blue-100 text-xs font-mono overflow-x-auto">
                                    <pre className="whitespace-pre-wrap text-slate-700" data-testid="text-raw-result">
                                      {typeof generation.resultUrls === 'string' 
                                        ? generation.resultUrls 
                                        : JSON.stringify(generation.resultUrls, null, 2)
                                      }
                                    </pre>
                                  </div>
                                </div>
                              )}
                              
                              {/* Timestamp */}
                              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                                <p className="text-xs text-slate-400" data-testid="text-created-at">
                                  {new Date(generation.createdAt).toLocaleString()}
                                </p>
                                {generation.updatedAt && generation.updatedAt !== generation.createdAt && (
                                  <p className="text-xs text-slate-400">
                                    Updated: {new Date(generation.updatedAt).toLocaleString()}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="text-center text-sm text-slate-500">
            <p className="flex items-center justify-center">
              <Settings className="mr-1 h-4 w-4" />
              Powered by n8n Webhook Integration
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
