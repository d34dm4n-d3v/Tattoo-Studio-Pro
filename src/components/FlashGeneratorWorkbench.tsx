import { useRef, useState } from 'react';
import {
  Download,
  ImagePlus,
  Loader2,
  BookmarkPlus,
  Shuffle,
  Sparkles,
  Trash2,
  Sun,
  Moon,
  Lock,
  Play,
} from 'lucide-react';
import {
  FREE_GENERATION_LIMIT,
  SHOWCASE_FLASH_SHEETS,
  TATTOO_STYLE_OPTIONS,
  TATTOO_STYLES,
  type AspectRatioOption,
  type GeneratedFlashPreview,
  type ImageResolution,
  type TattooStyle,
  type UserAccount,
} from '../types';
import { readFileAsDataUrl, triggerImageDownload } from '../lib/imageUtils';

interface ReferenceDraft {
  dataUrl: string;
  mimeType: string;
  name: string;
}

interface FlashGeneratorWorkbenchProps {
  isAuthenticated: boolean;
  isFullyVerified: boolean;
  account: UserAccount | null;
  referenceImage: ReferenceDraft | null;
  onChangeReferenceImage: (ref: ReferenceDraft | null) => void;
  getIdToken: () => Promise<string | null>;
  onConsumeGenerationQuota: () => Promise<void>;
  onSaveToGallery: (preview: GeneratedFlashPreview) => Promise<void>;
  onOpenAccount: () => void;
  onOpenBilling: () => void;
  onOpenRewardedAds: () => void;
}

