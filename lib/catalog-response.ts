// Limit decoded bytes, not just the optional (possibly compressed) Content-Length.
export const MAX_CATALOG_RESPONSE_BYTES = 2 * 1024 * 1024;

export class CatalogResponseTooLarge extends Error {}

export async function readCatalogResponseBody(response: Response, signal: AbortSignal): Promise<ArrayBuffer | null> {
  signal.throwIfAborted();
  if (!response.body) return null;
  const reader = response.body.getReader();
  let bytes = new Uint8Array(0);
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
      if (value.byteLength === 0) continue;
      const required = size + value.byteLength;
      if (required > bytes.byteLength) {
        const next = new Uint8Array(Math.min(MAX_CATALOG_RESPONSE_BYTES, Math.max(required, 16 * 1024, bytes.byteLength * 2)));
        next.set(bytes);
        bytes = next;
      }
      bytes.set(value, size);
      size = required;
    }
    completed = true;
    return bytes.slice(0, size).buffer;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (!completed) cancel();
    reader.releaseLock();
  }
}
