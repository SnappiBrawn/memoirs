export interface UploadResult {
  key: string;
  size: number;
  contentType: string;
}

export interface UploadProgress {
  completed: number;
  total: number;
  currentFileName: string;
}

export class UploadAuthError extends Error {
  constructor(message = 'Upload passcode is required or incorrect.') {
    super(message);
    this.name = 'UploadAuthError';
  }
}

export function getUploadWorkerUrl(
  env: Record<string, string | undefined> = import.meta.env,
): string {
  return (env.VITE_UPLOAD_WORKER_URL ?? '').trim().replace(/\/+$/, '');
}

export async function uploadImageViaWorker(
  file: File,
  options: {
    workerUrl?: string;
    passcode?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<UploadResult> {
  const workerUrl = (options.workerUrl ?? getUploadWorkerUrl()).replace(
    /\/+$/,
    '',
  );
  if (!workerUrl) {
    throw new Error(
      'Upload endpoint is not configured. Set VITE_UPLOAD_WORKER_URL in your .env file.',
    );
  }

  const formData = new FormData();
  formData.append('file', file, file.name);

  const headers: Record<string, string> = {};
  const passcode = options.passcode?.trim();
  if (passcode) {
    headers.Authorization = `Bearer ${passcode}`;
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(workerUrl, {
    method: 'POST',
    headers,
    body: formData,
  });

  let payload: { ok?: boolean; key?: string; size?: number; contentType?: string; error?: string } =
    {};
  try {
    payload = await response.json();
  } catch {
    // Non-JSON error body
  }

  if (response.status === 401) {
    throw new UploadAuthError(
      payload.error || 'Upload passcode is required or incorrect.',
    );
  }

  if (!response.ok || !payload.key) {
    throw new Error(
      payload.error || `Upload failed for "${file.name}" (HTTP ${response.status}).`,
    );
  }

  return {
    key: payload.key,
    size: payload.size ?? file.size,
    contentType: payload.contentType ?? file.type,
  };
}

export async function uploadImagesViaWorker(
  files: File[],
  options: {
    workerUrl?: string;
    passcode?: string;
    fetchImpl?: typeof fetch;
    onProgress?: (progress: UploadProgress) => void;
  } = {},
): Promise<UploadResult[]> {
  const results: UploadResult[] = [];
  const total = files.length;

  for (let index = 0; index < total; index += 1) {
    const file = files[index];
    options.onProgress?.({
      completed: index,
      total,
      currentFileName: file.name,
    });
    const uploaded = await uploadImageViaWorker(file, options);
    results.push(uploaded);
    options.onProgress?.({
      completed: index + 1,
      total,
      currentFileName: file.name,
    });
  }

  return results;
}
