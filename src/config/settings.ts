import { type BackgroundMediaType } from './backgrounds';

export type LinkPosition = 'top-left' | 'center-left' | 'bottom-left' | 'center';
export type ButtonStyle = 'glass-dark' | 'glass-light' | 'minimal';
export type LogoSize = 'sm' | 'md' | 'lg';

export interface SiteSettings {
  /** Teks singkat di bawah logo utama */
  tagline: string;
  /** Teks di bagian paling bawah halaman */
  footerText: string;
  /** Posisi vertikal & horizontal barisan link */
  linkPosition: LinkPosition;
  /** Gaya tampilan tombol link */
  buttonStyle: ButtonStyle;
  /** Ukuran logo Satupintu.Klik utama */
  logoSize: LogoSize;
  /** Tampilkan deskripsi singkat di bawah nama tombol */
  showDescription: boolean;
  /** Tampilkan domain/URL kecil bila tidak ada deskripsi */
  showUrlPreview: boolean;
  /** Tampilkan ikon pada setiap tombol link */
  showDoorIcon: boolean;
  /** Tampilkan tombol kontrol musik di pojok kanan atas */
  showMusicButton: boolean;
  /** Tingkat kecerahan wallpaper (0.7 sampai 1.6) */
  bgBrightness: number;
  /** Tingkat lapisan gelap tambahan di atas wallpaper (0 sampai 0.75) */
  bgOverlayOpacity: number;
  /** Wallpaper kustom Windows (opsional; kosongkan untuk memakai src/config/backgrounds.ts) */
  desktopBgUrl: string;
  desktopBgType: BackgroundMediaType;
  /** Wallpaper kustom HP (opsional; kosongkan untuk memakai src/config/backgrounds.ts) */
  mobileBgUrl: string;
  mobileBgType: BackgroundMediaType;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  tagline: 'Satu pintu untuk semua tautan penting Anda.',
  footerText: '© 2026 satupintu.click',
  linkPosition: 'top-left',
  buttonStyle: 'glass-dark',
  logoSize: 'md',
  showDescription: true,
  showUrlPreview: true,
  showDoorIcon: true,
  showMusicButton: true,
  bgBrightness: 1.2,
  bgOverlayOpacity: 0,
  desktopBgUrl: '',
  desktopBgType: 'image',
  mobileBgUrl: '',
  mobileBgType: 'image',
};

const VALID_POSITIONS: LinkPosition[] = ['top-left', 'center-left', 'bottom-left', 'center'];
const VALID_BUTTON_STYLES: ButtonStyle[] = ['glass-dark', 'glass-light', 'minimal'];
const VALID_LOGO_SIZES: LogoSize[] = ['sm', 'md', 'lg'];
const VALID_MEDIA_TYPES: BackgroundMediaType[] = ['image', 'video', 'gif'];

function sanitizeMediaUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Izinkan path lokal aman yang dimulai dengan /
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 500);
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.toString().slice(0, 500);
    } catch {
      return '';
    }
  }
  return '';
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

/**
 * Validasi & normalisasi data tampilan yang dibaca dari Firebase Realtime Database.
 */
export function sanitizeSiteSettings(raw: unknown): SiteSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_SITE_SETTINGS;
  const obj = raw as Record<string, unknown>;

  const linkPosition = VALID_POSITIONS.includes(obj.linkPosition as LinkPosition)
    ? (obj.linkPosition as LinkPosition)
    : DEFAULT_SITE_SETTINGS.linkPosition;

  const buttonStyle = VALID_BUTTON_STYLES.includes(obj.buttonStyle as ButtonStyle)
    ? (obj.buttonStyle as ButtonStyle)
    : DEFAULT_SITE_SETTINGS.buttonStyle;

  const logoSize = VALID_LOGO_SIZES.includes(obj.logoSize as LogoSize)
    ? (obj.logoSize as LogoSize)
    : DEFAULT_SITE_SETTINGS.logoSize;

  const desktopBgType = VALID_MEDIA_TYPES.includes(obj.desktopBgType as BackgroundMediaType)
    ? (obj.desktopBgType as BackgroundMediaType)
    : DEFAULT_SITE_SETTINGS.desktopBgType;

  const mobileBgType = VALID_MEDIA_TYPES.includes(obj.mobileBgType as BackgroundMediaType)
    ? (obj.mobileBgType as BackgroundMediaType)
    : DEFAULT_SITE_SETTINGS.mobileBgType;

  return {
    tagline:
      typeof obj.tagline === 'string'
        ? obj.tagline.trim().slice(0, 140)
        : DEFAULT_SITE_SETTINGS.tagline,
    footerText:
      typeof obj.footerText === 'string'
        ? obj.footerText.trim().slice(0, 100)
        : DEFAULT_SITE_SETTINGS.footerText,
    linkPosition,
    buttonStyle,
    logoSize,
    showDescription:
      typeof obj.showDescription === 'boolean'
        ? obj.showDescription
        : DEFAULT_SITE_SETTINGS.showDescription,
    showUrlPreview:
      typeof obj.showUrlPreview === 'boolean'
        ? obj.showUrlPreview
        : DEFAULT_SITE_SETTINGS.showUrlPreview,
    showDoorIcon:
      typeof obj.showDoorIcon === 'boolean'
        ? obj.showDoorIcon
        : DEFAULT_SITE_SETTINGS.showDoorIcon,
    showMusicButton:
      typeof obj.showMusicButton === 'boolean'
        ? obj.showMusicButton
        : DEFAULT_SITE_SETTINGS.showMusicButton,
    bgBrightness: clamp(obj.bgBrightness, 0.65, 1.65, DEFAULT_SITE_SETTINGS.bgBrightness),
    bgOverlayOpacity: clamp(obj.bgOverlayOpacity, 0, 0.8, DEFAULT_SITE_SETTINGS.bgOverlayOpacity),
    desktopBgUrl: sanitizeMediaUrl(obj.desktopBgUrl),
    desktopBgType,
    mobileBgUrl: sanitizeMediaUrl(obj.mobileBgUrl),
    mobileBgType,
  };
}
