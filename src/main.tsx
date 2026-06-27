import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// DialKit panel disabled for now. To re-enable, restore these imports and
// render <DialRoot /> alongside <App />:
//   import { DialRoot } from 'dialkit';
//   import 'dialkit/styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
