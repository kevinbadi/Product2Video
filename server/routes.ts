import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { ObjectStorageService } from "./objectStorage";
import { insertVideoGenerationSchema } from "@shared/schema";
import { randomUUID } from "crypto";

export async function registerRoutes(app: Express): Promise<Server> {
  // put application routes here
  // prefix all routes with /api

  // use storage to perform CRUD operations on the storage interface
  // e.g. storage.insertUser(user) or storage.getUserByUsername(username)

  // This endpoint is used to serve public assets.
  app.get("/public-objects/:filePath(*)", async (req, res) => {
    const filePath = req.params.filePath;
    const objectStorageService = new ObjectStorageService();
    try {
      const file = await objectStorageService.searchPublicObject(filePath);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      objectStorageService.downloadObject(file, res);
    } catch (error) {
      console.error("Error searching for public object:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // This endpoint is used to get the upload URL for an object entity.
  app.post("/api/objects/upload", async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    try {
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error getting upload URL:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // This endpoint is used to normalize uploaded object URLs to our internal format
  app.post("/api/objects/normalize", async (req, res) => {
    if (!req.body.uploadURL) {
      return res.status(400).json({ error: "uploadURL is required" });
    }

    try {
      const objectStorageService = new ObjectStorageService();
      const objectPath = objectStorageService.normalizeObjectEntityPath(
        req.body.uploadURL,
      );

      // Return both the internal path and public URL
      const publicURL = `${req.protocol}://${req.get('host')}${objectPath}`;
      
      res.status(200).json({
        objectPath: objectPath,
        publicURL: publicURL
      });
    } catch (error) {
      console.error("Error normalizing object URL:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // This endpoint serves uploaded objects
  app.get("/objects/:objectPath(*)", async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(
        req.path,
      );
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error checking object access:", error);
      if (error instanceof Error && error.name === "ObjectNotFoundError") {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  // Submit form data to n8n and create video generation record
  app.post("/api/submit", async (req, res) => {
    try {
      const { text, imageUrl, imageFileId, imageFilename, imageSize, imageType } = req.body;
      
      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      // Generate a unique task ID
      const taskId = randomUUID();

      // Create video generation record in database
      const videoGeneration = await storage.createVideoGeneration({
        taskId,
        originalText: text,
        originalImageUrl: imageUrl,
        originalImageFileId: imageFileId,
        originalImageFilename: imageFilename,
        originalImageSize: imageSize,
        originalImageType: imageType,
        resultUrls: [], // Will be updated by n8n
        status: "processing"
      });

      // Prepare data for n8n webhook
      const webhookData = {
        taskId,
        text,
        imageUrl: imageUrl || null,
        imageFileId: imageFileId || null,
        imageFilename: imageFilename || null,
        imageSize: imageSize || null,
        imageType: imageType || null
      };

      // Send to n8n webhook (only if URL is configured)
      const webhookUrl = "https://kevbadi.app.n8n.cloud/webhook-test/b948ef91-1988-4147-bfb7-ed2d3dd8dc2a";
      
      if (webhookUrl) {
        console.log(`Sending to n8n webhook: ${webhookUrl}`);
        try {
          const webhookResponse = await fetch(webhookUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(webhookData),
          });

          if (!webhookResponse.ok) {
            console.error("Webhook failed:", await webhookResponse.text());
            // Update status to failed
            await storage.updateVideoGeneration(videoGeneration.id, { status: "failed" });
            return res.status(500).json({ error: "Failed to submit to processing service" });
          }
          
          console.log("Successfully sent to n8n webhook");
        } catch (webhookError) {
          console.error("Webhook connection error:", webhookError);
          // Update status to failed
          await storage.updateVideoGeneration(videoGeneration.id, { status: "failed" });
          return res.status(500).json({ 
            error: "Could not connect to processing service. Please check if n8n webhook is running and configured correctly." 
          });
        }
      } else {
        console.log("N8N_WEBHOOK_URL not configured, skipping webhook call");
        // For development/testing, we'll keep the record as processing
        // In production, you would want to fail this or provide alternative handling
      }

      res.json({ 
        success: true, 
        taskId,
        videoGeneration 
      });
    } catch (error) {
      console.error("Error submitting form:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all video generations
  app.get("/api/video-generations", async (req, res) => {
    try {
      const videoGenerations = await storage.getAllVideoGenerations();
      res.json(videoGenerations);
    } catch (error) {
      console.error("Error getting video generations:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get video generation by ID
  app.get("/api/video-generations/:id", async (req, res) => {
    try {
      const videoGeneration = await storage.getVideoGeneration(req.params.id);
      if (!videoGeneration) {
        return res.status(404).json({ error: "Video generation not found" });
      }
      res.json(videoGeneration);
    } catch (error) {
      console.error("Error getting video generation:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Endpoint for n8n to update video generation results
  app.put("/api/video-generations/:taskId/results", async (req, res) => {
    try {
      const { taskId } = req.params;
      const { originUrls, resultUrls, imageGenerationUrl, status } = req.body;

      const videoGeneration = await storage.getVideoGenerationByTaskId(taskId);
      if (!videoGeneration) {
        return res.status(404).json({ error: "Video generation not found" });
      }

      const updated = await storage.updateVideoGenerationByTaskId(taskId, {
        originUrls,
        resultUrls,
        imageGenerationUrl,
        status: status || "completed"
      });

      res.json(updated);
    } catch (error) {
      console.error("Error updating video generation:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
