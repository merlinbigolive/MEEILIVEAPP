import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { auth, googleProvider, OpeningAdRecord, syncUserProfile } from '../firebase';
import { getCountryNameByCode } from '../data/countries';
import { loadOpeningAdBlobUrl } from '../utils/openingAdMedia';

interface OpeningSplashLoginProps {
  onComplete: () => void;
  initialStage?: 'video' | 'login';
  approvedOpeningAds?: OpeningAdRecord[];
}

export const OpeningSplashLogin: React.FC<OpeningSplashLoginProps> = ({
  onComplete,
  initialStage = 'video',
  approvedOpeningAds = [],
}) => {
  const [stage, setStage] = useState<'video' | 'login'>(initialStage);
  const [muted, setMuted] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [skipSecondsLeft, setSkipSecondsLeft] = useState<number>(3);
  const [adMediaUrl, setAdMediaUrl] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeOpeningAd = approvedOpeningAds.length > 0 ? approvedOpeningAds[0] : null;
  const hasActivePaidAd = Boolean(activeOpeningAd && adMediaUrl);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    if (!activeOpeningAd) {
      setAdMediaUrl('');
      return;
    }

    loadOpeningAdBlobUrl(activeOpeningAd.mediaKey)
      .then((blobUrl) => {
        if (cancelled) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        if (blobUrl) {
          objectUrl = blobUrl;
          setAdMediaUrl(blobUrl);
        } else {
          setAdMediaUrl(activeOpeningAd.previewDataUrl || '');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAdMediaUrl(activeOpeningAd.previewDataUrl || '');
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [activeOpeningAd?.adId, activeOpeningAd?.mediaKey, activeOpeningAd?.previewDataUrl]);

  useEffect(() => {
    if (stage !== 'video' || !hasActivePaidAd) return;
    setSkipSecondsLeft(3);
    const interval = window.setInterval(() => {
      setSkipSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage, hasActivePaidAd, activeOpeningAd?.adId]);

  useEffect(() => {
    if (stage !== 'video') return;

    if (hasActivePaidAd) {
      if (activeOpeningAd?.mediaKind === 'photo') {
        const autoTimer = window.setTimeout(() => setStage('login'), 8500);
        return () => window.clearTimeout(autoTimer);
      }
      return;
    }

    // Use the single HTML boot video from index.html. Do not create a second
    // React video player: switching between two WebView video decoders caused
    // the blank/player-logo flash during startup.
    const bootVideo = document.getElementById('meei-boot-video') as HTMLVideoElement | null;
    const bootSplash = document.getElementById('meei-boot-splash');
    if (!bootVideo || !bootSplash) {
      setStage('login');
      return;
    }

    bootSplash.style.display = 'block';
    let playbackStarted = false;
    const advanceToLogin = () => {
      bootSplash.style.display = 'none';
      setStage('login');
    };
    const handlePlaying = () => {
      playbackStarted = true;
      bootSplash.classList.add('video-ready');
    };
    const handleEnded = () => {
      advanceToLogin();
    };
    const handleError = () => {
      advanceToLogin();
    };

    // Give Android WebView enough time to prepare the local MP4 before
    // falling back. The previous 4.5s timeout could skip the intro on slower
    // phones even while the video was still loading.
    const startupFallback = window.setTimeout(() => {
      if (!playbackStarted) advanceToLogin();
    }, 15000);

    bootVideo.addEventListener('playing', handlePlaying);
    bootVideo.addEventListener('ended', handleEnded);
    bootVideo.addEventListener('error', handleError);
    if (bootVideo.ended) bootVideo.currentTime = 0;
    bootVideo.muted = true;
    bootVideo.defaultMuted = true;
    bootVideo.playsInline = true;
    bootVideo.setAttribute("webkit-playsinline", "");
    // index.html starts the same single video immediately. Only retry here
    // if Android WebView has not started it yet; do not restart active playback.
    if (bootVideo.paused) {
      bootVideo.play().catch(() => {
        window.clearTimeout(startupFallback);
        advanceToLogin();
      });
    }

    return () => {
      window.clearTimeout(startupFallback);
      bootVideo.removeEventListener('playing', handlePlaying);
      bootVideo.removeEventListener('ended', handleEnded);
      bootVideo.removeEventListener('error', handleError);
    };
  }, [stage, hasActivePaidAd, activeOpeningAd?.adId, activeOpeningAd?.mediaKind, adMediaUrl]);

  const handleContinueWithGmail = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await syncUserProfile({
          uid: result.user.uid,
          displayName: result.user.displayName,
          email: result.user.email,
          photoURL: result.user.photoURL,
        });
      }
      onComplete();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign in with Gmail.';
      if (message.includes('popup-closed-by-user')) {
        setAuthError('Sign-in was canceled. Tap Continue With Gmail to try again.');
      } else {
        setAuthError(message);
      }
    } finally {
      setSigningIn(false);
    }
  };

  if (stage === 'video') {
    // Only show Skip Ad UI when a full-screen paid Opening Ad is actually active
    if (hasActivePaidAd && activeOpeningAd) {
      const isPhotoOpeningAd = activeOpeningAd.mediaKind === 'photo';
      const canSkip = skipSecondsLeft === 0;

      return (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden">
          {isPhotoOpeningAd ? (
            <img
              src={adMediaUrl}
              alt={activeOpeningAd.title || 'MEEi Opening Ad'}
              className="w-full h-full object-cover"
            />
          ) : (
            <video
              key={adMediaUrl}
              ref={videoRef}
              src={adMediaUrl}
              autoPlay
              muted={muted}
              playsInline
              preload="auto"
              onEnded={() => setStage('login')}
              onError={() => {
                setAdMediaUrl('');
              }}
              className="w-full h-full object-cover"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/45 pointer-events-none" />

          {/* Top Sponsored & 3-Second Skip Bar (Paid Opening Ad only) */}
          <div className="absolute top-6 inset-x-5 pt-safe flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-[#f5d680]/45 text-white text-[11px] font-bold max-w-[68%]">
              <Sparkles className="w-3.5 h-3.5 text-[#f5d680] shrink-0" />
              <span className="truncate">
                Sponsored · {activeOpeningAd.title} (
                {activeOpeningAd.scopeType === 'global'
                  ? 'Global'
                  : activeOpeningAd.countries
                      .slice(0, 2)
                      .map((c) => getCountryNameByCode(c))
                      .join(', ')}
                )
              </span>
            </div>

            <button
              type="button"
              disabled={!canSkip}
              onClick={() => canSkip && setStage('login')}
              className={`min-h-[38px] px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg transition-all ${
                canSkip
                  ? 'bg-gradient-to-r from-[#f6d365] to-[#d49635] text-[#221107] hover:brightness-105 cursor-pointer'
                  : 'bg-black/65 backdrop-blur-md border border-white/25 text-white/80 cursor-not-allowed'
              }`}
            >
              <span>{canSkip ? 'Skip Ad' : `Skip in ${skipSecondsLeft}s`}</span>
              {canSkip && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="absolute bottom-8 inset-x-6 pb-safe flex items-center justify-between gap-4">
            {!isPhotoOpeningAd ? (
              <button
                type="button"
                onClick={() => setMuted((prev) => !prev)}
                aria-label={muted ? 'Unmute opening ad video' : 'Mute opening ad video'}
                className="min-w-[44px] min-h-[44px] px-3.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center gap-2 text-xs font-medium hover:bg-black/75 transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Sound off' : 'Sound on'}</span>
              </button>
            ) : (
              <div className="px-3.5 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold">
                Full-Screen Banner · {activeOpeningAd.ownerName || 'MEEi Sponsor'}
              </div>
            )}

            <button
              type="button"
              disabled={!canSkip}
              onClick={() => canSkip && setStage('login')}
              className={`min-h-[44px] px-5 rounded-full font-bold text-xs inline-flex items-center gap-1.5 shadow-lg transition-all ${
                canSkip
                  ? 'bg-white text-stone-950 hover:bg-stone-100'
                  : 'bg-white/20 text-white/75 cursor-not-allowed backdrop-blur-md'
              }`}
            >
              <span>{canSkip ? 'Continue' : `Wait ${skipSecondsLeft}s`}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      );
    }

    // The single startup video is rendered in index.html for immediate playback.
    // React only controls its lifecycle and then renders the login screen.
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-white text-stone-950 flex flex-col items-center justify-between px-6 py-10 pt-safe pb-safe overflow-y-auto">
      <div className="w-full max-w-sm flex justify-end">
        <button
          type="button"
          onClick={() => setStage('video')}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-xs font-medium text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{hasActivePaidAd ? 'Replay opening ad' : 'Replay intro'}</span>
        </button>
      </div>

      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto py-8">
        <h1 className="font-serif text-6xl sm:text-7xl font-bold tracking-tight text-stone-950 select-none">
          MEEi
        </h1>
        <p className="mt-3 text-sm sm:text-base font-semibold tracking-[0.22em] uppercase text-stone-500">
          Social Live Fun
        </p>

        <div className="w-full mt-12 space-y-3">
          <button
            type="button"
            onClick={handleContinueWithGmail}
            disabled={signingIn}
            className="w-full min-h-[54px] px-6 rounded-full bg-white border border-stone-300 shadow-sm hover:shadow-md hover:border-stone-400 active:scale-[0.99] transition-all flex items-center justify-center gap-3 text-sm font-semibold text-stone-900 disabled:opacity-60"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.19-2.08H12z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64C4.57 19.74 8.01 22 12 22z"
              />
              <path
                fill="#4A90E2"
                d="M6.3 13.76c-.2-.61-.32-1.26-.32-1.93s.12-1.32.32-1.93V7.26H2.89A9.96 9.96 0 002 11.83c0 1.61.39 3.13 1.09 4.57l3.21-2.64z"
              />
              <path
                fill="#FBBC05"
                d="M12 5.7c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 2.66 14.75 1.8 12 1.8 8.01 1.8 4.57 4.06 2.89 7.26l3.41 2.64C7.1 7.49 9.35 5.7 12 5.7z"
              />
            </svg>
            <span>{signingIn ? 'Signing in...' : 'Continue With Gmail'}</span>
          </button>

          {authError && (
            <p className="text-xs text-rose-600 font-medium px-2" role="alert">
              {authError}
            </p>
          )}
        </div>
      </div>

      <div className="w-full max-w-sm text-center">
        <button
          type="button"
          onClick={onComplete}
          className="min-h-[44px] px-4 text-xs font-medium text-stone-500 hover:text-stone-900 underline underline-offset-4 transition-colors"
        >
          Preview storefront without signing in
        </button>
      </div>
    </div>
  );
};
