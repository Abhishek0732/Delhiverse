import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GameCanvas } from '../components/GameCanvas/GameCanvas';
import { HUD } from '../components/HUD/HUD';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <main className="app-shell">
        <GameCanvas />
        <HUD />
      </main>
    </QueryClientProvider>
  );
}
