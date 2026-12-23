import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { imageUrl } from '../../services/api';

interface PhotoProps {
  id: string;
  alt: string;
  variant?: 'thumbnail' | 'preview';
  className?: string;
}

/** An authenticated image with a visible fallback when it cannot be loaded. */
export function Photo({ id, alt, variant = 'thumbnail', className = '' }: PhotoProps) {
  const [failedId, setFailedId] = useState<string>();
  if (failedId === id) {
    return (
      <span
        {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
        className={`grid place-items-center bg-wash text-muted ${className}`}
      >
        <ImageOff size={20} aria-hidden />
      </span>
    );
  }
  return (
    <img
      src={imageUrl(id, variant)}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedId(id)}
      className={`bg-wash ${className}`}
    />
  );
}
