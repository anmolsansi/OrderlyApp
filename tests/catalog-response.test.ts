import { describe, expect, it, vi } from 'vitest';
import { CatalogResponseTooLarge, MAX_CATALOG_RESPONSE_BYTES, readCatalogResponseBody } from '../lib/catalog-response';

describe('bounded catalog response reader', () => {
  const signal = () => new AbortController().signal;

  it('reads complete multiple chunks in order', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2]));
        controller.enqueue(new Uint8Array([3]));
        controller.close();
      },
    });
    const body = await readCatalogResponseBody(new Response(stream), signal());
    expect(new Uint8Array(body!)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('cancels a stalled body and releases the lock when aborted', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({ cancel });
    const controller = new AbortController();
    const pending = readCatalogResponseBody(new Response(stream), controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(stream.locked).toBe(false);
  });

  it('rejects bytes above the cap despite misleading Content-Length', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_CATALOG_RESPONSE_BYTES));
        controller.enqueue(new Uint8Array(1));
      },
      cancel,
    });
    await expect(readCatalogResponseBody(new Response(stream, { headers: { 'content-length': '1' } }), signal())).rejects.toBeInstanceOf(CatalogResponseTooLarge);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('accepts exactly the byte cap', async () => {
    const bytes = await readCatalogResponseBody(new Response(new Uint8Array(MAX_CATALOG_RESPONSE_BYTES)), signal());
    expect(bytes?.byteLength).toBe(MAX_CATALOG_RESPONSE_BYTES);
  });

  it('rejects a pre-aborted signal', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(readCatalogResponseBody(new Response('[]'), controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('preserves a null response body', async () => {
    await expect(readCatalogResponseBody(new Response(null), signal())).resolves.toBeNull();
  });

  it('handles empty and tiny chunks without retaining an array of chunk objects', async () => {
    let index = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (index === 40_000) controller.close();
        else controller.enqueue(index++ % 2 ? new Uint8Array([42]) : new Uint8Array(0));
      },
    });
    const result = new Uint8Array((await readCatalogResponseBody(new Response(stream), signal()))!);
    expect(result.length).toBe(20_000);
    expect(result.every(value => value === 42)).toBe(true);
  });
});
