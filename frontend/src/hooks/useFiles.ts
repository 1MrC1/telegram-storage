import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { filesApi, foldersApi, FileItem, Folder } from '../api/client';

export function useFiles(folderId?: string, search?: string) {
  return useQuery({
    queryKey: ['files', folderId, search],
    queryFn: async () => {
      const response = await filesApi.list(folderId, search);
      return response.data.files;
    },
  });
}

export function useFolders() {
  return useQuery({
    queryKey: ['folders'],
    queryFn: async () => {
      const response = await foldersApi.list();
      return response.data.folders;
    },
  });
}

export function useChildFolders(parentId: string | null, folders: Folder[] | undefined) {
  if (!folders) return [];
  return folders.filter((f) => f.parentId === parentId);
}

export function getBreadcrumbs(folderId: string | null, folders: Folder[] | undefined): Folder[] {
  if (!folderId || !folders) return [];

  const breadcrumbs: Folder[] = [];
  let currentId: string | null = folderId;

  while (currentId) {
    const folder = folders.find((f) => f.id === currentId);
    if (folder) {
      breadcrumbs.unshift(folder);
      currentId = folder.parentId;
    } else {
      break;
    }
  }

  return breadcrumbs;
}

export function useFolder(id: string | null) {
  return useQuery({
    queryKey: ['folder', id],
    queryFn: async () => {
      if (!id) return null;
      const response = await foldersApi.get(id);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useDeleteFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => filesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['files'] });
    },
  });
}

export function useUpdateFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; folderId?: string | null } }) =>
      filesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['files'] });
    },
  });
}

export function useCreateFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ name, parentId }: { name: string; parentId?: string }) =>
      foldersApi.create(name, parentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });
}

export function useDeleteFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => foldersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });
}

export function useUpdateFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { name?: string; parentId?: string | null };
    }) => foldersApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
    },
  });
}

export interface FolderWithChildren extends Folder {
  children: FolderWithChildren[];
}

export function buildFolderTree(folders: Folder[]): FolderWithChildren[] {
  const folderMap = new Map<string, FolderWithChildren>();

  folders.forEach((folder) => {
    folderMap.set(folder.id, { ...folder, children: [] });
  });

  const rootFolders: FolderWithChildren[] = [];

  folders.forEach((folder) => {
    const folderWithChildren = folderMap.get(folder.id)!;
    if (folder.parentId) {
      const parent = folderMap.get(folder.parentId);
      if (parent) {
        parent.children.push(folderWithChildren);
      } else {
        rootFolders.push(folderWithChildren);
      }
    } else {
      rootFolders.push(folderWithChildren);
    }
  });

  return rootFolders;
}

export function downloadFile(file: FileItem) {
  return filesApi.download(file.id).then((response) => {
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', file.name);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  });
}
