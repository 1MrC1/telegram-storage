import { useState } from 'react';
import { UploadProgress as UploadProgressType } from '../hooks/useUpload';
import { CheckCircle, AlertCircle, Loader2, Server, Cloud, ChevronDown, ChevronUp } from 'lucide-react';

interface UploadProgressProps {
  uploads: UploadProgressType[];
  onClear: () => void;
  isUploading: boolean;
}

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '—';
  if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`;
  if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  if (bytesPerSecond < 1024 * 1024 * 1024) return `${(bytesPerSecond / 1024 / 1024).toFixed(1)} MB/s`;
  return `${(bytesPerSecond / 1024 / 1024 / 1024).toFixed(2)} GB/s`;
}

export default function UploadProgress({ uploads, onClear, isUploading }: UploadProgressProps) {
  const [minimized, setMinimized] = useState(false);
  const hasCompleted = uploads.some((u) => u.status === 'completed' || u.status === 'error');
  const activeUploads = uploads.filter((u) => u.status === 'uploading' || u.status === 'pending');

  return (
    <div className="fixed bottom-0 right-0 sm:bottom-4 sm:right-4 w-full sm:w-96 bg-white sm:rounded-lg shadow-xl border-t sm:border border-gray-200 z-50">
      {/* Header - always visible */}
      <div
        className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 border-b border-gray-200 cursor-pointer"
        onClick={() => setMinimized(!minimized)}
      >
        <div className="flex items-center gap-2">
          {isUploading && (
            <Loader2 className="h-4 w-4 text-blue-500 animate-spin flex-shrink-0" />
          )}
          <h3 className="font-medium text-sm">
            {isUploading
              ? `Uploading ${activeUploads.length} file${activeUploads.length > 1 ? 's' : ''}...`
              : 'Uploads'}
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

      {/* Upload list - collapsible */}
      {!minimized && (
        <div className="max-h-60 sm:max-h-80 overflow-y-auto">
          {uploads.map((upload, index) => (
            <div key={index} className="px-3 sm:px-4 py-3 border-b border-gray-100 last:border-0">
              <div className="flex items-center gap-2 mb-2">
                {upload.status === 'uploading' && (
                  <Loader2 className="h-4 w-4 text-blue-500 animate-spin flex-shrink-0" />
                )}
                {upload.status === 'pending' && (
                  <Loader2 className="h-4 w-4 text-gray-400 animate-spin flex-shrink-0" />
                )}
                {upload.status === 'completed' && (
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                )}
                {upload.status === 'error' && (
                  <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                )}
                <span className="text-sm text-gray-900 truncate flex-1" title={upload.fileName}>
                  {upload.fileName}
                </span>
              </div>

              {(upload.status === 'uploading' || upload.status === 'pending') && (
                <div className="space-y-2">
                  {/* Server upload progress */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1">
                        <Server className="h-3 w-3 text-gray-500" />
                        <span className="text-xs text-gray-600">To Server</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-blue-600 tabular-nums font-medium">
                          {formatSpeed(upload.serverSpeed)}
                        </span>
                        <span className="text-xs text-gray-500 tabular-nums">{upload.serverProgress}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all duration-300"
                        style={{ width: `${upload.serverProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Telegram upload progress */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1">
                        <Cloud className="h-3 w-3 text-gray-500" />
                        <span className="text-xs text-gray-600">To Telegram</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-purple-600 tabular-nums font-medium">
                          {formatSpeed(upload.telegramSpeed)}
                        </span>
                        <span className="text-xs text-gray-500 tabular-nums">{upload.telegramProgress}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-purple-500 transition-all duration-300"
                        style={{ width: `${upload.telegramProgress}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {upload.status === 'completed' && (
                <div className="text-xs text-green-600">Upload complete</div>
              )}

              {upload.status === 'error' && upload.error && (
                <p className="text-xs text-red-500 mt-1">{upload.error}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
