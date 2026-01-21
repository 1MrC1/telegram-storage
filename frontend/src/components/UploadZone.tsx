import { useCallback, ReactNode } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload } from 'lucide-react';

interface UploadZoneProps {
  onDrop: (files: File[]) => void;
  children: ReactNode;
}

export default function UploadZone({ onDrop, children }: UploadZoneProps) {
  const handleDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        onDrop(acceptedFiles);
      }
    },
    [onDrop]
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: handleDrop,
    noClick: true,
    noKeyboard: true,
  });

  return (
    <div {...getRootProps()} className="relative min-h-full">
      <input {...getInputProps()} />

      {isDragActive && (
        <div className="absolute inset-0 bg-blue-50/90 border-2 border-dashed border-blue-400 rounded-lg z-10 flex items-center justify-center">
          <div className="text-center">
            <Upload className="h-12 w-12 text-blue-500 mx-auto mb-2" />
            <p className="text-lg font-medium text-blue-700">Drop files here</p>
            <p className="text-sm text-blue-600">Files will be uploaded to the current folder</p>
          </div>
        </div>
      )}

      <div className="mb-4">
        <button onClick={open} className="btn btn-primary flex items-center gap-2">
          <Upload className="h-4 w-4" />
          Upload Files
        </button>
      </div>

      {children}
    </div>
  );
}
