export interface R2Config {
  accountId: string;
  bucketId: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicUrl?: string;
  prefix?: string;
  endpoint?: string;
}

export interface R2ImageItem {
  key: string;
  url: string;
  lastModified: string;
  timestamp: number;
  size: number;
  etag?: string;
}

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  'heic',
  'heif',
  'bmp',
  'svg',
]);

const EMPTY_PAYLOAD_HASH =
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const S3_REGION = 'auto';
const S3_SERVICE = 's3';
const MAX_LIST_PAGES = 100;

const textEncoder = new TextEncoder();

export function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function encodeObjectKey(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeRfc3986(segment))
    .join('/');
}

export function isImageKey(key: string): boolean {
  if (!key || key.endsWith('/')) return false;
  const lastDot = key.lastIndexOf('.');
  if (lastDot < 0 || lastDot === key.length - 1) return false;
  const ext = key.slice(lastDot + 1).toLowerCase();
  return IMAGE_EXTENSIONS.has(ext);
}

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(input));
  return toHex(digest);
}

async function hmacSha256(
  key: Uint8Array | ArrayBuffer,
  message: string,
): Promise<ArrayBuffer> {
  const keyBytes =
    key instanceof Uint8Array ? new Uint8Array(key) : new Uint8Array(key);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.sign('HMAC', cryptoKey, textEncoder.encode(message));
}

