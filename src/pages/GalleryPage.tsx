import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Layout } from '../components/Layout';
import { LightboxModal } from '../components/LightboxModal';
import { useR2Images } from '../hooks/useR2Images';
import type { R2ImageItem } from '../services/r2';
import {
  UploadAuthError,
  uploadImagesViaWorker,
  type UploadProgress,
} from '../services/upload';

const BATCH_SIZE = 20;
const PASSCODE_STORAGE_KEY = 'memoirs_upload_passcode';
const ACCEPTED_IMAGE_TYPES =
  'image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.gif,.avif,.heic,.heif';

export function GalleryPage() {
  const { images, loading, error, reload } = useR2Images();
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [selectedImage, setSelectedImage] = useState<R2ImageItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [pendingFiles, setPendingFiles] = useState<File[] | null>(null);
  const [passcodePromptOpen, setPasscodePromptOpen] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [images]);

  useEffect(() => {
    if (visibleCount >= images.length) return;
    const timer = window.setInterval(() => {
      setVisibleCount((prev) => {
        if (prev + BATCH_SIZE >= images.length) {
          window.clearInterval(timer);
          return images.length;
        }
        return prev + BATCH_SIZE;
      });
    }, 600);

    return () => window.clearInterval(timer);
  }, [images.length, visibleCount]);

  const runUpload = async (files: File[], passcodeOverride?: string) => {
    if (files.length === 0) return;

    const storedPasscode =
      passcodeOverride ??
      window.sessionStorage.getItem(PASSCODE_STORAGE_KEY) ??
      undefined;

    setUploading(true);
    setUploadError(null);
    setUploadMessage(null);
    setPasscodeError(null);
    setUploadProgress({
      completed: 0,
      total: files.length,
      currentFileName: files[0].name,
    });

    try {
      const uploaded = await uploadImagesViaWorker(files, {
        passcode: storedPasscode,
        onProgress: setUploadProgress,
      });

      if (passcodeOverride) {
        window.sessionStorage.setItem(PASSCODE_STORAGE_KEY, passcodeOverride);
      }

      setPendingFiles(null);
      setPasscodePromptOpen(false);
      setPasscodeInput('');
      setUploadMessage(
        `Uploaded ${uploaded.length} ${uploaded.length === 1 ? 'photo' : 'photos'}!`,
      );
      reload();
    } catch (err) {
      if (err instanceof UploadAuthError) {
        window.sessionStorage.removeItem(PASSCODE_STORAGE_KEY);
        setPendingFiles(files);
        setPasscodePromptOpen(true);
        if (passcodeOverride !== undefined) {
          setPasscodeError(err.message);
        }
      } else {
        setUploadError(
          err instanceof Error ? err.message : 'Unable to upload images.',
        );
      }
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (selected.length === 0) return;
    void runUpload(selected);
  };

  const handlePasscodeSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = passcodeInput.trim();
    if (!trimmed) {
      setPasscodeError('Please enter the upload passcode.');
      return;
    }
    if (pendingFiles) {
      void runUpload(pendingFiles, trimmed);
    }
  };

  const visibleImages = images.slice(0, visibleCount);

  const headerContent = (
    <div>
      <p className="fancy" style={{ margin: 0, padding: '100px 50px' }}>
        Here&apos;s a trip down memory lane.
        <br />
        For whenever we feel like going back to the beginning.
        <br />
      </p>
    </div>
  );

  return (
    <>
      <Layout headerContent={headerContent}>
        <div>
          <div className="gallery-toolbar">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES}
              multiple
              className="visually-hidden"
              aria-label="Choose photos from your device"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="upload-btn"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <i
                className={`fa-solid ${uploading ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`}
                aria-hidden="true"
              />
              <span>{uploading ? 'Uploading…' : 'Add Photos'}</span>
            </button>

            {uploadProgress && (
              <p className="upload-status" role="status" aria-live="polite">
                Uploading {Math.min(uploadProgress.completed + 1, uploadProgress.total)} of{' '}
                {uploadProgress.total}: {uploadProgress.currentFileName}
              </p>
            )}

            {uploadMessage && !uploading && (
              <p className="upload-status upload-status-success" role="status">
                {uploadMessage}
              </p>
            )}

            {uploadError && !uploading && (
              <p className="upload-status upload-status-error" role="alert">
                {uploadError}
              </p>
            )}
          </div>

          {loading && (
            <p className="feed-status" role="status">
              Loading gallery...
            </p>
          )}

          {error && (
            <div className="feed-error" role="alert">
              <p>{error}</p>
              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                onClick={reload}
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !error && images.length === 0 && (
            <p className="feed-status">No images found in the R2 bucket yet.</p>
          )}

          {visibleImages.length > 0 && (
            <div id="photos">
              {visibleImages.map((image) => (
                <img
                  key={image.key}
                  src={image.url}
                  alt={image.key}
                  loading="lazy"
                  decoding="async"
                  onClick={() => setSelectedImage(image)}
                />
              ))}
            </div>
          )}
        </div>
      </Layout>

      {passcodePromptOpen && (
        <div
          className="light-box passcode-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Enter upload passcode"
          onClick={(event) => {
            if (event.target === event.currentTarget && !uploading) {
              setPasscodePromptOpen(false);
              setPendingFiles(null);
            }
          }}
        >
          <form className="passcode-card" onSubmit={handlePasscodeSubmit}>
            <h3>Upload Passcode</h3>
            <p className="passcode-hint">
              Enter your upload passcode to add {pendingFiles?.length ?? 0}{' '}
              {pendingFiles?.length === 1 ? 'photo' : 'photos'} to the gallery.
            </p>
            <input
              type="password"
              className="passcode-input"
              placeholder="Passcode"
              autoFocus
              value={passcodeInput}
              onChange={(event) => setPasscodeInput(event.target.value)}
            />
            {passcodeError && (
              <p className="passcode-error" role="alert">
                {passcodeError}
              </p>
            )}
            <div className="passcode-actions">
              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                disabled={uploading}
                onClick={() => {
                  setPasscodePromptOpen(false);
                  setPendingFiles(null);
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="upload-btn upload-btn-compact"
                disabled={uploading}
              >
                {uploading ? 'Uploading…' : 'Upload'}
              </button>
            </div>
          </form>
        </div>
      )}

      <LightboxModal
        image={selectedImage}
        onClose={() => setSelectedImage(null)}
      />
    </>
  );
}
