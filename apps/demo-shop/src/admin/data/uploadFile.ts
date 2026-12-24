import type { UploadedFile } from '@tradk/admin-react';

/** Stores a file on the app's server. */
export async function uploadFile(file: File): Promise<UploadedFile> {
  const response = await fetch('/api/admin/uploads', {
    method: 'POST',
    // Headers can't have all letters
    headers: { 'x-filename': encodeURIComponent(file.name) },
    body: file,
  });

  if (!response.ok) {
    throw new Error(await messageOf(response));
  }

  return (await response.json()) as UploadedFile;
}

async function messageOf(response: Response): Promise<string> {
  const { message } = (await response.json().catch(() => ({}))) as {
    message?: string;
  };

  return message ?? "The file couldn't be stored.";
}
