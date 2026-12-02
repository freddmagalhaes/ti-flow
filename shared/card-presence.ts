export interface PresencePerson {id:string;name:string;mode:'viewing'|'editing';seen_at:string}
type Request=(mode:'viewing'|'editing'|'leave')=>Promise<unknown>;
export function parsePresence(value:unknown,now=Date.now()):PresencePerson[]{
 if(!Array.isArray(value))return [];const found=new Map<string,PresencePerson>();
 for(const p of value){if(!p||typeof p.id!=='string'||typeof p.name!=='string'||!['viewing','editing'].includes(p.mode)||typeof p.seen_at!=='string')continue;const age=now-Date.parse(p.seen_at);if(!Number.isFinite(age)||age< -10000||age>60000)continue;const old=found.get(p.id);if(!old||p.mode==='editing')found.set(p.id,{id:p.id,name:p.name.slice(0,160),mode:p.mode,seen_at:p.seen_at});}return [...found.values()];
}
export function observePresence(request:Request,mode:'viewing'|'editing',publish:(people:PresencePerson[])=>void,isActive=()=>true){
 let stopped=false,busy=false;
 const tick=async()=>{if(stopped||busy)return;if(!isActive()){publish([]);return;}busy=true;try{const result=await request(mode);if(!stopped&&isActive())publish(parsePresence(result));}catch{if(!stopped)publish([]);}finally{busy=false;}};
 void tick();const timer=setInterval(()=>void tick(),15000);
 return ()=>{stopped=true;clearInterval(timer);publish([]);void request('leave').catch(()=>{});};
}
