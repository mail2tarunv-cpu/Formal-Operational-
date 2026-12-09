import React from 'react';
import { createRoot } from 'react-dom/client';
import {isPlaytestDashboard,retireSampleRoute} from './lib/playtest.js';
import './live.css';

const cleanUrl=retireSampleRoute(window.location.href);
if(cleanUrl!==window.location.href)window.history.replaceState(window.history.state,'',cleanUrl);
const root=createRoot(document.getElementById('root'));
if(isPlaytestDashboard(window.location.search)){
 document.documentElement.classList.add('playtest-desktop');
 import('./components/PlaytestDesk.jsx').then(({default:PlaytestDesk})=>root.render(<PlaytestDesk/>));
}else{
 import('./App.jsx').then(({default:App})=>root.render(<React.StrictMode><App/></React.StrictMode>));
}
