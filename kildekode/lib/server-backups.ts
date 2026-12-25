import {env} from 'cloudflare:workers';
export async function ensureBackupTable(){await env.DB!.prepare('CREATE TABLE IF NOT EXISTS account_backups (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, reason TEXT NOT NULL, data TEXT NOT NULL)').run();}
export function dailyBackupStatement(userId:string,revision:number){
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Oslo'});
 return env.DB!.prepare('INSERT OR IGNORE INTO account_backups(id,user_id,created_at,reason,data) SELECT ?,id,?,?,data FROM accounts WHERE id=? AND revision=?').bind(userId+':'+day,new Date().toISOString(),'Automatisk',userId,revision);
}
