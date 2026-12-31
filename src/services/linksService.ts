import { get, onValue, ref, update } from 'firebase/database';
import {
  LINKS_DB_PATH,
  META_DB_PATH,
  rtdb,
  SETTINGS_DB_PATH,
} from '../config/firebase';
import {
  DEFAULT_LINKS,
  type LinkItem,
  normalizeUrl,
  sanitizeIconUrl,
} from '../config/links';
import {
  DEFAULT_SITE_SETTINGS,
  sanitizeSiteSettings,
  type SiteSettings,
} from '../config/settings';

const LINKS_CACHE_KEY = 'satupintu.cache.links.v2';
const SETTINGS_CACHE_KEY = 'satupintu.cache.settings.v2';

interface CachedLinksPayload {
  version: number;
  hasRemoteData: boolean;
  links: LinkItem[];
}

interface CachedSettingsPayload {
  version: number;
  hasRemoteSettings: boolean;
  settings: SiteSettings;
}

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

export interface SmartSyncHandlers {
  onLinks: (state: LinksSyncState) => void;
  onSettings: (state: SettingsSyncState) => void;
}

function readCachedLinks(): CachedLinksPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LINKS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedLinksPayload>;
    if (
      typeof parsed.version === 'number' &&
      Array.isArray(parsed.links)
    ) {
      return {
        version: parsed.version,
        hasRemoteData: Boolean(parsed.hasRemoteData),
        links: sanitizeRemoteLinks(parsed.links),
      };
    }
  } catch {
    // Abaikan cache rusak
  }
  return null;
}

function writeCachedLinks(payload: CachedLinksPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LINKS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Abaikan bila ruang penyimpanan penuh
  }
}

function readCachedSettings(): CachedSettingsPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSettingsPayload>;
    if (typeof parsed.version === 'number' && parsed.settings) {
      return {
        version: parsed.version,
        hasRemoteSettings: Boolean(parsed.hasRemoteSettings),
        settings: sanitizeSiteSettings(parsed.settings),
      };
    }
  } catch {
    // Abaikan cache rusak
  }
  return null;
}

function writeCachedSettings(payload: CachedSettingsPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Abaikan bila ruang penyimpanan penuh
  }
}

/**
 * Validasi & bersihkan record tautan agar URL dan gambar base64 selalu aman.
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
        ? obj.description.trim().slice(0, 140)
        : undefined;

    const iconUrl = sanitizeIconUrl(obj.iconUrl);

    const order =
      typeof obj.order === 'number' && Number.isFinite(obj.order)
        ? obj.order
        : idx;

    result.push({
      id,
      title: rawTitle.slice(0, 80),
      url: safeUrl,
      description,
      iconUrl,
      openInNewTab: obj.openInNewTab !== false,
      _order: order,
    });
  });

  result.sort((a, b) => a._order - b._order);
  return result.map(({ _order: _unused, ...item }) => item);
}

function formatSyncError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const message = err instanceof Error ? err.message : String(err ?? '');

  if (/permission[_-]denied/i.test(code) || /permission[_-]denied/i.test(message)) {
    return 'Akses ditolak. Pastikan Anda masuk dengan akun admin yang memiliki izin.';
  }
  if (/network/i.test(message)) {
    return 'Koneksi terputus. Periksa jaringan internet Anda.';
  }
  return 'Tidak dapat memuat data saat ini. Silakan coba beberapa saat lagi.';
}

/**
 * Ambil data awal langsung dari localStorage agar cepat dan hemat kuota.
 */
export function getInitialCachedLinks(): CachedLinksPayload | null {
  return readCachedLinks();
}

export function getInitialCachedSettings(): CachedSettingsPayload | null {
  return readCachedSettings();
}

/**
 * Sinkronisasi pintar berbasis versi:
 * - Tampilkan cache localStorage seketika saat halaman dibuka.
 * - Pantau hanya node kecil "satupintu/meta" (linksVersion & settingsVersion).
 * - Unduh data penuh (beserta gambar base64 tiap tombol) HANYA jika versi berubah
 *   atau belum pernah tersimpan di localStorage.
 */
