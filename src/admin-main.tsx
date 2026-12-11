import {createRoot} from 'react-dom/client';
import AdminApp from './AdminApp.tsx';
import './index.css';

document.title = 'CORIS REACTOR — Administration';

createRoot(document.getElementById('root')!).render(<AdminApp />);
