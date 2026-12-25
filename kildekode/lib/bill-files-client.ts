import {billType} from './supplier-bills';
const native=()=>typeof window!=='undefined'?(window as any).hybelstrom:null;
export async function uploadBillFile(file:File){
 const bytes=new Uint8Array(await file.arrayBuffer());billType(bytes);
 let response:any;
 if(native()){let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));response=await native().supplierBills({action:'save',name:file.name,base64:btoa(binary)})}
 else{const r=await fetch('/api/supplier-bills?name='+encodeURIComponent(file.name),{method:'PUT',body:file,headers:{'Content-Type':file.type||'application/octet-stream'}});response=await r.json();if(!r.ok)throw Error(response.error||'Opplasting mislyktes.')}
 if(response.error)throw Error(response.error);return {file:response.file,bytes};
}
export async function openBillFile(file:any){
 if(native()){const x=await native().supplierBills({action:'open',id:file.id});if(x.error)throw Error(x.error)}
 else{const r=await fetch('/api/supplier-bills?id='+encodeURIComponent(file.id));if(!r.ok)throw Error('Fant ikke vedlegget på denne kontoen.');const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
}
export async function readBillFile(file:any){
 if(native()){const x=await native().supplierBills({action:'read',id:file.id});if(x.error)throw Error(x.error);return Uint8Array.from(atob(x.base64),c=>c.charCodeAt(0))}
 const r=await fetch('/api/supplier-bills?id='+encodeURIComponent(file.id));if(!r.ok)throw Error('Originalvedlegget kunne ikke hentes.');return new Uint8Array(await r.arrayBuffer());
}
