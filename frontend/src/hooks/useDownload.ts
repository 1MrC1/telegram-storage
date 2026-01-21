import { useState, useCallback, useRef } from 'react';
import { filesApi, FileItem } from '../api/client';

export interface DownloadProgress {
  downloadId: string;
  fileId: string;
  fileName: string;
  fileSize: number;
  currentChunk: number;
  totalChunks: number;
  bytesDownloaded: number;
  speed: number; // bytes per second
  status: 'pending' | 'downloading' | 'assembling' | 'ready' | 'completed' | 'error';
  error?: string;
}

interface SpeedTracker {
  lastBytes: number;
  lastTime: number;
  speed: number;
}

function calculateSpeed(tracker: SpeedTracker, currentBytes: number): SpeedTracker {
  const now = Date.now();
  const timeDiff = (now - tracker.lastTime) / 1000; // seconds

  if (timeDiff >= 0.5) { // Update speed every 500ms
    const bytesDiff = currentBytes - tracker.lastBytes;
    const speed = bytesDiff / timeDiff;
    return {
      lastBytes: currentBytes,
      lastTime: now,
      speed: speed > 0 ? speed : tracker.speed,
    };
  }
  return tracker;
}

export function useDownload() {
  const [downloads, setDownloads] = useState<Map<string, DownloadProgress>>(new Map());
  const unsubscribeRefs = useRef<Map<string, () => void>>(new Map());
  const speedTrackers = useRef<Map<string, SpeedTracker>>(new Map());

  const updateProgress = useCallback((downloadId: string, update: Partial<DownloadProgress>) => {
    setDownloads((prev) => {
      const newMap = new Map(prev);
      const current = newMap.get(downloadId);
      if (current) {
        newMap.set(downloadId, { ...current, ...update });
      }
      return newMap;
    });
  }, []);

  const downloadFile = useCallback(
    async (file: FileItem, options?: { autoSave?: boolean; onReady?: (blob: Blob) => void }) => {
      const { autoSave = true, onReady } = options || {};

      try {
        // Initialize download with progress tracking
        const response = await filesApi.initDownload(file.id);
        const { downloadId, fileName, fileSize, totalChunks } = response.data;

        // Initialize speed tracker
        speedTrackers.current.set(downloadId, {
          lastBytes: 0,
          lastTime: Date.now(),
          speed: 0,
        });

        // Add to downloads state
        setDownloads((prev) => {
          const newMap = new Map(prev);
          newMap.set(downloadId, {
            downloadId,
            fileId: file.id,
            fileName,
            fileSize: parseInt(fileSize, 10),
            currentChunk: 0,
            totalChunks,
            bytesDownloaded: 0,
            speed: 0,
            status: 'pending',
          });
          return newMap;
        });

        // Subscribe to progress updates
        return new Promise<Blob>((resolve, reject) => {
          const unsubscribe = filesApi.subscribeToDownloadProgress(downloadId, async (data) => {
            const tracker = speedTrackers.current.get(downloadId);
            let speed = 0;

            if (tracker && data.bytesDownloaded > 0) {
              const newTracker = calculateSpeed(tracker, data.bytesDownloaded);
              speedTrackers.current.set(downloadId, newTracker);
              speed = newTracker.speed;
            }

            updateProgress(downloadId, {
              currentChunk: data.currentChunk,
              bytesDownloaded: data.bytesDownloaded,
              speed,
              status: data.status,
              error: data.error,
            });

            if (data.status === 'ready') {
              unsubscribe();
              unsubscribeRefs.current.delete(downloadId);

              try {
                // Get the actual file buffer
                const bufferResponse = await filesApi.getDownloadBuffer(downloadId);
                const blob = bufferResponse.data as Blob;

                updateProgress(downloadId, { status: 'completed', speed: 0 });

                if (onReady) {
                  onReady(blob);
                }

                if (autoSave) {
                  // Trigger browser download
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = fileName;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }

                // Cleanup after delay
                setTimeout(() => {
                  setDownloads((prev) => {
                    const newMap = new Map(prev);
                    newMap.delete(downloadId);
                    return newMap;
                  });
                  speedTrackers.current.delete(downloadId);
                }, 3000);

                resolve(blob);
              } catch (error) {
                const errorMessage = error instanceof Error ? error.message : 'Failed to get download buffer';
                updateProgress(downloadId, { status: 'error', error: errorMessage });
                reject(error);
              }
            } else if (data.status === 'error') {
              unsubscribe();
              unsubscribeRefs.current.delete(downloadId);
              speedTrackers.current.delete(downloadId);
              reject(new Error(data.error || 'Download failed'));
            }
          });

          unsubscribeRefs.current.set(downloadId, unsubscribe);

          // Timeout after 30 minutes
          setTimeout(() => {
            const current = downloads.get(downloadId);
            if (current && current.status !== 'completed' && current.status !== 'error') {
              unsubscribe();
              updateProgress(downloadId, { status: 'error', error: 'Download timeout' });
              reject(new Error('Download timeout'));
            }
          }, 30 * 60 * 1000);
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to initiate download';
        throw new Error(errorMessage);
      }
    },
    [downloads, updateProgress]
  );

  // For preview - returns blob URL without saving
  const downloadForPreview = useCallback(
    async (file: FileItem): Promise<string> => {
      const blob = await downloadFile(file, { autoSave: false });
      return URL.createObjectURL(blob);
    },
    [downloadFile]
  );

  const clearCompleted = useCallback(() => {
    setDownloads((prev) => {
      const newMap = new Map(prev);
      for (const [key, value] of newMap) {
        if (value.status === 'completed' || value.status === 'error') {
          newMap.delete(key);
        }
      }
      return newMap;
    });
  }, []);

  const cancelDownload = useCallback((downloadId: string) => {
    const unsubscribe = unsubscribeRefs.current.get(downloadId);
    if (unsubscribe) {
      unsubscribe();
      unsubscribeRefs.current.delete(downloadId);
    }
    speedTrackers.current.delete(downloadId);
    setDownloads((prev) => {
      const newMap = new Map(prev);
      newMap.delete(downloadId);
      return newMap;
    });
  }, []);

  return {
    downloads: Array.from(downloads.values()),
    downloadFile,
    downloadForPreview,
    clearCompleted,
    cancelDownload,
    isDownloading: Array.from(downloads.values()).some(
      (d) => d.status === 'pending' || d.status === 'downloading' || d.status === 'assembling'
    ),
  };
}
