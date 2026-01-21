import { useState, useEffect } from 'react';
import { FileItem, filesApi } from '../api/client';
import { X, Download, Loader2, Package } from 'lucide-react';

interface FilePreviewProps {
  file: FileItem;
  onClose: () => void;
  onDownload: (file: FileItem) => void;
}

interface LoadingProgress {
  currentChunk: number;
  totalChunks: number;
  bytesDownloaded: number;
  status: 'pending' | 'downloading' | 'assembling' | 'ready' | 'completed' | 'error';
  speed: number;
}

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '';
  if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`;
  if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  return `${(bytesPerSecond / 1024 / 1024).toFixed(1)} MB/s`;
}

function formatProgress(downloaded: number, total: number): string {
  // Use the same unit for both values based on total size
  if (total < 1024) {
    return `${downloaded}/${total} B`;
  }
  if (total < 1024 * 1024) {
    return `${(downloaded / 1024).toFixed(1)}/${(total / 1024).toFixed(1)} KB`;
  }
  return `${(downloaded / 1024 / 1024).toFixed(1)}/${(total / 1024 / 1024).toFixed(1)} MB`;
}

export default function FilePreview({ file, onClose, onDownload }: FilePreviewProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<LoadingProgress | null>(null);

  const isImage = file.mimeType.startsWith('image/');
  const isVideo = file.mimeType.startsWith('video/');

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let lastUpdateTime = Date.now();
    let lastBytes = 0;
    let currentSpeed = 0;

    const loadPreview = async () => {
      try {
        setIsLoading(true);
        setProgress({ currentChunk: 0, totalChunks: 1, bytesDownloaded: 0, status: 'pending', speed: 0 });

        // Reset speed tracker
        lastUpdateTime = Date.now();
        lastBytes = 0;
        currentSpeed = 0;

        // Init download with progress tracking
        const response = await filesApi.initDownload(file.id);
        const { downloadId, totalChunks } = response.data;

        setProgress({ currentChunk: 0, totalChunks, bytesDownloaded: 0, status: 'downloading', speed: 0 });

        // Subscribe to progress
        await new Promise<void>((resolve, reject) => {
          unsubscribe = filesApi.subscribeToDownloadProgress(downloadId, async (data) => {
            // Calculate speed - update whenever we have new bytes
            const now = Date.now();
            const timeDiff = Math.max((now - lastUpdateTime) / 1000, 0.05); // minimum 50ms to avoid spikes

            if (data.bytesDownloaded > lastBytes) {
              const bytesDiff = data.bytesDownloaded - lastBytes;
              const newSpeed = bytesDiff / timeDiff;
              // Smooth the speed using exponential moving average
              currentSpeed = currentSpeed === 0 ? newSpeed : currentSpeed * 0.7 + newSpeed * 0.3;
              lastBytes = data.bytesDownloaded;
              lastUpdateTime = now;
            }

            setProgress({
              currentChunk: data.currentChunk,
              totalChunks: data.totalChunks,
              bytesDownloaded: data.bytesDownloaded,
              status: data.status,
              speed: currentSpeed,
            });

            if (data.status === 'ready') {
              unsubscribe?.();
              try {
                const bufferResponse = await filesApi.getDownloadBuffer(downloadId);
                const blob = bufferResponse.data as Blob;
                const url = URL.createObjectURL(blob);
                setPreviewUrl(url);
                setProgress(null);
                resolve();
              } catch (err) {
                reject(err);
              }
            } else if (data.status === 'error') {
              unsubscribe?.();
              reject(new Error(data.error || 'Failed to load preview'));
            }
          });
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load preview');
      } finally {
        setIsLoading(false);
      }
    };

    if (isImage || isVideo) {
      loadPreview();
    }

    return () => {
      unsubscribe?.();
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [file.id, isImage, isVideo]);

  const handleDownload = () => {
    onDownload(file);
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
      onClick={handleBackdropClick}
    >
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          onClick={handleDownload}
          className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white"
          title="Download"
        >
          <Download className="h-5 w-5" />
        </button>
        <button
          onClick={onClose}
          className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white"
          title="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="max-w-[90vw] max-h-[90vh] relative">
        {isLoading && progress && (
          <div className="flex flex-col items-center justify-center w-80 h-64 gap-4">
            {progress.status === 'assembling' ? (
              <Package className="h-10 w-10 text-amber-400 animate-pulse" />
            ) : (
              <Loader2 className="h-10 w-10 text-white animate-spin" />
            )}
            <div className="text-white text-center">
              <p className="text-sm font-medium mb-2">
                {progress.status === 'pending' && 'Preparing...'}
                {progress.status === 'downloading' && `Downloading chunk ${progress.currentChunk}/${progress.totalChunks}`}
                {progress.status === 'assembling' && 'Assembling file...'}
                {progress.status === 'ready' && 'Loading preview...'}
              </p>
              {(progress.status === 'downloading' || progress.status === 'assembling') && (
                <div className="space-y-2">
                  <div className="w-64 h-2 bg-white/20 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        progress.status === 'assembling' ? 'bg-amber-400 animate-pulse w-full' : 'bg-white'
                      }`}
                      style={progress.status === 'downloading'
                        ? { width: `${(progress.currentChunk / progress.totalChunks) * 100}%` }
                        : undefined
                      }
                    />
                  </div>
                  <p className="text-xs text-white/70">
                    {formatProgress(progress.bytesDownloaded, parseInt(file.size, 10))}
                    {progress.speed > 0 && ` - ${formatSpeed(progress.speed)}`}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {isLoading && !progress && (
          <div className="flex items-center justify-center w-64 h-64">
            <Loader2 className="h-8 w-8 text-white animate-spin" />
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center w-64 h-64 text-white">
            <p>{error}</p>
          </div>
        )}

        {previewUrl && isImage && (
          <img
            src={previewUrl}
            alt={file.name}
            className="max-w-full max-h-[90vh] object-contain rounded-lg"
          />
        )}

        {previewUrl && isVideo && (
          <video
            src={previewUrl}
            controls
            autoPlay
            className="max-w-full max-h-[90vh] rounded-lg"
          />
        )}
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white text-sm bg-black/50 px-4 py-2 rounded-lg">
        {file.name}
      </div>
    </div>
  );
}
