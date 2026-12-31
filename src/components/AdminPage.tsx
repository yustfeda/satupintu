import React, { useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  LogOut,
  Monitor,
  Music,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { type BackgroundMediaType } from '../config/backgrounds';
import { auth } from '../config/firebase';
import {
  DEFAULT_LINKS,
  type LinkItem,
  getDisplayHost,
  normalizeUrl,
  sanitizeIconUrl,
} from '../config/links';
import {
  type ButtonStyle,
  DEFAULT_SITE_SETTINGS,
  type LinkPosition,
  type LogoSize,
  type SiteSettings,
} from '../config/settings';
import { saveAllLinks, saveSiteSettings, seedDefaultLinks } from '../services/linksService';
import { BackgroundAudioButton } from './BackgroundAudio';
import { LinkFormModal } from './LinkFormModal';
import { BrandLogo, DoorIcon } from './LogoMark';

interface AdminPageProps {
  links: LinkItem[];
  hasRemoteData: boolean;
  isLoadingLinks: boolean;
  syncError: string | null;
  siteSettings: SiteSettings;
  isMobileViewport: boolean;
  onNavigateHome: () => void;
}

type AdminSection = 'links' | 'appearance' | 'music';

function formatAuthError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau password tidak sesuai.';
    case 'auth/invalid-email':
      return 'Format email tidak valid. Masukkan alamat email admin yang terdaftar.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Tunggu beberapa menit lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Metode login Email/Password belum diaktifkan pada akun admin.';
    case 'auth/network-request-failed':
      return 'Koneksi jaringan gagal. Periksa koneksi internet Anda.';
    default:
      return 'Tidak dapat masuk. Periksa kembali email dan password Anda.';
  }
}

const POSITION_OPTIONS: Array<{ value: LinkPosition; label: string }> = [
  { value: 'top-left', label: 'Atas Kiri' },
  { value: 'center-left', label: 'Tengah Kiri' },
  { value: 'bottom-left', label: 'Bawah Kiri' },
  { value: 'center', label: 'Tengah Layar' },
];

const BUTTON_STYLE_OPTIONS: Array<{ value: ButtonStyle; label: string }> = [
  { value: 'glass-dark', label: 'Kaca Gelap' },
  { value: 'glass-light', label: 'Kaca Cerah' },
  { value: 'minimal', label: 'Minimalis' },
];

const LOGO_SIZE_OPTIONS: Array<{ value: LogoSize; label: string }> = [
  { value: 'sm', label: 'Kecil' },
  { value: 'md', label: 'Sedang' },
  { value: 'lg', label: 'Besar' },
];

const MENU_ITEMS: Array<{
  id: AdminSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'links', label: 'Kelola Tautan', shortLabel: 'Tautan', icon: Link2 },
  { id: 'appearance', label: 'Atur Tampilan', shortLabel: 'Tampilan', icon: Palette },
  { id: 'music', label: 'Musik Latar', shortLabel: 'Musik', icon: Music },
];

const LinkLogoPreview: React.FC<{ iconUrl?: string }> = ({ iconUrl }) => {
  const [failed, setFailed] = useState(false);
  const safeIcon = sanitizeIconUrl(iconUrl);

  useEffect(() => {
    setFailed(false);
  }, [safeIcon]);

  if (!safeIcon || failed) {
    return <DoorIcon size={24} />;
  }

  return (
    <img
      src={safeIcon}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-contain p-1"
    />
  );
};

