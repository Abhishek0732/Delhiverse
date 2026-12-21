import { z } from 'zod';

export type MissionType =
  | 'landmark-visit'
  | 'passenger-drop'
  | 'city-delivery'
  | 'checkpoint-drive'
  | 'free-exploration';

export const MissionCheckpointSchema = z.object({
  label: z.string(),
  pos: z.tuple([z.number(), z.number(), z.number()]),
  radius: z.number().positive(),
  requireStop: z.boolean().optional()
});

export type MissionCheckpoint = z.infer<typeof MissionCheckpointSchema>;

export const MissionSchema = z.object({
  id: z.string(),
  type: z.enum([
    'landmark-visit',
    'passenger-drop',
    'city-delivery',
    'checkpoint-drive',
    'free-exploration'
  ]),
  title: z.string(),
  description: z.string(),
  startLabel: z.string(),
  startPos: z.tuple([z.number(), z.number(), z.number()]),
  checkpoints: z.array(MissionCheckpointSchema).min(1),
  rewardRupees: z.number().int().positive(),
  rewardXp: z.number().int().positive(),
  timeLimitSec: z.number().positive().nullable()
});

export type MissionDef = z.infer<typeof MissionSchema>;

const RAW_MISSIONS: MissionDef[] = [
  {
    id: 'india-gate-overlook',
    type: 'landmark-visit',
    title: 'India Gate Tour',
    description:
      'Drive down Kartavya Path and come to a stop at the India Gate North Overlook.',
    startLabel: 'Kartavya Path Spawn',
    startPos: [0, 0, 24],
    checkpoints: [
      { label: 'India Gate North Overlook', pos: [0, 0, -142], radius: 10, requireStop: true }
    ],
    rewardRupees: 250,
    rewardXp: 100,
    timeLimitSec: null
  },
  {
    id: 'janpath-express',
    type: 'city-delivery',
    title: 'Janpath Express',
    description: 'Deliver the architectural survey parcel to Janpath Market before time runs out.',
    startLabel: 'Kartavya Path',
    startPos: [0, 0, -15],
    checkpoints: [{ label: 'Janpath Market Crossing', pos: [-88, 0, -15], radius: 10 }],
    rewardRupees: 400,
    rewardXp: 150,
    timeLimitSec: 75
  },
  {
    id: 'metro-station-pickup',
    type: 'passenger-drop',
    title: 'Metro Commuter Drop',
    description:
      'Pick up a commuter at Delhi Metro Station Gate and drop them off at Janpath Market.',
    startLabel: 'Janpath East',
    startPos: [45, 0, -15],
    checkpoints: [
      {
        label: 'Pick up: Delhi Metro Station Gate',
        pos: [112, 0, -15],
        radius: 11,
        requireStop: true
      },
      {
        label: 'Drop off: Janpath Market Crossing',
        pos: [-88, 0, -15],
        radius: 11,
        requireStop: true
      }
    ],
    rewardRupees: 550,
    rewardXp: 180,
    timeLimitSec: 115
  },
  {
    id: 'central-vista-circuit',
    type: 'checkpoint-drive',
    title: 'Central Vista Circuit',
    description:
      'Race cleanly through all four Central Delhi ring checkpoints around India Gate.',
    startLabel: 'Kartavya Path',
    startPos: [0, 0, -25],
    checkpoints: [
      { label: 'Checkpoint 1: India Gate South', pos: [0, 0, -49], radius: 11 },
      { label: 'Checkpoint 2: West Ring Avenue', pos: [-99, 0, -15], radius: 11 },
      { label: 'Checkpoint 3: Raisina Hill Plaza', pos: [0, 0, 149], radius: 11 },
      { label: 'Finish: East Ring Avenue', pos: [99, 0, 65], radius: 12 }
    ],
    rewardRupees: 650,
    rewardXp: 220,
    timeLimitSec: 125
  },
  {
    id: 'delhi-mall-dropoff',
    type: 'passenger-drop',
    title: 'Delhi Mall Drop-Off',
    description:
      'Collect a shopper at Raisina Hill Plaza and drive west along Rafi Marg to Delhi Mall.',
    startLabel: 'Raisina Hill Plaza',
    startPos: [0, 0, 149],
    checkpoints: [
      { label: 'Pick up: Raisina Hill Plaza', pos: [0, 0, 149], radius: 11, requireStop: true },
      { label: 'Drop off: Delhi Mall Forecourt', pos: [-156, 0, 65], radius: 12, requireStop: true }
    ],
    rewardRupees: 600,
    rewardXp: 200,
    timeLimitSec: 115
  },
  {
    id: 'noida-sector-18-run',
    type: 'city-delivery',
    title: 'Noida Sector 18 Express',
    description: 'Cross the Yamuna cable-stayed bridge past the Metro into Noida Sector 18.',
    startLabel: 'Metro Corridor',
    startPos: [112, 0, -15],
    checkpoints: [{ label: 'Noida Sector 18 Plaza', pos: [275, 0, -15], radius: 13 }],
    rewardRupees: 900,
    rewardXp: 300,
    timeLimitSec: 110
  },
  {
    id: 'red-fort-heritage',
    type: 'landmark-visit',
    title: 'Lal Qila Heritage Run',
    description:
      'Drive north past India Gate along Netaji Subhash Marg and stop at Red Fort Lahori Gate.',
    startLabel: 'India Gate North',
    startPos: [0, 0, -142],
    checkpoints: [
      { label: 'Red Fort Lahori Gate', pos: [0, 0, -270], radius: 12, requireStop: true }
    ],
    rewardRupees: 750,
    rewardXp: 250,
    timeLimitSec: 95
  },
  {
    id: 'chandni-chowk-bazaar',
    type: 'free-exploration',
    title: 'Chandni Chowk Bazaar Walk',
    description:
      'Take your time exploring Old Delhi and reach the bustling Khari Baoli spice market.',
    startLabel: 'Red Fort Junction',
    startPos: [0, 0, -256],
    checkpoints: [{ label: 'Chandni Chowk Bazaar', pos: [-72, 0, -256], radius: 12 }],
    rewardRupees: 800,
    rewardXp: 280,
    timeLimitSec: null
  },
  {
    id: 'dtc-bus-route',
    type: 'passenger-drop',
    title: 'DTC Route 404 — Heritage Line',
    description:
      'Serve Delhi commuters by stopping at Kartavya Path, India Gate, Metro Gate, and Red Fort bus stops.',
    startLabel: 'Kartavya Path Bus Stop',
    startPos: [12.5, 0, 12],
    checkpoints: [
      { label: 'Stop 1: Kartavya Path Bus Stop', pos: [12.5, 0, 12], radius: 10, requireStop: true },
      { label: 'Stop 2: India Gate C-Hexagon Stop', pos: [58, 0, -95], radius: 11, requireStop: true },
      { label: 'Stop 3: Delhi Metro Gate Stop', pos: [108, 0, -28], radius: 11, requireStop: true },
      { label: 'Terminal: Red Fort Lahori Gate Stop', pos: [12.5, 0, -238], radius: 12, requireStop: true }
    ],
    rewardRupees: 850,
    rewardXp: 260,
    timeLimitSec: 165
  },
  {
    id: 'auto-chandni-shuttle',
    type: 'passenger-drop',
    title: 'Old Delhi Auto Shuttle',
    description:
      'Pick up a shopper at Red Fort Lahori Gate and drop them off in Chandni Chowk Bazaar.',
    startLabel: 'Red Fort Gate',
    startPos: [0, 0, -242],
    checkpoints: [
      { label: 'Pick up: Red Fort Lahori Gate', pos: [12.5, 0, -238], radius: 10, requireStop: true },
      { label: 'Drop off: Chandni Chowk Bazaar', pos: [-72, 0, -256], radius: 11, requireStop: true }
    ],
    rewardRupees: 500,
    rewardXp: 170,
    timeLimitSec: 95
  }
];

