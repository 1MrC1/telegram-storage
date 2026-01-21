import { useState } from 'react';
import { FileItem, Folder } from '../api/client';
import { useDeleteFile, useUpdateFile, useFolders } from '../hooks/useFiles';
import {
  File,
  Image,
  Video,
  Music,
  FileText,
  Archive,
  MoreVertical,
  Download,
  Trash2,
  Edit2,
  FolderInput,
  X,
  GripVertical,
} from 'lucide-react';
import { DraggableFile } from './Draggable';

interface FileCardProps {
  file: FileItem;
  viewMode: 'grid' | 'list';
  onPreview: (file: FileItem) => void;
  onDownload: (file: FileItem) => void;
  currentFolderId: string | null;
  enableDrag?: boolean;
}

function formatFileSize(bytes: string): string {
  const size = parseInt(bytes, 10);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString();
}

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return Image;
  if (mimeType.startsWith('video/')) return Video;
  if (mimeType.startsWith('audio/')) return Music;
  if (mimeType.startsWith('text/') || mimeType.includes('document')) return FileText;
  if (mimeType.includes('zip') || mimeType.includes('archive') || mimeType.includes('compressed'))
    return Archive;
  return File;
}

function getFileColor(mimeType: string): string {
  if (mimeType.startsWith('image/')) return 'text-green-500';
  if (mimeType.startsWith('video/')) return 'text-purple-500';
  if (mimeType.startsWith('audio/')) return 'text-pink-500';
  if (mimeType.startsWith('text/') || mimeType.includes('document')) return 'text-blue-500';
  if (mimeType.includes('zip') || mimeType.includes('archive')) return 'text-yellow-600';
  return 'text-gray-500';
}

