import { describe, expect, it } from 'vitest';
import {
  AMBIENT_CITY_TRACK,
  AMBIENT_DELHI_SCALE,
  CAR_RADIO_TRACKS,
  midiToFreq
} from './musicTracks';

describe('musicTracks', () => {
  it('converts MIDI note 69 to 440 Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(midiToFreq(57)).toBeCloseTo(220, 5);
  });

  it('provides audio URLs and 32-step fallback patterns for every car radio song', () => {
    expect(CAR_RADIO_TRACKS.length).toBeGreaterThanOrEqual(3);
    expect(AMBIENT_CITY_TRACK.audioUrl).toMatch(/^\/assets\/audio\/.+\.mp3$/);
    for (const track of CAR_RADIO_TRACKS) {
      expect(track.audioUrl).toMatch(/^\/assets\/audio\/.+\.mp3$/);
      expect(track.bassSteps).toHaveLength(32);
      expect(track.leadSteps).toHaveLength(32);
      expect(track.bpm).toBeGreaterThan(80);
    }
  });

  it('defines ambient Delhi pentatonic scale notes', () => {
    expect(AMBIENT_DELHI_SCALE).toEqual([60, 62, 64, 67, 69, 72]);
  });
});
