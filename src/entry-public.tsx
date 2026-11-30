import {renderToString} from 'react-dom/server';
import Blog,{publicPages} from './Blog';
export {publicPages};
export function render(pathname:string){return renderToString(<Blog pathname={pathname}/>);}
