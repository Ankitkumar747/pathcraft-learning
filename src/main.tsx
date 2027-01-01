import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './design-system.css';
import './motion/motion.css';

createRoot(document.getElementById('root')!).render(<App />);
