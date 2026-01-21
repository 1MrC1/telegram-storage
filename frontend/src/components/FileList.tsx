import { FileItem } from '../api/client';
import FileCard from './FileCard';

interface FileListProps {
  files: FileItem[];
  viewMode: 'grid' | 'list';
  onPreview: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
  currentFolderId: string | null;
}

export default function FileList({
  files,
  viewMode,
  onPreview,
  onDownload,
  currentFolderId,
}: FileListProps) {
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-4">
        {files.map((file) => (
          <FileCard
            key={file.id}
            file={file}
            viewMode="grid"
            onPreview={onPreview}
            onDownload={onDownload}
            currentFolderId={currentFolderId}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="card divide-y divide-gray-100">
      {/* Header - hidden on mobile */}
      <div className="hidden sm:flex items-center gap-4 px-4 py-2 text-sm font-medium text-gray-500 bg-gray-50 rounded-t-lg">
        <div className="w-4" /> {/* Drag handle space */}
        <div className="flex-1">Name</div>
        <div className="w-20">Size</div>
        <div className="hidden md:block w-32">Type</div>
        <div className="w-24">Date</div>
        <div className="w-10" /> {/* Menu space */}
      </div>
      {files.map((file) => (
        <FileCard
          key={file.id}
          file={file}
          viewMode="list"
          onPreview={onPreview}
          onDownload={onDownload}
          currentFolderId={currentFolderId}
        />
      ))}
    </div>
  );
}
