'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import DragGrip from '@/components/DragGrip';

/**
 * A photo tile that can be dragged to a new place in the grid by the handle in its top-left corner.
 * The tile's contents (photo, buttons) are passed as children.
 */
export default function SortablePhoto({
  id,
  position,
  sortable = true,
  children,
}: {
  id: string;
  /** Its place in the grid, starting at 1 */
  position: number;
  sortable?: boolean;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className={`relative bg-gray-800 rounded-lg overflow-hidden transition-shadow ${
        isDragging ? 'shadow-2xl ring-2 ring-gold opacity-90' : 'shadow-lg hover:shadow-gold/20'
      }`}
    >
      {children}
      <div className="absolute top-2 left-2">
        {sortable ? (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Drag to change the order of this photo (now number ${position})`}
            className={`touch-none inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-black/70 text-xs font-semibold text-white hover:bg-black/90 hover:text-gold ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <DragGrip />
            {position}
          </button>
        ) : (
          <span className="inline-block px-2.5 py-1.5 rounded bg-black/70 text-xs font-semibold text-white">{position}</span>
        )}
      </div>
    </div>
  );
}
