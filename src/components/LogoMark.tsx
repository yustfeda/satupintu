import React, { useState } from 'react';

export const DOOR_ICON_SRC = '/assets/satupintu-door-icon.png';
export const FULL_LOGO_WHITE_SRC = '/assets/satupintu-logo-white.png';
export const FULL_LOGO_ORIGINAL_SRC = '/assets/satupintu-logo.png';

interface DoorIconProps {
  /** Ukuran ikon pintu dalam px */
  size?: number;
  className?: string;
}

/**
 * Ikon pintu "1" resmi Satupintu.Klik (dipotong dari logo utama).
 * Digunakan sebagai ikon setiap tautan dan penanda ringkas.
 */
export const DoorIcon: React.FC<DoorIconProps> = ({ size = 28, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md bg-[#0b4fd6] text-white font-display font-bold shrink-0 ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.5)) }}
        aria-hidden="true"
      >
        1
      </span>
    );
  }

  return (
    <img
      src={DOOR_ICON_SRC}
      alt=""
      width={size}
      height={size}
      aria-hidden="true"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-contain shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'dark-bg' | 'light-bg';
  className?: string;
}

/**
 * Logo lengkap Satupintu.Klik resmi dari aset yang diunggah.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  variant = 'dark-bg',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const src = variant === 'dark-bg' ? FULL_LOGO_WHITE_SRC : FULL_LOGO_ORIGINAL_SRC;

  const heightClass =
    size === 'lg'
      ? 'h-10 sm:h-12 lg:h-14'
      : size === 'md'
        ? 'h-8 sm:h-10 lg:h-11'
        : 'h-7 sm:h-8';

  if (failed) {
    return (
      <span
        className={`font-display inline-flex items-baseline whitespace-nowrap shrink-0 tracking-tight ${
          size === 'lg' ? 'text-4xl sm:text-5xl' : 'text-xl'
        } ${variant === 'dark-bg' ? 'text-white' : 'text-[#051630]'} ${className}`}
      >
        <span className="font-bold">Satupintu</span>
        <span className="font-normal text-[#0b5fff]">.Klik</span>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt="Satupintu.Klik"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${heightClass} w-auto max-w-full object-contain shrink-0 select-none ${className}`}
    />
  );
};
