import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Blog from './Blog';
import './styles.css';
const privateView=window.location.pathname==='/entrar'||window.location.pathname==='/app'||['empresa','ambiente','recovery'].some(key=>new URLSearchParams(window.location.search).has(key));
if(privateView){let robots=document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');if(!robots){robots=document.createElement('meta');robots.name='robots';document.head.append(robots);}robots.content='noindex, nofollow';}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{privateView?<App/>:<Blog/>}</React.StrictMode>);
