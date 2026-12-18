import React from 'react';

interface OptimizedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  priority?: boolean;
}

export const OptimizedImage: React.FC<OptimizedImageProps> = ({
  priority = false,
  className = '',
  alt,
  ...rest
}) => (
  <img
    alt={alt}
    loading={priority ? 'eager' : 'lazy'}
    decoding={priority ? 'sync' : 'async'}
    fetchPriority={priority ? 'high' : 'auto'}
    className={className}
    {...rest}
  />
);
