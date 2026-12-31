import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Trash2, X } from 'lucide-react';
import { type LinkItem, normalizeUrl, sanitizeIconUrl } from '../config/links';
import { DoorIcon } from './LogoMark';

interface LinkFormModalProps {
  isOpen: boolean;
  editingLink: LinkItem | null;
  onClose: () => void;
  onSave: (data: Omit<LinkItem, 'id'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

/**
 * Perkecil gambar logo yang diunggah menjadi maksimal 128x128px agar ringan
 * dan cepat dimuat di halaman pengunjung.
 */
function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      reject(new Error('Format gambar harus PNG, JPG, WEBP, atau GIF.'));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Ukuran file maksimal 4 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Tidak dapat membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.onload = () => {
        const maxDim = 128;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        try {
          const webp = canvas.toDataURL('image/webp', 0.88);
          if (webp.startsWith('data:image/webp')) {
            resolve(webp);
          } else {
            resolve(canvas.toDataURL('image/png'));
          }
        } catch {
          resolve(canvas.toDataURL('image/png'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const LinkFormModal: React.FC<LinkFormModalProps> = ({
  isOpen,
  editingLink,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [openInNewTab, setOpenInNewTab] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingLink) {
      setTitle(editingLink.title);
      setUrl(editingLink.url);
      setDescription(editingLink.description ?? '');
      setIconUrl(editingLink.iconUrl ?? '');
      setOpenInNewTab(editingLink.openInNewTab);
    } else {
      setTitle('');
      setUrl('');
      setDescription('');
      setIconUrl('');
      setOpenInNewTab(true);
    }
    setError(null);
    setConfirmDelete(false);
    setIsProcessingLogo(false);
  }, [isOpen, editingLink]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const previewSafeIcon = sanitizeIconUrl(iconUrl);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessingLogo(true);
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setIconUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    } finally {
      setIsProcessingLogo(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Nama tombol wajib diisi (contoh: Aksara).');
      return;
    }

    const normalized = normalizeUrl(url);
    if (!normalized) {
      setError('Masukkan alamat URL yang valid (contoh: https://aksara.id atau aksara.id).');
      return;
    }

    let safeIcon: string | undefined;
    if (iconUrl.trim()) {
      safeIcon = sanitizeIconUrl(iconUrl);
      if (!safeIcon) {
        setError('Logo tidak valid. Unggah file PNG/JPG/WEBP/GIF atau gunakan URL https:// yang valid.');
        return;
      }
    }

    onSave(
      {
        title: cleanTitle,
        url: normalized,
        description: description.trim() || undefined,
        iconUrl: safeIcon,
        openInNewTab,
      },
      editingLink?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-form-title"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#0b121e]/96 backdrop-blur-2xl border border-white/18 shadow-2xl p-6 sm:p-8 text-white">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2
              id="link-form-title"
              className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white"
            >
              {editingLink ? 'Edit Tombol Tautan' : 'Tambah Tombol Baru'}
            </h2>
            <p className="text-sm text-white/60 mt-1">
              Atur nama, deskripsi singkat, logo tombol, dan link tujuan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Logo Khusus Per Tombol */}
          <div className="rounded-xl bg-white/[0.04] border border-white/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-white/92 border border-white/60 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                  {previewSafeIcon ? (
                    <img
                      src={previewSafeIcon}
                      alt="Pratinjau logo tombol"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <DoorIcon size={28} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white">Logo Tombol</div>
                  <div className="text-xs text-white/55 truncate">
                    {previewSafeIcon ? 'Logo kustom aktif' : 'Ikon pintu bawaan'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessingLogo}
                  className="h-9 px-3 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{isProcessingLogo ? 'Memproses...' : 'Unggah'}</span>
                </button>
                {iconUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => setIconUrl('')}
                    className="h-9 w-9 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-white/75 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                    title="Kembalikan ke ikon pintu bawaan"
                    aria-label="Kembalikan ke ikon pintu bawaan"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void handleUploadLogo(e)}
              className="hidden"
            />

            <input
              type="text"
              value={iconUrl.startsWith('data:') ? '' : iconUrl}
              onChange={(e) => {
                setIconUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                iconUrl.startsWith('data:')
                  ? 'Gambar sudah diunggah (klik reset untuk ganti)'
                  : 'Atau tempel URL logo (https://...)'
              }
              className="w-full h-10 px-3 rounded-lg bg-white/[0.06] border border-white/12 text-xs font-mono-code text-white placeholder:text-white/35 focus:outline-none focus:border-white/50"
            />
          </div>

          <div>
            <label
              htmlFor="link-title-input"
              className="block text-sm font-medium text-white/90 mb-2"
            >
              Nama Tombol
            </label>
            <input
              id="link-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: Aksara"
              maxLength={60}
              autoFocus
              className="w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white placeholder:text-white/35 focus:outline-none focus:border-[#3b82ff] focus:bg-white/[0.09] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="link-desc-input"
              className="block text-sm font-medium text-white/90 mb-2"
            >
              Deskripsi Singkat <span className="text-white/45 font-normal">(tampil di bawah nama tombol)</span>
            </label>
            <input
              id="link-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Platform utama dan catatan karya pilihan"
              maxLength={120}
              className="w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white placeholder:text-white/35 focus:outline-none focus:border-[#3b82ff] focus:bg-white/[0.09] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="link-url-input"
              className="block text-sm font-medium text-white/90 mb-2"
            >
              Link Tujuan (URL)
            </label>
            <input
              id="link-url-input"
              type="text"
              inputMode="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: https://aksara.id"
              maxLength={500}
              className="w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white font-mono-code text-sm placeholder:text-white/35 focus:outline-none focus:border-[#3b82ff] focus:bg-white/[0.09] transition-colors"
            />
          </div>

          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer select-none">
            <span className="text-sm text-white/85">Buka tautan di tab baru</span>
            <button
              type="button"
              role="switch"
              aria-checked={openInNewTab}
              onClick={() => setOpenInNewTab((prev) => !prev)}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                openInNewTab ? 'bg-[#0b5fff]' : 'bg-white/20'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                  openInNewTab ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </label>

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/40 px-4 py-3 text-sm text-red-100">
              {error}
            </div>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              {editingLink && onDelete && (
                confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingLink.id);
                      onClose();
                    }}
                    className="h-11 px-4 rounded-xl bg-red-500 hover:bg-red-400 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Yakin Hapus
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-red-500/20 border border-white/12 hover:border-red-400/40 text-white/80 hover:text-red-100 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-white/85 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-11 px-6 rounded-xl bg-[#0b5fff] hover:bg-[#1e6cff] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {editingLink ? 'Simpan Perubahan' : 'Simpan Tombol'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
