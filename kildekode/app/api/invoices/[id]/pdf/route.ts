import {getChatGPTUser} from '../../../../chatgpt-auth';
import {env} from 'cloudflare:workers';
import {makeInvoicePacket} from '../../../../../lib/invoice-packet';
export const dynamic='force-dynamic';
const fail=(error:string,status:number)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 const user=await getChatGPTUser();
 if(!user)return fail('Logg inn for å åpne fakturaen.',401);
 const {id}=await params;
 if(!id||id.length>100)return fail('Ugyldig faktura.',400);
 if(!env.DB)return fail('Fakturaarkivet er midlertidig utilgjengelig.',503);
 const row=await env.DB.prepare('SELECT data FROM accounts WHERE id=?').bind(user.userId).first();
 if(!row)return fail('Fant ikke fakturaen.',404);
 const data=JSON.parse(String(row.data));
 const invoice=data.invoices?.find((i:any)=>i.id===id);
 if(!invoice)return fail('Fant ikke fakturaen.',404);
 let bytes:Uint8Array;try{bytes=await makeInvoicePacket(invoice,async file=>{if(!/^[a-f0-9]{64}$/.test(file.id))throw Error('Ugyldig vedlegg.');const object=await env.BUCKET!.get(`supplier-bills/${encodeURIComponent(user.userId)}/${file.id}`);if(!object)throw Error('Vedlegg mangler.');return new Uint8Array(await object.arrayBuffer())})}catch(e:any){return fail(e.message,400)}
 const filename='Faktura-'+String(invoice.number).replace(/[^a-zA-Z0-9_-]/g,'')+'.pdf';
 const disposition=new URL(req.url).searchParams.get('download')==='1'?'attachment':'inline';
 return new Response(bytes as BodyInit,{headers:{'Content-Type':'application/pdf','Content-Disposition':`${disposition}; filename="${filename}"`,'Content-Length':String(bytes.byteLength),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
