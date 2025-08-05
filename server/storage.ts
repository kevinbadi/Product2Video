import { type User, type InsertUser, type VideoGeneration, type InsertVideoGeneration, users, videoGenerations } from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Video generation methods
  createVideoGeneration(insertVideoGeneration: InsertVideoGeneration): Promise<VideoGeneration>;
  getVideoGeneration(id: string): Promise<VideoGeneration | undefined>;
  getVideoGenerationByTaskId(taskId: string): Promise<VideoGeneration | undefined>;
  updateVideoGeneration(id: string, updates: Partial<VideoGeneration>): Promise<VideoGeneration | undefined>;
  updateVideoGenerationByTaskId(taskId: string, updates: Partial<VideoGeneration>): Promise<VideoGeneration | undefined>;
  getAllVideoGenerations(): Promise<VideoGeneration[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async createVideoGeneration(insertVideoGeneration: InsertVideoGeneration): Promise<VideoGeneration> {
    const [videoGeneration] = await db
      .insert(videoGenerations)
      .values(insertVideoGeneration)
      .returning();
    return videoGeneration;
  }

  async getVideoGeneration(id: string): Promise<VideoGeneration | undefined> {
    const [videoGeneration] = await db
      .select()
      .from(videoGenerations)
      .where(eq(videoGenerations.id, id));
    return videoGeneration || undefined;
  }

  async getVideoGenerationByTaskId(taskId: string): Promise<VideoGeneration | undefined> {
    const [videoGeneration] = await db
      .select()
      .from(videoGenerations)
      .where(eq(videoGenerations.taskId, taskId));
    return videoGeneration || undefined;
  }

  async updateVideoGeneration(id: string, updates: Partial<VideoGeneration>): Promise<VideoGeneration | undefined> {
    const [updated] = await db
      .update(videoGenerations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(videoGenerations.id, id))
      .returning();
    return updated || undefined;
  }

  async updateVideoGenerationByTaskId(taskId: string, updates: Partial<VideoGeneration>): Promise<VideoGeneration | undefined> {
    const [updated] = await db
      .update(videoGenerations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(videoGenerations.taskId, taskId))
      .returning();
    return updated || undefined;
  }

  async getAllVideoGenerations(): Promise<VideoGeneration[]> {
    return await db.select().from(videoGenerations).orderBy(desc(videoGenerations.createdAt));
  }
}

export const storage = new DatabaseStorage();
