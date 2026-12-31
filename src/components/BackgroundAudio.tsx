import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { BACKGROUND_AUDIO } from '../config/audio';
import { SamuraiSynthEngine } from '../utils/samuraiSynth';

const MUTE_STORAGE_KEY = 'satupintu.audio_muted.v1';

function getInitialMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export const BackgroundAudioButton: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const synthRef = useRef<SamuraiSynthEngine | null>(null);
  const usingFallbackRef = useRef(false);
  const mutedByUserRef = useRef<boolean>(getInitialMuted());
  const isPageActiveRef = useRef<boolean>(
    typeof document === 'undefined' ? true : !document.hidden
  );

  const startSynthFallback = async (): Promise<boolean> => {
    if (!isPageActiveRef.current || mutedByUserRef.current) return false;
    usingFallbackRef.current = true;
    try {
      if (!synthRef.current) {
        synthRef.current = new SamuraiSynthEngine();
      }
      const started = await synthRef.current.start(BACKGROUND_AUDIO.volume);
      if (!isPageActiveRef.current) {
        synthRef.current.stop();
        setIsPlaying(false);
        return false;
      }
      setIsPlaying(started);
      return started;
    } catch {
      return false;
    }
  };

  const startAudio = async (): Promise<boolean> => {
    if (!isPageActiveRef.current || mutedByUserRef.current) return false;

    if (
      BACKGROUND_AUDIO.mode === 'file' &&
      BACKGROUND_AUDIO.src.trim() &&
      !usingFallbackRef.current
    ) {
      const audio = audioElRef.current;
      if (audio) {
        audio.volume = Math.min(Math.max(BACKGROUND_AUDIO.volume, 0), 1);
        audio.loop = BACKGROUND_AUDIO.loop;
        try {
          await audio.play();
          if (!isPageActiveRef.current) {
            audio.pause();
            setIsPlaying(false);
            return false;
          }
          setIsPlaying(true);
          return true;
        } catch (err) {
          const name = err instanceof Error ? err.name : '';
          if (name === 'NotSupportedError' || audio.error) {
            return startSynthFallback();
          }
          return false;
        }
      }
    }

    return startSynthFallback();
  };

  const pauseAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    if (synthRef.current) {
      synthRef.current.stop();
    }
    setIsPlaying(false);
  };

  const stopAndDestroyAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      try {
        audioElRef.current.currentTime = 0;
      } catch {
        // Aman diabaikan
      }
    }
    if (synthRef.current) {
      synthRef.current.destroy();
      synthRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    const audio = audioElRef.current;
    if (audio) {
      audio.volume = Math.min(Math.max(BACKGROUND_AUDIO.volume, 0), 1);
      audio.loop = BACKGROUND_AUDIO.loop;
    }

    let cancelled = false;

    const cleanupUnlock = () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      window.removeEventListener('wheel', handleUnlock);
    };

    const handleUnlock = () => {
      if (cancelled || mutedByUserRef.current || !isPageActiveRef.current) {
        return;
      }
      void startAudio().then((started) => {
        if (started) {
          cleanupUnlock();
        }
      });
    };

    const attachUnlockListeners = () => {
      window.addEventListener('pointerdown', handleUnlock, { passive: true });
      window.addEventListener('touchstart', handleUnlock, { passive: true });
      window.addEventListener('click', handleUnlock, { passive: true });
      window.addEventListener('keydown', handleUnlock, { passive: true });
      window.addEventListener('wheel', handleUnlock, { passive: true });
    };

    // Berhenti otomatis saat pindah tab, minimize, jendela kehilangan fokus, atau ditutup
    const handleVisibilityChange = () => {
      if (document.hidden) {
        isPageActiveRef.current = false;
        pauseAudio();
      } else {
        isPageActiveRef.current = true;
        if (!mutedByUserRef.current && !cancelled) {
          void startAudio();
        }
      }
    };

    const handleWindowBlur = () => {
      isPageActiveRef.current = false;
      pauseAudio();
    };

    const handleWindowFocus = () => {
      if (!document.hidden) {
        isPageActiveRef.current = true;
        if (!mutedByUserRef.current && !cancelled) {
          void startAudio();
        }
      }
    };

    const handlePageShutdown = () => {
      isPageActiveRef.current = false;
      stopAndDestroyAudio();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('pagehide', handlePageShutdown);
    window.addEventListener('beforeunload', handlePageShutdown);

    // Putar otomatis saat website dibuka
    if (!mutedByUserRef.current && !document.hidden) {
      isPageActiveRef.current = true;
      void startAudio().then((started) => {
        if (cancelled) return;
        if (!started && BACKGROUND_AUDIO.autoStartOnFirstInteraction) {
          attachUnlockListeners();
        }
      });
    }

    return () => {
      cancelled = true;
      cleanupUnlock();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('pagehide', handlePageShutdown);
      window.removeEventListener('beforeunload', handlePageShutdown);
      stopAndDestroyAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggle = () => {
    if (isPlaying) {
      mutedByUserRef.current = true;
      pauseAudio();
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, 'true');
      } catch {
        // Abaikan error penyimpanan
      }
    } else {
      mutedByUserRef.current = false;
      isPageActiveRef.current = !document.hidden;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, 'false');
      } catch {
        // Abaikan error penyimpanan
      }
      void startAudio();
    }
  };

  return (
    <>
      {BACKGROUND_AUDIO.mode === 'file' && (
        <audio
          ref={audioElRef}
          src={BACKGROUND_AUDIO.src}
          autoPlay
          loop={BACKGROUND_AUDIO.loop}
          preload="auto"
          className="hidden"
          onPlay={() => {
            if (!usingFallbackRef.current && isPageActiveRef.current) {
              setIsPlaying(true);
            } else if (!isPageActiveRef.current) {
              audioElRef.current?.pause();
            }
          }}
          onPause={() => {
            if (!usingFallbackRef.current) setIsPlaying(false);
          }}
          onError={() => {
            if (!mutedByUserRef.current && isPageActiveRef.current) {
              void startSynthFallback();
            } else {
              usingFallbackRef.current = true;
            }
          }}
        />
      )}

      <button
        type="button"
        onClick={handleToggle}
        aria-label={
          isPlaying
            ? `Matikan musik latar ${BACKGROUND_AUDIO.title}`
            : `Putar musik latar ${BACKGROUND_AUDIO.title}`
        }
        title={isPlaying ? `Matikan musik` : `Putar musik`}
        className="h-10 px-3.5 rounded-full bg-[#091220]/38 hover:bg-[#091220]/56 border border-white/30 hover:border-white/55 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.18)] text-white inline-flex items-center gap-2 text-xs sm:text-sm font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/65"
      >
        {isPlaying ? (
          <Volume2 className="w-4 h-4 shrink-0 text-white" />
        ) : (
          <VolumeX className="w-4 h-4 shrink-0 text-white/80" />
        )}
        <span className="hidden sm:inline">{isPlaying ? 'Musik' : 'Senyap'}</span>
      </button>
    </>
  );
};
