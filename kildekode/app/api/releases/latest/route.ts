import {getChatGPTUser} from '../../../chatgpt-auth';
import {env} from 'cloudflare:workers';
export const dynamic='force-dynamic';
export async function GET(req:Request){if(!await getChatGPTUser())return Response.json({error:'Logg inn med ChatGPT.'},{status:401});const version=new URL(req.url).searchParams.get('version');if(version&&!/^\d+\.\d+\.\d+$/.test(version))return new Response(null,{status:400});const x=await env.BUCKET!.get(version?'releases/'+version+'/manifest.json':'releases/latest.json');if(!x)return Response.json({error:'Ingen oppdatering er klar ennå.'},{status:404});return new Response(x.body,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});}
