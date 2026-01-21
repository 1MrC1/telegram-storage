import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useFiles, useFolders, buildFolderTree, useChildFolders, getBreadcrumbs } from '../hooks/useFiles';
import { useUpload } from '../hooks/useUpload';
import { useDownload } from '../hooks/useDownload';
import { DragDropProvider } from '../components/DragDropProvider';
import { DroppableFolder } from '../components/Draggable';
import FolderTree from '../components/FolderTree';
import FileList from '../components/FileList';
import UploadZone from '../components/UploadZone';
import UploadProgress from '../components/UploadProgress';
import DownloadProgress from '../components/DownloadProgress';
import FilePreview from '../components/FilePreview';
import LocationBar from '../components/LocationBar';
import { FileItem, Folder } from '../api/client';
import {
  HardDrive,
  LogOut,
  Search,
  FolderPlus,
  LayoutGrid,
  List,
  Folder as FolderIcon,
  Shield,
  Menu,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: files, isLoading: filesLoading } = useFiles(
    currentFolderId || undefined,
    searchQuery || undefined
  );
  const { data: folders } = useFolders();
  const { uploads, uploadFiles, isUploading, clearCompleted } = useUpload();
  const {
    downloads,
    downloadFile,
    clearCompleted: clearCompletedDownloads,
    cancelDownload,
    isDownloading,
  } = useDownload();

  const folderTree = folders ? buildFolderTree(folders) : [];
  const childFolders = useChildFolders(currentFolderId, folders);
  const breadcrumbs = getBreadcrumbs(currentFolderId, folders);

  const handleFileDrop = (acceptedFiles: File[]) => {
    uploadFiles(acceptedFiles, currentFolderId || undefined);
  };

  const handleSelectFolder = (id: string | null) => {
    setCurrentFolderId(id);
    setSidebarOpen(false); // Close sidebar on mobile after selection
  };

  return (
    <DragDropProvider files={files || []} folders={folders || []}>
      <div className="min-h-screen bg-gray-50 flex">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 flex flex-col transform transition-transform duration-200 ease-in-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          {/* Sidebar header */}
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="h-6 w-6 text-blue-600 flex-shrink-0" />
              <span className="font-semibold text-gray-900">Telegram Storage</span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 hover:bg-gray-100 rounded"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>

          {/* Folder navigation */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Folders</span>
              <button
                onClick={() => setShowNewFolder(true)}
                className="p-1.5 hover:bg-gray-100 rounded"
                title="New folder"
              >
                <FolderPlus className="h-4 w-4 text-gray-600" />
              </button>
            </div>

            <FolderTree
              folders={folderTree}
              currentFolderId={currentFolderId}
              onSelectFolder={handleSelectFolder}
              showNewFolder={showNewFolder}
              onCloseNewFolder={() => setShowNewFolder(false)}
              parentId={currentFolderId}
            />
          </div>

          {/* Sidebar footer */}
          <div className="p-3 sm:p-4 border-t border-gray-200">
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="flex items-center gap-2 px-3 py-2 mb-2 text-sm text-purple-700 bg-purple-50 rounded-lg hover:bg-purple-100"
              >
                <Shield className="h-4 w-4" />
                Admin Panel
              </Link>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 truncate flex-1 mr-2">{user?.email}</span>
              <button
                onClick={logout}
                className="p-2 hover:bg-gray-100 rounded-lg flex-shrink-0"
                title="Sign out"
              >
                <LogOut className="h-4 w-4 text-gray-600" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="bg-white border-b border-gray-200 px-3 sm:px-6 py-3 sm:py-4">
            <div className="flex items-center gap-2 sm:gap-4 mb-3">
              {/* Mobile menu button */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 -ml-1 hover:bg-gray-100 rounded-lg"
              >
                <Menu className="h-5 w-5 text-gray-600" />
              </button>

              {/* Search */}
              <div className="flex-1 max-w-md">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search files..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* View mode toggle */}
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded ${
                    viewMode === 'grid'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  title="Grid view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded ${
                    viewMode === 'list'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  title="List view"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Location bar */}
            <LocationBar
              breadcrumbs={breadcrumbs}
              currentFolderId={currentFolderId}
              onNavigate={setCurrentFolderId}
            />
          </header>

          {/* Content */}
          <div className="flex-1 p-3 sm:p-6 overflow-y-auto">
            <UploadZone onDrop={handleFileDrop}>
              {filesLoading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : (
                <>
                  {/* Child Folders */}
                  {childFolders.length > 0 && (
                    <div className="mb-6">
                      <h3 className="text-sm font-medium text-gray-700 mb-3">Folders</h3>
                      <div
                        className={
                          viewMode === 'grid'
                            ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-4'
                            : 'space-y-1'
                        }
                      >
                        {childFolders.map((folder: Folder) => (
                          <DroppableFolder key={folder.id} id={folder.id}>
                            <button
                              onClick={() => setCurrentFolderId(folder.id)}
                              className={
                                viewMode === 'grid'
                                  ? 'card p-3 sm:p-4 hover:shadow-md transition-shadow text-center w-full'
                                  : 'w-full flex items-center gap-3 px-3 sm:px-4 py-3 hover:bg-gray-50 rounded-lg'
                              }
                            >
                              <FolderIcon
                                className={
                                  viewMode === 'grid'
                                    ? 'h-10 w-10 sm:h-12 sm:w-12 text-blue-500 mx-auto mb-2'
                                    : 'h-5 w-5 text-blue-500 flex-shrink-0'
                                }
                              />
                              <span
                                className={
                                  viewMode === 'grid'
                                    ? 'text-xs sm:text-sm font-medium text-gray-900 truncate block'
                                    : 'text-sm text-gray-900 truncate'
                                }
                              >
                                {folder.name}
                              </span>
                            </button>
                          </DroppableFolder>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Files */}
                  {files && files.length > 0 ? (
                    <div>
                      {childFolders.length > 0 && (
                        <h3 className="text-sm font-medium text-gray-700 mb-3">Files</h3>
                      )}
                      <FileList
                        files={files}
                        viewMode={viewMode}
                        onPreview={setPreviewFile}
                        onDownload={downloadFile}
                        currentFolderId={currentFolderId}
                      />
                    </div>
                  ) : childFolders.length === 0 ? (
                    <div className="text-center py-12 sm:py-16 text-gray-500">
                      <HardDrive className="h-12 w-12 sm:h-16 sm:w-16 mx-auto mb-4 text-gray-300" />
                      <p className="text-base sm:text-lg font-medium">No files yet</p>
                      <p className="text-sm mt-1">
                        Drag and drop files here or click to upload
                      </p>
                    </div>
                  ) : null}
                </>
              )}
            </UploadZone>
          </div>
        </main>

        {/* Upload progress */}
        {uploads.length > 0 && (
          <UploadProgress
            uploads={uploads}
            onClear={clearCompleted}
            isUploading={isUploading}
          />
        )}

        {/* Download progress */}
        {downloads.length > 0 && (
          <DownloadProgress
            downloads={downloads}
            onClear={clearCompletedDownloads}
            onCancel={cancelDownload}
            isDownloading={isDownloading}
          />
        )}

        {/* Preview modal */}
        {previewFile && (
          <FilePreview
            file={previewFile}
            onClose={() => setPreviewFile(null)}
            onDownload={downloadFile}
          />
        )}
      </div>
    </DragDropProvider>
  );
}
