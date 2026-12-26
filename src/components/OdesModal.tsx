import { useEffect } from 'react';
import { OdesPlayer } from './OdesPlayer';

interface OdesModalProps {
  open: boolean;
  onClose: () => void;
}

export function OdesModal({ open, onClose }: OdesModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="light-box"
      role="dialog"
      aria-modal="true"
      aria-label="Odes music player"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <span
        className="fa-solid fa-close close-btn"
        role="button"
        tabIndex={0}
        aria-label="Close music player"
        onClick={onClose}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onClose();
          }
        }}
      />
      <div className="odes-modal-shell">
        <OdesPlayer />
      </div>
    </div>
  );
}
