import { useState } from 'react';
import { CreditCard, Crown, Play, X, Check } from 'lucide-react';
import {
  MONTHLY_SUBSCRIPTION_PRICE,
  SINGLE_GENERATION_PRICE,
  type BillingTransaction,
  type UserAccount,
} from '../types';

interface BillingModalProps {
  isOpen: boolean;
  account: UserAccount | null;
  transactions: BillingTransaction[];
  onClose: () => void;
  onSubscribeMonthly: () => Promise<void>;
  onBuySingleCredit: () => Promise<void>;
  onCancelSubscription: () => Promise<void>;
  onOpenRewardedAds?: () => void;
}

export function BillingModal({
  isOpen,
  account,
  transactions,
  onClose,
  onSubscribeMonthly,
  onBuySingleCredit,
  onCancelSubscription,
  onOpenRewardedAds,
}: BillingModalProps) {
  const [busyPlan, setBusyPlan] = useState<'monthly' | 'single' | 'cancel' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const freeLeft = Math.max(0, 10 - (account?.freeGenerationsUsed ?? 0));

  const runAction = async (
    plan: 'monthly' | 'single' | 'cancel',
    action: () => Promise<void>,
  ) => {
    setBusyPlan(plan);
    setErrorMsg(null);
    try {
      await action();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setBusyPlan(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="billing-heading"
    >
      <div className="w-full max-w-3xl bg-[#110d0d] border border-[#3a2822] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-5 border-b border-[#3a2822] flex items-center justify-center relative bg-[#181210]">
          <div className="text-center pr-10 sm:pr-0">
            <h2 id="billing-heading" className="font-gothic text-3xl sm:text-4xl tracking-wide text-[#e05238]">
              Studio Plans &amp; Generation Credits
            </h2>
            <p className="text-xs text-[#a8968b] mt-1 font-mono-tabular">
              Free Tier: {freeLeft}/10 remaining · Paid Credits: {account?.paidCredits ?? 0} ·{' '}
              {account?.subscriptionActive ? 'Pro Active' : 'No Active Subscription'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close billing modal"
            className="absolute right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#3a2822] text-[#a8968b] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Monthly Subscription */}
            <div className="bg-[#181210] border border-[#9c452d] rounded-2xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#f5efe8] inline-flex items-center gap-2">
                    <Crown className="w-4 h-4 text-[#e05238]" />
                    Pro Studio Monthly
                  </span>
                  <span className="font-mono-tabular text-xl font-bold text-white">
                    ${MONTHLY_SUBSCRIPTION_PRICE.toFixed(2)}
                    <span className="text-xs font-normal text-[#a8968b]">/mo</span>
                  </span>
                </div>
                <p className="text-xs text-[#b8a599] leading-relaxed">
                  Unlimited AI tattoo flash generations across all 15 styles in 1K, 2K, and 4K
                  resolutions after your 10 free pieces.
                </p>
                <ul className="space-y-2 text-xs text-[#e6dcd4]">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#e05238] shrink-0" />
                    <span>Unlimited flash generations &amp; Surprise Me concepts</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#e05238] shrink-0" />
                    <span>Removes all Google Ads while subscription is valid</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#e05238] shrink-0" />
                    <span>Reference image synthesis &amp; 4K studio export</span>
                  </li>
                </ul>
              </div>

              {account?.subscriptionActive ? (
                <button
                  type="button"
                  disabled={busyPlan !== null}
                  onClick={() => void runAction('cancel', onCancelSubscription)}
                  className="w-full min-h-[44px] py-2.5 px-4 border border-[#4a3228] hover:border-[#8c523b] text-[#f5efe8] text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {busyPlan === 'cancel' ? 'Updating...' : 'Cancel Monthly Subscription'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyPlan !== null}
                  onClick={() => void runAction('monthly', onSubscribeMonthly)}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {busyPlan === 'monthly'
                    ? 'Activating...'
                    : `Subscribe for $${MONTHLY_SUBSCRIPTION_PRICE.toFixed(2)}/mo`}
                </button>
              )}
            </div>

            {/* Single Pay-Per-Art Generation */}
            <div className="bg-[#141010] border border-[#3a2822] rounded-2xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#f5efe8] inline-flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#d6c8be]" />
                    Single Flash Credit
                  </span>
                  <span className="font-mono-tabular text-xl font-bold text-white">
                    ${SINGLE_GENERATION_PRICE.toFixed(2)}
                    <span className="text-xs font-normal text-[#a8968b]">/art</span>
                  </span>
                </div>
                <p className="text-xs text-[#b8a599] leading-relaxed">
                  No monthly subscription needed. Pay $1.00 for one custom tattoo flash generation
                  in 1K, 2K, or 4K whenever you need a piece.
                </p>
                <ul className="space-y-2 text-xs text-[#e6dcd4]">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#a8968b] shrink-0" />
                    <span>1 full-resolution tattoo flash artwork credit</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#a8968b] shrink-0" />
                    <span>Works with text prompts or uploaded reference images</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#a8968b] shrink-0" />
                    <span>Credits never expire in your verified account</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                disabled={busyPlan !== null}
                onClick={() => void runAction('single', onBuySingleCredit)}
                className="w-full min-h-[44px] py-2.5 px-4 bg-[#f5efe8] hover:bg-white text-[#090808] text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {busyPlan === 'single'
                  ? 'Processing...'
                  : `Buy 1 Flash Credit ($${SINGLE_GENERATION_PRICE.toFixed(2)})`}
              </button>
            </div>
          </div>

          {!account?.subscriptionActive &&
            freeLeft === 0 &&
            (account?.paidCredits ?? 0) === 0 &&
            onOpenRewardedAds && (
              <div className="bg-[#181210] border border-[#7c3d28] rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <h3 className="text-sm font-semibold text-[#f5efe8]">
                    Out of Credits? Watch 3 Google Ads for +1 Art Piece
                  </h3>
                  <p className="text-xs text-[#b8a599]">
                    Progress: {account?.adWatchesTowardCredit ?? 0} of 3 rewarded ads watched
                    toward your next free tattoo flash generation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenRewardedAds}
                  className="min-h-[44px] px-4 py-2.5 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  Watch Ads ({account?.adWatchesTowardCredit ?? 0}/3)
                </button>
              </div>
            )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-800/70 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {transactions.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#a8968b]">Recent Billing History</h3>
              <div className="border border-[#3a2822] rounded-xl divide-y divide-[#2d1e19]">
                {transactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="px-4 py-3 flex items-center justify-between text-xs text-[#d6c8be]"
                  >
                    <span>
                      {tx.type === 'subscription_monthly'
                        ? 'Pro Studio Monthly Subscription (Ad-Free)'
                        : tx.type === 'ad_reward'
                          ? 'Rewarded Ad Credit (3 Ads Watched)'
                          : 'Single Flash Generation Credit'}
                    </span>
                    <span className="font-mono-tabular text-[#f5efe8]">
                      ${tx.amountUsd.toFixed(2)} · Completed
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
