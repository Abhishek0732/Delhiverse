import { GameCanvas } from '../components/GameCanvas/GameCanvas';
import { HUD } from '../components/HUD/HUD';
import { AudioController } from '../game/audio/AudioController';

export function App() {
  return (
    <main className="app-shell">
      <AudioController />
      <GameCanvas />
      <HUD />
    </main>
  );
}
