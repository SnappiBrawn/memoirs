import { useCallback, useEffect, useState } from 'react';
import { getCachedR2Images, type R2ImageItem } from '../services/r2';

export interface UseR2ImagesResult {
  images: R2ImageItem[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useR2Images(): UseR2ImagesResult {
  const [images, setImages] = useState<R2ImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    getCachedR2Images(reloadToken > 0)
      .then((items) => {
        if (!active) return;
        setImages(items);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load images from R2.';
        setError(message);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadToken]);

  return { images, loading, error, reload };
}