export const CENTRAL_DELHI_MISSIONS: MissionDef[] = z.array(MissionSchema).parse(RAW_MISSIONS);

export const MISSION_TYPE_LABELS: Record<MissionType, string> = {
  'landmark-visit': 'Landmark Visit',
  'passenger-drop': 'Passenger Drop',
  'city-delivery': 'City Delivery',
  'checkpoint-drive': 'Checkpoint Drive',
  'free-exploration': 'Free Exploration'
};

/**
 * Picks the next incomplete mission, cycling back to the first once all are completed.
 */
export function selectNextMission(completedIds: string[]): MissionDef {
  const next = CENTRAL_DELHI_MISSIONS.find((m) => !completedIds.includes(m.id));
  return next ?? CENTRAL_DELHI_MISSIONS[0];
}

/**
 * Checks whether a world XZ position has entered the circular mission checkpoint.
 */
export function isWithinCheckpoint(
  x: number,
  z: number,
  targetPos: [number, number, number],
  radius: number
): boolean {
  return Math.hypot(x - targetPos[0], z - targetPos[2]) <= radius;
}

/**
 * Evaluates whether a checkpoint completion condition is met (including optional stop check).
 */
export function isCheckpointSatisfied(
  x: number,
  z: number,
  speedMs: number,
  checkpoint: MissionCheckpoint
): boolean {
  if (!isWithinCheckpoint(x, z, checkpoint.pos, checkpoint.radius)) {
    return false;
  }
  if (checkpoint.requireStop) {
    return Math.abs(speedMs) <= 2.5;
  }
  return true;
}
