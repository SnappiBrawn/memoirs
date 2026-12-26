import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { LightboxModal } from '../components/LightboxModal';
import { useR2Images } from '../hooks/useR2Images';
import type { R2ImageItem } from '../services/r2';

const BATCH_SIZE = 20;

export function GalleryPage() {
  const { images, loading, error, reload } = useR2Images();
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [selectedImage, setSelectedImage] = useState<R2ImageItem | null>(null);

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

      <LightboxModal
        image={selectedImage}
        onClose={() => setSelectedImage(null)}
      />
    </>
  );
}
