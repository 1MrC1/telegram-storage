import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../api/client';
import { useAuthStore } from '../hooks/useAuth';
import { Navigate, Link } from 'react-router-dom';
import {
  Settings,
  Users,
  BarChart3,
  HardDrive,
  FileText,
  Trash2,
  Shield,
  User,
  ArrowLeft,
} from 'lucide-react';

function formatBytes(bytes: string | number): string {
  const b = typeof bytes === 'string' ? parseInt(bytes, 10) : bytes;
  if (b === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(b) / Math.log(k));
  return parseFloat((b / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default function Admin() {
  const user = useAuthStore((state) => state.user);
  const [activeTab, setActiveTab] = useState<'settings' | 'users' | 'stats'>('settings');

  // Redirect if not admin
  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 sm:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
              <Shield className="h-6 w-6 sm:h-8 sm:w-8 text-purple-600 flex-shrink-0" />
              <h1 className="text-lg sm:text-2xl font-bold text-gray-900">Admin Panel</h1>
            </div>
            <Link
              to="/"
              className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back to Dashboard</span>
              <span className="sm:hidden">Back</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-8">
        {/* Tabs */}
        <div className="flex gap-1 sm:gap-2 mb-6 sm:mb-8 overflow-x-auto pb-2">
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap text-sm sm:text-base ${
              activeTab === 'settings'
                ? 'bg-purple-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Settings className="h-4 w-4" />
            Settings
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap text-sm sm:text-base ${
              activeTab === 'users'
                ? 'bg-purple-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Users className="h-4 w-4" />
            Users
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap text-sm sm:text-base ${
              activeTab === 'stats'
                ? 'bg-purple-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Statistics</span>
            <span className="sm:hidden">Stats</span>
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'settings' && <SettingsPanel />}
        {activeTab === 'users' && <UsersPanel />}
        {activeTab === 'stats' && <StatsPanel />}
      </div>
    </div>
  );
}

function SettingsPanel() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminApi.getSettings(),
  });

  const [formData, setFormData] = useState<{
    uploadMethod: string;
    chunkSize: string;
    maxFileSize: string;
  } | null>(null);

  const mutation = useMutation({
    mutationFn: (data: Partial<{ uploadMethod: string; chunkSize: number; maxFileSize: number }>) =>
      adminApi.updateSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
  });

  const settings = data?.data.settings;

  // Initialize form when data loads
  if (settings && !formData) {
    setFormData({
      uploadMethod: settings.uploadMethod,
      chunkSize: (parseInt(settings.chunkSize) / (1024 * 1024 * 1024)).toFixed(2),
      maxFileSize: (parseInt(settings.maxFileSize) / (1024 * 1024 * 1024)).toFixed(2),
    });
  }

  const handleSave = () => {
    if (!formData) return;

    mutation.mutate({
      uploadMethod: formData.uploadMethod,
      chunkSize: Math.round(parseFloat(formData.chunkSize) * 1024 * 1024 * 1024),
      maxFileSize: Math.round(parseFloat(formData.maxFileSize) * 1024 * 1024 * 1024),
    });
  };

  if (isLoading || !formData) {
    return <div className="text-center py-8 text-gray-500">Loading settings...</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4 sm:mb-6">Upload Settings</h2>

      <div className="space-y-4 sm:space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Upload Method
          </label>
          <select
            value={formData.uploadMethod}
            onChange={(e) => setFormData({ ...formData, uploadMethod: e.target.value })}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm sm:text-base"
          >
            <option value="auto">Auto (Smart Detection)</option>
            <option value="simple">Simple (Single File Upload)</option>
            <option value="chunked">Chunked (Split into Parts)</option>
          </select>
          <p className="mt-1.5 text-xs sm:text-sm text-gray-500">
            Auto: Uses simple upload for small files, chunked for large files.
            <br />
            Simple: Always uploads as a single file (max 2GB per file).
            <br />
            Chunked: Always splits files into chunks.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Chunk Size (GB)
          </label>
          <input
            type="number"
            step="0.1"
            min="0.1"
            max="2"
            value={formData.chunkSize}
            onChange={(e) => setFormData({ ...formData, chunkSize: e.target.value })}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm sm:text-base"
          />
          <p className="mt-1.5 text-xs sm:text-sm text-gray-500">
            Size of each chunk when using chunked upload. MTProto supports up to 2GB.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Max File Size (GB)
          </label>
          <input
            type="number"
            step="0.5"
            min="0.5"
            value={formData.maxFileSize}
            onChange={(e) => setFormData({ ...formData, maxFileSize: e.target.value })}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm sm:text-base"
          />
          <p className="mt-1.5 text-xs sm:text-sm text-gray-500">
            Maximum allowed file size for uploads.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={mutation.isPending}
          className="w-full sm:w-auto px-6 py-2.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 font-medium"
        >
          {mutation.isPending ? 'Saving...' : 'Save Settings'}
        </button>

        {mutation.isSuccess && (
          <p className="text-sm text-green-600">Settings saved successfully!</p>
        )}
      </div>
    </div>
  );
}

function UsersPanel() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => adminApi.getUsers(),
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: 'ADMIN' | 'USER' }) =>
      adminApi.updateUserRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) => adminApi.deleteUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  if (isLoading) {
    return <div className="text-center py-8 text-gray-500">Loading users...</div>;
  }

  const users = data?.data.users || [];

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">User Management</h2>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                User
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Role
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Files
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Folders
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Joined
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {users.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    {user.role === 'ADMIN' ? (
                      <Shield className="h-4 w-4 text-purple-600" />
                    ) : (
                      <User className="h-4 w-4 text-gray-400" />
                    )}
                    <span className="text-sm text-gray-900">{user.email}</span>
                    {user.id === currentUser?.id && (
                      <span className="text-xs text-gray-500">(you)</span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <select
                    value={user.role}
                    onChange={(e) =>
                      roleMutation.mutate({
                        userId: user.id,
                        role: e.target.value as 'ADMIN' | 'USER',
                      })
                    }
                    disabled={user.id === currentUser?.id}
                    className="text-sm border border-gray-300 rounded px-2 py-1 disabled:opacity-50"
                  >
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </td>
                <td className="px-6 py-4 text-sm text-gray-500">{user.fileCount}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{user.folderCount}</td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {new Date(user.createdAt).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 text-right">
                  {user.id !== currentUser?.id && (
                    <button
                      onClick={() => {
                        if (confirm(`Delete user ${user.email}? This will delete all their files.`)) {
                          deleteMutation.mutate(user.id);
                        }
                      }}
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <div className="md:hidden divide-y divide-gray-200">
        {users.map((user) => (
          <div key={user.id} className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {user.role === 'ADMIN' ? (
                  <Shield className="h-4 w-4 text-purple-600 flex-shrink-0" />
                ) : (
                  <User className="h-4 w-4 text-gray-400 flex-shrink-0" />
                )}
                <span className="text-sm font-medium text-gray-900 truncate">
                  {user.email}
                </span>
                {user.id === currentUser?.id && (
                  <span className="text-xs text-gray-500 flex-shrink-0">(you)</span>
                )}
              </div>
              {user.id !== currentUser?.id && (
                <button
                  onClick={() => {
                    if (confirm(`Delete user ${user.email}? This will delete all their files.`)) {
                      deleteMutation.mutate(user.id);
                    }
                  }}
                  className="text-red-600 hover:text-red-800 p-2"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-4">
              <select
                value={user.role}
                onChange={(e) =>
                  roleMutation.mutate({
                    userId: user.id,
                    role: e.target.value as 'ADMIN' | 'USER',
                  })
                }
                disabled={user.id === currentUser?.id}
                className="text-sm border border-gray-300 rounded px-2 py-1.5 disabled:opacity-50"
              >
                <option value="USER">User</option>
                <option value="ADMIN">Admin</option>
              </select>

              <div className="flex gap-4 text-xs text-gray-500">
                <span>{user.fileCount} files</span>
                <span>{user.folderCount} folders</span>
              </div>
            </div>

            <div className="text-xs text-gray-500">
              Joined {new Date(user.createdAt).toLocaleDateString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatsPanel() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => adminApi.getStats(),
  });

  if (isLoading) {
    return <div className="text-center py-8 text-gray-500">Loading statistics...</div>;
  }

  const stats = data?.data.stats;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
      <div className="bg-white rounded-lg shadow p-4 sm:p-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="p-2.5 sm:p-3 bg-blue-100 rounded-lg flex-shrink-0">
            <Users className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-gray-500">Total Users</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">{stats?.userCount || 0}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-4 sm:p-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="p-2.5 sm:p-3 bg-green-100 rounded-lg flex-shrink-0">
            <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-green-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-gray-500">Total Files</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">{stats?.fileCount || 0}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-4 sm:p-6 sm:col-span-2 lg:col-span-1">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="p-2.5 sm:p-3 bg-purple-100 rounded-lg flex-shrink-0">
            <HardDrive className="h-5 w-5 sm:h-6 sm:w-6 text-purple-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm text-gray-500">Total Storage</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">
              {formatBytes(stats?.totalSize || '0')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
