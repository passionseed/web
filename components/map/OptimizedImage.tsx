"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { decode } from "blurhash";

interface OptimizedImageProps {
  src?: string;
  blurhash?: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  fallbackSrc?: string;
  priority?: boolean;
  sizes?: string;
  fill?: boolean;
  onLoad?: () => void;
  onError?: (error: Error) => void;
}

interface BlurhashCanvasProps {
  hash: string;
  width: number;
  height: number;
  className?: string;
}

function BlurhashCanvas({
  hash,
  width,
  height,
  className,
}: BlurhashCanvasProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hash) {
      setDataUrl(null);
      return;
    }

    try {
      const pixels = decode(hash, width, height);

      // Create canvas and draw pixels
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        console.warn("Could not get canvas context");
        return;
      }

      const imageData = ctx.createImageData(width, height);
      imageData.data.set(pixels);
      ctx.putImageData(imageData, 0, 0);

      // Convert to data URL
      const url = canvas.toDataURL();
      setDataUrl(url);
    } catch (error) {
      console.error("Error decoding blurhash:", error);
      setDataUrl(null);
    }
  }, [hash, width, height]);

  if (!hash || !dataUrl) {
    return (
      <div
        className={`bg-gray-200 ${className || ""}`}
        style={{ width, height }}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt="Loading..."
      width={width}
      height={height}
      className={`blur-sm ${className || ""}`}
      style={{ filter: "blur(4px)" }}
    />
  );
}

export function OptimizedImage({
  src,
  blurhash,
  alt,
  width,
  height,
  className = "",
  fallbackSrc,
  priority = false,
  sizes,
  fill = false,
  onLoad,
  onError,
}: OptimizedImageProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [currentSrc, setCurrentSrc] = useState(src);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Reset state when src changes
  useEffect(() => {
    setImageLoaded(false);
    setImageError(false);
    setCurrentSrc(src);
  }, [src]);

  const handleImageLoad = useCallback(() => {
    setImageLoaded(true);
    onLoad?.();
  }, [onLoad]);

  // Safari (and any browser serving from cache) can finish decoding before React
  // attaches onLoad, so the event fires into the void and the image stays hidden
  // behind opacity-0 forever. Checking `complete` on ref attach catches that case.
  const attachImgRef = useCallback(
    (node: HTMLImageElement | null) => {
      imgRef.current = node;
      if (node?.complete && node.naturalWidth > 0) {
        handleImageLoad();
      }
    },
    [handleImageLoad]
  );

  // `complete` is only reliable once currentSrc is actually applied to the DOM
  // node, so re-check after each src swap (including the reset effect above).
  useEffect(() => {
    const node = imgRef.current;
    if (node?.complete && node.naturalWidth > 0) {
      handleImageLoad();
    }
  }, [currentSrc, handleImageLoad]);

  const handleImageError = useCallback(() => {
    setImageError(true);

    // Try fallback source if available
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
      setImageError(false); // Reset error state to retry with fallback
      return;
    }

    const error = new Error(`Failed to load image: ${currentSrc}`);
    onError?.(error);
  }, [fallbackSrc, currentSrc, onError]);

  // If no src is provided, show placeholder
  if (!currentSrc) {
    return (
      <div
        className={`bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center ${className}`}
        style={fill ? {} : { width, height }}
      >
        <div className="text-gray-500 text-sm">No image</div>
      </div>
    );
  }

  // If image failed to load and no fallback, show error state
  if (imageError) {
    return (
      <div
        className={`bg-gradient-to-br from-red-100 to-red-200 flex items-center justify-center ${className}`}
        style={fill ? {} : { width, height }}
      >
        <div className="text-red-600 text-sm text-center px-2">
          <div>Failed to load image</div>
          {currentSrc && (
            <div className="text-xs mt-1 opacity-70 truncate">
              {currentSrc.split("/").pop()}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={fill ? {} : { width, height }}
    >
      {/* Blurhash placeholder - shown while image loads */}
      {blurhash && !imageLoaded && (
        <div className="absolute inset-0 z-10">
          {fill ? (
            <div className="w-full h-full">
              <BlurhashCanvas
                hash={blurhash}
                width={32}
                height={32}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <BlurhashCanvas
              hash={blurhash}
              width={width || 32}
              height={height || 32}
              className="w-full h-full object-cover"
            />
          )}
        </div>
      )}

      {/* Fallback gray placeholder if no blurhash */}
      {!blurhash && !imageLoaded && (
        <div className="absolute inset-0 z-10 bg-gray-200 animate-pulse" />
      )}

      {/* Actual image */}
      <div
        className={`relative w-full h-full transition-opacity duration-300 ${imageLoaded ? "opacity-100" : "opacity-0"}`}
      >
        {fill ? (
          <Image
            ref={attachImgRef}
            src={currentSrc}
            alt={alt}
            fill
            sizes={sizes || "(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 20vw"}
            priority={priority}
            className="object-cover"
            onLoad={handleImageLoad}
            onError={handleImageError}
          />
        ) : (
          <Image
            ref={attachImgRef}
            src={currentSrc}
            alt={alt}
            width={width}
            height={height}
            sizes={sizes}
            priority={priority}
            className="object-cover"
            onLoad={handleImageLoad}
            onError={handleImageError}
          />
        )}
      </div>

      {/* Loading indicator for when there's no blurhash */}
      {!blurhash && !imageLoaded && !imageError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}

