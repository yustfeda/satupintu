import { onValue, ref, set } from 'firebase/database';
import { LINKS_DB_PATH, rtdb, SETTINGS_DB_PATH } from '../config/firebase';
import { DEFAULT_LINKS, type LinkItem, normalizeUrl } from '../config/links';
import {
  DEFAULT_SITE_SETTINGS,
  sanitizeSiteSettings,
  type SiteSettings,
} from '../config/settings';

export interface LinksSyncState {
  links: LinkItem[];
  hasRemoteData: boolean;
  error: string | null;
}

export interface SettingsSyncState {
  settings: SiteSettings;
  hasRemoteSettings: boolean;
  error: string | null;
}

/**
 * Validasi & bersihkan record tautan yang masuk dari Realtime Database
 * agar URL tidak aman (javascript:/data:) tidak pernah dirender ke href.
 */
function sanitizeRemoteLinks(raw: unknown): LinkItem[] {
  if (!raw) return [];

  const entries: unknown[] = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  const result: Array<LinkItem & { _order: number }> = [];

  entries.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const rawTitle = typeof obj.title === 'string' ? obj.title.trim() : '';
    const rawUrl = typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!rawTitle || !rawUrl) return;

    const safeUrl = normalizeUrl(rawUrl);
    if (!safeUrl) return;

    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `link-${idx}-${Date.now()}`;

    const description =
      typeof obj.description === 'string' && obj.description.trim()
        ? obj.description.trim().slice(0, 120)
        : undefined;

    const order =
      typeof obj.order === 'number' && Number.isFinite(obj.order)
        ? obj.order
        : idx;

    result.push({
      id,
      title: rawTitle.slice(0, 80),
      url: safeUrl,
      description,
      openInNewTab: obj.openInNewTab !== false,
      _order: order,
    });
  });

  result.sort((a, b) => a._order - b._order);
  return result.map(({ _order: _unused, ...item }) => item);
}

function formatDatabaseError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const message = err instanceof Error ? err.message : String(err ?? '');

  if (/permission[_-]denied/i.test(code) || /permission[_-]denied/i.test(message)) {
    return 'Akses ditolak oleh Rules Realtime Database. Pastikan aturan ".read": true dan ".write": "auth != null" aktif pada node "satupintu" di Firebase Console.';
  }
  if (/network/i.test(message)) {
    return 'Koneksi ke Firebase Realtime Database terputus. Periksa jaringan atau URL database.';
  }
  return 'Gagal terhubung ke Firebase Realtime Database. Periksa databaseURL dan Rules proyek antarkeun.';
}

/**
 * Dengarkan perubahan daftar tautan secara real-time dari Firebase Realtime Database.
 */
export function subscribeLinks(
  onUpdate: (state: LinksSyncState) => void
): () => void {
  const linksRef = ref(rtdb, LINKS_DB_PATH);

  const unsubscribe = onValue(
    linksRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate({
          links: [],
          hasRemoteData: false,
          error: null,
        });
        return;
      }

      const sanitized = sanitizeRemoteLinks(snapshot.val());
      onUpdate({
        links: sanitized,
        hasRemoteData: true,
        error: null,
      });
    },
    (error) => {
      onUpdate({
        links: [],
        hasRemoteData: false,
        error: formatDatabaseError(error),
      });
    }
  );

  return unsubscribe;
}

/**
 * Dengarkan perubahan pengaturan tampilan halaman secara real-time.
 */
export function subscribeSiteSettings(
  onUpdate: (state: SettingsSyncState) => void
): () => void {
  const settingsRef = ref(rtdb, SETTINGS_DB_PATH);

  const unsubscribe = onValue(
    settingsRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate({
          settings: DEFAULT_SITE_SETTINGS,
          hasRemoteSettings: false,
          error: null,
        });
        return;
      }

      onUpdate({
        settings: sanitizeSiteSettings(snapshot.val()),
        hasRemoteSettings: true,
        error: null,
      });
    },
    (error) => {
      onUpdate({
        settings: DEFAULT_SITE_SETTINGS,
        hasRemoteSettings: false,
        error: formatDatabaseError(error),
      });
    }
  );

  return unsubscribe;
}

/**
 * Simpan seluruh daftar tautan secara atomik dan terurut ke Realtime Database.
 */
export async function saveAllLinks(links: LinkItem[]): Promise<void> {
  const sanitizedPayload = links
    .map((item, index) => {
      const safeUrl = normalizeUrl(item.url);
      if (!safeUrl) return null;
      return {
        id: item.id,
        title: item.title.trim().slice(0, 80),
        url: safeUrl,
        description: item.description?.trim().slice(0, 120) || '',
        openInNewTab: item.openInNewTab !== false,
        order: index,
        updatedAt: Date.now(),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  await set(ref(rtdb, LINKS_DB_PATH), sanitizedPayload);
}

/**
 * Simpan pengaturan tampilan halaman user ke Realtime Database.
 */
export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const clean = sanitizeSiteSettings(settings);
  await set(ref(rtdb, SETTINGS_DB_PATH), {
    ...clean,
    updatedAt: Date.now(),
  });
}

/**
 * Isi contoh tautan bawaan (termasuk Aksara) ke Realtime Database bila masih kosong.
 */
export async function seedDefaultLinks(): Promise<void> {
  await saveAllLinks(DEFAULT_LINKS);
}
