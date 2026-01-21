import { prisma } from '../config/database.js';

export interface AppSettings {
  uploadMethod: 'auto' | 'simple' | 'chunked';
  chunkSize: bigint;
  maxFileSize: bigint;
}

class SettingsService {
  private cache: AppSettings | null = null;

  async getSettings(): Promise<AppSettings> {
    if (this.cache) {
      return this.cache;
    }

    let settings = await prisma.settings.findUnique({
      where: { id: 'default' },
    });

    if (!settings) {
      // Create default settings
      settings = await prisma.settings.create({
        data: {
          id: 'default',
          uploadMethod: 'auto',
          chunkSize: BigInt(1.5 * 1024 * 1024 * 1024), // 1.5GB
          maxFileSize: BigInt(4 * 1024 * 1024 * 1024), // 4GB
        },
      });
    }

    this.cache = {
      uploadMethod: settings.uploadMethod as 'auto' | 'simple' | 'chunked',
      chunkSize: settings.chunkSize,
      maxFileSize: settings.maxFileSize,
    };

    return this.cache;
  }

  async updateSettings(updates: Partial<{
    uploadMethod: string;
    chunkSize: number;
    maxFileSize: number;
  }>): Promise<AppSettings> {
    const data: Record<string, unknown> = {};

    if (updates.uploadMethod) {
      data.uploadMethod = updates.uploadMethod;
    }
    if (updates.chunkSize) {
      data.chunkSize = BigInt(updates.chunkSize);
    }
    if (updates.maxFileSize) {
      data.maxFileSize = BigInt(updates.maxFileSize);
    }

    const settings = await prisma.settings.upsert({
      where: { id: 'default' },
      update: data,
      create: {
        id: 'default',
        ...data,
      },
    });

    // Clear cache
    this.cache = null;

    return this.getSettings();
  }

  clearCache() {
    this.cache = null;
  }
}

export const settingsService = new SettingsService();
