import React, { useState } from 'react';

interface ResilientImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
  fallbackIcon?: string;
  darkSurface?: boolean;
}

const DEFAULT_FALLBACK_URL =
  'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80';

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle: _fallbackTitle,
  fallbackIcon: _fallbackIcon,
  darkSurface: _darkSurface,
  ...rest
}) => {
  const [imgSrc, setImgSrc] = useState(src || DEFAULT_FALLBACK_URL);

  return (
    <img
      src={imgSrc}
      alt={alt}
      onError={() => {
        if (imgSrc !== DEFAULT_FALLBACK_URL) {
          setImgSrc(DEFAULT_FALLBACK_URL);
        }
      }}
      className={`block opacity-100 ${className}`}
      loading={rest.loading ?? 'lazy'}
      {...rest}
    />
  );
};
