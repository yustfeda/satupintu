/**
 * ============================================================================
 * DAFTAR TAUTAN BAWAAN SATUPINTU.CLICK
 * ============================================================================
 * Anda dapat menambah/mengedit tautan langsung lewat halaman /adminlog,
 * atau mengganti daftar bawaan di file ini.
 */

export interface LinkItem {
  id: string;
  title: string;
  url: string;
  description?: string;
  /** Logo kustom per tombol (URL gambar atau data URL hasil upload). Kosong = ikon pintu bawaan. */
  iconUrl?: string;
  openInNewTab: boolean;
}

export const DEFAULT_LINKS: LinkItem[] = [
  {
    id: 'link-aksara',
    title: 'Aksara',
    url: 'https://aksara.id',
    description: 'Platform utama dan catatan karya pilihan',
    openInNewTab: true,
  },
  {
    id: 'link-portofolio',
    title: 'Portofolio',
    url: 'https://satupintu.click',
    description: 'Arsip proyek visual, desain, dan eksplorasi',
    openInNewTab: true,
  },
  {
    id: 'link-instagram',
    title: 'Instagram',
    url: 'https://instagram.com',
    description: 'Pembaruan terbaru dan dokumentasi visual',
    openInNewTab: true,
  },
  {
    id: 'link-kontak',
    title: 'Kontak',
    url: 'mailto:halo@satupintu.click',
    description: 'Kolaborasi, pertanyaan, dan pesan langsung',
    openInNewTab: false,
  },
];

/**
 * Validasi dan normalisasi URL tujuan agar selalu aman dan berfungsi.
 */
export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Tolak skema berbahaya
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return null;
  }

  // Izinkan mailto: dan tel:
  if (/^(mailto|tel):/i.test(trimmed)) {
    return trimmed;
  }

  // Sudah memiliki http:// atau https://
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.toString();
    } catch {
      return null;
    }
  }

  // Tambahkan https:// otomatis bila pengguna hanya mengetik domain (misal: aksara.id)
  try {
    const parsed = new URL(`https://${trimmed}`);
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validasi URL logo tombol: hanya izinkan https/http, path lokal /...,
 * atau gambar raster hasil upload (PNG/JPEG/WEBP/GIF). SVG data URL ditolak demi keamanan.
 */
export function sanitizeIconUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    const compact = trimmed.replace(/\s+/g, '');
    if (
      !/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(compact) ||
      compact.length > 450_000
    ) {
      return undefined;
    }
    return compact;
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, 500);
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.toString().slice(0, 500);
    } catch {
      return undefined;
    }
  }

  return undefined;
}

/**
 * Ambil label domain singkat untuk pratinjau visual yang rapi.
 */
export function getDisplayHost(url: string): string {
  if (/^mailto:/i.test(url)) {
    return url.replace(/^mailto:/i, '');
  }
  if (/^tel:/i.test(url)) {
    return url.replace(/^tel:/i, '');
  }
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '') + (parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : '');
  } catch {
    return url;
  }
}
