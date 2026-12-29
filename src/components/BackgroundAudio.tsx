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

  const startSynthFallback = async (): Promise<boolean> => {
    usingFallbackRef.current = true;
    try {
      if (!synthRef.current) {
        synthRef.current = new SamuraiSynthEngine();
      }
      const started = await synthRef.current.start(BACKGROUND_AUDIO.volume);
      setIsPlaying(started);
      return started;
    } catch {
      return false;
    }
  };

  const startAudio = async (): Promise<boolean> => {
    if (BACKGROUND_AUDIO.mode === 'file' && BACKGROUND_AUDIO.src.trim() && !usingFallbackRef.current) {
      const audio = audioElRef.current;
      if (audio) {
        audio.volume = Math.min(Math.max(BACKGROUND_AUDIO.volume, 0), 1);
        audio.loop = BACKGROUND_AUDIO.loop;
        try {
          await audio.play();
          setIsPlaying(true);
          return true;
        } catch (err) {
          // Jika file memang belum ada/error media (bukan blokir autoplay), pindah ke synth bawaan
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

  const stopAudio = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    if (synthRef.current) {
      synthRef.current.stop();
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    const audio = audioElRef.current;
    if (audio) {
      audio.volume = Math.min(Math.max(BACKGROUND_AUDIO.volume, 0), 1);
      audio.loop = BACKGROUND_AUDIO.loop;
    }

    if (mutedByUserRef.current) {
      return;
    }

    let cancelled = false;

    const cleanup = () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      window.removeEventListener('wheel', handleUnlock);
    };

    const handleUnlock = () => {
      if (cancelled || mutedByUserRef.current) {
        cleanup();
        return;
      }
      void startAudio().then((started) => {
        if (started) {
          cleanup();
        }
      });
    };

    // Coba putar otomatis segera saat website dibuka
    void startAudio().then((started) => {
      if (cancelled) return;
      if (!started && BACKGROUND_AUDIO.autoStartOnFirstInteraction) {
        // Jika kebijakan autoplay browser menahan suara sampai ada interaksi pertama,
        // langsung putar pada klik/sentuhan/scroll/tombol pertama pengguna.
        window.addEventListener('pointerdown', handleUnlock, { passive: true });
        window.addEventListener('touchstart', handleUnlock, { passive: true });
        window.addEventListener('click', handleUnlock, { passive: true });
        window.addEventListener('keydown', handleUnlock, { passive: true });
        window.addEventListener('wheel', handleUnlock, { passive: true });
      }
    });

    return () => {
      cancelled = true;
      cleanup();
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      if (synthRef.current) {
        synthRef.current.destroy();
        synthRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggle = () => {
    if (isPlaying) {
      mutedByUserRef.current = true;
      stopAudio();
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, 'true');
      } catch {
        // Abaikan error penyimpanan
      }
    } else {
      mutedByUserRef.current = false;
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
            if (!usingFallbackRef.current) setIsPlaying(true);
          }}
          onPause={() => {
            if (!usingFallbackRef.current) setIsPlaying(false);
          }}
          onError={() => {
            if (!mutedByUserRef.current) {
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
        title={isPlaying ? `Matikan musik (${BACKGROUND_AUDIO.title})` : `Putar musik (${BACKGROUND_AUDIO.title})`}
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
