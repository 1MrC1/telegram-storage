import { createContext, useContext, ReactNode, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  TouchSensor,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import { FileItem, Folder } from '../api/client';
import { useUpdateFile } from '../hooks/useFiles';
import { File, Folder as FolderIcon } from 'lucide-react';

interface DragDropContextType {
  activeItem: { type: 'file' | 'folder'; item: FileItem | Folder } | null;
  overId: string | null;
}

const DragDropContext = createContext<DragDropContextType>({
  activeItem: null,
  overId: null,
});

export function useDragDrop() {
  return useContext(DragDropContext);
}

interface DragDropProviderProps {
  children: ReactNode;
  files?: FileItem[];
  folders?: Folder[];
}

export function DragDropProvider({ children, files = [], folders = [] }: DragDropProviderProps) {
  const [activeItem, setActiveItem] = useState<DragDropContextType['activeItem']>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const updateFile = useUpdateFile();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const [type, id] = (active.id as string).split(':');

    if (type === 'file') {
      const file = files.find((f) => f.id === id);
      if (file) {
        setActiveItem({ type: 'file', item: file });
      }
    } else if (type === 'folder') {
      const folder = folders.find((f) => f.id === id);
      if (folder) {
        setActiveItem({ type: 'folder', item: folder });
      }
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    setOverId(over ? (over.id as string) : null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && activeItem) {
      const [activeType, activeId] = (active.id as string).split(':');
      const [overType, overId] = (over.id as string).split(':');

      // Handle dropping a file onto a folder
      if (activeType === 'file' && overType === 'folder') {
        const targetFolderId = overId === 'root' ? null : overId;
        updateFile.mutate({ id: activeId, data: { folderId: targetFolderId } });
      }
    }

    setActiveItem(null);
    setOverId(null);
  };

  const handleDragCancel = () => {
    setActiveItem(null);
    setOverId(null);
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <DragDropContext.Provider value={{ activeItem, overId }}>
        {children}
      </DragDropContext.Provider>

      <DragOverlay>
        {activeItem && (
          <div className="bg-white rounded-lg shadow-xl border-2 border-blue-400 px-4 py-3 flex items-center gap-3 max-w-xs">
            {activeItem.type === 'file' ? (
              <File className="h-5 w-5 text-blue-500 flex-shrink-0" />
            ) : (
              <FolderIcon className="h-5 w-5 text-blue-500 flex-shrink-0" />
            )}
            <span className="text-sm font-medium truncate">
              {activeItem.item.name}
            </span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
