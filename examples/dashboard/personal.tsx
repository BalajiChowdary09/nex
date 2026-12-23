import {createRoot} from 'react-dom/client';
import {Dashboard} from './src/preview/dashboard';
window.addEventListener('pageshow',e=>{if(e.persisted) location.reload()});
createRoot(document.getElementById('root')!).render(<Dashboard/>);
