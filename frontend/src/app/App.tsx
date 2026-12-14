import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GameCanvas } from '../components/GameCanvas/GameCanvas';
import { HUD } from '../components/HUD/HUD';
import { AudioController } from '../game/audio/AudioController';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <main className="app-shell">
        <AudioController />
        <GameCanvas />
        <HUD />
      </main>
    </QueryClientProvider>
  );
}
