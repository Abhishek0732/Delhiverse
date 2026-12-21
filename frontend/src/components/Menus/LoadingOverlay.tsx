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
  const locationLabel = useGameStore((s) => s.loadingLocationLabel);
  const clearLoadingTransition = useGameStore((s) => s.clearLoadingTransition);
  const [progress, setProgress] = useState(12);
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setProgress(12);
      return;
    }
    setTipIndex(Math.floor(Math.random() * DELHI_TIPS.length));
    setProgress(24);
    const t1 = window.setTimeout(() => setProgress(72), 160);
    const t2 = window.setTimeout(() => setProgress(100), 420);
    const t3 = window.setTimeout(() => clearLoadingTransition(), 680);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isLoading, clearLoadingTransition]);

  if (!isLoading) return null;

  return (
    <div className="dv-loading-overlay" role="status" aria-label="Loading DelhiVerse">
      <div className="dv-loading-content">
        <div className="hud-eyebrow">ENTERING DELHI NCR</div>
        <h2 className="dv-loading-location">{locationLabel}</h2>
        <div className="dv-loading-bar-track">
          <div className="dv-loading-bar-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="dv-loading-tip">{DELHI_TIPS[tipIndex]}</p>
      </div>
    </div>
  );
}
