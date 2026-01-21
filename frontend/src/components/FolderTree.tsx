import { useState } from 'react';
import { useCreateFolder, useDeleteFolder, FolderWithChildren } from '../hooks/useFiles';
import { Folder as FolderIcon, ChevronRight, ChevronDown, Trash2, X, Home } from 'lucide-react';
import { DroppableFolder } from './Draggable';

interface FolderTreeProps {
  folders: FolderWithChildren[];
  currentFolderId: string | null;
  onSelectFolder: (id: string | null) => void;
  showNewFolder: boolean;
  onCloseNewFolder: () => void;
  parentId: string | null;
}

interface FolderItemProps {
  folder: FolderWithChildren;
  currentFolderId: string | null;
  onSelectFolder: (id: string | null) => void;
  depth: number;
}

function FolderItem({ folder, currentFolderId, onSelectFolder, depth }: FolderItemProps) {
  const [expanded, setExpanded] = useState(false);
  const deleteFolder = useDeleteFolder();

  const hasChildren = folder.children.length > 0;
  const isSelected = folder.id === currentFolderId;

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Delete folder "${folder.name}"?`)) {
      deleteFolder.mutate(folder.id);
    }
  };

  return (
    <div>
      <DroppableFolder id={folder.id} className="rounded-lg">
        <div
          className={`group flex items-center gap-1 px-2 sm:px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${
            isSelected
              ? 'bg-blue-50 text-blue-700'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
          style={{ paddingLeft: `${8 + depth * 12}px` }}
          onClick={() => onSelectFolder(folder.id)}
        >
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(!expanded);
              }}
              className="p-0.5 hover:bg-gray-200 rounded flex-shrink-0"
            >
              {expanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>
          ) : (
            <span className="w-4 flex-shrink-0" />
          )}
          <FolderIcon className="h-4 w-4 text-blue-500 flex-shrink-0" />
          <span className="flex-1 truncate">{folder.name}</span>
          <button
            onClick={handleDelete}
            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded text-red-600 flex-shrink-0"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </DroppableFolder>

      {expanded && hasChildren && (
        <div>
          {folder.children.map((child) => (
            <FolderItem
              key={child.id}
              folder={child}
              currentFolderId={currentFolderId}
              onSelectFolder={onSelectFolder}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FolderTree({
  folders,
  currentFolderId,
  onSelectFolder,
  showNewFolder,
  onCloseNewFolder,
  parentId,
}: FolderTreeProps) {
  const [newFolderName, setNewFolderName] = useState('');
  const createFolder = useCreateFolder();

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFolderName.trim()) {
      createFolder.mutate(
        { name: newFolderName.trim(), parentId: parentId || undefined },
        {
          onSuccess: () => {
            setNewFolderName('');
            onCloseNewFolder();
          },
        }
      );
    }
  };

  return (
    <div className="mt-2 space-y-1">
      {/* Root/Home droppable */}
      <DroppableFolder id="root" className="rounded-lg">
        <button
          onClick={() => onSelectFolder(null)}
          className={`w-full flex items-center gap-2 px-2 sm:px-3 py-2 rounded-lg text-sm transition-colors ${
            currentFolderId === null
              ? 'bg-blue-50 text-blue-700'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          <Home className="h-4 w-4 flex-shrink-0" />
          <span>All Files</span>
        </button>
      </DroppableFolder>

      {showNewFolder && (
        <form onSubmit={handleCreateFolder} className="flex items-center gap-1 px-2 sm:px-3 py-2">
          <FolderIcon className="h-4 w-4 text-blue-500 flex-shrink-0" />
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Folder name"
            className="flex-1 min-w-0 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            autoFocus
          />
          <button
            type="button"
            onClick={onCloseNewFolder}
            className="p-1 hover:bg-gray-100 rounded flex-shrink-0"
          >
            <X className="h-4 w-4 text-gray-500" />
          </button>
        </form>
      )}

      {folders.map((folder) => (
        <FolderItem
          key={folder.id}
          folder={folder}
          currentFolderId={currentFolderId}
          onSelectFolder={onSelectFolder}
          depth={0}
        />
      ))}
    </div>
  );
}
