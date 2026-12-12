import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Loader2, Play, ShieldCheck, Sparkles, X } from 'lucide-react';

interface GptRewardPayload {
  type: string;
  amount: number;
}

interface GptRewardedSlotReadyEvent {
  makeRewardedVisible: () => void;
}

interface GptRewardedSlotGrantedEvent {
  payload?: GptRewardPayload;
}

interface GptSlotRenderEndedEvent {
  slot: unknown;
  isEmpty: boolean;
}

interface GptPubAdsService {
  addEventListener: (eventType: string, listener: (event: unknown) => void) => void;
  removeEventListener: (eventType: string, listener: (event: unknown) => void) => void;
}

interface GoogleTagApi {
  cmd: Array<() => void>;
  apiReady?: boolean;
  enums: {
    OutOfPageFormat: {
      REWARDED: unknown;
    };
  };
  defineSlot: (
    adUnitPath: string,
    size: Array<[number, number]> | [number, number],
    optDiv: string,
  ) => { addService: (service: unknown) => unknown } | null;
  defineOutOfPageSlot: (
    adUnitPath: string,
    optFormat: unknown,
  ) => { addService: (service: unknown) => unknown } | null;
  pubads: () => GptPubAdsService;
  enableServices: () => void;
  display: (slotOrDiv: unknown) => void;
  destroySlots: (slots?: unknown[]) => boolean;
}

declare global {
  interface Window {
    googletag?: GoogleTagApi;
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const DEFAULT_GPT_REWARDED_UNIT = '/22639388115/rewarded_web_example';
const DEFAULT_GPT_BANNER_UNIT = '/6355419/Travel/Europe/France/Paris';

let gptLoadPromise: Promise<void> | null = null;
function loadGptScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.googletag?.apiReady) return Promise.resolve();
  if (gptLoadPromise) return gptLoadPromise;

  gptLoadPromise = new Promise((resolve, reject) => {
    window.googletag = window.googletag || ({ cmd: [] } as unknown as GoogleTagApi);
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="securepubads.g.doubleclick.net/tag/js/gpt.js"]',
    );
    if (existing) {
      window.googletag.cmd.push(() => resolve());
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
    script.async = true;
    script.onload = () => {
      window.googletag?.cmd.push(() => resolve());
    };
    script.onerror = () => {
      gptLoadPromise = null;
      reject(new Error('Google Ads script was blocked by an ad blocker or network setting.'));
    };
    document.head.appendChild(script);
  });

  return gptLoadPromise;
}

