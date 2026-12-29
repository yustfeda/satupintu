import React, { useEffect, useState } from 'react';
import {
  DESKTOP_BACKGROUND,
  MOBILE_BACKGROUND,
  type BackgroundConfig,
} from '../config/backgrounds';

export interface BackgroundOverride {
  desktop?: Partial<BackgroundConfig> | null;
  mobile?: Partial<BackgroundConfig> | null;
}

interface DynamicBackgroundProps {
  override?: BackgroundOverride;
  brightness?: number;
  overlayOpacity?: number;
  onViewportModeChange?: (isMobile: boolean) => void;
}

export const DynamicBackground: React.FC<DynamicBackgroundProps> = ({
  override,
  brightness = 1.2,
  overlayOpacity,
  onViewportModeChange,
}) => {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 767px)').matches;
  });
  const [mediaFailed, setMediaFailed] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const handleChange = (e: MediaQueryListEvent | MediaQueryList) => {
      setIsMobile(e.matches);
      setMediaFailed(false);
    };
    handleChange(mq);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    onViewportModeChange?.(isMobile);
  }, [isMobile, onViewportModeChange]);

  const baseConfig = isMobile ? MOBILE_BACKGROUND : DESKTOP_BACKGROUND;
  const activeOverride = isMobile ? override?.mobile : override?.desktop;

  const config: BackgroundConfig = {
    ...baseConfig,
    ...(activeOverride ?? {}),
    src: activeOverride?.src?.trim() ? activeOverride.src.trim() : baseConfig.src,
  };

  useEffect(() => {
    setMediaFailed(false);
  }, [config.src, config.type]);

  const effectiveOverlay =
    typeof overlayOpacity === 'number' && Number.isFinite(overlayOpacity)
      ? Math.min(Math.max(overlayOpacity, 0), 0.85)
      : Math.min(Math.max(config.overlayOpacity, 0), 0.85);

  const safeBrightness = Number.isFinite(brightness)
    ? Math.min(Math.max(brightness, 0.65), 1.65)
    : 1.2;

  const fallbackSrc = config.poster || baseConfig.poster;
  const showFallbackOnly = mediaFailed && !fallbackSrc;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden bg-[#0a1220] select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Fallback atmosferik bila media gagal dimuat */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_65%_40%,#2a3548_0%,#151e2c_48%,#09101a_100%)]" />

      {/* Layer Media Utama: Otomatis berbeda antara Windows (Desktop) & HP (Mobile) */}
      {!showFallbackOnly && (
        <>
          {config.type === 'video' && !mediaFailed ? (
            <video
              key={`video-${isMobile ? 'mobile' : 'desktop'}-${config.src}`}
              src={config.src}
              poster={fallbackSrc}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              onError={() => setMediaFailed(true)}
              className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
              style={{
                objectPosition: config.objectPosition,
                filter: `brightness(${safeBrightness}) contrast(1.03) saturate(1.08)`,
              }}
            />
          ) : (
            <img
              key={`img-${isMobile ? 'mobile' : 'desktop'}-${mediaFailed ? fallbackSrc : config.src}`}
              src={mediaFailed && fallbackSrc ? fallbackSrc : config.src}
              alt={config.alt}
              referrerPolicy="no-referrer"
              decoding="async"
              fetchPriority="high"
              onError={() => setMediaFailed(true)}
              className={`absolute inset-0 w-full h-full object-cover ${
                config.subtleMotion !== false ? 'bg-cinema-drift' : ''
              }`}
              style={{
                objectPosition: config.objectPosition,
                filter: `brightness(${safeBrightness}) contrast(1.03) saturate(1.08)`,
              }}
            />
          )}
        </>
      )}

      {/* Lapisan kegelapan dari pengaturan admin / backgrounds.ts */}
      {effectiveOverlay > 0 && (
        <div
          className="absolute inset-0 bg-[#07101c]"
          style={{ opacity: effectiveOverlay }}
        />
      )}

      {/* Lapisan cahaya atmosferik sangat tipis agar wallpaper tetap cerah & hidup */}
      <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#0b1322]/22 via-transparent to-transparent" />
      <div className="md:hidden absolute inset-0 bg-gradient-to-b from-[#0b1322]/16 via-transparent to-[#0b1322]/18" />

      {/* Vignette tepi tipis saja */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(10,18,30,0.22)_100%)]" />
    </div>
  );
};