export function FlashGeneratorWorkbench({
  isAuthenticated,
  isFullyVerified,
  account,
  referenceImage,
  onChangeReferenceImage,
  getIdToken,
  onConsumeGenerationQuota,
  onSaveToGallery,
  onOpenAccount,
  onOpenBilling,
  onOpenRewardedAds,
}: FlashGeneratorWorkbenchProps) {
  const [category, setCategory] = useState<TattooStyle>(TATTOO_STYLES[0]);
  const [prompt, setPrompt] = useState('');
  const [imageSize, setImageSize] = useState<ImageResolution>('1K');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('1:1');
  const [backdropMode, setBackdropMode] = useState<'dark' | 'light'>('dark');

  const [generating, setGenerating] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [preview, setPreview] = useState<GeneratedFlashPreview | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const freeUsed = account?.freeGenerationsUsed ?? 0;
  const freeLeft = Math.max(0, FREE_GENERATION_LIMIT - freeUsed);
  const paidCredits = account?.paidCredits ?? 0;
  const hasPro = Boolean(account?.subscriptionActive);
  const hasGenerationAllowance = hasPro || freeLeft > 0 || paidCredits > 0;

  const ensureCanGenerate = (): boolean => {
    if (!isAuthenticated || !isFullyVerified) {
      onOpenAccount();
      setErrorMsg(
        'Please register or sign in with a verified email and phone number before generating flash art.',
      );
      return false;
    }
    if (!hasGenerationAllowance) {
      onOpenBilling();
      setErrorMsg(
        'All 10 free flash generations have been used. Subscribe for $9.99/mo (Ad-Free), purchase a $1.00 single credit, or watch 3 Google ads to earn 1 free flash credit.',
      );
      return false;
    }
    return true;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please upload a PNG, JPEG, or WEBP reference image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Reference image must be under 10 MB.');
      return;
    }
    try {
      const { dataUrl, mimeType } = await readFileAsDataUrl(file);
      onChangeReferenceImage({ dataUrl, mimeType, name: file.name });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const runFlashGeneration = async (
    targetPrompt: string,
    targetCategory: TattooStyle,
    suggestedTitle?: string,
  ) => {
    if (!ensureCanGenerate()) return;
    if (!targetPrompt.trim()) {
      setErrorMsg('Describe your tattoo flash concept or click Surprise Me.');
      return;
    }

    setGenerating(true);
    setErrorMsg(null);
    setSavedNotice(null);

    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      const res = await fetch('/api/flash/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: targetPrompt.trim(),
          category: targetCategory,
          imageSize,
          aspectRatio,
          referenceImage: referenceImage
            ? {
                data: referenceImage.dataUrl,
                mimeType: referenceImage.mimeType,
              }
            : undefined,
        }),
      });

      const data = (await res.json()) as {
        imageUrl?: string;
        artistNotes?: string;
        usedReferenceImage?: boolean;
        error?: string;
      };

      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Flash generation failed.');
      }

      await onConsumeGenerationQuota();

      const generatedTitle =
        suggestedTitle ||
        targetPrompt
          .trim()
          .split(/\s+/)
          .slice(0, 5)
          .join(' ')
          .replace(/[^\w\s-]/g, '') ||
        'Custom Studio Flash';

      setPreview({
        title: generatedTitle.slice(0, 120),
        prompt: targetPrompt.trim(),
        category: targetCategory,
        imageSize,
        aspectRatio,
        imageUrl: data.imageUrl,
        artistNotes: data.artistNotes,
        usedReferenceImage: Boolean(data.usedReferenceImage),
      });
      setCustomTitle(generatedTitle.slice(0, 120));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate tattoo flash.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSurpriseMe = async () => {
    if (!ensureCanGenerate()) return;
    setGenerating(true);
    setErrorMsg(null);
    setSavedNotice(null);

    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      const randomStyle = TATTOO_STYLES[Math.floor(Math.random() * TATTOO_STYLES.length)];
      const ideaRes = await fetch('/api/flash/surprise', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ category: randomStyle }),
      });

      const ideaData = (await ideaRes.json()) as {
        category?: TattooStyle;
        title?: string;
        prompt?: string;
        error?: string;
      };

      if (!ideaRes.ok || !ideaData.prompt) {
        throw new Error(ideaData.error || 'Could not create random flash concept.');
      }

      const chosenStyle = ideaData.category || randomStyle;
      setCategory(chosenStyle);
      setPrompt(ideaData.prompt);

      await runFlashGeneration(ideaData.prompt, chosenStyle, ideaData.title);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Surprise Me generation failed.');
      setGenerating(false);
    }
  };

  const handleEnhancePrompt = async () => {
    if (!isAuthenticated || !isFullyVerified) {
      onOpenAccount();
      return;
    }
    if (!prompt.trim()) {
      setErrorMsg('Enter a short idea first, then click Enhance.');
      return;
    }
    setEnhancing(true);
    setErrorMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign in again.');
      const res = await fetch('/api/flash/enhance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ prompt, category }),
      });
      const data = (await res.json()) as { enhancedPrompt?: string; error?: string };
      if (!res.ok || !data.enhancedPrompt) {
        throw new Error(data.error || 'Prompt enhancement failed.');
      }
      setPrompt(data.enhancedPrompt);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not enhance prompt.');
    } finally {
      setEnhancing(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      await onSaveToGallery({
        ...preview,
        title: customTitle.trim() || preview.title,
      });
      setSavedNotice('Saved to your account gallery vault.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save flash artwork.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Centered Studio Entitlement Strip */}
      <div className="bg-[#141010] border border-[#3a2822] rounded-2xl px-5 py-4 flex flex-col items-center text-center gap-3 max-w-3xl mx-auto shadow-[0_8px_30px_rgba(0,0,0,0.55)]">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#b5a398]">Studio Generation Allowance</p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-[#f5efe8] font-mono-tabular">
            {!isAuthenticated ? (
              <span>Sign in &amp; verify email + phone to unlock 10 free flash designs</span>
            ) : !isFullyVerified ? (
              <span className="text-amber-400">
                Verification incomplete — verify email and phone in Account to generate
              </span>
            ) : hasPro ? (
              <span className="text-red-400 font-semibold">
                Pro Studio Monthly Active · Unlimited Generations
              </span>
            ) : (
              <>
                <span>{freeLeft} of 10 Free Flash Pieces Remaining</span>
                <span aria-hidden="true" className="text-[#5c453c]">
                  ·
                </span>
                <span>{paidCredits} Single Credits ($1.00)</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
          {!isFullyVerified ? (
            <button
              type="button"
              onClick={onOpenAccount}
              className="min-h-[44px] px-5 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#b4533c]/60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Complete Verification
            </button>
          ) : (
            <>
              {!hasPro && freeLeft === 0 && paidCredits === 0 && (
                <button
                  type="button"
                  onClick={onOpenRewardedAds}
                  className="min-h-[44px] px-5 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#e07a5f]/70 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  Watch 3 Ads (+1 Credit · {account?.adWatchesTowardCredit ?? 0}/3)
                </button>
              )}
              <button
                type="button"
                onClick={onOpenBilling}
                className="min-h-[44px] px-5 py-2 border border-[#5c392d] bg-[#1a1311] hover:border-red-500 text-[#f5efe8] text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                {hasPro ? 'Pro Ad-Free · Manage Plan' : 'Pro $9.99/mo (No Ads) · $1/Art'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Centered Studio Workbench */}
      <div className="max-w-5xl mx-auto space-y-7">
        <section className="bg-[#131010] border border-[#3a2822] rounded-2xl p-5 sm:p-7 space-y-6 shadow-[0_10px_36px_rgba(0,0,0,0.6)]">
          {/* 15 Tattoo Flash Style Category Buttons */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[#f5efe8]">
                Tattoo Flash Style Category
              </span>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleSurpriseMe()}
                className="min-h-[44px] px-5 py-2 bg-[#1c1311] hover:bg-[#2a1915] border border-[#9c452d] text-[#f59e7a] hover:text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-red-500" />
                Surprise Me
              </button>
            </div>

            <div
              role="radiogroup"
              aria-label="Tattoo Flash Style Category"
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5"
            >
              {TATTOO_STYLE_OPTIONS.map((opt) => {
                const active = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategory(opt.value)}
                    className={`min-h-[56px] px-3 py-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-b from-red-700 to-red-900 border-[#e07a5f] text-white shadow-[0_0_20px_rgba(185,28,28,0.32)]'
                        : 'bg-[#0b0909] border-[#33241f] hover:border-[#7c3d28] text-[#e6dcd4] hover:bg-[#181210]'
                    }`}
                  >
                    <span className="text-xs sm:text-[13px] font-semibold leading-tight whitespace-nowrap truncate max-w-full">
                      {opt.label}
                    </span>
                    <span
                      className={`text-[11px] leading-tight whitespace-nowrap truncate max-w-full ${
                        active ? 'text-[#ffd9c8]' : 'text-[#9e8b80]'
                      }`}
                    >
                      {opt.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prompt Input + Low-Latency Flash-Lite Enhance */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="flash-prompt-input"
                className="block text-xs font-semibold text-[#d6c8be]"
              >
                Tattoo Flash Concept Prompt
              </label>
              <button
                type="button"
                disabled={enhancing || generating}
                onClick={() => void handleEnhancePrompt()}
                className="min-h-[36px] px-2.5 text-xs font-semibold text-[#f28466] hover:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {enhancing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {enhancing ? 'Refining...' : 'Enhance Prompt'}
              </button>
            </div>
            <textarea
              id="flash-prompt-input"
              rows={4}
              maxLength={1200}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Dagger piercing a crowned skull wrapped in thorny crimson roses, bold black ink linework..."
              className="w-full p-3.5 bg-[#0a0808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] placeholder:text-[#6f5d54] outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Reference Image Attachment */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#d6c8be]">
              Reference Image (Optional)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            {referenceImage ? (
              <div className="flex items-center justify-between gap-3 p-2.5 bg-[#0a0808] border border-[#4a3228] rounded-xl">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={referenceImage.dataUrl}
                    alt="Uploaded tattoo reference"
                    className="w-12 h-12 rounded-lg object-cover border border-[#6e4636] shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#f5efe8] truncate">
                      {referenceImage.name}
                    </p>
                    <p className="text-[11px] text-[#9e8b80]">
                      Traits &amp; composition guide active
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeReferenceImage(null)}
                  aria-label="Remove reference image"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#9e8b80] hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[52px] px-4 py-3 bg-[#0a0808] hover:bg-[#181210] border border-dashed border-[#5c3d32] hover:border-red-600 rounded-xl text-xs text-[#b8a599] hover:text-[#f5efe8] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-red-500 shrink-0" />
                Attach Reference Photo or Flash Sketch (PNG / JPG / WEBP)
              </button>
            )}
          </div>

          {/* Resolution (1K / 2K / 4K) & Aspect Ratio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#d6c8be]">
                Output Resolution
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0a0808] border border-[#3a2822] rounded-xl">
                {(['1K', '2K', '4K'] as ImageResolution[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setImageSize(size)}
                    className={`min-h-[42px] text-xs font-mono-tabular font-semibold rounded-lg transition-colors cursor-pointer ${
                      imageSize === size
                        ? 'bg-gradient-to-b from-red-600 to-red-800 text-white border border-[#e07a5f]/50'
                        : 'text-[#a8968b] hover:text-[#f5efe8]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#d6c8be]">
                Sheet Ratio
              </span>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#0a0808] border border-[#3a2822] rounded-xl">
                {(['1:1', '3:4', '4:3', '9:16'] as AspectRatioOption[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`min-h-[42px] text-xs font-mono-tabular font-semibold rounded-lg transition-colors cursor-pointer ${
                      aspectRatio === ratio
                        ? 'bg-[#f5efe8] text-[#090808]'
                        : 'text-[#a8968b] hover:text-[#f5efe8]'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-700/70 text-xs text-red-200 leading-relaxed text-center">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={generating}
            onClick={() => void runFlashGeneration(prompt, category)}
            className="w-full min-h-[52px] px-5 py-3 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-[0_6px_24px_rgba(185,28,28,0.35)]"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Inking Flash Sheet ({imageSize})...
              </>
            ) : (
              <span>Generate Tattoo Flash ({imageSize})</span>
            )}
          </button>
        </section>

        {/* Centered Flash Sheet Canvas */}
        <section className="bg-[#131010] border border-[#3a2822] rounded-2xl p-5 sm:p-7 flex flex-col justify-between space-y-5 shadow-[0_10px_36px_rgba(0,0,0,0.6)]">
          <div className="flex flex-col items-center text-center gap-3">
            <div>
              <h2 className="font-gothic text-4xl tracking-wide text-[#e05238]">
                {preview ? 'Generated Flash Sheet' : 'Studio Flash Board'}
              </h2>
              <p className="text-xs text-[#a8968b] mt-1">
                {preview
                  ? `${preview.category} · ${preview.imageSize} · ${preview.aspectRatio}`
                  : 'Select a signature flash specimen below or design your own'}
              </p>
            </div>

            {preview && (
              <div className="flex items-center gap-1 p-1 bg-[#0a0808] border border-[#3a2822] rounded-xl">
                <button
                  type="button"
                  onClick={() => setBackdropMode('dark')}
                  className={`min-h-[38px] px-3 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
                    backdropMode === 'dark'
                      ? 'bg-[#2a1f1c] text-white'
                      : 'text-[#a8968b] hover:text-[#f5efe8]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  Dark Matte
                </button>
                <button
                  type="button"
                  onClick={() => setBackdropMode('light')}
                  className={`min-h-[38px] px-3 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
                    backdropMode === 'light'
                      ? 'bg-[#f5efe8] text-[#090808]'
                      : 'text-[#a8968b] hover:text-[#f5efe8]'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  Light Table
                </button>
              </div>
            )}
          </div>

          {generating ? (
            <div className="flex-1 min-h-[340px] rounded-2xl border border-[#3a2822] bg-[#0a0808] flex flex-col items-center justify-center p-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
              <p className="font-gothic text-3xl text-[#f5efe8]">
                Rendering Flash Artwork...
              </p>
              <p className="text-xs text-[#a8968b] max-w-sm">
                Synthesizing {category} in {imageSize} resolution with stencil-grade contrast.
              </p>
            </div>
          ) : preview ? (
            <div className="space-y-4">
              <div
                className={`rounded-2xl border border-[#3a2822] p-4 flex items-center justify-center overflow-hidden transition-colors ${
                  backdropMode === 'light' ? 'bg-[#f5efe8]' : 'bg-[#0a0808]'
                }`}
              >
                <img
                  src={preview.imageUrl}
                  alt={preview.title}
                  className="max-h-[480px] w-auto object-contain rounded-xl"
                  referrerPolicy="no-referrer"
                />
              </div>

              {preview.artistNotes && (
                <p className="text-xs text-[#b8a599] leading-relaxed text-center">
                  {preview.artistNotes}
                </p>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="text"
                  maxLength={120}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Artwork title for gallery..."
                  className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#0a0808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] outline-none"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="min-h-[44px] px-4 py-2.5 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4" />
                  )}
                  {saving ? 'Saving...' : 'Save to Gallery'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerImageDownload(
                      preview.imageUrl,
                      `${(customTitle || preview.title).toLowerCase().replace(/\s+/g, '-')}-${preview.imageSize}.png`,
                    )
                  }
                  className="min-h-[44px] px-4 py-2.5 bg-[#f5efe8] hover:bg-white text-[#090808] text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              </div>

              {savedNotice && (
                <p className="text-xs text-emerald-400 font-medium text-center">{savedNotice}</p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
              {SHOWCASE_FLASH_SHEETS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => {
                    setCategory(item.category);
                    setPrompt(
                      `${item.title} tattoo flash sheet featuring dramatic black, white, grey, and crimson ink shading.`,
                    );
                  }}
                  className="group text-center bg-[#0a0808] border border-[#3a2822] hover:border-[#c2593f] rounded-2xl overflow-hidden transition-colors cursor-pointer flex flex-col"
                >
                  <div className="aspect-square w-full bg-[#131010] overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-3.5 space-y-1 text-center">
                    <h3 className="text-sm font-semibold text-[#f5efe8] truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#a8968b] truncate">
                      {item.category.replace(' Tattoo Style', '')} · {item.spec}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
