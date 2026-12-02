import {seedWorkspace} from './model';
import type {Workspace} from './model';
import type {WorkspaceIdentity} from './sqlite-store';
// Browser-only preview. Android/iOS resolve storage.ts and use native SQLite.
const key='ti-flow-mobile-preview:demo-alex:demo-company:v1';
export async function loadWorkspace():Promise<Workspace>{const raw=localStorage.getItem(key);if(raw){const state=JSON.parse(raw);if(state.schema!==1||state.mode!=='demo')throw new Error('A prévia local precisa de migração.');return state;}const state=seedWorkspace();await saveWorkspace(state);return state;}
export async function saveWorkspace(state:Workspace){localStorage.setItem(key,JSON.stringify(state));}
export async function loadCachedWorkspace(_identity:WorkspaceIdentity):Promise<Workspace|null>{return null;}