let adsenseLoadPromise: Promise<void> | null = null;
function loadAdSenseScript(clientId: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (adsenseLoadPromise) return adsenseLoadPromise;

  adsenseLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]',
    );
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      clientId,
    )}`;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => {
      adsenseLoadPromise = null;
      reject(new Error('AdSense script could not load.'));
    };
    document.head.appendChild(script);
  });

  return adsenseLoadPromise;
}

interface GoogleAdBannerProps {
  isAdFree: boolean;
  onUpgrade: () => void;
}

export function GoogleAdBanner({ isAdFree, onUpgrade }: GoogleAdBannerProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const slotDivId = `tsp-gpt-banner-${reactId}`;
  const adsenseClient = import.meta.env.VITE_ADSENSE_CLIENT_ID?.trim() || '';
  const adsenseSlot = import.meta.env.VITE_ADSENSE_BANNER_SLOT_ID?.trim() || '';
  const gptBannerPath =
    import.meta.env.VITE_GPT_BANNER_AD_UNIT_PATH?.trim() || DEFAULT_GPT_BANNER_UNIT;
  const useAdSense = Boolean(adsenseClient && adsenseSlot);
  const [adStatus, setAdStatus] = useState<'loading' | 'ready' | 'blocked'>('loading');

  useEffect(() => {
    if (isAdFree) return;

    let cancelled = false;
    let activeSlot: unknown = null;

    if (useAdSense) {
      loadAdSenseScript(adsenseClient)
        .then(() => {
          if (cancelled) return;
          try {
            window.adsbygoogle = window.adsbygoogle || [];
            window.adsbygoogle.push({});
            setAdStatus('ready');
          } catch {
            setAdStatus('blocked');
          }
        })
        .catch(() => {
          if (!cancelled) setAdStatus('blocked');
        });
      return () => {
        cancelled = true;
      };
    }

    loadGptScript()
      .then(() => {
        if (cancelled || !window.googletag) return;
        window.googletag.cmd.push(() => {
          const gt = window.googletag;
          if (!gt || cancelled) return;
          const isWide = typeof window !== 'undefined' && window.innerWidth >= 768;
          const size: [number, number] = isWide ? [728, 90] : [320, 50];
          const slot = gt.defineSlot(gptBannerPath, [size], slotDivId);
          if (!slot) {
            setAdStatus('blocked');
            return;
          }
          activeSlot = slot;
          slot.addService(gt.pubads());
          gt.enableServices();
          gt.display(slotDivId);
          setAdStatus('ready');
        });
      })
      .catch(() => {
        if (!cancelled) setAdStatus('blocked');
      });

    return () => {
      cancelled = true;
      if (activeSlot && window.googletag) {
        window.googletag.cmd.push(() => {
          if (activeSlot && window.googletag) {
            window.googletag.destroySlots([activeSlot]);
          }
        });
      }
    };
  }, [adsenseClient, adsenseSlot, gptBannerPath, isAdFree, slotDivId, useAdSense]);

  if (isAdFree) {
    return null;
  }

  return (
    <aside
      aria-label="Sponsored advertisement"
      className="max-w-5xl mx-auto bg-[#110d0d] border border-[#3a2822] rounded-2xl p-4 space-y-3 text-center"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9e8b80]">
        <span className="uppercase tracking-wider font-medium">
          Sponsored Google Ad · Supports Free Studio Access
        </span>
        <button
          type="button"
          onClick={onUpgrade}
          className="text-[#f59e7a] hover:text-white font-semibold underline cursor-pointer"
        >
          Remove All Ads ($9.99/mo Pro)
        </button>
      </div>

      <div className="min-h-[60px] flex items-center justify-center rounded-xl bg-[#090808] border border-[#2a1d19] px-2 py-2 overflow-hidden">
        {useAdSense ? (
          <ins
            className="adsbygoogle block w-full min-h-[50px]"
            data-ad-client={adsenseClient}
            data-ad-slot={adsenseSlot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        ) : (
          <div id={slotDivId} className="min-h-[50px] flex items-center justify-center" />
        )}

        {adStatus === 'blocked' && (
          <p className="text-xs text-[#9e8b80] px-3 py-2">
            Google Ad placement unavailable (ad blocker or strict tracking shield active). Upgrade
            to Pro ($9.99/mo) for an ad-free studio.
          </p>
        )}
      </div>
    </aside>
  );
}

interface RewardedAdModalProps {
  isOpen: boolean;
  adWatchesDone: number;
  onClose: () => void;
  onCompleteOneAdWatch: () => Promise<{ rewardedCredit: boolean }>;
}

export function RewardedAdModal({
  isOpen,
  adWatchesDone,
  onClose,
  onCompleteOneAdWatch,
}: RewardedAdModalProps) {
  const rewardedUnitPath =
    import.meta.env.VITE_GPT_REWARDED_AD_UNIT_PATH?.trim() || DEFAULT_GPT_REWARDED_UNIT;

  const [slotState, setSlotState] = useState<
    'loading' | 'ready' | 'playing' | 'saving' | 'error'
  >('loading');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Fetching verified Google Rewarded Ad...',
  );
  const [rewardNotice, setRewardNotice] = useState<string | null>(null);
  const [earnedCreditNow, setEarnedCreditNow] = useState(false);

  const readyEventRef = useRef<GptRewardedSlotReadyEvent | null>(null);
  const slotRef = useRef<unknown>(null);
  const grantedRef = useRef(false);
  const earnedCreditRef = useRef(false);

  const requestRewardedSlot = useCallback(async () => {
    setSlotState('loading');
    setStatusMessage('Loading next Google Rewarded Ad...');
    readyEventRef.current = null;
    grantedRef.current = false;

    try {
      await loadGptScript();
    } catch (err) {
      setSlotState('error');
      setStatusMessage(
        err instanceof Error
          ? err.message
          : 'Unable to load Google Ads. Please disable ad blockers and try again.',
      );
      return;
    }

    const gt = window.googletag;
    if (!gt) {
      setSlotState('error');
      setStatusMessage('Google Publisher Tag failed to initialize.');
      return;
    }

    gt.cmd.push(() => {
      if (slotRef.current) {
        gt.destroySlots([slotRef.current]);
        slotRef.current = null;
      }

      const slot = gt.defineOutOfPageSlot(rewardedUnitPath, gt.enums.OutOfPageFormat.REWARDED);
      if (!slot) {
        setSlotState('error');
        setStatusMessage(
          'Rewarded video ads are not supported by this browser window. Try Chrome on Android or disable strict tracking shields.',
        );
        return;
      }

      slotRef.current = slot;
      const pubads = gt.pubads();

      const onReady = (rawEvent: unknown) => {
        readyEventRef.current = rawEvent as GptRewardedSlotReadyEvent;
        setSlotState('ready');
        setStatusMessage('Google Rewarded Ad ready to play.');
      };

      const onGranted = async (_rawEvent: unknown) => {
        if (grantedRef.current) return;
        grantedRef.current = true;
        setSlotState('saving');
        setStatusMessage('Ad verified! Recording progress to your studio account...');
        try {
          const result = await onCompleteOneAdWatch();
          if (result.rewardedCredit) {
            earnedCreditRef.current = true;
            setEarnedCreditNow(true);
            setRewardNotice(
              '3/3 ads completed! +1 Tattoo Flash Credit has been added to your account.',
            );
          } else {
            setRewardNotice('Ad watch verified and saved toward your free flash credit.');
          }
        } catch (err) {
          setSlotState('error');
          setStatusMessage(
            err instanceof Error ? err.message : 'Failed to record rewarded ad credit.',
          );
        }
      };

      const onClosed = () => {
        pubads.removeEventListener('rewardedSlotReady', onReady);
        pubads.removeEventListener('rewardedSlotGranted', onGranted);
        pubads.removeEventListener('rewardedSlotClosed', onClosed);
        pubads.removeEventListener('slotRenderEnded', onRenderEnded);

        if (slotRef.current) {
          gt.destroySlots([slotRef.current]);
          slotRef.current = null;
        }

        if (earnedCreditRef.current) {
          setStatusMessage('Credit unlocked and ready in your studio account.');
          return;
        }

        if (!grantedRef.current) {
          setStatusMessage(
            'Ad was closed before finishing. Watch the full ad to earn progress.',
          );
        }
        void requestRewardedSlot();
      };

      const onRenderEnded = (rawEvent: unknown) => {
        const evt = rawEvent as GptSlotRenderEndedEvent;
        if (evt.slot === slot && evt.isEmpty) {
          setSlotState('error');
          setStatusMessage(
            'No Google rewarded ad inventory returned right now. Disable ad blockers or retry in a moment.',
          );
        }
      };

      pubads.addEventListener('rewardedSlotReady', onReady);
      pubads.addEventListener('rewardedSlotGranted', onGranted);
      pubads.addEventListener('rewardedSlotClosed', onClosed);
      pubads.addEventListener('slotRenderEnded', onRenderEnded);

      slot.addService(pubads);
      gt.enableServices();
      gt.display(slot);
    });
  }, [onCompleteOneAdWatch, rewardedUnitPath]);

  useEffect(() => {
    if (!isOpen) return;
    setRewardNotice(null);
    setEarnedCreditNow(false);
    earnedCreditRef.current = false;
    void requestRewardedSlot();

    return () => {
      if (slotRef.current && window.googletag) {
        window.googletag.cmd.push(() => {
          if (slotRef.current && window.googletag) {
            window.googletag.destroySlots([slotRef.current]);
            slotRef.current = null;
          }
        });
      }
    };
  }, [isOpen, requestRewardedSlot]);

  if (!isOpen) return null;

  const displayDone = earnedCreditNow ? 3 : adWatchesDone;
  const adsRemaining = Math.max(0, 3 - displayDone);

  const handlePlayAd = () => {
    if (!readyEventRef.current) return;
    setRewardNotice(null);
    setSlotState('playing');
    setStatusMessage('Playing Google Rewarded Ad...');
    readyEventRef.current.makeRewardedVisible();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rewarded-ad-heading"
    >
      <div className="w-full max-w-lg bg-[#110d0d] border border-[#3a2822] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-5 border-b border-[#3a2822] flex items-center justify-center relative bg-[#181210]">
          <div className="text-center pr-10 sm:pr-0">
            <h2
              id="rewarded-ad-heading"
              className="font-gothic text-3xl tracking-wide text-[#e05238]"
            >
              Watch 3 Ads for 1 Flash Credit
            </h2>
            <p className="text-xs text-[#a8968b] mt-1 font-mono-tabular">
              Progress: {displayDone} / 3 ads completed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rewarded ad modal"
            className="absolute right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#3a2822] text-[#a8968b] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-center">
          <div className="grid grid-cols-3 gap-2.5">
            {[1, 2, 3].map((step) => {
              const done = displayDone >= step;
              return (
                <div
                  key={step}
                  className={`py-3 px-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 ${
                    done
                      ? 'bg-gradient-to-b from-red-700 to-red-900 border-[#e07a5f] text-white'
                      : 'bg-[#090808] border-[#3a2822] text-[#9e8b80]'
                  }`}
                >
                  <span>Ad {step}</span>
                  <span className="text-[11px] font-normal">
                    {done ? 'Watched' : 'Pending'}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#d6c8be] leading-relaxed">
            {earnedCreditNow ? (
              <span>
                You completed all 3 Google rewarded ads and unlocked{' '}
                <strong className="text-[#f59e7a]">1 free tattoo flash credit</strong>!
              </span>
            ) : (
              <>
                Out of generation credits? Watch{' '}
                <strong className="text-white">{adsRemaining}</strong> more Google rewarded ad
                {adsRemaining === 1 ? '' : 's'} to earn{' '}
                <strong className="text-[#f59e7a]">1 free tattoo flash generation credit</strong>.
              </>
            )}
          </p>

          {rewardNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-700/70 text-xs text-emerald-200 flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{rewardNotice}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-[#090808] border border-[#2d1e19] text-xs text-[#b8a599]">
            {statusMessage}
          </div>

          {earnedCreditNow ? (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] px-5 py-3 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              Return to Studio &amp; Generate
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={slotState !== 'ready'}
                onClick={handlePlayAd}
                className="flex-1 min-h-[48px] px-5 py-3 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {slotState === 'loading' || slotState === 'saving' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {slotState === 'saving' ? 'Saving Reward...' : 'Loading Google Ad...'}
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Watch Ad {Math.min(3, adWatchesDone + 1)} of 3
                  </>
                )}
              </button>

              {slotState === 'error' && (
                <button
                  type="button"
                  onClick={() => void requestRewardedSlot()}
                  className="min-h-[48px] px-4 py-3 border border-[#4a3228] hover:border-[#8c523b] text-[#f5efe8] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Retry Ad
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-center gap-2 text-[11px] text-[#8c796e]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#c2593f]" />
            <span>Pro subscribers ($9.99/mo) enjoy unlimited generations with zero ads.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
