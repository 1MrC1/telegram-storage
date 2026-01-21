import { useState, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { filesApi, settingsApi } from '../api/client';

export interface UploadProgress {
  fileName: string;
  fileSize: number;
  serverProgress: number;
  telegramProgress: number;
  serverSpeed: number; // bytes per second
  telegramSpeed: number; // bytes per second
  status: 'pending' | 'uploading' | 'completed' | 'error';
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

export function useUpload() {
  const queryClient = useQueryClient();
  const [uploads, setUploads] = useState<Map<string, UploadProgress>>(new Map());
  const unsubscribeRefs = useRef<Map<string, () => void>>(new Map());
  const speedTrackers = useRef<Map<string, { server: SpeedTracker; telegram: SpeedTracker }>>(new Map());

  const updateProgress = useCallback((id: string, update: Partial<UploadProgress>) => {
    setUploads((prev) => {
      const newMap = new Map(prev);
      const current = newMap.get(id);
      if (current) {
        newMap.set(id, { ...current, ...update });
      }
      return newMap;
    });
  }, []);

  const uploadFile = useCallback(
    async (file: File, folderId?: string) => {
      const uploadId = `${file.name}-${Date.now()}`;

      // Initialize speed trackers
      speedTrackers.current.set(uploadId, {
        server: { lastBytes: 0, lastTime: Date.now(), speed: 0 },
        telegram: { lastBytes: 0, lastTime: Date.now(), speed: 0 },
      });

      setUploads((prev) => {
        const newMap = new Map(prev);
        newMap.set(uploadId, {
          fileName: file.name,
          fileSize: file.size,
          serverProgress: 0,
          telegramProgress: 0,
          serverSpeed: 0,
          telegramSpeed: 0,
          status: 'pending',
        });
        return newMap;
      });

      try {
        updateProgress(uploadId, { status: 'uploading' });

        // Fetch upload settings
        const settingsResponse = await settingsApi.getUploadSettings();
        const settings = settingsResponse.data;
        const chunkSize = parseInt(settings.chunkSize, 10);
        const maxFileSize = parseInt(settings.maxFileSize, 10);
        const uploadMethod = settings.uploadMethod;

        // Check file size
        if (file.size > maxFileSize) {
          throw new Error(`File too large. Maximum size is ${(maxFileSize / 1024 / 1024 / 1024).toFixed(1)} GB`);
        }

        // Determine if we should use chunked upload
        const useChunked =
          uploadMethod === 'chunked' ||
          (uploadMethod === 'auto' && file.size > chunkSize);

        if (!useChunked) {
          // Simple upload
          const response = await filesApi.upload(file, folderId, (progress) => {
            const currentBytes = (progress / 100) * file.size;
            const trackers = speedTrackers.current.get(uploadId);
            if (trackers) {
              trackers.server = calculateSpeed(trackers.server, currentBytes);
              updateProgress(uploadId, {
                serverProgress: progress,
                serverSpeed: trackers.server.speed,
              });
            }
          });

          // Mark server upload complete
          updateProgress(uploadId, { serverProgress: 100 });

          // Reset telegram speed tracker
          const trackers = speedTrackers.current.get(uploadId);
          if (trackers) {
            trackers.telegram = { lastBytes: 0, lastTime: Date.now(), speed: 0 };
          }

          // Get the server's uploadId for SSE subscription
          const serverUploadId = response.data.uploadId;

          if (serverUploadId) {
            // Subscribe to telegram progress via SSE
            await new Promise<void>((resolve, reject) => {
              const unsubscribe = filesApi.subscribeToProgress(serverUploadId, (data) => {
                if (data.phase === 'telegram') {
                  const currentBytes = (data.progress / 100) * file.size;
                  const trackers = speedTrackers.current.get(uploadId);
                  if (trackers) {
                    trackers.telegram = calculateSpeed(trackers.telegram, currentBytes);
                    updateProgress(uploadId, {
                      telegramProgress: data.progress,
                      telegramSpeed: trackers.telegram.speed,
                    });
                  }

                  if (data.status === 'completed') {
                    unsubscribe();
                    resolve();
                  } else if (data.status === 'error') {
                    unsubscribe();
                    reject(new Error('Telegram upload failed'));
                  }
                }
              });
              unsubscribeRefs.current.set(uploadId, unsubscribe);

              // Timeout after 10 minutes
              setTimeout(() => {
                unsubscribe();
                reject(new Error('Upload timeout'));
              }, 10 * 60 * 1000);
            });
          }
        } else {
          // Chunked upload
          const totalChunks = Math.ceil(file.size / chunkSize);

          const initResponse = await filesApi.initChunkedUpload(
            file.name,
            file.type || 'application/octet-stream',
            file.size,
            totalChunks,
            folderId
          );

          const serverUploadId = initResponse.data.uploadId;

          for (let i = 0; i < totalChunks; i++) {
            const start = i * chunkSize;
            const end = Math.min(start + chunkSize, file.size);
            const chunk = file.slice(start, end);
            const chunkSizeActual = end - start;

            // Reset telegram progress for each chunk
            const trackers = speedTrackers.current.get(uploadId);
            if (trackers) {
              trackers.telegram = { lastBytes: 0, lastTime: Date.now(), speed: 0 };
            }
            updateProgress(uploadId, { telegramProgress: 0, telegramSpeed: 0 });

            // Subscribe to telegram progress for this chunk
            const chunkPromise = new Promise<void>((resolve, reject) => {
              const unsubscribe = filesApi.subscribeToProgress(serverUploadId, (data) => {
                if (data.phase === 'telegram') {
                  const currentBytes = (data.progress / 100) * chunkSizeActual;
                  const trackers = speedTrackers.current.get(uploadId);
                  if (trackers) {
                    trackers.telegram = calculateSpeed(trackers.telegram, currentBytes);
                    updateProgress(uploadId, {
                      telegramProgress: data.progress,
                      telegramSpeed: trackers.telegram.speed,
                    });
                  }

                  if (data.status === 'completed') {
                    unsubscribe();
                    resolve();
                  } else if (data.status === 'error') {
                    unsubscribe();
                    reject(new Error('Telegram upload failed'));
                  }
                }
              });
              unsubscribeRefs.current.set(`${uploadId}-chunk-${i}`, unsubscribe);
            });

            // Upload chunk to server
            await filesApi.uploadChunk(serverUploadId, chunk, i, (chunkProgress) => {
              const overallProgress = Math.round(
                ((i + chunkProgress / 100) / totalChunks) * 100
              );
              const currentBytes = (overallProgress / 100) * file.size;
              const trackers = speedTrackers.current.get(uploadId);
              if (trackers) {
                trackers.server = calculateSpeed(trackers.server, currentBytes);
                updateProgress(uploadId, {
                  serverProgress: overallProgress,
                  serverSpeed: trackers.server.speed,
                });
              }
            });

            // Wait for telegram upload to complete
            await chunkPromise;
          }

          await filesApi.completeUpload(serverUploadId);
        }

        updateProgress(uploadId, {
          serverProgress: 100,
          telegramProgress: 100,
          serverSpeed: 0,
          telegramSpeed: 0,
          status: 'completed',
        });
        queryClient.invalidateQueries({ queryKey: ['files'] });

        // Cleanup
        speedTrackers.current.delete(uploadId);
        const unsubscribe = unsubscribeRefs.current.get(uploadId);
        if (unsubscribe) {
          unsubscribe();
          unsubscribeRefs.current.delete(uploadId);
        }

        setTimeout(() => {
          setUploads((prev) => {
            const newMap = new Map(prev);
            newMap.delete(uploadId);
            return newMap;
          });
        }, 3000);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Upload failed';
        updateProgress(uploadId, { status: 'error', error: errorMessage });

        // Cleanup
        speedTrackers.current.delete(uploadId);
        for (const [key, unsubscribe] of unsubscribeRefs.current) {
          if (key.startsWith(uploadId)) {
            unsubscribe();
            unsubscribeRefs.current.delete(key);
          }
        }
      }
    },
    [queryClient, updateProgress]
  );

  const uploadFiles = useCallback(
    async (files: File[], folderId?: string) => {
      for (const file of files) {
        await uploadFile(file, folderId);
      }
    },
    [uploadFile]
  );

  const clearCompleted = useCallback(() => {
    setUploads((prev) => {
      const newMap = new Map(prev);
      for (const [key, value] of newMap) {
        if (value.status === 'completed' || value.status === 'error') {
          newMap.delete(key);
        }
      }
      return newMap;
    });
  }, []);

  return {
    uploads: Array.from(uploads.values()),
    uploadFile,
    uploadFiles,
    clearCompleted,
    isUploading: Array.from(uploads.values()).some(
      (u) => u.status === 'uploading' || u.status === 'pending'
    ),
  };
}
