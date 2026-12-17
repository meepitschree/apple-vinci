import { HistoryPanel } from './components/ui/HistoryPanel';
import { InfoButton } from './components/ui/InfoButton';
import { Scene } from './components/scene/Scene';
import { Toolbar } from './components/ui/Toolbar';
import { ViewBar } from './components/ui/ViewBar';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

export default function App() {
  useKeyboardShortcuts();
  return (
    <main className="viewport">
      <div
        className="canvas"
        role="img"
        aria-label="Interactive 3D apple. Use the toolbars or keyboard shortcuts to change it."
      >
        <Scene />
      </div>
      <Toolbar />
      <ViewBar />
      <HistoryPanel />
      <InfoButton />
    </main>
  );
}
