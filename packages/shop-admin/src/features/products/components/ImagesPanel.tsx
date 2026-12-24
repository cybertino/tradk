import {
  ErrorMessage,
  Sortable,
  SortableItem,
  type UploadedFile,
} from '@tradk/admin-react';
import { Badge, Button, Card, cn } from '@tradk/admin-react/primitives';
import { ImagePlusIcon, PlusIcon } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';

import { useImageUpload } from '../hooks/useImageUpload.js';
import type { PanelImage } from '../utils/images.js';
import { ImageFlyout } from './ImageFlyout.js';

interface ImagesPanelProps {
  images: PanelImage[];
  /** Why the last change wasn't made. */
  error?: string;
  onAdd(files: UploadedFile[]): void | Promise<void>;
  onMove(from: number, to: number): void;
  onAltChange(id: string, alt: string | null): void;
  onRemove(id: string): void;
}

/** A product's images, next to its name: files are dropped on it or chosen, rows are dragged, and one opens in a flyout. */
export function ImagesPanel({
  images,
  error,
  onAdd,
  onMove,
  onAltChange,
  onRemove,
}: ImagesPanelProps) {
  const {
    upload,
    uploading,
    error: uploadError,
    available,
  } = useImageUpload(onAdd);
  const { over, ...dropTarget } = useFileDrop(upload);
  const [opened, setOpened] = useState<string>();

  // There's nothing to show, and no way to add one
  if (!available && images.length === 0) {
    return null;
  }

  const message = uploadError ?? error;

  return (
    <Card
      role="region"
      aria-label="Images"
      aria-busy={uploading}
      className={cn(
        'flex min-w-0 flex-col p-0',
        available && over && 'ring-2 ring-ring',
      )}
      {...(available && dropTarget)}
    >
      <div className="flex h-13 items-center justify-between border-b pr-2 pl-4">
        <h2 className="text-sm font-semibold">Images</h2>

        {available && images.length > 0 && (
          <FileButton disabled={uploading} onSelect={upload} />
        )}
      </div>

      {message && (
        <div className="p-4">
          <ErrorMessage message={message} />
        </div>
      )}

      {images.length === 0 ? (
        <EmptyPanel uploading={uploading} onSelect={upload} />
      ) : (
        <div className="divide-y">
          <Sortable count={images.length} onMove={onMove}>
            {images.map((image, i) => (
              <SortableItem
                key={image.id}
                index={i}
                label={image.alt ?? `image ${i + 1}`}
              >
                <ImageRow
                  image={image}
                  index={i}
                  onOpen={() => setOpened(image.id)}
                />
              </SortableItem>
            ))}
          </Sortable>
        </div>
      )}

      <ImageFlyout
        image={images.find(({ id }) => id === opened)}
        onClose={() => setOpened(undefined)}
        onAltChange={onAltChange}
        onRemove={onRemove}
      />
    </Card>
  );
}

interface ImageRowProps {
  image: PanelImage;
  index: number;
  onOpen(): void;
}

function ImageRow({
  image: { url, thumbnailUrl = url, alt },
  index,
  onOpen,
}: ImageRowProps) {
  return (
    <button
      type="button"
      aria-label={`Edit ${alt ?? `image ${index + 1}`}`}
      className="flex w-full cursor-pointer items-center gap-3 p-2 text-left text-sm outline-none hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
      onClick={onOpen}
    >
      <img
        src={thumbnailUrl}
        alt=""
        className="size-14 shrink-0 rounded-md border bg-muted object-cover"
      />
      <span className="grid min-w-0 flex-1 justify-items-start gap-1">
        <span
          className={cn(
            'line-clamp-2 wrap-break-word',
            !alt && 'text-muted-foreground',
          )}
        >
          {alt ?? 'No description'}
        </span>
        {index === 0 && <Badge variant="outline">Main</Badge>}
      </span>
    </button>
  );
}

interface FilePickerProps {
  onSelect(files: File[]): void;
}

function FileButton({
  disabled,
  onSelect,
}: FilePickerProps & { disabled: boolean }) {
  const { input, choose } = useFilePicker(onSelect);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={choose}
      >
        <PlusIcon />
        {disabled ? 'Adding…' : 'Add'}
      </Button>
      {input}
    </>
  );
}

function EmptyPanel({
  uploading,
  onSelect,
}: FilePickerProps & { uploading: boolean }) {
  const { input, choose } = useFilePicker(onSelect);

  return (
    <div className="grid flex-1 p-4">
      <button
        type="button"
        disabled={uploading}
        className="grid w-full cursor-pointer place-content-center justify-items-center gap-2 rounded-md border border-dashed border-input px-4 py-8 text-center text-sm outline-none hover:border-primary hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-default disabled:opacity-65"
        onClick={choose}
      >
        <ImagePlusIcon className="size-6 text-muted-foreground" />
        <span className="font-medium">
          {uploading ? 'Adding…' : 'Add images'}
        </span>
        <span className="text-xs text-muted-foreground">
          Choose files, or drop them here
        </span>
      </button>
      {input}
    </div>
  );
}

/** The browser's own file dialog, opened by another button. */
function useFilePicker(onSelect: (files: File[]) => void) {
  const element = useRef<HTMLInputElement>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    onSelect([...(event.target.files ?? [])]);

    // So the same file can be chosen again
    event.target.value = '';
  }

  return {
    choose: () => element.current?.click(),

    input: (
      <input
        ref={element}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Image files"
        onChange={handleChange}
      />
    ),
  };
}

/** For an element that files can be dropped on. Rows that are dragged in it aren't files. */
function useFileDrop(onDrop: (files: File[]) => void) {
  const [over, setOver] = useState(false);

  function handleDragOver(event: DragEvent): void {
    if (event.dataTransfer.types.includes('Files')) {
      event.preventDefault();
      setOver(true);
    }
  }

  function handleDragLeave(event: DragEvent): void {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setOver(false);
    }
  }

  function handleDrop(event: DragEvent): void {
    event.preventDefault();
    setOver(false);
    onDrop(
      [...event.dataTransfer.files].filter(({ type }) =>
        type.startsWith('image/'),
      ),
    );
  }

  return {
    over,
    onDragOver: handleDragOver,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
  };
}
