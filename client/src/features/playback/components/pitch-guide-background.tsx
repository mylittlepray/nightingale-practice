import { useEffect, useMemo, useRef, useState } from 'react';

import type { MicReactiveRef } from '@/features/microphone/hooks/use-mic-reactive';
import {
  buildPitchGuideTrack,
  renderPitchGuide,
  renderPitchGuideLanes,
  type PitchGuidePlayer,
  type PitchGuideTrack,
} from '@/features/playback/components/pitch-guide-canvas';
import { practiceFeedback, practiceTarget } from '@/features/playback/lib/pitch/practice-feedback';
import { freqToSemitone, type PitchSeries } from '@/features/playback/lib/pitch/state';
import { usePlaybackMicState } from '@/features/playback/providers/playback-mic-context';
import { t, useTranslation } from '@/i18n';
import { playerColorOption } from '@/shared/player-colors';

import { ShaderVisualizer } from './shader-visualizer';

type PitchGuideVisual = {
  shaderIndex: number;
  reactiveRef: MicReactiveRef;
};

type PitchGuideFrame = {
  width: number;
  height: number;
  track: PitchGuideTrack;
  series: PitchSeries;
  players: PitchGuidePlayer[];
  isPlaying: boolean;
  capturedAt: number;
};

function advanceSeries(series: PitchSeries, elapsed: number): PitchSeries {
  return {
    ...series,
    referenceTime: series.referenceTime + elapsed,
    currentTime: series.currentTime + elapsed,
  };
}

function useWindowSize(): { width: number; height: number } {
  const [size, setSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return size;
}

export function PitchGuideBackground({
  visual,
  isPlaying,
  onReady,
  practice = false,
}: {
  visual?: PitchGuideVisual;
  isPlaying: boolean;
  onReady?: () => void;
  practice?: boolean;
}) {
  const { multiplayer, players, series } = usePlaybackMicState();
  useEffect(() => {
    if (!visual) {
      onReady?.();
    }
  }, [onReady, visual]);
  const lanesCanvasRef = useRef<HTMLCanvasElement>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<PitchGuideFrame | null>(null);
  const needsDrawRef = useRef(true);
  const { width, height } = useWindowSize();
  const guideTrack = useMemo(
    () => buildPitchGuideTrack(series.referenceTrack),
    [series.referenceTrack],
  );
  const guidePlayers = useMemo<PitchGuidePlayer[]>(
    () =>
      multiplayer
        ? players
            .filter((player) => player.micReady)
            .map((player) => ({
              series: player.series,
              color: playerColorOption(player.color).rgb,
            }))
        : [],
    [multiplayer, players],
  );

  useEffect(() => {
    const canvas = lanesCanvasRef.current;
    if (canvas) {
      renderPitchGuideLanes({ canvas, width, height, track: guideTrack });
    }
  }, [guideTrack, height, width]);

  useEffect(() => {
    frameRef.current = {
      width,
      height,
      track: guideTrack,
      series,
      players: guidePlayers,
      isPlaying,
      capturedAt: performance.now(),
    };
    needsDrawRef.current = true;
  }, [guidePlayers, guideTrack, height, isPlaying, series, width]);

  useEffect(() => {
    let animationFrame = 0;

    const draw = (now: number) => {
      const canvas = guideCanvasRef.current;
      const frame = frameRef.current;

      if (canvas && frame && (frame.isPlaying || needsDrawRef.current)) {
        const elapsed = frame.isPlaying ? Math.max(0, (now - frame.capturedAt) / 1000) : 0;
        renderPitchGuide({
          canvas,
          width: frame.width,
          height: frame.height,
          track: frame.track,
          series: advanceSeries(frame.series, elapsed),
          practice,
          players: frame.players.map((player) => ({
            series: advanceSeries(player.series, elapsed),
            color: player.color,
          })),
        });
        needsDrawRef.current = false;
      }

      animationFrame = requestAnimationFrame(draw);
    };

    animationFrame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animationFrame);
  }, [practice]);

  return (
    <div className="fixed inset-0">
      {visual && (
        <ShaderVisualizer
          shaderIndex={visual.shaderIndex}
          isPlaying={isPlaying}
          reactiveRef={visual.reactiveRef}
          className="absolute inset-0"
          onReady={onReady}
        />
      )}
      <canvas
        ref={lanesCanvasRef}
        className="pointer-events-none absolute inset-0 block"
        aria-hidden
      />
      <canvas
        ref={guideCanvasRef}
        className="pointer-events-none absolute inset-0 block"
        aria-hidden
      />
      <PracticeHint enabled={practice && isPlaying} track={guideTrack} series={series} />
    </div>
  );
}

function PracticeHint({
  enabled,
  track,
  series,
}: {
  enabled: boolean;
  track: PitchGuideTrack;
  series: PitchSeries;
}) {
  useTranslation();
  const { micReady } = usePlaybackMicState();
  const detected = series.userPitches.at(-1);
  if (
    !enabled ||
    !micReady ||
    typeof series.refPitches.at(-1) !== 'number' ||
    typeof detected !== 'number'
  ) {
    return null;
  }
  const nowReference = series.referenceTime - (series.currentTime - (series.times.at(-1) ?? 0));
  const target = practiceTarget(track.notes, nowReference);
  if (!target) {
    return null;
  }
  const feedback = practiceFeedback(target.semitone, freqToSemitone(detected));
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[11%] z-10 flex min-h-10 justify-center">
      <div
        className={
          feedback.inTune
            ? 'rounded-full bg-emerald-950 px-4 py-2 font-semibold text-emerald-300'
            : 'rounded-full bg-amber-950 px-4 py-2 font-semibold text-amber-200'
        }
      >
        {t(`playback.practice.${feedback.kind}`)} · {feedback.cents > 0 ? '+' : ''}
        {feedback.cents} ¢
        <OctaveHint octave={feedback.inTune ? feedback.octave : 0} />
      </div>
    </div>
  );
}

function OctaveHint({ octave }: { octave: number }) {
  if (octave === 0) {
    return null;
  }
  return (
    <>
      {' '}
      · {Math.abs(octave)}{' '}
      {t(octave > 0 ? 'playback.practice.octaveUp' : 'playback.practice.octaveDown')}
    </>
  );
}