export const AdminPage: React.FC<AdminPageProps> = ({
  links,
  hasRemoteData,
  isLoadingLinks,
  syncError,
  siteSettings,
  isMobileViewport,
  onNavigateHome,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // State login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // State dashboard
  const [activeSection, setActiveSection] = useState<AdminSection>('links');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<LinkItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  // Draft pengaturan tampilan
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(siteSettings);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    setDraftSettings(siteSettings);
  }, [siteSettings]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      setAuthError('Masukkan email dan password admin.');
      return;
    }

    if (!trimmed.includes('@')) {
      setAuthError('Masukkan alamat email lengkap akun admin Anda.');
      return;
    }

    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, trimmed, password);
      setPassword('');
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIdentifier('');
      setPassword('');
    } catch {
      showNotice('error', 'Gagal keluar dari sesi admin.');
    }
  };

  const persistLinks = async (nextLinks: LinkItem[], successText: string) => {
    setIsSaving(true);
    try {
      await saveAllLinks(nextLinks);
      showNotice('success', successText);
    } catch {
      showNotice('error', 'Perubahan belum dapat disimpan. Periksa koneksi dan izin akun Anda.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveSiteSettings(draftSettings);
      showNotice('success', 'Pengaturan tampilan berhasil diterapkan ke halaman utama.');
    } catch {
      showNotice('error', 'Gagal menyimpan pengaturan tampilan. Periksa izin akun Anda.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetSettings = async () => {
    setDraftSettings(DEFAULT_SITE_SETTINGS);
    setIsSaving(true);
    try {
      await saveSiteSettings(DEFAULT_SITE_SETTINGS);
      showNotice('success', 'Tampilan dikembalikan ke pengaturan bawaan.');
    } catch {
      showNotice('error', 'Gagal mereset pengaturan tampilan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveLink = (data: Omit<LinkItem, 'id'>, existingId?: string) => {
    const baseList = hasRemoteData ? links : [];
    const nextLinks = existingId
      ? baseList.map((item) => (item.id === existingId ? { ...item, ...data } : item))
      : [
          ...baseList,
          {
            id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ...data,
          },
        ];

    void persistLinks(
      nextLinks,
      existingId ? 'Perubahan tombol berhasil disimpan.' : 'Tombol tautan baru ditambahkan.'
    );
  };

  const handleDeleteLink = (id: string) => {
    const nextLinks = links.filter((item) => item.id !== id);
    void persistLinks(nextLinks, 'Tombol tautan berhasil dihapus.');
  };

  const handleMoveLink = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= links.length) return;
    const copy = [...links];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    void persistLinks(copy, 'Urutan tombol diperbarui.');
  };

  const handleSeedDefaults = async () => {
    setIsSaving(true);
    try {
      await seedDefaultLinks();
      showNotice('success', 'Contoh tombol bawaan berhasil ditambahkan.');
    } catch {
      showNotice('error', 'Gagal mengisi contoh tombol bawaan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(links, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      showNotice('error', 'Gagal menyalin otomatis. Gunakan tombol Unduh Backup.');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(links, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'satupintu-links.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error('Format tidak valid');
        const cleaned: LinkItem[] = [];
        for (const item of parsed) {
          if (!item || typeof item.title !== 'string' || typeof item.url !== 'string') continue;
          const validUrl = normalizeUrl(item.url);
          if (!validUrl) continue;
          cleaned.push({
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim()
                : `link-${Date.now()}-${cleaned.length}`,
            title: item.title.trim().slice(0, 80),
            url: validUrl,
            description:
              typeof item.description === 'string' && item.description.trim()
                ? item.description.trim().slice(0, 140)
                : undefined,
            iconUrl: sanitizeIconUrl(item.iconUrl),
            openInNewTab: item.openInNewTab !== false,
          });
        }
        if (cleaned.length === 0) {
          showNotice('error', 'Tidak ada tombol valid di dalam file backup.');
          return;
        }
        void persistLinks(cleaned, `${cleaned.length} tombol berhasil dipulihkan.`);
      } catch {
        showNotice('error', 'File backup tidak dapat dibaca.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Loading auth gate
  if (!authReady) {
    return (
      <div className="relative z-10 min-h-dvh flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4 px-6 py-5 rounded-2xl bg-[#091220]/55 backdrop-blur-xl border border-white/20 text-white">
          <div className="w-12 h-12 rounded-xl bg-white/95 flex items-center justify-center">
            <DoorIcon size={28} />
          </div>
          <p className="text-sm">Memeriksa sesi admin...</p>
        </div>
      </div>
    );
  }

  // Halaman Login /adminlog
  if (!user) {
    return (
      <div className="relative z-10 min-h-dvh flex flex-col justify-between px-5 sm:px-10 py-8">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onNavigateHome}
            className="h-10 px-4 rounded-xl bg-[#091220]/42 hover:bg-[#091220]/60 backdrop-blur-md border border-white/25 inline-flex items-center gap-2 text-sm text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="rounded-2xl bg-[#091220]/76 backdrop-blur-2xl border border-white/25 shadow-2xl p-6 sm:p-8">
            <div className="mb-7">
              <BrandLogo
                size="md"
                variant="dark-bg"
                className="mb-5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]"
              />
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
                Masuk Panel Admin
              </h1>
              <p className="text-sm text-white/75 mt-1.5 leading-relaxed">
                Gunakan email dan password admin untuk mengelola tautan, logo tombol,
                serta tampilan halaman utama.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email-input"
                  className="block text-sm font-medium text-white/90 mb-2"
                >
                  Email Admin
                </label>
                <input
                  id="admin-email-input"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="admin@domain.com"
                  className="w-full h-12 px-4 rounded-xl bg-white/[0.08] border border-white/20 text-white placeholder:text-white/40 focus:outline-none focus:border-[#3b82ff] focus:bg-white/[0.12] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password-input"
                  className="block text-sm font-medium text-white/90 mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="Masukkan password"
                    className="w-full h-12 pl-4 pr-12 rounded-xl bg-white/[0.08] border border-white/20 text-white placeholder:text-white/40 focus:outline-none focus:border-[#3b82ff] focus:bg-white/[0.12] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-white/65 hover:text-white transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="rounded-xl bg-red-500/20 border border-red-400/45 px-4 py-3 text-sm text-red-100 leading-relaxed">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full h-12 mt-2 rounded-xl bg-[#0b5fff] hover:bg-[#1e6cff] disabled:opacity-60 text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {isSigningIn ? 'Memverifikasi...' : 'Masuk'}
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-white/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]">
          {siteSettings.footerText}
        </p>
      </div>
    );
  }

  // Dashboard Admin Terautentikasi — Sidebar menu terpisah (bukan menu di dalam menu)
  return (
    <div className="relative z-10 min-h-dvh flex flex-col lg:flex-row">
      {/* Sidebar Menu Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 bg-[#08101c]/82 backdrop-blur-2xl border-r border-white/15 p-6">
        <div className="pb-6 border-b border-white/12">
          <BrandLogo size="sm" variant="dark-bg" />
          <p className="text-xs text-white/55 mt-3 truncate">{user.email}</p>
        </div>

        <nav className="flex-1 py-6 space-y-2" aria-label="Menu admin">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full h-12 px-4 rounded-xl flex items-center justify-between gap-3 text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-black shadow-lg'
                    : 'text-white/80 hover:text-white hover:bg-white/[0.1]'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'links' && (
                  <span
                    className={`text-xs tabular-nums ${
                      active ? 'text-black/65' : 'text-white/45'
                    }`}
                  >
                    {hasRemoteData ? links.length : 0}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-5 border-t border-white/12 space-y-2">
          <button
            type="button"
            onClick={onNavigateHome}
            className="w-full h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-sm font-medium text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Lihat Halaman Utama</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-11 px-4 rounded-xl bg-transparent hover:bg-red-500/20 border border-white/12 hover:border-red-400/40 text-sm font-medium text-white/75 hover:text-red-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Area Konten Kanan / Mobile Full */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header Mobile */}
        <header className="lg:hidden sticky top-0 z-20 bg-[#08101c]/82 backdrop-blur-2xl border-b border-white/15">
          <div className="px-4 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/95 flex items-center justify-center shrink-0">
                <DoorIcon size={20} />
              </div>
              <span className="font-display text-sm font-semibold text-white truncate">
                Panel Admin
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onNavigateHome}
                className="h-9 px-3 rounded-lg bg-white/[0.1] border border-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Lihat Web</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="h-9 w-9 rounded-lg bg-white/[0.08] border border-white/15 text-white/80 hover:text-red-200 inline-flex items-center justify-center cursor-pointer"
                aria-label="Keluar"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Baris tombol menu terpisah untuk HP */}
          <nav className="grid grid-cols-3 gap-2 px-4 pb-3" aria-label="Menu admin">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`h-10 px-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-black'
                      : 'bg-white/[0.08] text-white/80 border border-white/12'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Isi Bagian Aktif */}
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-10">
          {/* Judul Bagian & Tombol Utama */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                {activeSection === 'links'
                  ? 'Kelola Tautan'
                  : activeSection === 'appearance'
                    ? 'Atur Tampilan'
                    : 'Musik Latar'}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] mt-1">
                {activeSection === 'links'
                  ? 'Tambah, edit, urutkan, dan pasang logo pada setiap tombol.'
                  : activeSection === 'appearance'
                    ? 'Sesuaikan header, posisi tombol, gaya kaca, dan pencahayaan halaman utama.'
                    : 'Pengaturan pemutaran otomatis musik latar untuk pengunjung.'}
              </p>
            </div>

            {activeSection === 'links' && (
              <button
                type="button"
                onClick={() => {
                  setEditingLink(null);
                  setIsModalOpen(true);
                }}
                disabled={isSaving}
                className="h-11 px-5 rounded-xl bg-[#0b5fff] hover:bg-[#1e6cff] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Tombol</span>
              </button>
            )}
          </div>

          {/* Notifikasi Error / Sukses */}
          {(syncError || statusMessage) && (
            <div
              className={`mb-6 rounded-xl px-4 py-3 text-sm border backdrop-blur-md ${
                statusMessage?.type === 'success'
                  ? 'bg-emerald-500/22 border-emerald-400/45 text-emerald-50'
                  : 'bg-red-500/24 border-red-400/45 text-red-50'
              }`}
            >
              {statusMessage ? statusMessage.text : syncError}
            </div>
          )}

          {activeSection === 'links' && (
            <div className="space-y-5">
              {isLoadingLinks ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((s) => (
                    <div
                      key={s}
                      className="h-20 rounded-2xl bg-[#091220]/60 backdrop-blur-xl border border-white/15 animate-pulse"
                    />
                  ))}
                </div>
              ) : !hasRemoteData || links.length === 0 ? (
                <div className="rounded-2xl bg-[#091220]/74 backdrop-blur-2xl border border-white/20 py-14 px-6 text-center space-y-4 shadow-2xl">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-white/95 flex items-center justify-center">
                    <DoorIcon size={34} />
                  </div>
                  <div>
                    <p className="text-base font-semibold text-white">
                      Belum ada tombol tautan.
                    </p>
                    <p className="text-sm text-white/65 mt-1 max-w-md mx-auto">
                      Tambahkan tombol pertama Anda lengkap dengan deskripsi dan logo,
                      atau muat contoh bawaan.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLink(null);
                        setIsModalOpen(true);
                      }}
                      className="h-10 px-5 rounded-xl bg-white hover:bg-white/90 text-black text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Tombol Pertama</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSeedDefaults()}
                      disabled={isSaving}
                      className="h-10 px-4 rounded-xl bg-white/[0.1] hover:bg-white/[0.18] border border-white/20 text-sm font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Muat Contoh ({DEFAULT_LINKS.length})
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="space-y-3">
                  {links.map((link, index) => (
                    <li
                      key={link.id}
                      className="rounded-2xl bg-[#091220]/74 backdrop-blur-2xl border border-white/18 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <span className="font-mono-code text-xs text-white/45 tabular-nums shrink-0 w-5">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="w-12 h-12 rounded-xl bg-white/92 border border-white/60 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                          <LinkLogoPreview iconUrl={link.iconUrl} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-base font-semibold text-white truncate">
                            {link.title}
                          </div>
                          {link.description && (
                            <p className="text-xs text-white/70 line-clamp-1 mt-0.5">
                              {link.description}
                            </p>
                          )}
                          <div className="text-[11px] text-white/45 font-mono-code truncate mt-0.5">
                            {getDisplayHost(link.url)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 shrink-0 pl-8 sm:pl-0">
                        <button
                          type="button"
                          onClick={() => handleMoveLink(index, 'up')}
                          disabled={index === 0 || isSaving}
                          className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] flex items-center justify-center text-white/75 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          aria-label={`Geser ${link.title} ke atas`}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveLink(index, 'down')}
                          disabled={index === links.length - 1 || isSaving}
                          className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] flex items-center justify-center text-white/75 hover:text-white disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          aria-label={`Geser ${link.title} ke bawah`}
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLink(link);
                            setIsModalOpen(true);
                          }}
                          disabled={isSaving}
                          className="h-9 px-3 rounded-lg bg-white/[0.1] hover:bg-white text-white hover:text-black text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLink(link.id)}
                          disabled={isSaving}
                          className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-red-500/25 flex items-center justify-center text-white/65 hover:text-red-100 transition-colors cursor-pointer"
                          aria-label={`Hapus ${link.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* Cadangan Tautan */}
              <div className="rounded-2xl bg-[#091220]/60 backdrop-blur-xl border border-white/15 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-white/70">
                  Cadangkan atau pulihkan daftar tombol:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="h-9 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedJson ? 'Tersalin' : 'Salin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="h-9 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Impor</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'appearance' && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl bg-[#091220]/76 backdrop-blur-2xl border border-white/20 p-5 sm:p-8 shadow-2xl space-y-7"
            >
              {/* Teks Halaman */}
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-white/90 mb-2">
                    Subjudul Halaman
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={draftSettings.tagline}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, tagline: e.target.value }))
                    }
                    placeholder="Satu pintu untuk semua tautan penting Anda."
                    className="w-full h-11 px-4 rounded-xl bg-white/[0.08] border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#3b82ff]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-white/90 mb-2">
                    Teks Copyright (Tengah Bawah)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={draftSettings.footerText}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, footerText: e.target.value }))
                    }
                    placeholder="© 2026 satupintu.click"
                    className="w-full h-11 px-4 rounded-xl bg-white/[0.08] border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#3b82ff]"
                  />
                </div>
              </div>

              {/* Posisi, Gaya Tombol, & Ukuran Logo */}
              <div className="space-y-5 pt-4 border-t border-white/12">
                <div>
                  <span className="block text-sm font-medium text-white/90 mb-2.5">
                    Posisi Barisan Tombol
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {POSITION_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setDraftSettings((prev) => ({ ...prev, linkPosition: opt.value }))
                        }
                        className={`h-10 px-3 rounded-xl text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                          draftSettings.linkPosition === opt.value
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.06] text-white/80 border-white/15 hover:bg-white/[0.12]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <span className="block text-sm font-medium text-white/90 mb-2.5">
                      Gaya Tombol
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {BUTTON_STYLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraftSettings((prev) => ({ ...prev, buttonStyle: opt.value }))
                          }
                          className={`h-10 px-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            draftSettings.buttonStyle === opt.value
                              ? 'bg-white text-black border-white'
                              : 'bg-white/[0.06] text-white/80 border-white/15 hover:bg-white/[0.12]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-white/90 mb-2.5">
                      Ukuran Logo Header
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {LOGO_SIZE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraftSettings((prev) => ({ ...prev, logoSize: opt.value }))
                          }
                          className={`h-10 px-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            draftSettings.logoSize === opt.value
                              ? 'bg-white text-black border-white'
                              : 'bg-white/[0.06] text-white/80 border-white/15 hover:bg-white/[0.12]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Pencahayaan Wallpaper */}
              <div className="grid gap-5 sm:grid-cols-2 pt-4 border-t border-white/12">
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-white/90">Kecerahan Wallpaper</span>
                    <span className="font-mono-code text-xs text-white/75 tabular-nums">
                      {Math.round(draftSettings.bgBrightness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.6}
                    step={0.05}
                    value={draftSettings.bgBrightness}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        bgBrightness: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-white cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-white/90">Lapisan Gelap Overlay</span>
                    <span className="font-mono-code text-xs text-white/75 tabular-nums">
                      {Math.round(draftSettings.bgOverlayOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.75}
                    step={0.05}
                    value={draftSettings.bgOverlayOpacity}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        bgOverlayOpacity: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-white cursor-pointer"
                  />
                </div>
              </div>

              {/* Toggle Elemen */}
              <div className="space-y-3 pt-4 border-t border-white/12">
                {[
                  {
                    key: 'showDoorIcon' as const,
                    label: 'Tampilkan logo pada setiap tombol',
                  },
                  {
                    key: 'showDescription' as const,
                    label: 'Tampilkan deskripsi singkat di bawah nama tombol',
                  },
                  {
                    key: 'showUrlPreview' as const,
                    label: 'Tampilkan alamat URL jika deskripsi kosong',
                  },
                  {
                    key: 'showMusicButton' as const,
                    label: 'Tampilkan tombol musik di header',
                  },
                ].map((toggle) => {
                  const checked = draftSettings[toggle.key];
                  return (
                    <label
                      key={toggle.key}
                      className="flex items-center justify-between gap-4 py-1 cursor-pointer select-none"
                    >
                      <span className="text-sm text-white/85">{toggle.label}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        onClick={() =>
                          setDraftSettings((prev) => ({
                            ...prev,
                            [toggle.key]: !prev[toggle.key],
                          }))
                        }
                        className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                          checked ? 'bg-[#0b5fff]' : 'bg-white/20'
                        }`}
                      >
                        <span
                          className={`block w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                            checked ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </label>
                  );
                })}
              </div>

              {/* Wallpaper Kustom Windows & HP */}
              <div className="space-y-4 pt-4 border-t border-white/12">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Wallpaper Kustom Windows & HP
                  </h3>
                  <p className="text-xs text-white/60 mt-1">
                    Kosongkan kolom untuk memakai wallpaper bawaan. Mode layar saat ini:{' '}
                    {isMobileViewport ? 'HP (9:16)' : 'Windows (16:9)'}.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-white/80">
                      <span className="inline-flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5" />
                        Windows (16:9)
                      </span>
                      <select
                        value={draftSettings.desktopBgType}
                        onChange={(e) =>
                          setDraftSettings((prev) => ({
                            ...prev,
                            desktopBgType: e.target.value as BackgroundMediaType,
                          }))
                        }
                        className="bg-white/[0.1] border border-white/20 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                      >
                        <option value="image" className="bg-[#0a0d12]">Foto</option>
                        <option value="video" className="bg-[#0a0d12]">Video</option>
                        <option value="gif" className="bg-[#0a0d12]">GIF</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={draftSettings.desktopBgUrl}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({ ...prev, desktopBgUrl: e.target.value }))
                      }
                      placeholder="https://... atau /media/windows.mp4"
                      className="w-full h-10 px-3 rounded-xl bg-white/[0.08] border border-white/20 text-xs font-mono-code text-white placeholder:text-white/35 focus:outline-none focus:border-[#3b82ff]"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-white/80">
                      <span className="inline-flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5" />
                        HP (9:16)
                      </span>
                      <select
                        value={draftSettings.mobileBgType}
                        onChange={(e) =>
                          setDraftSettings((prev) => ({
                            ...prev,
                            mobileBgType: e.target.value as BackgroundMediaType,
                          }))
                        }
                        className="bg-white/[0.1] border border-white/20 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                      >
                        <option value="image" className="bg-[#0a0d12]">Foto</option>
                        <option value="video" className="bg-[#0a0d12]">Video</option>
                        <option value="gif" className="bg-[#0a0d12]">GIF</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={draftSettings.mobileBgUrl}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({ ...prev, mobileBgUrl: e.target.value }))
                      }
                      placeholder="https://... atau /media/mobile.mp4"
                      className="w-full h-10 px-3 rounded-xl bg-white/[0.08] border border-white/20 text-xs font-mono-code text-white placeholder:text-white/35 focus:outline-none focus:border-[#3b82ff]"
                    />
                  </div>
                </div>
              </div>

              {/* Tombol Simpan */}
              <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void handleResetSettings()}
                  disabled={isSaving}
                  className="h-10 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-xs sm:text-sm font-medium text-white/85 inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Bawaan</span>
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-11 px-6 rounded-xl bg-[#0b5fff] hover:bg-[#1e6cff] disabled:opacity-60 text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Tampilan'}
                </button>
              </div>
            </form>
          )}

          {activeSection === 'music' && (
            <div className="rounded-2xl bg-[#091220]/76 backdrop-blur-2xl border border-white/20 p-6 sm:p-8 shadow-2xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/12">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    File Musik: samurai.mp3
                  </h2>
                  <p className="text-xs sm:text-sm text-white/65 mt-1">
                    Musik otomatis menyala saat website dibuka dan langsung berhenti ketika
                    pengunjung pindah tab, minimize, atau menutup jendela.
                  </p>
                </div>
                <BackgroundAudioButton />
              </div>

              <div className="text-sm text-white/80 leading-relaxed space-y-2">
                <p>
                  Letakkan file musik Anda di folder:{' '}
                  <span className="font-mono-code text-white">public/media/samurai.mp3</span>
                </p>
                <p className="text-xs text-white/60">
                  Selama file belum dimasukkan, musik atmosfer Japanese Samurai bawaan
                  otomatis diputar sebagai cadangan. Pengaturan volume dan nama file bisa
                  diubah di <span className="font-mono-code text-white/85">src/config/audio.ts</span>.
                </p>
              </div>
            </div>
          )}
        </main>

        <footer className="w-full px-5 py-5 text-center text-xs text-white/70 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
          {siteSettings.footerText}
        </footer>
      </div>

      <LinkFormModal
        isOpen={isModalOpen}
        editingLink={editingLink}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveLink}
        onDelete={handleDeleteLink}
      />
    </div>
  );
};
