import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { startVersionWatch } from './utils/appVersion';

startVersionWatch();

const root = createRoot(document.getElementById('root')!);
root.render(<App />);