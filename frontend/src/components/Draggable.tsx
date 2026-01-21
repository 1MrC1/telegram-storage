import { useDraggable, useDroppable } from '@dnd-kit/core';
import { ReactNode } from 'react';
import { useDragDrop } from './DragDropProvider';

interface DraggableFileProps {
  id: string;
  children: ReactNode;
}

export function DraggableFile({ id, children }: DraggableFileProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `file:${id}`,
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`touch-none ${isDragging ? 'opacity-50' : ''}`}
      style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
    >
      {children}
    </div>
  );
}

interface DroppableFolderProps {
  id: string;
  children: ReactNode;
  className?: string;
}

export function DroppableFolder({ id, children, className = '' }: DroppableFolderProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `folder:${id}`,
  });
  const { activeItem } = useDragDrop();

  const showDropIndicator = isOver && activeItem?.type === 'file';

  return (
    <div
      ref={setNodeRef}
      className={`${className} ${
        showDropIndicator
          ? 'ring-2 ring-blue-400 ring-offset-2 bg-blue-50'
          : ''
      } transition-all duration-150`}
    >
      {children}
    </div>
  );
}
