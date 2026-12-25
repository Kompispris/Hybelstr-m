import {PDFDocument} from 'pdf-lib';
import {makePDF} from './pdf';
export async function makeInvoicePacket(invoice:any,readFile:(file:any)=>Promise<Uint8Array>){
 const summary=makePDF(invoice);
 if(!invoice.supplierBills||invoice.kind==='rent')return summary;
 const output=await PDFDocument.load(summary);
 for(const [kind,bill] of [['strøm',invoice.supplierBills.electricity],['nettleie',invoice.supplierBills.grid]] as const){
  if(!bill?.file)throw Error(`Originalfaktura for ${kind} mangler. PDF-en ble ikke laget.`);
  let bytes:Uint8Array;try{bytes=await readFile(bill.file)}catch{throw Error(`Originalfaktura for ${kind} kunne ikke hentes. PDF-en ble ikke laget.`)}
  try{
   if(bill.file.mime==='application/pdf'){
    const original=await PDFDocument.load(bytes);if(original.getPageCount()>30)throw Error('For mange sider.');const pages=await output.copyPages(original,original.getPageIndices());for(const page of pages)output.addPage(page);
   }else if(['image/png','image/jpeg'].includes(bill.file.mime)){
    const image=bill.file.mime==='image/png'?await output.embedPng(bytes):await output.embedJpg(bytes);const page=output.addPage([595.28,841.89]),scale=Math.min(499/image.width,746/image.height);page.drawImage(image,{x:(595.28-image.width*scale)/2,y:(841.89-image.height*scale)/2,width:image.width*scale,height:image.height*scale});
   }else throw Error('Ugyldig format.');
  }catch{throw Error(`Originalfaktura for ${kind} kunne ikke leses. Last opp en gyldig PDF eller et bilde uten passord.`)}
 }
 output.setTitle('Faktura '+invoice.number+' med strøm og nettleie');
 return output.save();
}
