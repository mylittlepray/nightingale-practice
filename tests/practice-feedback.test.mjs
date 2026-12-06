import assert from 'node:assert/strict';
import test from 'node:test';

import {
  practiceFeedback,
  practiceTarget,
} from '../client/src/features/playback/lib/pitch/practice-feedback.ts';

test('in-tune same-octave and octave-shifted pitches', () => {
  assert.deepEqual(practiceFeedback(69, 69), {
    kind: 'perfect',
    cents: 0,
    octave: 0,
    inTune: true,
  });
  assert.deepEqual(practiceFeedback(69, 81), {
    kind: 'perfect',
    cents: 0,
    octave: 1,
    inTune: true,
  });
  assert.deepEqual(practiceFeedback(69, 57.2), {
    kind: 'good',
    cents: 20,
    octave: -1,
    inTune: true,
  });
});

test('direction is relative to the nearest octave, without changing octave credit', () => {
  assert.equal(practiceFeedback(69, 68.5).kind, 'higher');
  assert.equal(practiceFeedback(69, 69.5).kind, 'lower');
  assert.equal(practiceFeedback(69, 57.5).kind, 'lower');
  assert.equal(practiceFeedback(69, 80.5).kind, 'higher');
  assert.equal(practiceFeedback(69, 69.25).inTune, true);
  assert.equal(practiceFeedback(69, 69.26).inTune, false);
});

test('no target during rests and note transitions', () => {
  const notes = [
    { start: 1, end: 2, semitone: 69 },
    { start: 3, end: 4, semitone: 71 },
  ];
  for (const time of [0, 1, 1.02, 1.98, 2, 2.5, 3.02, 4]) {
    assert.equal(practiceTarget(notes, time), null, String(time));
  }
  assert.equal(practiceTarget(notes, 1.5), notes[0]);
  assert.equal(practiceTarget(notes, 3.2), notes[1]);
});
