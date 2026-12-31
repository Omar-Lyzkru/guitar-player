import '@fontsource/shrikhand/latin-400.css';
import '@fontsource-variable/archivo/wdth.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Crash } from './components/Crash.tsx';

createRoot(document.getElementById('root')!).render(<Crash><App /></Crash>);
