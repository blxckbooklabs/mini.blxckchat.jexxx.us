import React from 'react';
import { isProduction } from './environment';

/**
 * Extracts the original file name from a versioned asset path
 * Versioned paths have format: filename-[8-char-hash].ext
 * 
 * @param assetPath - The path potentially containing versioning
 * @returns The original path without versioning hash
 */
function getOriginalAssetPath(assetPath: string): string {
  // Handle versioned paths by stripping -[hash] before the extension
  return assetPath.replace(/-[0-9a-f]{8}(\.[^.]+)$/, '$1');
}

/**
 * Gets the correct URL for an asset, considering local development vs production environments
 * In production, assets are served from Supabase storage
 * In development, assets are served from the local public directory
 * 
 * @param assetPath - The path to the asset relative to the public/assets directory
 * @returns The complete URL to the asset
 */
export function getAssetUrl(assetPath: string): string {
  // Remove leading slash if present
  const cleanPath = assetPath.startsWith('/') ? assetPath.substring(1) : assetPath;
  
  // In production, use Supabase storage with versioned paths
  if (isProduction()) {
    const baseUrl = process.env.NEXT_PUBLIC_ASSET_URL || '';
    if (!baseUrl) {
      console.warn('NEXT_PUBLIC_ASSET_URL is not set. Assets might not load correctly in production.');
      return `/assets/${cleanPath}`;
    }

    // Look for a versioned asset mapping if available
    const assetMapping = (window as any).__ASSET_MAPPING__;
    if (assetMapping && assetMapping[cleanPath]) {
      return `${baseUrl}/${assetMapping[cleanPath]}`;
    }
    
    return `${baseUrl}/${cleanPath}`;
  }
  
  // In development, use local assets (always the original path)
  return `/assets/${getOriginalAssetPath(cleanPath)}`;
}

/**
 * Component for optimized image rendering with support for remote assets
 */
export const OptimizedImage = ({ 
  src, 
  alt, 
  width, 
  height, 
  className,
  ...props 
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  [key: string]: any;
}): React.JSX.Element => {
  const imageUrl = getAssetUrl(src);
  
  // Prefer WebP format in production if available
  const optimizedSrc = isProduction() && !src.includes('.webp') && !src.includes('.svg') 
    ? imageUrl.replace(/\.(png|jpg|jpeg)$/, '.webp')
    : imageUrl;
    
  return (
    <img 
      src={optimizedSrc}
      alt={alt}
      width={width}
      height={height}
      className={className}
      loading="lazy"
      {...props}
    />
  );
};

export default { getAssetUrl, OptimizedImage };
