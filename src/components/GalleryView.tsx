import { useMemo, useState } from 'react';
import { Download, ImagePlus, Search, Trash2, X, Check } from 'lucide-react';
import { TATTOO_STYLE_OPTIONS, type FlashArtwork } from '../types';
import { triggerImageDownload } from '../lib/imageUtils';

interface GalleryViewProps {
  items: FlashArtwork[];
  loading: boolean;
  isVerified: boolean;
  onDelete: (artId: string) => Promise<void>;
  onRename: (artId: string, newTitle: string) => Promise<void>;
  onUseAsReference: (art: FlashArtwork) => void;
  onOpenAccount: () => void;
}

export function GalleryView({
  items,
  loading,
  isVerified,
  onDelete,
  onRename,
  onUseAsReference,
  onOpenAccount,
}: GalleryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [styleFilter, setStyleFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<FlashArtwork | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const styleOk = styleFilter === 'ALL' || item.category === styleFilter;
      const textOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return styleOk && textOk;
    });
  }, [items, searchQuery, styleFilter]);

  if (!isVerified) {
    return (
      <div className="max-w-xl mx-auto bg-[#131010] border border-[#3a2822] rounded-2xl p-8 text-center space-y-4 shadow-[0_10px_36px_rgba(0,0,0,0.6)]">
        <h2 className="font-gothic text-4xl text-[#e05238]">Personal Flash Vault</h2>
        <p className="text-sm text-[#a8968b]">
          Sign in and verify both your email and phone number to save, organize, and export your
          generated tattoo flash artwork.
        </p>
        <button
          type="button"
          onClick={onOpenAccount}
          className="min-h-[44px] px-5 py-2.5 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl cursor-pointer"
        >
          Open Account &amp; Verification
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col items-center text-center gap-4">
        <div>
          <h2 className="font-gothic text-4xl tracking-wide text-[#e05238]">
            Saved Flash Vault
          </h2>
          <p className="text-xs text-[#a8968b] font-mono-tabular mt-1">
            {items.length} saved piece{items.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="w-full max-w-md relative">
          <Search className="w-4 h-4 text-[#8c796e] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search flash titles or prompts..."
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 bg-[#131010] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] placeholder:text-[#6f5d54] outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter gallery by tattoo style"
          className="flex flex-wrap items-center justify-center gap-2 max-w-4xl"
        >
          <button
            type="button"
            onClick={() => setStyleFilter('ALL')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
              styleFilter === 'ALL'
                ? 'bg-gradient-to-b from-red-700 to-red-900 border-[#e07a5f] text-white'
                : 'bg-[#0b0909] border-[#33241f] hover:border-[#7c3d28] text-[#d6c8be]'
            }`}
          >
            All Styles
          </button>
          {TATTOO_STYLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStyleFilter(opt.value)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                styleFilter === opt.value
                  ? 'bg-gradient-to-b from-red-700 to-red-900 border-[#e07a5f] text-white'
                  : 'bg-[#0b0909] border-[#33241f] hover:border-[#7c3d28] text-[#d6c8be]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-2xl bg-[#131010] border border-[#3a2822] animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#131010] border border-[#3a2822] rounded-2xl p-10 text-center space-y-2">
          <p className="font-gothic text-2xl text-[#f5efe8]">No Flash Artwork Found</p>
          <p className="text-xs text-[#a8968b]">
            {items.length === 0
              ? 'Generate tattoo flash in the Studio tab and save pieces here to build your portfolio.'
              : 'Try clearing your search or style filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((art) => (
            <article
              key={art.id}
              className="bg-[#131010] border border-[#3a2822] hover:border-[#7c3d28] rounded-2xl overflow-hidden flex flex-col transition-colors shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            >
              <button
                type="button"
                onClick={() => {
                  setSelected(art);
                  setEditingTitle(art.title);
                }}
                className="aspect-square w-full bg-[#090808] overflow-hidden cursor-pointer"
              >
                <img
                  src={art.imageDataUrl}
                  alt={art.title}
                  className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-200"
                  referrerPolicy="no-referrer"
                />
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-[#f5efe8] truncate">
                    {art.title}
                  </h3>
                  <p className="text-xs text-[#a8968b] truncate font-mono-tabular">
                    {art.category.replace(' Tattoo Style', '')} · {art.imageSize} ·{' '}
                    {art.aspectRatio}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onUseAsReference(art)}
                    className="flex-1 min-h-[42px] px-3 py-2 bg-[#0a0808] hover:bg-[#1f1614] border border-[#4a3228] text-[#f5efe8] text-xs font-medium rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-red-500" />
                    Reference
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerImageDownload(
                        art.imageDataUrl,
                        `${art.title.toLowerCase().replace(/\s+/g, '-')}.jpg`,
                      )
                    }
                    aria-label={`Download ${art.title}`}
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center bg-[#0a0808] hover:bg-[#1f1614] border border-[#4a3228] text-[#f5efe8] rounded-xl cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === art.id}
                    onClick={async () => {
                      setBusyId(art.id);
                      try {
                        await onDelete(art.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    aria-label={`Delete ${art.title}`}
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center bg-[#0a0808] hover:bg-red-950 border border-[#4a3228] hover:border-red-700 text-[#9e8b80] hover:text-red-400 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Inspection Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-[#110d0d] border border-[#3a2822] rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-[#3a2822] flex items-center justify-between gap-3 bg-[#181210]">
              <span className="text-xs text-[#b8a599] font-mono-tabular truncate">
                {selected.category} · {selected.imageSize} · {selected.aspectRatio}
              </span>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close artwork details"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#3a2822] text-[#a8968b] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="bg-[#090808] border border-[#2d1e19] rounded-xl p-3 flex items-center justify-center">
                <img
                  src={selected.imageDataUrl}
                  alt={selected.title}
                  className="max-h-[420px] w-auto object-contain rounded-lg"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={120}
                  value={editingTitle}
                  onChange={(e) => setEditingTitle(e.target.value)}
                  className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#090808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!editingTitle.trim()) return;
                    await onRename(selected.id, editingTitle.trim());
                    setSelected({ ...selected, title: editingTitle.trim() });
                  }}
                  className="min-h-[44px] px-4 py-2 bg-[#f5efe8] hover:bg-white text-[#090808] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Title
                </button>
              </div>

              <p className="text-xs text-[#b8a599] leading-relaxed">{selected.prompt}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
