export type ChessSoundType = 'move' | 'capture' | 'check' | 'castle';

const audioCache: Partial<Record<'move' | 'capture' | 'check', HTMLAudioElement>> = {};

function getAudio(key: 'move' | 'capture' | 'check'): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!audioCache[key]) {
    const base = import.meta.env.BASE_URL || '/';
    const audio = new Audio(`${base}sounds/${key}.mp3`);
    audio.preload = 'auto';
    audio.volume = 0.75;
    audioCache[key] = audio;
  }
  return audioCache[key] ?? null;
}

// Preload sounds on module load in browser
if (typeof window !== 'undefined') {
  getAudio('move');
  getAudio('capture');
  getAudio('check');
}

export function playChessSound(type: ChessSoundType, enabled: boolean): void {
  if (!enabled) return;

  const key: 'move' | 'capture' | 'check' =
    type === 'check' ? 'check' : type === 'capture' ? 'capture' : 'move';

  const baseAudio = getAudio(key);
  if (!baseAudio) return;

  try {
    baseAudio.currentTime = 0;
    baseAudio.play().catch(() => {});

    if (type === 'castle') {
      setTimeout(() => {
        const second = getAudio('move');
        if (second) {
          second.currentTime = 0;
          second.play().catch(() => {});
        }
      }, 95);
    }
  } catch {
    // ignore autoplay restrictions
  }
}
