/**
 * ============================================================================
 * KONFIGURASI BACKGROUND / WALLPAPER SATUPINTU.CLICK
 * ============================================================================
 * Ubah file ini kapan saja untuk mengganti foto, GIF, atau video 4K/HD.
 *
 * Tipe yang didukung:
 * - 'image' : Foto resolusi tinggi (.jpg, .png, .webp, .avif)
 * - 'gif'   : Animasi GIF HD (.gif)
 * - 'video' : Video looping tanpa suara (.mp4, .webm) — otomatis mute & autoplay
 *
 * Cara mengganti dengan file lokal Anda:
 * 1. Letakkan file di folder: public/media/ (misal: public/media/windows.mp4)
 * 2. Ubah src menjadi: '/media/windows.mp4' dan type menjadi: 'video'
 *
 * Cara mengganti dengan URL langsung:
 * - Cukup isi src dengan link direct HTTPS ke file gambar/GIF/video Anda.
 */

export type BackgroundMediaType = 'image' | 'video' | 'gif';

export interface BackgroundConfig {
  /** Jenis media: 'image', 'gif', atau 'video' */
  type: BackgroundMediaType;
  /** Lokasi file lokal (misal '/media/bg.mp4') atau URL direct */
  src: string;
  /** Gambar cadangan saat video sedang dimuat atau gagal tampil */
  poster?: string;
  /** Deskripsi aksesibilitas untuk media gambar/GIF */
  alt: string;
  /** Posisi fokus gambar/video (contoh: 'center center', '68% center') */
  objectPosition: string;
  /** Tingkat kegelapan lapisan overlay (0 sampai 0.85) agar teks tetap tajam */
  overlayOpacity: number;
  /** Aktifkan efek gerakan kamera sinematik lambat (hanya untuk image/gif) */
  subtleMotion?: boolean;
}

/**
 * 1. BACKGROUND WINDOWS / DESKTOP / LAPTOP (Layar lebar >= 768px)
 * Rasio ideal: 16:9 (3840x2160 / 4K)
 */
export const DESKTOP_BACKGROUND: BackgroundConfig = {
  type: 'image',
  src: 'public/media/video2.mp4',
  poster: '/src/assets/images/satupintu_desktop_bg_1798517017066.jpg',
  alt: 'Gerbang monolit obsidian sinematik di atas perairan berkabut',
  objectPosition: '62% center',
  overlayOpacity: 0,
  subtleMotion: true,
};

/**
 * 2. BACKGROUND HP / MOBILE (Layar vertikal < 768px)
 * Rasio ideal: 9:16 (2160x3840 / 4K vertikal)
 */
export const MOBILE_BACKGROUND: BackgroundConfig = {
  type: 'video',
  src: 'public/media/video1.mp4',
  poster: 'public/media/video1.mp4',
  alt: 'Gerbang monolit obsidian vertikal dengan pantulan air di pegunungan berkabut',
  objectPosition: 'center 24%',
  overlayOpacity: 0,
  subtleMotion: true,
};

/**
 * Contoh konfigurasi jika nanti Anda ingin memakai video 4K:
 *
 * export const DESKTOP_BACKGROUND: BackgroundConfig = {
 *   type: 'video',
 *   src: '/media/windows-4k.mp4',
 *   poster: '/src/assets/images/satupintu_desktop_bg_1798517017066.jpg',
 *   alt: 'Video latar desktop 4K',
 *   objectPosition: 'center center',
 *   overlayOpacity: 0.3,
 * };
 *
 * export const MOBILE_BACKGROUND: BackgroundConfig = {
 *   type: 'video',
 *   src: '/media/mobile-4k.mp4',
 *   poster: '/src/assets/images/satupintu_mobile_bg_1798517016972.jpg',
 *   alt: 'Video latar HP 4K',
 *   objectPosition: 'center center',
 *   overlayOpacity: 0.35,
 * };
 */
