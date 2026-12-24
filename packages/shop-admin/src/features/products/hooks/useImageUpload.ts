import { type UploadedFile, useAdmin } from '@tradk/admin-react';
import { useState } from 'react';

/** Stores files where the app has them, then adds those that could be stored, in their order. */
export function useImageUpload(
  onAdd: (files: UploadedFile[]) => void | Promise<void>,
) {
  const { uploadFile } = useAdmin();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function upload(files: File[]): Promise<void> {
    if (!uploadFile || files.length === 0) {
      return;
    }

    setUploading(true);
    setError(undefined);

    const results = await Promise.allSettled(files.map(uploadFile));
    const refused = results.find((result) => result.status === 'rejected');

    if (refused) {
      setError((refused.reason as Error).message);
    }

    await onAdd(
      results
        .filter((result) => result.status === 'fulfilled')
        .map(({ value }) => value),
    );

    setUploading(false);
  }

  return { upload, uploading, error, available: uploadFile !== undefined };
}
