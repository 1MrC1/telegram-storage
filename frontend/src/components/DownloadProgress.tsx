import { useState } from 'react';
import { DownloadProgress as DownloadProgressType } from '../hooks/useDownload';
import { CheckCircle, AlertCircle, Loader2, Download, Package, ChevronDown, ChevronUp, X } from 'lucide-react';

interface DownloadProgressProps {
  downloads: DownloadProgressType[];
  onClear: () => void;
  onCancel: (downloadId: string) => void;
  isDownloading: boolean;
}

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '—';
  if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`;
  if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  if (bytesPerSecond < 1024 * 1024 * 1024) return `${(bytesPerSecond / 1024 / 1024).toFixed(1)} MB/s`;
  return `${(bytesPerSecond / 1024 / 1024 / 1024).toFixed(2)} GB/s`;
}

function formatProgress(downloaded: number, total: number): string {
  // Use the same unit for both values based on total size
  if (total < 1024) {
    return `${downloaded}/${total} B`;
  }
  if (total < 1024 * 1024) {
    return `${(downloaded / 1024).toFixed(1)}/${(total / 1024).toFixed(1)} KB`;
  }
  if (total < 1024 * 1024 * 1024) {
    return `${(downloaded / 1024 / 1024).toFixed(1)}/${(total / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${(downloaded / 1024 / 1024 / 1024).toFixed(2)}/${(total / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export default function DownloadProgress({ downloads, onClear, onCancel, isDownloading }: DownloadProgressProps) {
  const [minimized, setMinimized] = useState(false);
  const hasCompleted = downloads.some((d) => d.status === 'completed' || d.status === 'error');
  const activeDownloads = downloads.filter(
    (d) => d.status === 'pending' || d.status === 'downloading' || d.status === 'assembling' || d.status === 'ready'
  );

  if (downloads.length === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 sm:bottom-4 sm:left-4 w-full sm:w-96 bg-white sm:rounded-lg shadow-xl border-t sm:border border-gray-200 z-50">
      {/* Header - always visible */}
      <div
        className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 border-b border-gray-200 cursor-pointer"
        onClick={() => setMinimized(!minimized)}
      >
        <div className="flex items-center gap-2">
          {isDownloading && (
            <Download className="h-4 w-4 text-green-500 animate-pulse flex-shrink-0" />
          )}
          <h3 className="font-medium text-sm">
            {isDownloading
              ? `Downloading ${activeDownloads.length} file${activeDownloads.length > 1 ? 's' : ''}...`
              : 'Downloads'}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {hasCompleted && !minimized && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1 hover:bg-gray-100 rounded"
            >
              Clear
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMinimized(!minimized);
            }}
            className="p-1 hover:bg-gray-100 rounded"
          >
            {minimized ? (
              <ChevronUp className="h-4 w-4 text-gray-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-gray-500" />
            )}
          </button>
        </div>
      </div>

      {/* Download list - collapsible */}
      {!minimized && (
        <div className="max-h-60 sm:max-h-80 overflow-y-auto">
          {downloads.map((download) => (
            <div key={download.downloadId} className="px-3 sm:px-4 py-3 border-b border-gray-100 last:border-0">
              <div className="flex items-center gap-2 mb-2">
                {(download.status === 'pending' || download.status === 'downloading') && (
                  <Loader2 className="h-4 w-4 text-green-500 animate-spin flex-shrink-0" />
                )}
                {download.status === 'assembling' && (
                  <Package className="h-4 w-4 text-amber-500 animate-pulse flex-shrink-0" />
                )}
                {download.status === 'ready' && (
                  <Loader2 className="h-4 w-4 text-blue-500 animate-spin flex-shrink-0" />
                )}
                {download.status === 'completed' && (
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                )}
                {download.status === 'error' && (
                  <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                )}
                <span className="text-sm text-gray-900 truncate flex-1" title={download.fileName}>
                  {download.fileName}
                </span>
                {(download.status === 'pending' || download.status === 'downloading' || download.status === 'assembling') && (
                  <button
                    onClick={() => onCancel(download.downloadId)}
                    className="p-1 hover:bg-gray-100 rounded"
                    title="Cancel download"
                  >
                    <X className="h-3 w-3 text-gray-400" />
                  </button>
                )}
              </div>

              {(download.status === 'pending' || download.status === 'downloading' || download.status === 'assembling' || download.status === 'ready') && (
                <div className="space-y-2">
                  {/* Chunk progress */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1">
                        <Download className="h-3 w-3 text-gray-500" />
                        <span className="text-xs text-gray-600">
                          {download.status === 'assembling' ? 'Assembling...' :
                           download.status === 'ready' ? 'Saving...' :
                           `Chunk ${download.currentChunk}/${download.totalChunks}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-green-600 tabular-nums font-medium">
                          {formatSpeed(download.speed)}
                        </span>
                        <span className="text-xs text-gray-500 tabular-nums">
                          {formatProgress(download.bytesDownloaded, download.fileSize)}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          download.status === 'assembling' ? 'bg-amber-500' :
                          download.status === 'ready' ? 'bg-blue-500' :
                          'bg-green-500'
                        }`}
                        style={{
                          width: download.status === 'assembling' || download.status === 'ready'
                            ? '100%'
                            : `${(download.currentChunk / download.totalChunks) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {download.status === 'completed' && (
                <div className="text-xs text-green-600">Download complete</div>
              )}

              {download.status === 'error' && download.error && (
                <p className="text-xs text-red-500 mt-1">{download.error}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