async function getSigningKey(
  secretAccessKey: string,
  dateStamp: string,
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(
    textEncoder.encode(`AWS4${secretAccessKey}`),
    dateStamp,
  );
  const kRegion = await hmacSha256(kDate, S3_REGION);
  const kService = await hmacSha256(kRegion, S3_SERVICE);
  return hmacSha256(kService, 'aws4_request');
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function buildCanonicalQueryString(params: Array<[string, string]>): string {
  return [...params]
    .sort(([aKey, aVal], [bKey, bVal]) =>
      aKey === bKey ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : aKey < bKey ? -1 : 1,
    )
    .map(([key, value]) => `${encodeRfc3986(key)}=${encodeRfc3986(value)}`)
    .join('&');
}

export function getR2ConfigFromEnv(
  env: Record<string, string | undefined> = import.meta.env,
): R2Config {
  const accountId = (env.VITE_R2_ACCOUNT_ID ?? '').trim();
  const bucketId = (env.VITE_R2_BUCKET_ID ?? env.VITE_R2_BUCKET ?? '').trim();
  const accessKeyId = (env.VITE_R2_ACCESS_KEY_ID ?? '').trim();
  const secretAccessKey = (env.VITE_R2_SECRET_ACCESS_KEY ?? '').trim();
  const publicUrl = (env.VITE_R2_PUBLIC_URL ?? '').trim() || undefined;
  const prefix = (env.VITE_R2_PREFIX ?? '').trim() || undefined;
  const endpoint = (env.VITE_R2_ENDPOINT ?? '').trim() || undefined;

  return {
    accountId,
    bucketId,
    accessKeyId,
    secretAccessKey,
    publicUrl,
    prefix,
    endpoint,
  };
}

export function validateR2Config(config: R2Config): string[] {
  const missing: string[] = [];
  if (!config.accountId && !config.endpoint) missing.push('VITE_R2_ACCOUNT_ID');
  if (!config.bucketId) missing.push('VITE_R2_BUCKET_ID');
  if (!config.accessKeyId) missing.push('VITE_R2_ACCESS_KEY_ID');
  if (!config.secretAccessKey) missing.push('VITE_R2_SECRET_ACCESS_KEY');
  return missing;
}

function resolveEndpointUrl(config: R2Config): URL {
  const raw =
    config.endpoint || `https://${config.accountId}.r2.cloudflarestorage.com`;
  return new URL(raw.replace(/\/+$/, ''));
}

export async function signR2ListRequest(
  config: R2Config,
  continuationToken?: string,
  now: Date = new Date(),
): Promise<{ url: string; headers: Record<string, string> }> {
  const endpointUrl = resolveEndpointUrl(config);
  const basePath = endpointUrl.pathname.replace(/\/+$/, '');
  const canonicalUri = `${basePath}/${encodeRfc3986(config.bucketId)}`;

  const queryParams: Array<[string, string]> = [
    ['list-type', '2'],
    ['max-keys', '1000'],
  ];
  if (config.prefix) {
    queryParams.push(['prefix', config.prefix]);
  }
  if (continuationToken) {
    queryParams.push(['continuation-token', continuationToken]);
  }

  const canonicalQuery = buildCanonicalQueryString(queryParams);
  const { amzDate, dateStamp } = formatAmzDate(now);
  const credentialScope = `${dateStamp}/${S3_REGION}/${S3_SERVICE}/aws4_request`;
  const host = endpointUrl.host;

  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${EMPTY_PAYLOAD_HASH}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'GET',
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    EMPTY_PAYLOAD_HASH,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await getSigningKey(config.secretAccessKey, dateStamp);
  const signature = toHex(await hmacSha256(signingKey, stringToSign));
  const authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: `${endpointUrl.origin}${canonicalUri}?${canonicalQuery}`,
    headers: {
      'x-amz-content-sha256': EMPTY_PAYLOAD_HASH,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
  };
}

export async function createPresignedR2ObjectUrl(
  config: R2Config,
  key: string,
  expiresSeconds = 3600,
  now: Date = new Date(),
): Promise<string> {
  const endpointUrl = resolveEndpointUrl(config);
  const basePath = endpointUrl.pathname.replace(/\/+$/, '');
  const canonicalUri = `${basePath}/${encodeRfc3986(config.bucketId)}/${encodeObjectKey(key)}`;
  const { amzDate, dateStamp } = formatAmzDate(now);
  const credentialScope = `${dateStamp}/${S3_REGION}/${S3_SERVICE}/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${config.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expiresSeconds)],
    ['X-Amz-SignedHeaders', 'host'],
  ];
  const canonicalQuery = buildCanonicalQueryString(queryParams);
  const canonicalHeaders = `host:${endpointUrl.host}\n`;

  const canonicalRequest = [
    'GET',
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await getSigningKey(config.secretAccessKey, dateStamp);
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  return `${endpointUrl.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

export interface ParsedListBucketPage {
  objects: Array<{
    key: string;
    lastModified: string;
    timestamp: number;
    size: number;
    etag?: string;
  }>;
  isTruncated: boolean;
  nextContinuationToken?: string;
}

export function parseListObjectsXml(xmlText: string): ParsedListBucketPage {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Failed to parse Cloudflare R2 XML response.');
  }

  const errorCode = doc.querySelector('Error > Code')?.textContent?.trim();
  const errorMessage = doc.querySelector('Error > Message')?.textContent?.trim();
  if (errorCode || errorMessage) {
    throw new Error(`R2 error (${errorCode ?? 'Unknown'}): ${errorMessage ?? ''}`.trim());
  }

  const isTruncated =
    doc.querySelector('ListBucketResult > IsTruncated')?.textContent?.trim() === 'true';
  const nextContinuationToken =
    doc.querySelector('ListBucketResult > NextContinuationToken')?.textContent?.trim() ||
    undefined;

  const objects: ParsedListBucketPage['objects'] = [];
  const contents = doc.querySelectorAll('ListBucketResult > Contents');

  contents.forEach((node) => {
    const key = node.querySelector('Key')?.textContent ?? '';
    const lastModified = node.querySelector('LastModified')?.textContent?.trim() ?? '';
    const size = Number(node.querySelector('Size')?.textContent?.trim() ?? '0');
    const etag = node.querySelector('ETag')?.textContent?.trim() || undefined;

    if (!isImageKey(key) || size <= 0) return;

    const parsedTime = Date.parse(lastModified);
    objects.push({
      key,
      lastModified,
      timestamp: Number.isFinite(parsedTime) ? parsedTime : 0,
      size,
      etag,
    });
  });

  return {
    objects,
    isTruncated,
    nextContinuationToken,
  };
}

export async function fetchR2Images(
  config: R2Config = getR2ConfigFromEnv(),
  fetchImpl: typeof fetch = fetch,
): Promise<R2ImageItem[]> {
  const missing = validateR2Config(config);
  if (missing.length > 0) {
    throw new Error(
      `Missing Cloudflare R2 configuration: ${missing.join(', ')}. Configure these in your .env file.`,
    );
  }

  const collected: ParsedListBucketPage['objects'] = [];
  let continuationToken: string | undefined;

  for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
    const signed = await signR2ListRequest(config, continuationToken);
    const response = await fetchImpl(signed.url, {
      method: 'GET',
      headers: signed.headers,
    });

    const bodyText = await response.text();
    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        parseListObjectsXml(bodyText);
      } catch (err) {
        if (err instanceof Error) {
          detail = err.message;
        }
      }
      throw new Error(`Unable to list R2 bucket "${config.bucketId}": ${detail}`);
    }

    const parsed = parseListObjectsXml(bodyText);
    collected.push(...parsed.objects);

    if (!parsed.isTruncated || !parsed.nextContinuationToken) {
      break;
    }
    continuationToken = parsed.nextContinuationToken;
  }

  // Sort strictly in descending order of date created/added (LastModified)
  collected.sort((a, b) => {
    if (b.timestamp !== a.timestamp) {
      return b.timestamp - a.timestamp;
    }
    return b.key.localeCompare(a.key);
  });

  const publicBase = config.publicUrl?.replace(/\/+$/, '');
  return Promise.all(
    collected.map(async (item) => ({
      ...item,
      url: publicBase
        ? `${publicBase}/${encodeObjectKey(item.key)}`
        : await createPresignedR2ObjectUrl(config, item.key),
    })),
  );
}

let cachedImagesPromise: Promise<R2ImageItem[]> | null = null;

export function getCachedR2Images(forceRefresh = false): Promise<R2ImageItem[]> {
  if (!cachedImagesPromise || forceRefresh) {
    cachedImagesPromise = fetchR2Images().catch((error) => {
      cachedImagesPromise = null;
      throw error;
    });
  }
  return cachedImagesPromise;
}
