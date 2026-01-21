import { Folder } from '../api/client';
import { Home, ChevronRight, FolderOpen } from 'lucide-react';

interface LocationBarProps {
  breadcrumbs: Folder[];
  currentFolderId: string | null;
  onNavigate: (folderId: string | null) => void;
}

export default function LocationBar({ breadcrumbs, currentFolderId, onNavigate }: LocationBarProps) {
  const currentFolder = breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : null;

  return (
    <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 sm:px-4 sm:py-3">
      {/* Path display */}
      <div className="flex items-center gap-1 text-sm overflow-x-auto scrollbar-hide">
        <button
          onClick={() => onNavigate(null)}
          className={`flex items-center gap-1.5 px-2 py-1 rounded-md whitespace-nowrap transition-colors ${
            currentFolderId === null
              ? 'bg-blue-100 text-blue-700'
              : 'text-gray-600 hover:bg-gray-100 hover:text-blue-600'
          }`}
        >
          <Home className="h-4 w-4 flex-shrink-0" />
          <span className="hidden sm:inline">Home</span>
        </button>

        {breadcrumbs.map((folder, index) => (
          <div key={folder.id} className="flex items-center">
            <ChevronRight className="h-4 w-4 text-gray-400 flex-shrink-0" />
            <button
              onClick={() => onNavigate(folder.id)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md whitespace-nowrap transition-colors ${
                index === breadcrumbs.length - 1
                  ? 'bg-blue-100 text-blue-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-blue-600'
              }`}
            >
              <FolderOpen className="h-4 w-4 flex-shrink-0" />
              <span className="max-w-[120px] sm:max-w-[200px] truncate">{folder.name}</span>
            </button>
          </div>
        ))}
      </div>

      {/* Current location info on mobile */}
      <div className="sm:hidden mt-2 pt-2 border-t border-gray-100">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>Current:</span>
          <span className="font-medium text-gray-700 truncate">
            {currentFolder ? currentFolder.name : 'Home'}
          </span>
        </div>
      </div>
    </div>
  );
}
