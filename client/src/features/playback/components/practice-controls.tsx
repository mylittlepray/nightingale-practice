import { useEffect, useState } from 'react';

import {
  usePlaybackMicState,
  usePlaybackTransportActions,
  usePlaybackTransportState,
} from '@/features/playback/providers';
import { t } from '@/i18n';

const MIN_SPAN = 0.6;
const BUTTON =
  'rounded-md border border-white/25 bg-black/80 px-2.5 py-1.5 hover:bg-neutral-800 disabled:opacity-40';

const formatTime = (time: number | null) =>
  time === null
    ? '—'
    : `${Math.floor(time / 60)}:${(Math.floor((time % 60) * 10) / 10).toFixed(1).padStart(4, '0')}`;

export function PracticeControls() {
  const { getCurrentTime, seek, subscribe, setGuideVolume } = usePlaybackTransportActions();
  const { duration, isPlaying, guideAvailable, guideVolume } = usePlaybackTransportState();
  const { micReady, micUserEnabled } = usePlaybackMicState();
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);

  useEffect(() => {
    if (!isPlaying || start === null || end === null) {
      return undefined;
    }
    let frame = 0;
    const unsubscribe = subscribe((time) => {
      if (time < end || frame !== 0) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (getCurrentTime() < end) {
          return;
        }
        seek(start);
      });
    });
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
    };
  }, [end, getCurrentTime, isPlaying, seek, start, subscribe]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex justify-center px-2 sm:bottom-4">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-white/10 bg-black/90 px-3 py-2 text-xs text-white">
        <span className="font-semibold">{t('playback.practice.loop')}</span>
        <button
          type="button"
          className={BUTTON}
          title={t('playback.practice.setA')}
          onClick={() => {
            setStart(getCurrentTime());
            setEnd(null);
          }}
        >
          A {formatTime(start)}
        </button>
        <button
          type="button"
          className={BUTTON}
          disabled={start === null}
          title={t('playback.practice.setB')}
          onClick={() => {
            const time = Math.min(getCurrentTime(), duration - 0.12);
            if (start !== null && time - start >= MIN_SPAN) {
              setEnd(time);
              seek(start);
            }
          }}
        >
          B {formatTime(end)}
        </button>
        <button
          type="button"
          className={BUTTON}
          disabled={start === null}
          onClick={() => {
            setStart(null);
            setEnd(null);
          }}
        >
          {t('playback.practice.clearLoop')}
        </button>
        {guideAvailable && (
          <label className="flex items-center gap-2">
            {t('playback.practice.guide')}
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={guideVolume}
              onChange={(event) => setGuideVolume(event.currentTarget.valueAsNumber)}
              className="w-16 accent-sky-300"
            />
          </label>
        )}
        {!micUserEnabled && <span>{t('playback.practice.micOff')}</span>}
        {micUserEnabled && !micReady && <span>{t('playback.practice.micWaiting')}</span>}
        {!guideAvailable && <span>{t('playback.practice.noGuide')}</span>}
      </div>
    </div>
  );
}
