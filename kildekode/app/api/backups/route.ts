import {getChatGPTUser} from '../../chatgpt-auth';
import {env} from 'cloudflare:workers';
import {ensureBackupTable} from '../../../lib/server-backups';
export const dynamic='force-dynamic';
const reply=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(){const user=await getChatGPTUser();if(!user)return reply({error:'Logg inn først.'},401);await ensureBackupTable();const rows=await env.DB!.prepare('SELECT id,created_at AS createdAt,reason FROM account_backups WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.userId).all();return reply({backups:rows.results});}
export async function POST(req:Request){
 const user=await getChatGPTUser();if(!user)return reply({error:'Logg inn først.'},401);
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Ugyldig forespørsel.'},403);
 try{const text=await req.text();if(text.length>4096)throw Error('Ugyldig forespørsel.');const x=JSON.parse(text);await ensureBackupTable();
  if(x.action==='create'){const row=await env.DB!.prepare('SELECT data FROM accounts WHERE id=?').bind(user.userId).first();if(!row)throw Error('Ingen lagrede data å sikkerhetskopiere.');await env.DB!.prepare('INSERT INTO account_backups(id,user_id,created_at,reason,data) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.userId,new Date().toISOString(),'Manuell',String(row.data)).run();return reply({ok:true});}
  if(x.action==='read'&&typeof x.id==='string'){const row=await env.DB!.prepare('SELECT data FROM account_backups WHERE id=? AND user_id=?').bind(x.id,user.userId).first();if(!row)throw Error('Fant ikke sikkerhetskopien.');return reply({data:JSON.parse(String(row.data))});}
  throw Error('Ugyldig handling.');
 }catch(e:any){return reply({error:e.message||'Kunne ikke lese sikkerhetskopien.'},400)}
}
