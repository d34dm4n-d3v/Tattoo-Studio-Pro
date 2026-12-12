import { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  linkWithPhoneNumber,
  RecaptchaVerifier,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import { CheckCircle2, Mail, Phone, RefreshCw, ShieldCheck, LogOut } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import type { UserAccount, UserPrivateInfo } from '../types';

interface AuthVerificationPanelProps {
  user: User | null;
  account: UserAccount | null;
  privateInfo: UserPrivateInfo | null;
  onSyncProfile: (u: User, overrides?: { phoneNumber?: string; phoneVerified?: boolean }) => Promise<void>;
  onOpenBilling: () => void;
  onOpenTerms: () => void;
}

export function AuthVerificationPanel({
  user,
  account,
  privateInfo,
  onSyncProfile,
  onOpenBilling,
  onOpenTerms,
}: AuthVerificationPanelProps) {
  const [authMode, setAuthMode] = useState<'register' | 'signin'>('register');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerId = 'studio-phone-recaptcha';

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await onSyncProfile(cred.user);
      setStatusMsg('Signed in with Google.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (authMode === 'register') {
        const trimmedName = displayName.trim() || email.split('@')[0] || 'Studio Artist';
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: trimmedName.slice(0, 80) });
        await sendEmailVerification(cred.user);
        await onSyncProfile(cred.user);
        setStatusMsg(
          'Account created! A verification link has been sent to your email. Please verify your inbox, then click Refresh Status.',
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await onSyncProfile(cred.user);
        setStatusMsg('Signed in successfully.');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendEmail = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await sendEmailVerification(user);
      setStatusMsg('Verification email resent. Check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await user.reload();
      await user.getIdToken(true);
      await onSyncProfile(auth.currentUser || user);
      setStatusMsg(
        auth.currentUser?.emailVerified
          ? 'Email verification confirmed.'
          : 'Email not verified yet. Please click the link sent to your inbox.',
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSendPhoneCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const normalized = phoneInput.trim();
    if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
      setErrorMsg('Enter a valid phone number in international E.164 format (e.g. +15551234567).');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;
      const result = await linkWithPhoneNumber(user, normalized, verifier);
      setConfirmationResult(result);
      setStatusMsg(`SMS verification code sent to ${normalized}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPhoneCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !confirmationResult) return;
    if (!/^\d{6}$/.test(smsCode.trim())) {
      setErrorMsg('Enter the 6-digit verification code from your SMS.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const cred = await confirmationResult.confirm(smsCode.trim());
      await cred.user.getIdToken(true);
      await onSyncProfile(cred.user, {
        phoneNumber: cred.user.phoneNumber || phoneInput.trim(),
        phoneVerified: true,
      });
      setConfirmationResult(null);
      setSmsCode('');
      setStatusMsg('Phone number verified and linked to your studio account.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const emailVerified = Boolean(user?.emailVerified || privateInfo?.emailVerified);
  const phoneVerified = Boolean(user?.phoneNumber || privateInfo?.phoneVerified);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto bg-[#131010] border border-[#3a2822] rounded-2xl p-6 space-y-6 shadow-[0_10px_36px_rgba(0,0,0,0.6)]">
        <div className="space-y-1 text-center">
          <h2 className="font-gothic text-4xl tracking-wide text-[#e05238]">
            Studio Account &amp; Verification
          </h2>
          <p className="text-sm text-[#a8968b]">
            Register with a verified email and phone number to unlock 10 free flash art
            generations and your personal gallery vault.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="w-full min-h-[48px] px-4 py-3 bg-[#f5efe8] hover:bg-white text-[#090808] font-semibold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50"
        >
          Continue with Google (Instant Verified Email)
        </button>

        <div className="flex items-center gap-3 text-xs text-[#8c796e]">
          <span className="h-px flex-1 bg-[#3a2822]" />
          <span>or use email &amp; password</span>
          <span className="h-px flex-1 bg-[#3a2822]" />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0a0808] rounded-xl border border-[#3a2822]">
          <button
            type="button"
            onClick={() => setAuthMode('register')}
            className={`flex-1 min-h-[44px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              authMode === 'register'
                ? 'bg-gradient-to-b from-red-600 to-red-800 text-white'
                : 'text-[#a8968b] hover:text-[#f5efe8]'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => setAuthMode('signin')}
            className={`flex-1 min-h-[44px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              authMode === 'signin'
                ? 'bg-gradient-to-b from-red-600 to-red-800 text-white'
                : 'text-[#a8968b] hover:text-[#f5efe8]'
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-3">
          {authMode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#d6c8be] mb-1">
                Artist / Client Name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Damien Vance"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#090808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] placeholder:text-[#6f5d54] outline-none"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[#d6c8be] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="studio@example.com"
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#090808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] placeholder:text-[#6f5d54] outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#d6c8be] mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#090808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] placeholder:text-[#6f5d54] outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] px-4 py-3 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white font-semibold text-sm rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Processing...' : authMode === 'register' ? 'Register & Send Verification' : 'Sign In'}
          </button>
        </form>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-800/70 text-xs text-red-200 leading-relaxed">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-[#0a0808] border border-[#4a3228] text-xs text-[#f5efe8] leading-relaxed">
            {statusMsg}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div id={recaptchaContainerId} />

      <div className="bg-[#131010] border border-[#3a2822] rounded-2xl p-6 flex flex-col items-center text-center gap-4 shadow-[0_10px_36px_rgba(0,0,0,0.6)]">
        <div className="space-y-1">
          <h2 className="font-gothic text-4xl tracking-wide text-[#e05238]">
            {account?.displayName || user.displayName || 'Studio Member'}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#a8968b]">
            <span>{user.email || privateInfo?.email}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {account?.subscriptionActive
                ? 'Pro Subscription ($9.99/mo)'
                : `${Math.max(0, 10 - (account?.freeGenerationsUsed ?? 0))} of 10 Free Left`}
            </span>
            {(account?.paidCredits ?? 0) > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#f59e7a]">
                  {account?.paidCredits} Paid Credit{account?.paidCredits === 1 ? '' : 's'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenBilling}
            className="min-h-[44px] px-4 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap"
          >
            Plans &amp; Credits
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="min-h-[44px] px-3.5 py-2 border border-[#4a3228] hover:border-[#8c523b] text-[#e6dcd4] text-xs font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Verification Steps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Email Verification Card */}
        <div className="bg-[#131010] border border-[#3a2822] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-red-500" />
              <h3 className="text-sm font-semibold text-[#f5efe8]">Email Verification</h3>
            </div>
            <span
              className={`text-xs font-medium ${
                emailVerified ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {emailVerified ? 'Verified' : 'Pending'}
            </span>
          </div>
          <p className="text-xs text-[#a8968b] leading-relaxed">
            {user.email || privateInfo?.email || 'No email attached'}
          </p>
          {!emailVerified && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleResendEmail}
                className="min-h-[44px] px-3.5 py-2 bg-[#1e1614] hover:bg-[#2a1d19] border border-[#4a3228] text-[#f5efe8] text-xs font-medium rounded-xl cursor-pointer"
              >
                Resend Email
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRefreshVerification}
                className="min-h-[44px] px-3.5 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white text-xs font-medium rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh Status
              </button>
            </div>
          )}
          {emailVerified && (
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Email verified for studio generation and vault access.</span>
            </div>
          )}
        </div>

        {/* Phone Verification Card */}
        <div className="bg-[#131010] border border-[#3a2822] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-red-500" />
              <h3 className="text-sm font-semibold text-[#f5efe8]">Phone Verification</h3>
            </div>
            <span
              className={`text-xs font-medium ${
                phoneVerified ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {phoneVerified ? 'Verified' : 'Required'}
            </span>
          </div>

          {phoneVerified ? (
            <div className="space-y-2">
              <p className="text-xs font-mono-tabular text-[#d6c8be]">
                {user.phoneNumber || privateInfo?.phoneNumber}
              </p>
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Phone number verified via SMS.</span>
              </div>
            </div>
          ) : !confirmationResult ? (
            <form onSubmit={handleSendPhoneCode} className="space-y-3">
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+15551234567"
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#090808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm font-mono-tabular text-[#f5efe8] placeholder:text-[#6f5d54] outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] px-4 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Sending SMS...' : 'Send SMS Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmPhoneCode} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={smsCode}
                onChange={(e) => setSmsCode(e.target.value)}
                placeholder="6-digit SMS code"
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#090808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm font-mono-tabular text-[#f5efe8] placeholder:text-[#6f5d54] outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 min-h-[44px] px-4 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Confirm Code
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmationResult(null)}
                  className="min-h-[44px] px-3 py-2 border border-[#4a3228] text-[#d6c8be] text-xs rounded-xl cursor-pointer"
                >
                  Change
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800/70 text-xs text-red-200 leading-relaxed">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-4 rounded-xl bg-[#131010] border border-[#4a3228] text-xs text-[#f5efe8] leading-relaxed">
          {statusMsg}
        </div>
      )}

      <div className="bg-[#131010] border border-[#3a2822] rounded-2xl p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-[#c2593f] shrink-0" />
          <div className="text-xs text-[#a8968b]">
            Developer Liability Waiver &amp; Terms accepted{' '}
            {account?.termsAcceptedAt
              ? `on ${new Date(account.termsAcceptedAt).toLocaleDateString()}`
              : 'for this session'}
            .
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenTerms}
          className="text-xs font-medium text-[#e05238] hover:text-[#f59e7a] underline cursor-pointer whitespace-nowrap"
        >
          Review Terms
        </button>
      </div>
    </div>
  );
}

function formatAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'This sign-in provider is not yet enabled in Firebase Console. Open Firebase Console > Authentication > Sign-in method and enable Email/Password and Phone providers.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Invalid email or password.';
  }
  if (msg.includes('auth/billing-not-enabled')) {
    return 'Firebase Phone SMS requires billing or test phone numbers configured under Firebase Console > Authentication > Sign-in method > Phone.';
  }
  if (msg.includes('auth/captcha-check-failed')) {
    return 'reCAPTCHA check failed. Ensure your app domain is listed under Firebase Console > Authentication > Settings > Authorized domains.';
  }
  return msg;
}
