// Limit decoded bytes, not just the optional (possibly compressed) Content-Length.
export const MAX_CATALOG_RESPONSE_BYTES = 2 * 1024 * 1024;

export class CatalogResponseTooLarge extends Error {}

export async function readCatalogResponseBody(response: Response, signal: AbortSignal): Promise<ArrayBuffer | null> {
  signal.throwIfAborted();
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let completed = false;
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      if (value.byteLength > MAX_CATALOG_RESPONSE_BYTES - size) throw new CatalogResponseTooLarge();
      size += value.byteLength;
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    completed = true;
    return bytes.buffer;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (!completed) cancel();
    reader.releaseLock();
  }
}
