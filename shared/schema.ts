import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, json, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const videoGenerations = pgTable("video_generations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id", { length: 255 }).notNull().unique(),
  // Original submission data
  originalText: text("original_text").notNull(),
  originalImageUrl: text("original_image_url"),
  originalImageFileId: varchar("original_image_file_id", { length: 255 }),
  originalImageFilename: varchar("original_image_filename", { length: 255 }),
  originalImageSize: integer("original_image_size"),
  originalImageType: varchar("original_image_type", { length: 100 }),
  // Generated image data (transformed first frame)
  imageGenerationUrl: text("image_generation_url"),
  // Response data from n8n workflow
  originUrls: json("origin_urls").$type<string[] | null>(),
  resultUrls: json("result_urls").$type<string[]>().notNull().default([]),
  // Metadata
  status: varchar("status", { length: 50 }).notNull().default("processing"), // processing, completed, failed
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertVideoGenerationSchema = createInsertSchema(videoGenerations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertVideoGeneration = z.infer<typeof insertVideoGenerationSchema>;
export type VideoGeneration = typeof videoGenerations.$inferSelect;
