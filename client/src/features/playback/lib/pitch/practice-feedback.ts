export type PracticeNote = {
  start: number;
  end: number;
  semitone: number;
};

export const PERFECT_CENTS = 10;
export const IN_TUNE_CENTS = 25;
const TRANSITION_SECONDS = 0.045;

export function practiceTarget<T extends PracticeNote>(
  notes: readonly T[],
  time: number,
): T | null {
  let lo = 0;
  let hi = notes.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (notes[mid].start <= time) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  if (lo === 0) {
    return null;
  }
  const note = notes[lo - 1];
  return time >= note.start + TRANSITION_SECONDS && time < note.end - TRANSITION_SECONDS
    ? note
    : null;
}

export function practiceFeedback(target: number, sung: number) {
  const difference = sung - target;
  const octave = Math.round(difference / 12);
  const cents = (difference - octave * 12) * 100;
  const distance = Math.abs(cents);
  return {
    kind: feedbackKind(cents, distance),
    cents: Math.round(cents),
    octave,
    inTune: distance <= IN_TUNE_CENTS,
  };
}

function feedbackKind(cents: number, distance: number): 'perfect' | 'good' | 'higher' | 'lower' {
  if (distance <= PERFECT_CENTS) {
    return 'perfect';
  }
  if (distance <= IN_TUNE_CENTS) {
    return 'good';
  }
  return cents < 0 ? 'higher' : 'lower';
}
