import '@fontsource-variable/archivo/wdth.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { isoDate } from './lib/dates';
import { showSky } from './lib/sky';

showSky(isoDate(new Date()));

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
