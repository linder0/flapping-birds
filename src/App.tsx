import { AttractorField } from './components/AttractorField';
import { DEMO_FRAMES } from './lib/frames';

export default function App() {
  // Every bird flaps through the same sequence; the grid fills the viewport
  // with a density derived from the screen size.
  return <AttractorField images={DEMO_FRAMES} />;
}
