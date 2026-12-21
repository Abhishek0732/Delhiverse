import { GameCanvas } from '../components/GameCanvas/GameCanvas';
import { HUD } from '../components/HUD/HUD';
import { LoadingOverlay } from '../components/Menus/LoadingOverlay';
import { AudioController } from '../game/audio/AudioController';

export function App() {
  return (
    <main className="app-shell">
      <AudioController />
      <GameCanvas />
      <HUD />
      <LoadingOverlay />
    </main>
  );
}
