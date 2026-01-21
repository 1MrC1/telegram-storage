import axios from 'axios';
import { useAuthStore } from '../hooks/useAuth';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = useAuthStore.getState().refreshToken;

      if (refreshToken) {
        try {
          const response = await axios.post(`${API_URL}/auth/refresh`, {
            refreshToken,
          });

          const { accessToken, refreshToken: newRefreshToken } = response.data;
          useAuthStore.getState().setTokens(accessToken, newRefreshToken);

          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        } catch {
          useAuthStore.getState().logout();
        }
      }
    }

    return Promise.reject(error);
  }
);

export interface User {
  id: string;
  email: string;
  role: 'ADMIN' | 'USER';
  createdAt: string;
}

export interface UploadSettings {
  uploadMethod: 'auto' | 'simple' | 'chunked';
  chunkSize: string;
  maxFileSize: string;
}

export interface AdminUser {
  id: string;
  email: string;
  role: 'ADMIN' | 'USER';
  createdAt: string;
  fileCount: number;
  folderCount: number;
}

export interface AdminStats {
  userCount: number;
  fileCount: number;
  totalSize: string;
}

export interface FileItem {
  id: string;
  name: string;
  mimeType: string;
  size: string;
  folderId: string | null;
  isChunked?: boolean;
  createdAt: string;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
  fileCount?: number;
  childCount?: number;
}

export const authApi = {
  register: (email: string, password: string) =>
    api.post<{ user: User }>('/auth/register', { email, password }),

  login: (email: string, password: string) =>
    api.post<{ accessToken: string; refreshToken: string; user: User }>(
      '/auth/login',
      { email, password }
    ),

  me: () => api.get<{ user: User }>('/auth/me'),
};

export const filesApi = {
  list: (folderId?: string, search?: string) =>
    api.get<{ files: FileItem[] }>('/files', {
      params: { folderId, search },
    }),

  upload: (file: File, folderId?: string, onProgress?: (progress: number) => void) => {
    const formData = new FormData();
    formData.append('file', file);
    if (folderId) {
      formData.append('folderId', folderId);
    }

    return api.post<{ uploadId: string; status: string; message: string }>('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      },
    });
  },

  initChunkedUpload: (
    filename: string,
    mimeType: string,
    size: number,
    totalChunks: number,
    folderId?: string
  ) =>
    api.post<{ uploadId: string; totalChunks: number }>('/files/upload/init', {
      filename,
      mimeType,
      size,
      totalChunks,
      folderId,
    }),

  uploadChunk: (
    uploadId: string,
    chunk: Blob,
    chunkIndex: number,
    onProgress?: (progress: number) => void
  ) => {
    const formData = new FormData();
    // Important: append chunkIndex BEFORE the file for multipart parsing
    formData.append('chunkIndex', chunkIndex.toString());
    formData.append('file', chunk, `chunk_${chunkIndex}`);

    return api.post<{ chunkIndex: number; uploaded: number; total: number }>(
      `/files/upload/${uploadId}/chunk`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      }
    );
  },

  completeUpload: (uploadId: string) =>
    api.post<{ file: FileItem }>(`/files/upload/${uploadId}/complete`),

  download: (id: string) =>
    api.get(`/files/${id}/download`, { responseType: 'blob' }),

  delete: (id: string) => api.delete(`/files/${id}`),

  update: (id: string, data: { name?: string; folderId?: string | null }) =>
    api.put<{ file: FileItem }>(`/files/${id}`, data),

  subscribeToProgress: (
    uploadId: string,
    onProgress: (data: { phase: 'server' | 'telegram'; progress: number; status: string }) => void
  ) => {
    const token = useAuthStore.getState().accessToken;
    const eventSource = new EventSource(
      `${API_URL}/files/upload/${uploadId}/progress?token=${token}`
    );

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      onProgress(data);
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => eventSource.close();
  },

  // Download with progress tracking
  initDownload: (id: string) =>
    api.post<{
      downloadId: string;
      fileId: string;
      fileName: string;
      fileSize: string;
      totalChunks: number;
    }>(`/files/${id}/download/init`),

  getDownloadBuffer: (downloadId: string) =>
    api.get(`/files/download/${downloadId}/buffer`, { responseType: 'blob' }),

  subscribeToDownloadProgress: (
    downloadId: string,
    onProgress: (data: {
      downloadId: string;
      fileId: string;
      fileName: string;
      fileSize: string;
      phase: 'downloading' | 'assembling';
      currentChunk: number;
      totalChunks: number;
      bytesDownloaded: number;
      status: 'pending' | 'downloading' | 'assembling' | 'ready' | 'error';
      error?: string;
    }) => void
  ) => {
    const token = useAuthStore.getState().accessToken;
    const eventSource = new EventSource(
      `${API_URL}/files/download/${downloadId}/progress?token=${token}`
    );

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      onProgress(data);
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => eventSource.close();
  },
};

export const foldersApi = {
  list: () => api.get<{ folders: Folder[] }>('/folders'),

  get: (id: string) =>
    api.get<{ folder: Folder; children: Folder[]; files: FileItem[] }>(
      `/folders/${id}`
    ),

  create: (name: string, parentId?: string) =>
    api.post<{ folder: Folder }>('/folders', { name, parentId }),

  update: (id: string, data: { name?: string; parentId?: string | null }) =>
    api.put<{ folder: Folder }>(`/folders/${id}`, data),

  delete: (id: string) => api.delete(`/folders/${id}`),
};

export const adminApi = {
  getSettings: () => api.get<{ settings: UploadSettings }>('/admin/settings'),

  updateSettings: (data: Partial<{ uploadMethod: string; chunkSize: number; maxFileSize: number }>) =>
    api.put<{ settings: UploadSettings }>('/admin/settings', data),

  getUsers: () => api.get<{ users: AdminUser[] }>('/admin/users'),

  updateUserRole: (userId: string, role: 'ADMIN' | 'USER') =>
    api.put<{ user: User }>(`/admin/users/${userId}/role`, { role }),

  deleteUser: (userId: string) => api.delete(`/admin/users/${userId}`),

  getStats: () => api.get<{ stats: AdminStats }>('/admin/stats'),
};

// Public settings for upload (needs auth but not admin)
export const settingsApi = {
  getUploadSettings: () => api.get<UploadSettings>('/files/upload-settings'),
};
