import { EventEmitter } from 'events';

export interface UploadProgress {
  uploadId: string;
  phase: 'server' | 'telegram';
  progress: number; // 0-100
  status: 'uploading' | 'completed' | 'error';
  error?: string;
}

export interface DownloadProgress {
  downloadId: string;
  fileId: string;
  fileName: string;
  fileSize: string;
  phase: 'downloading' | 'assembling';
  currentChunk: number;
  totalChunks: number;
  bytesDownloaded: number;
  status: 'pending' | 'downloading' | 'assembling' | 'ready' | 'error';
  error?: string;
}

class ProgressService extends EventEmitter {
  private progressMap: Map<string, UploadProgress> = new Map();
  private downloadProgressMap: Map<string, DownloadProgress> = new Map();
  private downloadBuffers: Map<string, Buffer> = new Map();

  updateProgress(uploadId: string, phase: 'server' | 'telegram', progress: number) {
    const data: UploadProgress = {
      uploadId,
      phase,
      progress: Math.min(100, Math.max(0, progress)),
      status: 'uploading',
    };
    this.progressMap.set(`${uploadId}-${phase}`, data);
    this.emit('progress', data);
  }

  complete(uploadId: string, phase: 'server' | 'telegram') {
    const data: UploadProgress = {
      uploadId,
      phase,
      progress: 100,
      status: 'completed',
    };
    this.progressMap.set(`${uploadId}-${phase}`, data);
    this.emit('progress', data);
  }

  error(uploadId: string, phase: 'server' | 'telegram', error: string) {
    const data: UploadProgress = {
      uploadId,
      phase,
      progress: 0,
      status: 'error',
      error,
    };
    this.progressMap.set(`${uploadId}-${phase}`, data);
    this.emit('progress', data);
  }

  getProgress(uploadId: string): { server?: UploadProgress; telegram?: UploadProgress } {
    return {
      server: this.progressMap.get(`${uploadId}-server`),
      telegram: this.progressMap.get(`${uploadId}-telegram`),
    };
  }

  cleanup(uploadId: string) {
    this.progressMap.delete(`${uploadId}-server`);
    this.progressMap.delete(`${uploadId}-telegram`);
  }

  // Download progress methods
  initDownload(downloadId: string, fileId: string, fileName: string, fileSize: string, totalChunks: number) {
    const data: DownloadProgress = {
      downloadId,
      fileId,
      fileName,
      fileSize,
      phase: 'downloading',
      currentChunk: 0,
      totalChunks,
      bytesDownloaded: 0,
      status: 'pending',
    };
    this.downloadProgressMap.set(downloadId, data);
    this.emit('download-progress', data);
  }

  updateDownloadProgress(downloadId: string, currentChunk: number, bytesDownloaded: number) {
    const existing = this.downloadProgressMap.get(downloadId);
    if (existing) {
      const data: DownloadProgress = {
        ...existing,
        phase: 'downloading',
        currentChunk,
        bytesDownloaded,
        status: 'downloading',
      };
      this.downloadProgressMap.set(downloadId, data);
      this.emit('download-progress', data);
    }
  }

  setDownloadAssembling(downloadId: string) {
    const existing = this.downloadProgressMap.get(downloadId);
    if (existing) {
      const data: DownloadProgress = {
        ...existing,
        phase: 'assembling',
        status: 'assembling',
      };
      this.downloadProgressMap.set(downloadId, data);
      this.emit('download-progress', data);
    }
  }

  setDownloadReady(downloadId: string, buffer: Buffer) {
    const existing = this.downloadProgressMap.get(downloadId);
    if (existing) {
      const data: DownloadProgress = {
        ...existing,
        status: 'ready',
      };
      this.downloadProgressMap.set(downloadId, data);
      this.downloadBuffers.set(downloadId, buffer);
      this.emit('download-progress', data);
    }
  }

  downloadError(downloadId: string, error: string) {
    const existing = this.downloadProgressMap.get(downloadId);
    if (existing) {
      const data: DownloadProgress = {
        ...existing,
        status: 'error',
        error,
      };
      this.downloadProgressMap.set(downloadId, data);
      this.emit('download-progress', data);
    }
  }

  getDownloadProgress(downloadId: string): DownloadProgress | undefined {
    return this.downloadProgressMap.get(downloadId);
  }

  getDownloadBuffer(downloadId: string): Buffer | undefined {
    return this.downloadBuffers.get(downloadId);
  }

  cleanupDownload(downloadId: string) {
    this.downloadProgressMap.delete(downloadId);
    this.downloadBuffers.delete(downloadId);
  }
}

export const progressService = new ProgressService();
