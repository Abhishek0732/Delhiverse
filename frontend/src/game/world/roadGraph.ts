import { resolveCentralDelhiDistrict } from '../systems/movementMath';

export interface RoadNode {
  id: string;
  x: number;
  z: number;
}

export const ROAD_NODES: RoadNode[] = [
  { id: 'raisina-plaza', x: 0, z: 149 },
  { id: 'kartavya-rafi', x: 0, z: 65 },
  { id: 'kartavya-janpath', x: 0, z: -15 },
  { id: 'india-gate-south', x: 0, z: -49 },
  { id: 'india-gate-west', x: -46, z: -95 },
  { id: 'india-gate-east', x: 46, z: -95 },
  { id: 'india-gate-north', x: 0, z: -142 },
  { id: 'north-ring-center', x: 0, z: -156 },
  { id: 'chandni-junction', x: 0, z: -256 },
  { id: 'red-fort-gate', x: 0, z: -270 },
  { id: 'chandni-chowk-bazaar', x: -72, z: -256 },
  { id: 'chandni-west-end', x: -146, z: -256 },

  { id: 'south-west-corner', x: -99, z: 149 },
  { id: 'rafi-west-ave', x: -99, z: 65 },
  { id: 'delhi-mall-plaza', x: -156, z: 65 },
  { id: 'janpath-west-ave', x: -99, z: -15 },
  { id: 'janpath-market', x: -156, z: -15 },
  { id: 'north-west-corner', x: -99, z: -156 },

  { id: 'south-east-corner', x: 99, z: 149 },
  { id: 'rafi-east-ave', x: 99, z: 65 },
  { id: 'janpath-east-ave', x: 99, z: -15 },
  { id: 'north-east-corner', x: 99, z: -156 },

  { id: 'metro-station-gate', x: 112, z: -15 },
  { id: 'yamuna-bridge-west', x: 166, z: -15 },
  { id: 'yamuna-bridge-east', x: 226, z: -15 },
  { id: 'noida-sector-18', x: 275, z: -15 },
  { id: 'noida-north', x: 275, z: -156 },
  { id: 'noida-south', x: 275, z: 65 },
  { id: 'noida-south-end', x: 275, z: 149 }
];

const ROAD_EDGES: Array<[string, string]> = [
  // Kartavya Path / Netaji Subhash Marg spine
  ['raisina-plaza', 'kartavya-rafi'],
  ['kartavya-rafi', 'kartavya-janpath'],
  ['kartavya-janpath', 'india-gate-south'],
  ['india-gate-south', 'india-gate-west'],
  ['india-gate-south', 'india-gate-east'],
  ['india-gate-west', 'india-gate-north'],
  ['india-gate-east', 'india-gate-north'],
  ['india-gate-north', 'north-ring-center'],
  ['north-ring-center', 'chandni-junction'],
  ['chandni-junction', 'red-fort-gate'],

  // Chandni Chowk
  ['chandni-junction', 'chandni-chowk-bazaar'],
  ['chandni-chowk-bazaar', 'chandni-west-end'],

  // Janpath corridor (West -> Central -> Metro -> Yamuna -> Noida)
  ['janpath-market', 'janpath-west-ave'],
  ['janpath-west-ave', 'kartavya-janpath'],
  ['kartavya-janpath', 'janpath-east-ave'],
  ['janpath-east-ave', 'metro-station-gate'],
  ['metro-station-gate', 'yamuna-bridge-west'],
  ['yamuna-bridge-west', 'yamuna-bridge-east'],
  ['yamuna-bridge-east', 'noida-sector-18'],

  // Rafi Marg corridor (Delhi Mall -> Central -> East Ave)
  ['delhi-mall-plaza', 'rafi-west-ave'],
  ['rafi-west-ave', 'kartavya-rafi'],
  ['kartavya-rafi', 'rafi-east-ave'],

  // Outer West & East Avenues
  ['south-west-corner', 'rafi-west-ave'],
  ['rafi-west-ave', 'janpath-west-ave'],
  ['janpath-west-ave', 'north-west-corner'],
  ['south-east-corner', 'rafi-east-ave'],
  ['rafi-east-ave', 'janpath-east-ave'],
  ['janpath-east-ave', 'north-east-corner'],

  // North & South Rings
  ['north-west-corner', 'north-ring-center'],
  ['north-ring-center', 'north-east-corner'],
  ['south-west-corner', 'raisina-plaza'],
  ['raisina-plaza', 'south-east-corner'],

  // Noida Expressway
  ['noida-north', 'noida-sector-18'],
  ['noida-sector-18', 'noida-south'],
  ['noida-south', 'noida-south-end']
];

