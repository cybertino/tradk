/** Stores an image on the app's server. Returns its URL. */
export async function uploadFile(file: File): Promise<string> {
  const response = await fetch('/api/admin/uploads', {
    method: 'POST',
    headers: { 'content-type': file.type },
    body: file,
  });

  const { url, message } = (await response.json()) as {
    url?: string;
    message?: string;
  };

  if (!url) {
    throw new Error(message ?? "The image couldn't be stored.");
  }

  return url;
}
