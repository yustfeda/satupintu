/**
 * ============================================================================
 * KONFIGURASI BACKSOUND / MUSIK LATAR SATUPINTU.CLICK
 * ============================================================================
 * Saat ini sudah diset ke mode 'file' dengan target file:
 *   public/media/samurai.mp3
 *
 * Anda cukup memasukkan file musik "samurai.mp3" ke dalam folder:
 *   public/media/samurai.mp3
 *
 * Catatan: Selama file samurai.mp3 belum dimasukkan, website akan otomatis
 * memutar backsound atmosfer Japanese Samurai bawaan sebagai cadangan agar
 * tidak pernah error atau sunyi.
 */

export type AudioMode = 'synth' | 'file';

export interface BackgroundAudioConfig {
  /** 'file' = gunakan file samurai.mp3 Anda, 'synth' = musik samurai bawaan */
  mode: AudioMode;
  /** Lokasi file musik (public/media/samurai.mp3 -> '/media/samurai.mp3') */
  src: string;
  /** Nama singkat track */
  title: string;
  /** Volume awal (0.0 sampai 1.0) */
  volume: number;
  /** Putar ulang terus-menerus */
  loop: boolean;
  /** Mulai otomatis saat website dibuka (lanjut otomatis di sentuhan pertama jika diblokir browser) */
  autoStartOnFirstInteraction: boolean;
}

export const BACKGROUND_AUDIO: BackgroundAudioConfig = {
  mode: 'file',
  src: '/media/Feast of the Wanderer.mp3',
  title: 'Feast of the Wanderer.mp3',
  volume: 0.45,
  loop: true,
  autoStartOnFirstInteraction: true,
};