const NODE_BY_ID = new Map(ROAD_NODES.map((n) => [n.id, n]));
const ADJACENCY = new Map<string, Array<{ id: string; cost: number }>>();

for (const node of ROAD_NODES) {
  ADJACENCY.set(node.id, []);
}
for (const [aId, bId] of ROAD_EDGES) {
  const a = NODE_BY_ID.get(aId);
  const b = NODE_BY_ID.get(bId);
  if (!a || !b) continue;
  const cost = Math.hypot(b.x - a.x, b.z - a.z);
  ADJACENCY.get(aId)!.push({ id: bId, cost });
  ADJACENCY.get(bId)!.push({ id: aId, cost });
}

export function findNearestRoadNode(x: number, z: number): RoadNode {
  let best = ROAD_NODES[0];
  let bestDist = Infinity;
  for (const node of ROAD_NODES) {
    const d = Math.hypot(node.x - x, node.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/**
 * Computes shortest path along the DelhiVerse drivable road network from (fromX, fromZ)
 * to (toX, toZ) using Dijkstra's algorithm.
 */
export function findRoadRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number
): Array<[number, number]> {
  const directDist = Math.hypot(toX - fromX, toZ - fromZ);
  if (directDist < 18) {
    return [
      [fromX, fromZ],
      [toX, toZ]
    ];
  }

  const startNode = findNearestRoadNode(fromX, fromZ);
  const endNode = findNearestRoadNode(toX, toZ);

  if (startNode.id === endNode.id) {
    return [
      [fromX, fromZ],
      [startNode.x, startNode.z],
      [toX, toZ]
    ];
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>();

  for (const n of ROAD_NODES) {
    dist.set(n.id, n.id === startNode.id ? 0 : Infinity);
    prev.set(n.id, null);
    unvisited.add(n.id);
  }

  while (unvisited.size > 0) {
    let currId: string | null = null;
    let currDist = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id)!;
      if (d < currDist) {
        currDist = d;
        currId = id;
      }
    }
    if (!currId || currDist === Infinity || currId === endNode.id) break;
    unvisited.delete(currId);

    for (const edge of ADJACENCY.get(currId) ?? []) {
      if (!unvisited.has(edge.id)) continue;
      const alt = currDist + edge.cost;
      if (alt < dist.get(edge.id)!) {
        dist.set(edge.id, alt);
        prev.set(edge.id, currId);
      }
    }
  }

  const chain: Array<[number, number]> = [];
  let cursor: string | null = endNode.id;
  while (cursor) {
    const n = NODE_BY_ID.get(cursor);
    if (n) chain.push([n.x, n.z]);
    cursor = prev.get(cursor) ?? null;
  }
  chain.reverse();

  if (chain.length === 0) {
    return [
      [fromX, fromZ],
      [toX, toZ]
    ];
  }

  return [[fromX, fromZ], ...chain, [toX, toZ]];
}

/**
 * Computes total road-route distance in meters along a polyline of [x, z] waypoints.
 * Returns null when no valid multi-point route exists.
 */
export function computeRouteDistance(route: Array<[number, number]>): number | null {
  if (route.length < 2) return null;
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    total += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
  }
  return Math.round(total);
}

const NAMED_MAP_LANDMARKS: Array<{ label: string; x: number; z: number }> = [
  { label: 'India Gate', x: 0, z: -95 },
  { label: 'Red Fort', x: 0, z: -270 },
  { label: 'Chandni Chowk', x: -84, z: -256 },
  { label: 'Delhi Mall', x: -156, z: 65 },
  { label: 'Delhi Metro Gate', x: 112, z: -15 },
  { label: 'Yamuna Bridge', x: 196, z: -15 },
  { label: 'Noida Sector 18', x: 275, z: -15 },
  { label: 'Raisina Hill', x: 0, z: 149 }
];

/**
 * Resolves a human-readable waypoint name from nearby landmarks or district,
 * while preserving raw coordinates for debugging.
 */
export function resolveWaypointLabel(
  wx: number,
  wz: number
): { label: string; coordsText: string } {
  const coordsText = `${Math.round(wx)}, ${Math.round(wz)}`;
  let bestLandmark: string | null = null;
  let bestDist = 45;
  for (const lm of NAMED_MAP_LANDMARKS) {
    const d = Math.hypot(wx - lm.x, wz - lm.z);
    if (d <= bestDist) {
      bestDist = d;
      bestLandmark = lm.label;
    }
  }
  if (bestLandmark) {
    return { label: `Near ${bestLandmark}`, coordsText };
  }
  const district = resolveCentralDelhiDistrict(wz, wx);
  return { label: district.label.split(' — ')[0], coordsText };
}