export function subscribeSmartSync({ onLinks, onSettings }: SmartSyncHandlers): () => void {
  let cancelled = false;
  let cachedLinks = readCachedLinks();
  let cachedSettings = readCachedSettings();

  if (cachedLinks) {
    onLinks({
      links: cachedLinks.links,
      hasRemoteData: cachedLinks.hasRemoteData,
      error: null,
    });
  }

  if (cachedSettings) {
    onSettings({
      settings: cachedSettings.settings,
      hasRemoteSettings: cachedSettings.hasRemoteSettings,
      error: null,
    });
  }

  const fetchLinksFromRemote = async (version: number) => {
    try {
      const snap = await get(ref(rtdb, LINKS_DB_PATH));
      if (cancelled) return;
      const hasRemoteData = snap.exists();
      const links = hasRemoteData ? sanitizeRemoteLinks(snap.val()) : [];
      cachedLinks = { version, hasRemoteData, links };
      writeCachedLinks(cachedLinks);
      onLinks({ links, hasRemoteData, error: null });
    } catch (error) {
      if (cancelled) return;
      onLinks({
        links: cachedLinks?.links ?? [],
        hasRemoteData: cachedLinks?.hasRemoteData ?? false,
        error: formatSyncError(error),
      });
    }
  };

  const fetchSettingsFromRemote = async (version: number) => {
    try {
      const snap = await get(ref(rtdb, SETTINGS_DB_PATH));
      if (cancelled) return;
      const hasRemoteSettings = snap.exists();
      const settings = hasRemoteSettings
        ? sanitizeSiteSettings(snap.val())
        : DEFAULT_SITE_SETTINGS;
      cachedSettings = { version, hasRemoteSettings, settings };
      writeCachedSettings(cachedSettings);
      onSettings({ settings, hasRemoteSettings, error: null });
    } catch (error) {
      if (cancelled) return;
      onSettings({
        settings: cachedSettings?.settings ?? DEFAULT_SITE_SETTINGS,
        hasRemoteSettings: cachedSettings?.hasRemoteSettings ?? false,
        error: formatSyncError(error),
      });
    }
  };

  const metaRef = ref(rtdb, META_DB_PATH);
  const unsubscribe = onValue(
    metaRef,
    (snapshot) => {
      if (cancelled) return;
      const meta = (snapshot.val() ?? {}) as {
        linksVersion?: unknown;
        settingsVersion?: unknown;
      };

      const remoteLinksVersion =
        typeof meta.linksVersion === 'number' && Number.isFinite(meta.linksVersion)
          ? meta.linksVersion
          : 0;
      const remoteSettingsVersion =
        typeof meta.settingsVersion === 'number' && Number.isFinite(meta.settingsVersion)
          ? meta.settingsVersion
          : 0;

      // Hanya download tautan (+ gambar base64) bila belum ada cache atau versi berubah!
      if (!cachedLinks || cachedLinks.version !== remoteLinksVersion) {
        void fetchLinksFromRemote(remoteLinksVersion);
      }

      // Hanya download pengaturan tampilan bila belum ada cache atau versi berubah!
      if (!cachedSettings || cachedSettings.version !== remoteSettingsVersion) {
        void fetchSettingsFromRemote(remoteSettingsVersion);
      }
    },
    (error) => {
      if (cancelled) return;
      const message = formatSyncError(error);
      onLinks({
        links: cachedLinks?.links ?? [],
        hasRemoteData: cachedLinks?.hasRemoteData ?? false,
        error: message,
      });
      onSettings({
        settings: cachedSettings?.settings ?? DEFAULT_SITE_SETTINGS,
        hasRemoteSettings: cachedSettings?.hasRemoteSettings ?? false,
        error: message,
      });
    }
  );

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

/**
 * Simpan seluruh daftar tautan (beserta iconUrl base64 per tombol)
 * sekaligus perbarui linksVersion secara atomik agar semua panel user langsung update.
 */
export async function saveAllLinks(links: LinkItem[]): Promise<void> {
  const now = Date.now();
  const sanitizedPayload = links
    .map((item, index) => {
      const safeUrl = normalizeUrl(item.url);
      if (!safeUrl) return null;
      const safeIcon = sanitizeIconUrl(item.iconUrl);
      return {
        id: item.id,
        title: item.title.trim().slice(0, 80),
        url: safeUrl,
        description: item.description?.trim().slice(0, 140) || '',
        iconUrl: safeIcon || '',
        openInNewTab: item.openInNewTab !== false,
        order: index,
        updatedAt: now,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  await update(ref(rtdb), {
    [LINKS_DB_PATH]: sanitizedPayload,
    [`${META_DB_PATH}/linksVersion`]: now,
  });

  // Perbarui cache lokal admin seketika agar langsung sinkron tanpa re-download
  writeCachedLinks({
    version: now,
    hasRemoteData: true,
    links: sanitizeRemoteLinks(sanitizedPayload),
  });
}

/**
 * Simpan pengaturan tampilan sekaligus perbarui settingsVersion secara atomik.
 */
export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const now = Date.now();
  const clean = sanitizeSiteSettings(settings);

  await update(ref(rtdb), {
    [SETTINGS_DB_PATH]: {
      ...clean,
      updatedAt: now,
    },
    [`${META_DB_PATH}/settingsVersion`]: now,
  });

  writeCachedSettings({
    version: now,
    hasRemoteSettings: true,
    settings: clean,
  });
}

/**
 * Isi contoh tautan bawaan bila daftar masih kosong.
 */
export async function seedDefaultLinks(): Promise<void> {
  await saveAllLinks(DEFAULT_LINKS);
}
