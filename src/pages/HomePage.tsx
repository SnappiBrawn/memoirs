import { Fragment, useEffect, useMemo, useState } from 'react';
import { Layout } from '../components/Layout';
import { LightboxModal } from '../components/LightboxModal';
import { QUOTE_ARRAY, shuffleItems } from '../data/quotes';
import { useR2Images } from '../hooks/useR2Images';
import type { R2ImageItem } from '../services/r2';

const BATCH_SIZE = 20;

export function HomePage() {
  const { images, loading, error, reload } = useR2Images();
  const [maskVisible, setMaskVisible] = useState(true);
  const [batchCount, setBatchCount] = useState(1);
  const [selectedImage, setSelectedImage] = useState<R2ImageItem | null>(null);

  const shuffledImages = useMemo(() => shuffleItems(images), [images]);
  const shuffledQuotes = useMemo(() => shuffleItems(QUOTE_ARRAY), []);

  useEffect(() => {
    setBatchCount(1);
  }, [images]);

  const totalBatches = Math.ceil(shuffledImages.length / BATCH_SIZE);
  const visibleBatches = Math.min(batchCount, totalBatches);
  const hasMore = visibleBatches * BATCH_SIZE < shuffledImages.length;

  const headerContent = (
    <div>
      <span className="fa-solid fa-heart piece" />
      <p className="text-light">To treasure that which binds us...</p>
      <p className="fancy" style={{ margin: 0, padding: '20px' }}>
        To write you an ode is what I willed,
        <br />
        So I picked me arms and set a~sail.
        <br />
        But me volleys fell short, my words fell pale.
        <br />
        For a dozen or two could never prevail,
        <br />
        Over a stream of memories.
        <br />
      </p>
    </div>
  );

  return (
    <>
      {maskVisible && (
        <div id="mask" onClick={() => setMaskVisible(false)}>
          <div
            className="loader"
            role="button"
            tabIndex={0}
            aria-label="Enter memoirs"
            onClick={(event) => {
              event.stopPropagation();
              setMaskVisible(false);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setMaskVisible(false);
              }
            }}
          />
          <p className="text-light text-center" style={{ fontSize: 'xx-large' }}>
            Tap!
          </p>
        </div>
      )}

      <Layout headerContent={headerContent}>
        <div>
          <h2>And it flows like...</h2>

          {loading && (
            <p className="feed-status" role="status">
              Gathering memories...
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

          {!loading && !error && shuffledImages.length === 0 && (
            <p className="feed-status">No images found in the R2 bucket yet.</p>
          )}

          {shuffledImages.length > 0 && (
            <div id="photos">
              {Array.from({ length: visibleBatches }, (_, batchIndex) => {
                const start = batchIndex * BATCH_SIZE;
                const slice = shuffledImages.slice(start, start + BATCH_SIZE);
                const quote =
                  shuffledQuotes[batchIndex % shuffledQuotes.length];

                return (
                  <Fragment key={`batch-${batchIndex}`}>
                    <div>
                      {slice.map((image) => (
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
                    <h3 className="fancy quote bottom">{quote}</h3>
                  </Fragment>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div>
              <span
                className="fa-solid fa-down-long fs-1"
                id="more"
                role="button"
                tabIndex={0}
                aria-label="Load more photos"
                onClick={() => setBatchCount((prev) => prev + 1)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setBatchCount((prev) => prev + 1);
                  }
                }}
              />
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
