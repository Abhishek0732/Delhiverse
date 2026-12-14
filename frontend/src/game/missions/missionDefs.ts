import { z } from 'zod';

export const MissionSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  targetLabel: z.string(),
  targetPos: z.tuple([z.number(), z.number(), z.number()]),
  radius: z.number().positive(),
  rewardRupees: z.number().int().positive(),
  rewardXp: z.number().int().positive(),
  timeLimitSec: z.number().positive().nullable()
});

export type MissionDef = z.infer<typeof MissionSchema>;

const RAW_MISSIONS: MissionDef[] = [
  {
    id: 'india-gate-overlook',
    title: 'India Gate Tour',
    description: 'Enter the Delhi Cruiser (E) and drive down Kartavya Path to the India Gate overlook.',
    targetLabel: 'India Gate North Overlook',
    targetPos: [0, 0, -142],
    radius: 10,
    rewardRupees: 250,
    rewardXp: 100,
    timeLimitSec: null
  },
  {
    id: 'janpath-express',
    title: 'Janpath Express',
    description: 'Deliver the architectural survey parcel to Janpath Market before time runs out.',
    targetLabel: 'Janpath Market Crossing',
    targetPos: [-88, 0, -15],
    radius: 10,
    rewardRupees: 400,
    rewardXp: 150,
    timeLimitSec: 75
  },
  {
    id: 'raisina-vista-run',
    title: 'Raisina Vista Run',
    description: 'Drive south along Kartavya Path to the Raisina Hill Secretariat plaza.',
    targetLabel: 'Raisina Hill Plaza',
    targetPos: [0, 0, 149],
    radius: 11,
    rewardRupees: 600,
    rewardXp: 200,
    timeLimitSec: 90
  },
  {
    id: 'metro-station-pickup',
    title: 'Metro Station Pickup',
    description: 'Head east down Janpath to pick up commuters at the Delhi Metro Station.',
    targetLabel: 'Delhi Metro Station Gate',
    targetPos: [112, 0, -15],
    radius: 11,
    rewardRupees: 450,
    rewardXp: 160,
    timeLimitSec: 80
  },
  {
    id: 'delhi-mall-dropoff',
    title: 'Delhi Mall Drop-Off',
    description: 'Drive west along Rafi Marg to the Delhi Mall & Select Plaza portico.',
    targetLabel: 'Delhi Mall Forecourt',
    targetPos: [-156, 0, 65],
    radius: 12,
    rewardRupees: 550,
    rewardXp: 180,
    timeLimitSec: 90
  },
  {
    id: 'noida-sector-18-run',
    title: 'Noida Sector 18 Express',
    description: 'Cross the Yamuna cable-stayed bridge past the Metro into Noida Sector 18.',
    targetLabel: 'Noida Sector 18 Plaza',
    targetPos: [275, 0, -15],
    radius: 13,
    rewardRupees: 900,
    rewardXp: 300,
    timeLimitSec: 110
  },
  {
    id: 'red-fort-heritage',
    title: 'Lal Qila Heritage Run',
    description: 'Drive north past India Gate along Netaji Subhash Marg to the Red Fort Lahori Gate.',
    targetLabel: 'Red Fort Lahori Gate',
    targetPos: [0, 0, -270],
    radius: 12,
    rewardRupees: 750,
    rewardXp: 250,
    timeLimitSec: 95
  },
  {
    id: 'chandni-chowk-bazaar',
    title: 'Chandni Chowk Spice Run',
    description: 'Navigate the crowded Chandni Chowk bazaar west of Red Fort to Khari Baoli.',
    targetLabel: 'Chandni Chowk Bazaar',
    targetPos: [-72, 0, -256],
    radius: 12,
    rewardRupees: 800,
    rewardXp: 280,
    timeLimitSec: 100
  }
];

export const CENTRAL_DELHI_MISSIONS: MissionDef[] = z.array(MissionSchema).parse(RAW_MISSIONS);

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
