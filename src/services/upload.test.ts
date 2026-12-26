import { describe, expect, it } from 'vitest';
import {
  getUploadWorkerUrl,
  UploadAuthError,
  uploadImagesViaWorker,
  uploadImageViaWorker,
} from './upload';

describe('upload service', () => {
  it('normalizes trailing slashes from VITE_UPLOAD_WORKER_URL', () => {
    expect(
      getUploadWorkerUrl({
        VITE_UPLOAD_WORKER_URL: 'https://upload.example.workers.dev///',
      }),
    ).toBe('https://upload.example.workers.dev');
  });

  it('throws UploadAuthError on 401 responses', async () => {
    const file = new File(['abc'], 'photo.jpg', { type: 'image/jpeg' });
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ error: 'Invalid passcode' }), {
        status: 401,
      });

    await expect(
      uploadImageViaWorker(file, {
        workerUrl: 'https://upload.example.workers.dev',
        fetchImpl: mockFetch,
      }),
    ).rejects.toBeInstanceOf(UploadAuthError);
  });

  it('uploads multiple files sequentially with Bearer auth and progress callbacks', async () => {
    const files = [
      new File(['a'], 'one.jpg', { type: 'image/jpeg' }),
      new File(['bb'], 'two.png', { type: 'image/png' }),
    ];
    const progressEvents: Array<{ completed: number; total: number }> = [];
    const authHeaders: string[] = [];

    const mockFetch: typeof fetch = async (_input, init) => {
      const headers = init?.headers as Record<string, string>;
      authHeaders.push(headers.Authorization);
      const body = init?.body as FormData;
      const uploadedFile = body.get('file') as File;
      return new Response(
        JSON.stringify({
          ok: true,
          key: `123-${uploadedFile.name}`,
          size: uploadedFile.size,
          contentType: uploadedFile.type,
        }),
        { status: 201 },
      );
    };

    const results = await uploadImagesViaWorker(files, {
      workerUrl: 'https://upload.example.workers.dev',
      passcode: 'secret-pass',
      fetchImpl: mockFetch,
      onProgress: ({ completed, total }) =>
        progressEvents.push({ completed, total }),
    });

    expect(authHeaders).toEqual(['Bearer secret-pass', 'Bearer secret-pass']);
    expect(results.map((r) => r.key)).toEqual(['123-one.jpg', '123-two.png']);
    expect(progressEvents).toEqual([
      { completed: 0, total: 2 },
      { completed: 1, total: 2 },
      { completed: 1, total: 2 },
      { completed: 2, total: 2 },
    ]);
  });
});