function FileCardContent({ file, viewMode, onPreview, onDownload, currentFolderId, enableDrag = true }: FileCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(file.name);
  const [showMoveModal, setShowMoveModal] = useState(false);

  const deleteFile = useDeleteFile();
  const updateFile = useUpdateFile();
  const { data: folders } = useFolders();

  const Icon = getFileIcon(file.mimeType);
  const iconColor = getFileColor(file.mimeType);

  const handleDownload = () => {
    setShowMenu(false);
    onDownload(file);
  };

  const handleDelete = () => {
    setShowMenu(false);
    if (confirm(`Delete "${file.name}"?`)) {
      deleteFile.mutate(file.id);
    }
  };

  const handleRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim() && newName !== file.name) {
      updateFile.mutate({ id: file.id, data: { name: newName.trim() } });
    }
    setIsRenaming(false);
  };

  const handleMove = (folderId: string | null) => {
    updateFile.mutate({ id: file.id, data: { folderId } });
    setShowMoveModal(false);
  };

  const isPreviewable = file.mimeType.startsWith('image/') || file.mimeType.startsWith('video/');

  if (viewMode === 'grid') {
    return (
      <div className="card p-3 sm:p-4 hover:shadow-md transition-shadow relative group">
        {/* Drag handle */}
        {enableDrag && (
          <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing touch-none">
            <GripVertical className="h-4 w-4 text-gray-400" />
          </div>
        )}

        <div
          className="cursor-pointer"
          onClick={() => isPreviewable && onPreview(file)}
        >
          <div className="flex justify-center mb-2 sm:mb-3">
            <Icon className={`h-10 w-10 sm:h-12 sm:w-12 ${iconColor}`} />
          </div>

          {isRenaming ? (
            <form onSubmit={handleRename} className="mb-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-2 py-1 text-sm border rounded"
                autoFocus
                onBlur={() => setIsRenaming(false)}
                onClick={(e) => e.stopPropagation()}
              />
            </form>
          ) : (
            <p className="text-xs sm:text-sm font-medium text-gray-900 truncate text-center" title={file.name}>
              {file.name}
            </p>
          )}

          <p className="text-xs text-gray-500 text-center mt-1">
            {formatFileSize(file.size)}
          </p>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(!showMenu);
          }}
          className="absolute top-2 right-2 p-1.5 rounded opacity-100 sm:opacity-0 group-hover:opacity-100 hover:bg-gray-100 touch-manipulation"
        >
          <MoreVertical className="h-4 w-4 text-gray-500" />
        </button>

        {showMenu && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setShowMenu(false)}
            />
            <div className="absolute top-8 right-2 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20 min-w-[140px]">
              <button
                onClick={handleDownload}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 active:bg-gray-200"
              >
                <Download className="h-4 w-4" /> Download
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  setIsRenaming(true);
                  setNewName(file.name);
                }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 active:bg-gray-200"
              >
                <Edit2 className="h-4 w-4" /> Rename
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  setShowMoveModal(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 active:bg-gray-200"
              >
                <FolderInput className="h-4 w-4" /> Move
              </button>
              <button
                onClick={handleDelete}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 active:bg-red-100"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </div>
          </>
        )}

        {showMoveModal && (
          <MoveModal
            folders={folders || []}
            currentFolderId={currentFolderId}
            onMove={handleMove}
            onClose={() => setShowMoveModal(false)}
          />
        )}
      </div>
    );
  }

  // List view - mobile optimized
  return (
    <div className="flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-3 hover:bg-gray-50 group">
      {/* Drag handle - desktop */}
      {enableDrag && (
        <div className="hidden sm:block opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
          <GripVertical className="h-4 w-4 text-gray-400" />
        </div>
      )}

      {/* File info */}
      <div
        className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3 cursor-pointer"
        onClick={() => isPreviewable && onPreview(file)}
      >
        <Icon className={`h-5 w-5 ${iconColor} flex-shrink-0`} />

        <div className="flex-1 min-w-0">
          {isRenaming ? (
            <form onSubmit={handleRename}>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-2 py-1 text-sm border rounded"
                autoFocus
                onBlur={() => setIsRenaming(false)}
                onClick={(e) => e.stopPropagation()}
              />
            </form>
          ) : (
            <p className="text-sm text-gray-900 truncate" title={file.name}>
              {file.name}
            </p>
          )}

          {/* Mobile: show size and date inline */}
          <div className="sm:hidden flex items-center gap-2 text-xs text-gray-500 mt-0.5">
            <span>{formatFileSize(file.size)}</span>
            <span>-</span>
            <span>{formatDate(file.createdAt)}</span>
          </div>
        </div>
      </div>

      {/* Desktop columns */}
      <div className="hidden sm:block w-20 text-sm text-gray-500">
        {formatFileSize(file.size)}
      </div>
      <div className="hidden md:block w-32 text-sm text-gray-500 truncate">
        {file.mimeType}
      </div>
      <div className="hidden sm:block w-24 text-sm text-gray-500">
        {formatDate(file.createdAt)}
      </div>

      {/* Menu button */}
      <div className="relative">
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="p-2 rounded hover:bg-gray-100 active:bg-gray-200"
        >
          <MoreVertical className="h-4 w-4 text-gray-500" />
        </button>

        {showMenu && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setShowMenu(false)}
            />
            <div className="absolute top-8 right-0 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20 min-w-[140px]">
              <button
                onClick={handleDownload}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 active:bg-gray-200"
              >
                <Download className="h-4 w-4" /> Download
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  setIsRenaming(true);
                  setNewName(file.name);
                }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 active:bg-gray-200"
              >
                <Edit2 className="h-4 w-4" /> Rename
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  setShowMoveModal(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-100 active:bg-gray-200"
              >
                <FolderInput className="h-4 w-4" /> Move
              </button>
              <button
                onClick={handleDelete}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 active:bg-red-100"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </div>
          </>
        )}
      </div>

      {showMoveModal && (
        <MoveModal
          folders={folders || []}
          currentFolderId={currentFolderId}
          onMove={handleMove}
          onClose={() => setShowMoveModal(false)}
        />
      )}
    </div>
  );
}

export default function FileCard(props: FileCardProps) {
  if (props.enableDrag !== false) {
    return (
      <DraggableFile id={props.file.id}>
        <FileCardContent {...props} />
      </DraggableFile>
    );
  }
  return <FileCardContent {...props} />;
}

function MoveModal({
  folders,
  currentFolderId,
  onMove,
  onClose,
}: {
  folders: Folder[];
  currentFolderId: string | null;
  onMove: (folderId: string | null) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-sm max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h3 className="font-medium">Move to folder</h3>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <button
            onClick={() => onMove(null)}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
              currentFolderId === null ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-100 active:bg-gray-200'
            }`}
          >
            Root (All Files)
          </button>
          {folders.map((folder) => (
            <button
              key={folder.id}
              onClick={() => onMove(folder.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
                folder.id === currentFolderId ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-100 active:bg-gray-200'
              }`}
            >
              {folder.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
