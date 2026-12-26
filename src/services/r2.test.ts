import { describe, expect, it } from 'vitest';
import {
  createPresignedR2ObjectUrl,
  encodeObjectKey,
  fetchR2Images,
  getR2ConfigFromEnv,
  isImageKey,
  parseListObjectsXml,
  signR2ListRequest,
  validateR2Config,
  type R2Config,
} from './r2';

const baseConfig: R2Config = {
  accountId: '0123456789abcdef0123456789abcdef',
  bucketId: 'memoirs-photos',
  accessKeyId: 'test-access-key',
  secretAccessKey: 'test-secret-key',
  publicUrl: 'https://cdn.example.com/',
};

describe('R2 utilities', () => {
  it('validates image file extensions and skips directories', () => {
    expect(isImageKey('photo.jpg')).toBe(true);
    expect(isImageKey('2025/01/Memory.WEBP')).toBe(true);
    expect(isImageKey('folder/')).toBe(false);
    expect(isImageKey('notes.txt')).toBe(false);
    expect(isImageKey('no-extension')).toBe(false);
  });

  it('encodes nested object keys safely', () => {
    expect(encodeObjectKey('summer 2025/pic #1.jpg')).toBe(
      'summer%202025/pic%20%231.jpg',
    );
  });

  it('reads VITE_R2_BUCKET_ID and falls back to VITE_R2_BUCKET', () => {
    const withBucketId = getR2ConfigFromEnv({
      VITE_R2_ACCOUNT_ID: 'acc',
      VITE_R2_BUCKET_ID: 'bucket-id',
      VITE_R2_ACCESS_KEY_ID: 'key',
      VITE_R2_SECRET_ACCESS_KEY: 'secret',
    });
    expect(withBucketId.bucketId).toBe('bucket-id');
    expect(validateR2Config(withBucketId)).toEqual([]);

    const withFallback = getR2ConfigFromEnv({
      VITE_R2_ACCOUNT_ID: 'acc',
      VITE_R2_BUCKET: 'bucket-name',
    });
    expect(withFallback.bucketId).toBe('bucket-name');
    expect(validateR2Config(withFallback)).toEqual([
      'VITE_R2_ACCESS_KEY_ID',
      'VITE_R2_SECRET_ACCESS_KEY',
    ]);
  });

  it('signs ListObjectsV2 requests with AWS4-HMAC-SHA256', async () => {
    const fixedDate = new Date('2026-01-15T12:00:00.000Z');
    const signed = await signR2ListRequest(
      { ...baseConfig, prefix: 'memories/' },
      'token-1',
      fixedDate,
    );

    expect(signed.url).toBe(
      'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/memoirs-photos?continuation-token=token-1&list-type=2&max-keys=1000&prefix=memories%2F',
    );
    expect(signed.headers['x-amz-date']).toBe('20260115T120000Z');
    expect(signed.headers.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=test-access-key\/20260115\/auto\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
    );
  });

  it('parses XML and filters non-images and zero-byte entries', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <ListBucketResult>
        <Name>memoirs-photos</Name>
        <IsTruncated>true</IsTruncated>
        <NextContinuationToken>next-page</NextContinuationToken>
        <Contents>
          <Key>folder/</Key>
          <LastModified>2026-02-01T10:00:00.000Z</LastModified>
          <Size>0</Size>
        </Contents>
        <Contents>
          <Key>readme.txt</Key>
          <LastModified>2026-02-02T10:00:00.000Z</LastModified>
          <Size>120</Size>
        </Contents>
        <Contents>
          <Key>older.jpg</Key>
          <LastModified>2025-05-01T10:00:00.000Z</LastModified>
          <Size>2048</Size>
        </Contents>
      </ListBucketResult>`;

    const parsed = parseListObjectsXml(xml);
    expect(parsed.isTruncated).toBe(true);
    expect(parsed.nextContinuationToken).toBe('next-page');
    expect(parsed.objects).toHaveLength(1);
    expect(parsed.objects[0].key).toBe('older.jpg');
  });

  it('paginates R2 responses and sorts images descending by LastModified', async () => {
    const page1 = `<?xml version="1.0" encoding="UTF-8"?>
      <ListBucketResult>
        <IsTruncated>true</IsTruncated>
        <NextContinuationToken>page-2</NextContinuationToken>
        <Contents>
          <Key>a-oldest.jpg</Key>
          <LastModified>2024-01-01T00:00:00.000Z</LastModified>
          <Size>1000</Size>
        </Contents>
        <Contents>
          <Key>c-newest.png</Key>
          <LastModified>2026-06-01T09:30:00.000Z</LastModified>
          <Size>2000</Size>
        </Contents>
      </ListBucketResult>`;

    const page2 = `<?xml version="1.0" encoding="UTF-8"?>
      <ListBucketResult>
        <IsTruncated>false</IsTruncated>
        <Contents>
          <Key>b-middle.webp</Key>
          <LastModified>2025-08-15T18:00:00.000Z</LastModified>
          <Size>1500</Size>
        </Contents>
      </ListBucketResult>`;

    let callCount = 0;
    const mockFetch: typeof fetch = async (input) => {
      callCount += 1;
      const url = String(input);
      const xml = url.includes('continuation-token=page-2') ? page2 : page1;
      return new Response(xml, { status: 200 });
    };

    const images = await fetchR2Images(baseConfig, mockFetch);
    expect(callCount).toBe(2);
    expect(images.map((img) => img.key)).toEqual([
      'c-newest.png',
      'b-middle.webp',
      'a-oldest.jpg',
    ]);
    expect(images[0].url).toBe('https://cdn.example.com/c-newest.png');
  });

  it('generates presigned object URLs when publicUrl is omitted', async () => {
    const privateConfig: R2Config = {
      accountId: baseConfig.accountId,
      bucketId: baseConfig.bucketId,
      accessKeyId: baseConfig.accessKeyId,
      secretAccessKey: baseConfig.secretAccessKey,
    };

    const url = await createPresignedR2ObjectUrl(
      privateConfig,
      'trip/sunset photo.jpg',
      3600,
      new Date('2026-01-15T12:00:00.000Z'),
    );

    expect(url).toContain(
      'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/memoirs-photos/trip/sunset%20photo.jpg?',
    );
    expect(url).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(url).toContain('X-Amz-Signature=');
  });
});
