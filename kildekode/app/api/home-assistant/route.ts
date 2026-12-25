import {getChatGPTUser} from '../../chatgpt-auth';
import {env} from 'cloudflare:workers';
import {exportURL,readExport} from '../../../lib/ha-export';
export const dynamic='force-dynamic';
const reply=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 const u=await getChatGPTUser();if(!u)return reply({error:'Logg inn først.'},401);if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Ugyldig forespørsel.'},403);
 try{const text=await req.text();if(text.length>2048)return reply({error:'Ugyldige opplysninger.'},400);const x=JSON.parse(text);await env.DB!.prepare('CREATE TABLE IF NOT EXISTS ha_connections (id TEXT PRIMARY KEY, url TEXT NOT NULL, key TEXT NOT NULL)').run();const stored:any=await env.DB!.prepare('SELECT url,key FROM ha_connections WHERE id=?').bind(u.userId).first();
 if(x.action==='config')return reply({url:stored?.url||'',configured:!!stored});
 if(x.action==='save'){exportURL(x.url,true);const key=x.key||stored?.key;if(!/^[a-f0-9]{64}$/.test(key||''))throw Error('Lag en egen eksportnøkkel på 64 tegn.');await env.DB!.prepare('INSERT INTO ha_connections(id,url,key) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET url=excluded.url,key=excluded.key').bind(u.userId,x.url,key).run();return reply({ok:true});}
 if(x.action!=='read'||!stored)throw Error('Lagre koblingen først.');return reply(await readExport(stored.url,stored.key,true));
 }catch(e:any){return reply({error:e.message?.startsWith('fetch')?'Kunne ikke nå Home Assistant. Kontroller HTTPS-adressen.':e.message||'Koblingen mislyktes.'},400)}
}
