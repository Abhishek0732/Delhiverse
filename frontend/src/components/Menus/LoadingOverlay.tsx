import { useEffect, useState } from 'react';
import { useGameStore } from '../../stores/gameStore';

const DELHI_TIPS = [
  'Hold Space while steering at speed to trigger a controlled handbrake slide around India Gate.',
  'Use the DTC Bus or Auto-Rickshaw in the Garage to experience distinct handling, weight, and horns.',
  'Open the World Map from the Pause Menu to set custom waypoints anywhere across Delhi NCR.',
  'Honk near traffic or pedestrians to nudge slower lanes and clear busy intersections.',
  'Browser-local saves stay on this device—use Export Save Backup (.json) to transfer progress.'
];

export function LoadingOverlay() {
  const isLoading = useGameStore((s) => s.isLoadingTransition);
  const loadingProgress = useGameStore((s) => s.loadingProgress);
  const worldReady = useGameStore((s) => s.worldReady);
  const locationLabel = useGameStore((s) => s.loadingLocationLabel);
  const clearLoadingTransition = useGameStore((s) => s.clearLoadingTransition);
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (!isLoading) return;
    setTipIndex(Math.floor(Math.random() * DELHI_TIPS.length));
  }, [isLoading]);

  useEffect(() => {
    if (!isLoading || !worldReady) return;
    const timer = window.setTimeout(() => clearLoadingTransition(), 280);
    return () => window.clearTimeout(timer);
  }, [isLoading, worldReady, clearLoadingTransition]);

  if (!isLoading) return null;

  const pct = worldReady ? 100 : Math.max(15, loadingProgress);

  return (
    <div className="dv-loading-overlay" role="status" aria-label="Loading DelhiVerse">
      <div className="dv-loading-content">
        <div className="hud-eyebrow">
          {worldReady
            ? 'WORLD READY • ENTERING DELHI NCR'
            : loadingProgress >= 45
              ? 'STEPPING PHYSICS & TRAFFIC SIMULATION'
              : 'INITIALIZING SESSION & WORLD'}
        </div>
        <h2 className="dv-loading-location">{locationLabel}</h2>
        <div className="dv-loading-bar-track">
          <div className="dv-loading-bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <p className="dv-loading-tip">{DELHI_TIPS[tipIndex]}</p>
      </div>
    </div>
  );
}
