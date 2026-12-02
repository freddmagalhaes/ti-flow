import * as SQLite from 'expo-sqlite';
import {cachedWorkspace,initializeDatabase,readWorkspace,writeWorkspace} from './sqlite-store';
import type {WorkspaceIdentity} from './sqlite-store';
import type {Workspace} from './model';
let database:Promise<SQLite.SQLiteDatabase>|undefined;
async function db(){if(!database)database=(async()=>{const connection=await SQLite.openDatabaseAsync('ti-flow-mobile-demo.db');await initializeDatabase(connection);return connection;})().catch(error=>{database=undefined;throw error;});return database;}
export async function loadWorkspace():Promise<Workspace>{return readWorkspace(await db());}
export async function saveWorkspace(state:Workspace){await writeWorkspace(await db(),state);}
export async function loadCachedWorkspace(identity:WorkspaceIdentity){return cachedWorkspace(await db(),identity);}
