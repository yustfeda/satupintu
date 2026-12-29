import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { type LinkItem, normalizeUrl } from '../config/links';

interface LinkFormModalProps {
  isOpen: boolean;
  editingLink: LinkItem | null;
  onClose: () => void;
  onSave: (data: Omit<LinkItem, 'id'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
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
  const [openInNewTab, setOpenInNewTab] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingLink) {
      setTitle(editingLink.title);
      setUrl(editingLink.url);
      setDescription(editingLink.description ?? '');
      setOpenInNewTab(editingLink.openInNewTab);
    } else {
      setTitle('');
      setUrl('');
      setDescription('');
      setOpenInNewTab(true);
    }
    setError(null);
    setConfirmDelete(false);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Judul tautan wajib diisi (contoh: Aksara).');
      return;
    }

    const normalized = normalizeUrl(url);
    if (!normalized) {
      setError('Masukkan alamat URL yang valid (contoh: https://aksara.id atau aksara.id).');
      return;
    }

    onSave(
      {
        title: cleanTitle,
        url: normalized,
        description: description.trim() || undefined,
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
        className="absolute inset-0 bg-black/72 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#0c0f14]/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-6 sm:p-8 text-white">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2
              id="link-form-title"
              className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white"
            >
              {editingLink ? 'Edit Tautan' : 'Tambah Tautan Baru'}
            </h2>
            <p className="text-sm text-white/60 mt-1">
              Saat diklik pengunjung, tombol akan langsung mengarah ke URL tujuan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="link-title-input"
              className="block text-sm font-medium text-white/85 mb-2"
            >
              Judul Tautan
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
              className="w-full h-12 px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white placeholder:text-white/35 focus:outline-none focus:border-white/55 focus:bg-white/[0.09] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="link-url-input"
              className="block text-sm font-medium text-white/85 mb-2"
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
              className="w-full h-12 px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white font-mono-code text-sm placeholder:text-white/35 focus:outline-none focus:border-white/55 focus:bg-white/[0.09] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="link-desc-input"
              className="block text-sm font-medium text-white/85 mb-2"
            >
              Keterangan Singkat <span className="text-white/40 font-normal">(opsional)</span>
            </label>
            <input
              id="link-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Platform utama dan catatan karya pilihan"
              maxLength={100}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.06] border border-white/15 text-white placeholder:text-white/35 focus:outline-none focus:border-white/55 focus:bg-white/[0.09] transition-colors"
            />
          </div>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer select-none">
            <span className="text-sm text-white/80">Buka tautan di tab baru</span>
            <button
              type="button"
              role="switch"
              aria-checked={openInNewTab}
              onClick={() => setOpenInNewTab((prev) => !prev)}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                openInNewTab ? 'bg-white' : 'bg-white/20'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full transition-transform duration-200 ${
                  openInNewTab
                    ? 'translate-x-6 bg-black'
                    : 'translate-x-1 bg-white'
                }`}
              />
            </button>
          </label>

          {error && (
            <div className="rounded-xl bg-red-500/12 border border-red-400/35 px-4 py-3 text-sm text-red-200">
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
                    className="h-11 px-4 rounded-xl bg-red-500/90 hover:bg-red-500 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Yakin Hapus
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-red-500/18 border border-white/12 hover:border-red-400/40 text-white/75 hover:text-red-200 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                className="h-11 px-6 rounded-xl bg-white hover:bg-white/90 text-black text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {editingLink ? 'Simpan Perubahan' : 'Simpan Tautan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
