/** A document held in memory as base64. Used for every open document. */
export interface DocFile {
  name: string;
  base64: string;
}

export function bytesToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

/** Offers the bytes to the browser as a file download. */
export function downloadBytes(bytes: Uint8Array, name: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function baseName(name: string): string {
  return name.replace(/\.[^/.]+$/, '');
}

export async function fileToDocFile(file: File): Promise<DocFile> {
  return { name: file.name, base64: bytesToBase64(await file.arrayBuffer()) };
}

export async function fetchToDocFile(url: string, name: string): Promise<DocFile> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
  return { name, base64: bytesToBase64(await response.arrayBuffer()) };
}
