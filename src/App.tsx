import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Flame, FolderHeart, MessageSquareText, UserCheck } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { handleFirestoreError, OperationType } from './lib/firestoreErrors';
import { compressForGalleryStorage } from './lib/imageUtils';
import {
  MONTHLY_SUBSCRIPTION_PRICE,
  SINGLE_GENERATION_PRICE,
  type BillingTransaction,
  type FlashArtwork,
  type GeneratedFlashPreview,
  type UserAccount,
  type UserPrivateInfo,
} from './types';
import { LegalTermsModal } from './components/LegalTermsModal';
import { AuthVerificationPanel } from './components/AuthVerificationPanel';
import { BillingModal } from './components/BillingModal';
import { FlashGeneratorWorkbench } from './components/FlashGeneratorWorkbench';
import { GalleryView } from './components/GalleryView';
import { ConsultantChatView } from './components/ConsultantChatView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { GoogleAdBanner, RewardedAdModal } from './components/GoogleAds';

type StudioTab = 'studio' | 'gallery' | 'consult' | 'account';

const TERMS_STORAGE_KEY = 'atsp_terms_accepted_v1';

export function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [termsAcceptedLocally, setTermsAcceptedLocally] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TERMS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [termsModalReviewOpen, setTermsModalReviewOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);

  const [galleryItems, setGalleryItems] = useState<FlashArtwork[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [transactions, setTransactions] = useState<BillingTransaction[]>([]);
  const [billingOpen, setBillingOpen] = useState(false);
  const [rewardedAdOpen, setRewardedAdOpen] = useState(false);

  const [referenceDraft, setReferenceDraft] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
  } | null>(null);

  const syncUserProfile = useCallback(
    async (
      firebaseUser: User,
      overrides?: { phoneNumber?: string; phoneVerified?: boolean },
    ) => {
      const uid = firebaseUser.uid;
      const userPath = `users/${uid}`;
      const privatePath = `users/${uid}/private/info`;

      let loadedAccount: UserAccount | null = null;
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) {
          loadedAccount = snap.data() as UserAccount;
        } else {
          const acceptedNow = termsAcceptedLocally;
          const newAccountPayload: Record<string, unknown> = {
            uid,
            displayName: (
              firebaseUser.displayName ||
              firebaseUser.email?.split('@')[0] ||
              'Studio Artist'
            ).slice(0, 80),
            termsAccepted: acceptedNow,
            freeGenerationsUsed: 0,
            paidCredits: 0,
            subscriptionActive: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (acceptedNow) {
            newAccountPayload.termsAcceptedAt = new Date().toISOString();
          }
          await setDoc(doc(db, 'users', uid), newAccountPayload);
          loadedAccount = {
            uid,
            displayName: newAccountPayload.displayName as string,
            termsAccepted: acceptedNow,
            termsAcceptedAt: newAccountPayload.termsAcceptedAt as string | undefined,
            freeGenerationsUsed: 0,
            paidCredits: 0,
            subscriptionActive: false,
          };
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }

      if (loadedAccount && !loadedAccount.termsAccepted && termsAcceptedLocally) {
        try {
          const acceptedAt = new Date().toISOString();
          await updateDoc(doc(db, 'users', uid), {
            termsAccepted: true,
            termsAcceptedAt: acceptedAt,
            updatedAt: serverTimestamp(),
          });
          loadedAccount = {
            ...loadedAccount,
            termsAccepted: true,
            termsAcceptedAt: acceptedAt,
          };
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        }
      }

      let loadedPrivate: UserPrivateInfo | null = null;
      try {
        const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
        const nextEmail = (firebaseUser.email || 'unknown@studio.local').slice(0, 254);
        const nextEmailVerified = Boolean(firebaseUser.emailVerified);
        const existingPriv = privSnap.exists() ? (privSnap.data() as UserPrivateInfo) : null;
        const nextPhone = (
          overrides?.phoneNumber ??
          firebaseUser.phoneNumber ??
          existingPriv?.phoneNumber ??
          ''
        ).slice(0, 32);
        const nextPhoneVerified = Boolean(
          overrides?.phoneVerified ??
            (firebaseUser.phoneNumber ? true : existingPriv?.phoneVerified),
        );

        if (!privSnap.exists()) {
          await setDoc(doc(db, 'users', uid, 'private', 'info'), {
            uid,
            email: nextEmail,
            emailVerified: nextEmailVerified,
            phoneNumber: nextPhone,
            phoneVerified: nextPhoneVerified,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (
          existingPriv &&
          (existingPriv.email !== nextEmail ||
            existingPriv.emailVerified !== nextEmailVerified ||
            existingPriv.phoneNumber !== nextPhone ||
            existingPriv.phoneVerified !== nextPhoneVerified)
        ) {
          await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
            email: nextEmail,
            emailVerified: nextEmailVerified,
            phoneNumber: nextPhone,
            phoneVerified: nextPhoneVerified,
            updatedAt: serverTimestamp(),
          });
        }

        loadedPrivate = {
          uid,
          email: nextEmail,
          emailVerified: nextEmailVerified,
          phoneNumber: nextPhone,
          phoneVerified: nextPhoneVerified,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, privatePath);
      }

      setAccount(loadedAccount);
      setPrivateInfo(loadedPrivate);
    },
    [termsAcceptedLocally],
  );

  const loadUserCollections = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setGalleryItems([]);
      setTransactions([]);
      return;
    }

    const uid = firebaseUser.uid;
    setGalleryLoading(true);
    try {
      const galleryQ = query(
        collection(db, 'users', uid, 'gallery'),
        where('ownerId', '==', uid),
        limit(100),
      );
      const gallerySnap = await getDocs(galleryQ);
      const docs = gallerySnap.docs.map((d) => d.data() as FlashArtwork);
      docs.sort((a, b) => {
        const at = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const bt = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return bt - at;
      });
      setGalleryItems(docs);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/gallery`);
    } finally {
      setGalleryLoading(false);
    }

    try {
      const txQ = query(
        collection(db, 'users', uid, 'transactions'),
        where('ownerId', '==', uid),
        limit(50),
      );
      const txSnap = await getDocs(txQ);
      const txDocs = txSnap.docs.map((d) => d.data() as BillingTransaction);
      txDocs.sort((a, b) => {
        const at = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const bt = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return bt - at;
      });
      setTransactions(txDocs);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setSyncError(null);
      if (nextUser) {
        try {
          await syncUserProfile(nextUser);
          await loadUserCollections(nextUser);
        } catch (err) {
          let message = err instanceof Error ? err.message : 'Unable to sync studio profile.';
          try {
            const parsed = JSON.parse(message) as { error?: string };
            if (parsed.error) message = parsed.error;
          } catch {
            // Keep plain string message
          }
          setSyncError(message);
        }
      } else {
        setAccount(null);
        setPrivateInfo(null);
        setGalleryItems([]);
        setTransactions([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserCollections, syncUserProfile]);

  const handleAcceptTerms = async () => {
    try {
      localStorage.setItem(TERMS_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage quota restrictions
    }
    setTermsAcceptedLocally(true);
    if (user && account && !account.termsAccepted) {
      const acceptedAt = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          termsAccepted: true,
          termsAcceptedAt: acceptedAt,
          updatedAt: serverTimestamp(),
        });
        setAccount({ ...account, termsAccepted: true, termsAcceptedAt: acceptedAt });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const handleConsumeGenerationQuota = async () => {
    if (!user || !account) return;
    if (account.subscriptionActive) return;

    const path = `users/${user.uid}`;
    if (account.freeGenerationsUsed < 10) {
      const nextUsed = account.freeGenerationsUsed + 1;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          freeGenerationsUsed: nextUsed,
          updatedAt: serverTimestamp(),
        });
        setAccount({ ...account, freeGenerationsUsed: nextUsed });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else if (account.paidCredits > 0) {
      const nextCredits = account.paidCredits - 1;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          paidCredits: nextCredits,
          updatedAt: serverTimestamp(),
        });
        setAccount({ ...account, paidCredits: nextCredits });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  };

  const handleSaveToGallery = async (preview: GeneratedFlashPreview) => {
    if (!user) return;
    const compressedUrl = await compressForGalleryStorage(preview.imageUrl);
    const artId = `flash_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const docData: FlashArtwork = {
      id: artId,
      ownerId: user.uid,
      title: preview.title.slice(0, 120),
      prompt: preview.prompt.slice(0, 1200),
      category: preview.category,
      imageSize: preview.imageSize,
      aspectRatio: preview.aspectRatio,
      imageDataUrl: compressedUrl,
      usedReferenceImage: preview.usedReferenceImage,
    };

    try {
      await setDoc(doc(db, 'users', user.uid, 'gallery', artId), {
        ...docData,
        createdAt: serverTimestamp(),
      });
      setGalleryItems((prev) => [docData, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/gallery/${artId}`);
    }
  };

  const handleDeleteGalleryItem = async (artId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'gallery', artId));
      setGalleryItems((prev) => prev.filter((item) => item.id !== artId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/gallery/${artId}`);
    }
  };

  const handleRenameGalleryItem = async (artId: string, newTitle: string) => {
    if (!user) return;
    const clean = newTitle.trim().slice(0, 120);
    if (!clean) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'gallery', artId), { title: clean });
      setGalleryItems((prev) =>
        prev.map((item) => (item.id === artId ? { ...item, title: clean } : item)),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/gallery/${artId}`);
    }
  };

  const handleSubscribeMonthly = async () => {
    if (!user || !account) return;
    const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const renewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', user.uid), {
        subscriptionActive: true,
        subscriptionRenewsAt: renewsAt,
        updatedAt: serverTimestamp(),
      });
      const txData: BillingTransaction = {
        id: txId,
        ownerId: user.uid,
        type: 'subscription_monthly',
        amountUsd: MONTHLY_SUBSCRIPTION_PRICE,
        status: 'completed',
      };
      batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
        ...txData,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setAccount({
        ...account,
        subscriptionActive: true,
        subscriptionRenewsAt: renewsAt,
      });
      setTransactions((prev) => [txData, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const handleBuySingleCredit = async () => {
    if (!user || !account) return;
    const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nextCredits = account.paidCredits + 1;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', user.uid), {
        paidCredits: nextCredits,
        updatedAt: serverTimestamp(),
      });
      const txData: BillingTransaction = {
        id: txId,
        ownerId: user.uid,
        type: 'single_credit',
        amountUsd: SINGLE_GENERATION_PRICE,
        status: 'completed',
      };
      batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
        ...txData,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setAccount({ ...account, paidCredits: nextCredits });
      setTransactions((prev) => [txData, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const handleCancelSubscription = async () => {
    if (!user || !account) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        subscriptionActive: false,
        updatedAt: serverTimestamp(),
      });
      setAccount({ ...account, subscriptionActive: false });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleCompleteOneAdWatch = async (): Promise<{ rewardedCredit: boolean }> => {
    if (!user || !account) {
      throw new Error('Please sign in to earn rewarded flash credits.');
    }
    if (account.subscriptionActive) {
      return { rewardedCredit: false };
    }
    if (account.freeGenerationsUsed < 10 || account.paidCredits > 0) {
      throw new Error('Rewarded ads unlock once your free tier and paid credits reach zero.');
    }

    const currentWatches = account.adWatchesTowardCredit ?? 0;
    if (currentWatches < 2) {
      const nextWatches = currentWatches + 1;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          adWatchesTowardCredit: nextWatches,
          updatedAt: serverTimestamp(),
        });
        setAccount({ ...account, adWatchesTowardCredit: nextWatches });
        return { rewardedCredit: false };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }

    const txId = `tx_ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nextCredits = account.paidCredits + 1;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', user.uid), {
        adWatchesTowardCredit: 0,
        paidCredits: nextCredits,
        updatedAt: serverTimestamp(),
      });
      const txData: BillingTransaction = {
        id: txId,
        ownerId: user.uid,
        type: 'ad_reward',
        amountUsd: 0.0,
        status: 'completed',
      };
      batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
        ...txData,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setAccount({
        ...account,
        adWatchesTowardCredit: 0,
        paidCredits: nextCredits,
      });
      setTransactions((prev) => [txData, ...prev]);
      return { rewardedCredit: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const isEmailVerified = Boolean(user?.emailVerified || privateInfo?.emailVerified);
  const isPhoneVerified = Boolean(user?.phoneNumber || privateInfo?.phoneVerified);
  const isFullyVerified = Boolean(user && isEmailVerified && isPhoneVerified);
  const needsTermsGate = !termsAcceptedLocally || Boolean(account && !account.termsAccepted);

  return (
    <div className="min-h-screen bg-[#090808] text-[#f5efe8] flex flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Centered Gothic Emblem Masthead & Navigation */}
      <header className="relative z-30 bg-[#090808]/95 backdrop-blur-md border-b border-[#2d1e19] px-4 sm:px-6 lg:px-8 pt-5 pb-5 sm:pt-7 sm:pb-6">
        <div className="max-w-5xl mx-auto flex flex-col items-center text-center gap-4 sm:gap-5">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            aria-label="Tattoo Studio Pro Home"
            className="group relative emblem-glow p-2 sm:p-3 rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 cursor-pointer transition-transform hover:scale-[1.015]"
          >
            <img
              src="/assets/aistudio/Tattoo-Studio-Pro-Logo-1_df41ca5e.jpg"
              alt="Tattoo Studio Pro"
              referrerPolicy="no-referrer"
              className="w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96 object-contain rounded-3xl mx-auto shadow-[0_0_48px_rgba(185,28,28,0.28)]"
            />
          </button>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-7">
            <nav className="hidden md:flex items-center justify-center gap-7 text-sm font-medium">
              {(
                [
                  { id: 'studio', label: 'Studio' },
                  { id: 'gallery', label: 'Gallery' },
                  { id: 'consult', label: 'Consult' },
                  { id: 'account', label: 'Account' },
                ] as Array<{ id: StudioTab; label: string }>
              ).map((navItem) => (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => setActiveTab(navItem.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    activeTab === navItem.id
                      ? 'text-[#f5efe8] border-red-600'
                      : 'text-[#9e8b80] hover:text-[#f5efe8] border-transparent'
                  }`}
                >
                  {navItem.label}
                </button>
              ))}
            </nav>

            <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
              <PWAInstallButton />
              {user ? (
                <button
                  type="button"
                  onClick={() => setBillingOpen(true)}
                  className="min-h-[40px] px-4 py-1.5 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Plans &amp; Credits
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('account')}
                  className="min-h-[40px] px-4 py-1.5 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {syncError && (
          <div className="max-w-3xl mx-auto mb-6 p-4 rounded-xl bg-red-950/70 border border-red-700/70 text-xs text-red-100 text-center">
            {syncError}
          </div>
        )}
        {!authReady ? (
          <div className="min-h-[40vh] flex items-center justify-center text-sm text-[#a8968b]">
            Loading studio workspace...
          </div>
        ) : (
          <>
            {activeTab === 'studio' && (
              <FlashGeneratorWorkbench
                isAuthenticated={Boolean(user)}
                isFullyVerified={isFullyVerified}
                account={account}
                referenceImage={referenceDraft}
                onChangeReferenceImage={setReferenceDraft}
                getIdToken={getIdToken}
                onConsumeGenerationQuota={() => handleConsumeGenerationQuota()}
                onSaveToGallery={(p) => handleSaveToGallery(p)}
                onOpenAccount={() => setActiveTab('account')}
                onOpenBilling={() => setBillingOpen(true)}
                onOpenRewardedAds={() => setRewardedAdOpen(true)}
              />
            )}

            {activeTab === 'gallery' && (
              <GalleryView
                items={galleryItems}
                loading={galleryLoading}
                isVerified={isFullyVerified}
                onDelete={(id) => handleDeleteGalleryItem(id)}
                onRename={(id, t) => handleRenameGalleryItem(id, t)}
                onUseAsReference={(art) => {
                  const detectedMime = art.imageDataUrl.startsWith('data:image/png')
                    ? 'image/png'
                    : art.imageDataUrl.startsWith('data:image/webp')
                      ? 'image/webp'
                      : 'image/jpeg';
                  setReferenceDraft({
                    dataUrl: art.imageDataUrl,
                    mimeType: detectedMime,
                    name: `${art.title}.jpg`,
                  });
                  setActiveTab('studio');
                }}
                onOpenAccount={() => setActiveTab('account')}
              />
            )}

            {activeTab === 'consult' && (
              <ConsultantChatView
                isVerified={isFullyVerified}
                getIdToken={getIdToken}
                onOpenAccount={() => setActiveTab('account')}
              />
            )}

            {activeTab === 'account' && (
              <AuthVerificationPanel
                user={user}
                account={account}
                privateInfo={privateInfo}
                onSyncProfile={syncUserProfile}
                onOpenBilling={() => setBillingOpen(true)}
                onOpenTerms={() => setTermsModalReviewOpen(true)}
              />
            )}

            <div className="mt-8">
              <GoogleAdBanner
                isAdFree={Boolean(account?.subscriptionActive)}
                onUpgrade={() => setBillingOpen(true)}
              />
            </div>
          </>
        )}
      </main>

      {/* Quiet Centered Studio Footer */}
      <footer className="hidden md:flex flex-col items-center justify-center gap-2 max-w-5xl w-full mx-auto px-8 py-6 border-t border-[#2d1e19] text-xs text-[#9e8b80] text-center">
        <span>Tattoo Studio Pro · Artistic Reference Flash Studio</span>
        <button
          type="button"
          onClick={() => setTermsModalReviewOpen(true)}
          className="hover:text-[#f5efe8] underline cursor-pointer"
        >
          Terms &amp; Developer Liability Waiver
        </button>
      </footer>

      {/* Mobile Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Mobile Studio Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 pb-[env(safe-area-inset-bottom)] bg-[#0b0909]/95 backdrop-blur-md border-t border-[#3a2822] grid grid-cols-4 items-center"
      >
        {(
          [
            { id: 'studio', label: 'Studio', icon: Flame },
            { id: 'gallery', label: 'Gallery', icon: FolderHeart },
            { id: 'consult', label: 'Consult', icon: MessageSquareText },
            { id: 'account', label: 'Account', icon: UserCheck },
          ] as Array<{ id: StudioTab; label: string; icon: typeof Flame }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-[#e05238]' : 'text-[#9e8b80]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mandatory Legal Disclaimer Gate */}
      <LegalTermsModal
        isOpen={needsTermsGate}
        onAccept={() => void handleAcceptTerms()}
      />

      {/* Read-Only Legal Review Modal */}
      <LegalTermsModal
        isOpen={!needsTermsGate && termsModalReviewOpen}
        readOnly
        onAccept={() => setTermsModalReviewOpen(false)}
        onClose={() => setTermsModalReviewOpen(false)}
      />

      {/* Billing & Credits Modal */}
      <BillingModal
        isOpen={billingOpen}
        account={account}
        transactions={transactions}
        onClose={() => setBillingOpen(false)}
        onSubscribeMonthly={handleSubscribeMonthly}
        onBuySingleCredit={handleBuySingleCredit}
        onCancelSubscription={handleCancelSubscription}
        onOpenRewardedAds={() => {
          setBillingOpen(false);
          setRewardedAdOpen(true);
        }}
      />

      {/* Watch 3 Google Ads for 1 Flash Credit Modal */}
      <RewardedAdModal
        isOpen={rewardedAdOpen}
        adWatchesDone={account?.adWatchesTowardCredit ?? 0}
        onClose={() => setRewardedAdOpen(false)}
        onCompleteOneAdWatch={handleCompleteOneAdWatch}
      />

      <OfflineIndicator />
    </div>
  );
}

export default App;

