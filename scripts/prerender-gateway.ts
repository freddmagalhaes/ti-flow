// Build-time public pages never access accounts, private records or live services.
export async function gateway(..._args:unknown[]):Promise<never>{throw new Error('API calls are unavailable during public prerendering.');}
