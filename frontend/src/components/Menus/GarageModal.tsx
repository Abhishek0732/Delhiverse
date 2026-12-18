import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  isVehicleColorUnlocked,
  isVehicleUnlocked,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
  type VehicleKind
} from '../../game/vehicles/vehicleCatalog';
import { VehicleMesh } from '../../game/vehicles/VehicleMesh';
import { useGameStore } from '../../stores/gameStore';

function TurntableVehicle({ kind, paintColor }: { kind: VehicleKind; paintColor: string }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, rawDelta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += Math.min(rawDelta, 0.05) * 0.55;
    }
  });

  const scale = kind === 'bus' ? 0.56 : kind === 'auto' ? 1.15 : 0.92;

  return (
    <group ref={groupRef} scale={scale} position={[0, -0.55, 0]}>
      <VehicleMesh kind={kind} headlightsOn paintColor={paintColor} />
    </group>
  );
}

export function GaragePanel({ onBack }: { onBack: () => void }) {
  const screen = useGameStore((s) => s.screen);
  const xp = useGameStore((s) => s.xp);
  const selectedKind = useGameStore((s) => s.selectedGarageVehicle);
  const vehiclePaintMap = useGameStore((s) => s.vehiclePaintMap);
  const selectGarageVehicle = useGameStore((s) => s.selectGarageVehicle);
  const setVehiclePaint = useGameStore((s) => s.setVehiclePaint);
  const spawnGarageVehicleInWorld = useGameStore((s) => s.spawnGarageVehicleInWorld);

  const spec = VEHICLE_SPECS[selectedKind];
  const storedPaint = vehiclePaintMap[selectedKind] ?? spec.colorOptions[0].hex;
  const storedOption = spec.colorOptions.find((c) => c.hex === storedPaint) ?? spec.colorOptions[0];
  const activePaint = isVehicleColorUnlocked(storedOption, xp)
    ? storedPaint
    : spec.colorOptions[0].hex;
  const unlocked = isVehicleUnlocked(selectedKind, xp);

  const speedPct = Math.round((spec.maxForwardSpeed / 30) * 100);
  const accelPct = Math.round((spec.accel / 24) * 100);
  const handlingPct = Math.round((spec.turnFactor / 3.6) * 100);

  return (
    <div className="menu-card garage-panel" role="dialog" aria-label="DelhiVerse Garage">
      <div className="menu-header-row">
        <div>
          <div className="hud-eyebrow">VEHICLE GARAGE</div>
          <h2 className="menu-title">Select &amp; Customize</h2>
        </div>
        <button type="button" className="menu-link-btn" onClick={onBack}>
          Back
        </button>
      </div>

      <div className="garage-tabs">
        {VEHICLE_ORDER.map((kind) => {
          const item = VEHICLE_SPECS[kind];
          const itemUnlocked = isVehicleUnlocked(kind, xp);
          return (
            <button
              key={kind}
              type="button"
              className={`garage-tab-btn ${selectedKind === kind ? 'active' : ''}`}
              onClick={() => selectGarageVehicle(kind)}
            >
              <span>{item.label}</span>
              <small>{itemUnlocked ? 'Unlocked' : `${item.unlockXp} XP`}</small>
            </button>
          );
        })}
      </div>

      <div className="garage-grid">
        <div className="garage-preview-box">
          <Canvas camera={{ fov: 42, position: [4.2, 2.2, 5.2] }} dpr={[1, 1.5]}>
            <color attach="background" args={['#151311']} />
            <ambientLight intensity={0.75} />
            <directionalLight position={[6, 8, 5]} intensity={1.8} color="#fff1d6" />
            <directionalLight position={[-5, 4, -4]} intensity={0.7} color="#93c5fd" />
            <TurntableVehicle kind={selectedKind} paintColor={activePaint} />
          </Canvas>
        </div>

        <div className="garage-details">
          <div className="garage-title-row">
            <h3>{spec.label}</h3>
            <span className={`garage-lock-badge ${unlocked ? 'unlocked' : 'locked'}`}>
              {unlocked ? 'UNLOCKED' : `LOCKED (${spec.unlockXp} XP)`}
            </span>
          </div>
          <p className="garage-desc">{spec.description}</p>

          <div className="garage-stats">
            <div className="garage-stat-row">
              <span>Top Speed</span>
              <div className="garage-bar">
                <div style={{ width: `${speedPct}%` }} />
              </div>
            </div>
            <div className="garage-stat-row">
              <span>Acceleration</span>
              <div className="garage-bar">
                <div style={{ width: `${accelPct}%` }} />
              </div>
            </div>
            <div className="garage-stat-row">
              <span>Agility</span>
              <div className="garage-bar">
                <div style={{ width: `${handlingPct}%` }} />
              </div>
            </div>
          </div>

          <div className="garage-colors">
            <div className="hud-eyebrow">PAINT COLOR (XP: {xp})</div>
            <div className="garage-swatches">
              {spec.colorOptions.map((c) => {
                const colorUnlocked = isVehicleColorUnlocked(c, xp);
                return (
                  <button
                    key={c.hex}
                    type="button"
                    disabled={!colorUnlocked}
                    title={
                      colorUnlocked
                        ? c.label
                        : `${c.label} (Unlocks at ${c.unlockXp ?? 0} XP)`
                    }
                    aria-label={c.label}
                    className={`garage-swatch ${activePaint === c.hex ? 'selected' : ''} ${
                      !colorUnlocked ? 'locked' : ''
                    }`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => setVehiclePaint(selectedKind, c.hex)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="menu-footer-actions">
        <button type="button" className="menu-secondary-btn garage-cancel-btn" onClick={onBack}>
          Cancel
        </button>
        <button
          type="button"
          className="hud-button"
          disabled={!unlocked}
          onClick={() => {
            if (screen === 'playing') {
              spawnGarageVehicleInWorld(selectedKind, activePaint);
            } else {
              onBack();
            }
          }}
        >
          {screen === 'playing' ? `Drive ${spec.label}` : 'Confirm Starter Vehicle'}
        </button>
      </div>
    </div>
  );
}
