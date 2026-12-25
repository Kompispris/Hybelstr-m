import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {billType,MAX_BILL_BYTES} from '../../../lib/supplier-bills';
export const dynamic='force-dynamic';
export async function PUT(req:Request){
 const u=await getChatGPTUser();if(!u)return Response.json({error:'Logg inn først.'},{status:401});
 if(req.headers.get('origin')!==new URL(req.url).origin)return Response.json({error:'Ugyldig forespørsel.'},{status:403});
 try{
  if(Number(req.headers.get('content-length'))>MAX_BILL_BYTES)return Response.json({error:'Filen er for stor. Maks 8 MB.'},{status:413});
  const reader=req.body?.getReader();if(!reader)throw Error('Filen mangler.');const chunks:Uint8Array[]=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BILL_BYTES){await reader.cancel();return Response.json({error:'Filen er for stor. Maks 8 MB.'},{status:413})}chunks.push(value)}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
  const type=billType(bytes),id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  const name=(new URL(req.url).searchParams.get('name')||'Faktura').replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,180);
  await env.BUCKET!.put(`supplier-bills/${encodeURIComponent(u.userId)}/${id}`,bytes,{httpMetadata:{contentType:type.mime},customMetadata:{name}});
  return Response.json({file:{id,name,mime:type.mime,size}},{headers:{'Cache-Control':'no-store'}});
 }catch(e:any){return Response.json({error:e.message||'Kunne ikke lagre vedlegget.'},{status:400})}
}
export async function GET(req:Request){
 const u=await getChatGPTUser();if(!u)return new Response(null,{status:401});const id=new URL(req.url).searchParams.get('id');if(!/^[a-f0-9]{64}$/.test(id||''))return new Response(null,{status:400});
 const object=await env.BUCKET!.get(`supplier-bills/${encodeURIComponent(u.userId)}/${id}`);if(!object)return new Response(null,{status:404});
 return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(object.customMetadata?.name||'Faktura'),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
