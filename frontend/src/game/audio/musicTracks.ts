export interface CarRadioTrack {
  id: string;
  station: string;
  title: string;
  artist: string;
  audioUrl: string;
  bpm: number;
  bassSteps: Array<number | null>;
  leadSteps: Array<number | null>;
  chordSteps: Array<{ step: number; notes: number[] }>;
}

/**
 * Converts a MIDI note number to frequency in Hz (A4 = 69 -> 440 Hz).
 */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function resolvePublicAsset(relativePath: string): string {
  const metaEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env
      : undefined;
  const base = metaEnv?.BASE_URL ?? './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relativePath.replace(/^\/+/, '')}`;
}

export const AMBIENT_CITY_TRACK = {
  id: 'dhaka-ambient',
  title: 'Dhaka (Delhi Walk Ambience)',
  artist: 'Kevin MacLeod',
  audioUrl: resolvePublicAsset('assets/audio/dhaka.mp3')
};

/**
 * Full-length licensed (CC-BY 4.0) driving songs played when sitting in any DelhiVerse vehicle.
 */
export const CAR_RADIO_TRACKS: CarRadioTrack[] = [
  {
    id: 'naraina-dilli-fm',
    station: '98.3 DILLI FM',
    title: 'Naraina — Bollywood Club Mix',
    artist: 'Kevin MacLeod (CC-BY 4.0)',
    audioUrl: resolvePublicAsset('assets/audio/naraina.mp3'),
    bpm: 112,
    bassSteps: [
      45, null, 45, null, 45, null, 48, null, 41, null, 41, null, 41, null, 43, null,
      48, null, 48, null, 48, null, 52, null, 43, null, 43, null, 43, null, 45, null
    ],
    leadSteps: [
      69, null, 72, null, 76, null, 74, 72, 69, null, null, 67, 69, null, 72, null,
      65, null, 69, null, 72, null, 71, 69, 67, null, 69, null, 72, null, 74, null
    ],
    chordSteps: [
      { step: 0, notes: [57, 60, 64] },
      { step: 8, notes: [53, 57, 60] },
      { step: 16, notes: [60, 64, 67] },
      { step: 24, notes: [55, 59, 62] }
    ]
  },
  {
    id: 'jalandhar-chandni',
    station: '93.5 CHANDNI BEATS',
    title: 'Jalandhar — Sitar & Bass',
    artist: 'Kevin MacLeod (CC-BY 4.0)',
    audioUrl: resolvePublicAsset('assets/audio/jalandhar.mp3'),
    bpm: 104,
    bassSteps: [
      38, null, 45, null, 38, null, 45, null, 41, null, 48, null, 41, null, 48, null,
      43, null, 50, null, 43, null, 50, null, 45, null, 52, null, 45, null, 43, null
    ],
    leadSteps: [
      62, null, 65, 67, 69, null, 72, null, 69, null, 67, 65, 62, null, null, null,
      67, null, 69, 72, 74, null, 72, 69, 67, null, 65, null, 62, null, null, null
    ],
    chordSteps: [
      { step: 0, notes: [50, 57, 62] },
      { step: 8, notes: [53, 60, 65] },
      { step: 16, notes: [55, 62, 67] },
      { step: 24, notes: [57, 64, 69] }
    ]
  },
  {
    id: 'dhaka-night-drive',
    station: '104.8 NOIDA NIGHT',
    title: 'Dhaka — Old Delhi Groove',
    artist: 'Kevin MacLeod (CC-BY 4.0)',
    audioUrl: resolvePublicAsset('assets/audio/dhaka.mp3'),
    bpm: 118,
    bassSteps: [
      40, 40, null, 40, 40, 40, null, 43, 45, 45, null, 45, 45, 45, null, 47,
      48, 48, null, 48, 48, 48, null, 47, 43, 43, null, 43, 43, 43, 45, 47
    ],
    leadSteps: [
      76, null, 74, null, 71, null, 67, null, 69, null, 71, null, 72, null, 74, null,
      76, null, 79, null, 76, null, 74, null, 72, null, 71, null, 69, null, 67, null
    ],
    chordSteps: [
      { step: 0, notes: [52, 55, 59] },
      { step: 8, notes: [57, 60, 64] },
      { step: 16, notes: [60, 64, 67] },
      { step: 24, notes: [55, 59, 62] }
    ]
  }
];

export const AMBIENT_DELHI_SCALE = [60, 62, 64, 67, 69, 72];
