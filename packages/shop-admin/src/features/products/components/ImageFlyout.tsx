import {
  Button,
  ConfirmButton,
  SidePanelActions,
  SidePanelFlyout,
  SidePanelGroup,
  TextInput,
} from '@tradk/admin-react';
import { useState } from 'react';

import type { PanelImage } from '../utils/images.js';

interface ImageFlyoutProps {
  /** Open while there's one. */
  image: PanelImage | undefined;
  onClose(): void;
  onAltChange(id: string, alt: string | null): void;
  onRemove(id: string): void;
}

/** Over the side panel: one image, larger, with what can be changed about it. */
export function ImageFlyout({
  image,
  onClose,
  onAltChange,
  onRemove,
}: ImageFlyoutProps) {
  // It's still shown while it slides out
  const [shown, setShown] = useState(image);
  const [alt, setAlt] = useState('');

  if (image && image.id !== shown?.id) {
    setShown(image);
    setAlt(image.alt ?? '');
  }

  function confirm(): void {
    const next = alt.trim() || null;

    if (image && next !== image.alt) {
      onAltChange(image.id, next);
    }

    onClose();
  }

  function remove(): void {
    onClose();
    onRemove(shown!.id);
  }

  return (
    <SidePanelFlyout
      open={image !== undefined}
      title="Image"
      onClose={onClose}
      onClosed={() => setShown(undefined)}
      footer={
        <Button intent="primary" onPress={confirm}>
          Confirm
        </Button>
      }
    >
      {shown && (
        <SidePanelGroup>
          <img
            src={shown.url}
            alt={shown.alt ?? ''}
            className="max-h-80 w-full bg-muted object-contain"
          />

          <TextInput
            label="Description"
            placeholder="e.g. Red shirt, front"
            value={alt}
            onChange={setAlt}
          />

          <SidePanelActions>
            <ConfirmButton
              question="Remove the image?"
              confirm="Remove"
              onConfirm={remove}
            >
              Remove
            </ConfirmButton>
          </SidePanelActions>
        </SidePanelGroup>
      )}
    </SidePanelFlyout>
  );
}
