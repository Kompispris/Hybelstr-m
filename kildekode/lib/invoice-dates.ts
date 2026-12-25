import {isDeletedInvoice} from './invoice-deletion';
export function validInvoiceDate(value:string){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
export function assertInvoiceDates(date:string,due:string){
 if(!validInvoiceDate(date)||!validInvoiceDate(due))throw Error('Fyll inn gyldig fakturadato og forfallsdato.');
 if(due<date)throw Error('Forfallsdato kan ikke være før fakturadato.');
}
export function moveInvoiceDate(draft:any,date:string){
 if(!validInvoiceDate(date)||!validInvoiceDate(draft.date)||!validInvoiceDate(draft.due))return {...draft,date};
 const days=Math.max(0,new Date(draft.due+'T00:00:00Z').getTime()-new Date(draft.date+'T00:00:00Z').getTime());
 const due=new Date(new Date(date+'T00:00:00Z').getTime()+days).toISOString().slice(0,10);
 return {...draft,date,due};
}
export function changeInvoiceDates(data:any,id:string,date:string,due:string,both=false){
 assertInvoiceDates(date,due);
 const selected=data.invoices.find((i:any)=>i.id===id&&!isDeletedInvoice(i));
 if(!selected)throw Error('Fant ikke en aktiv faktura.');
 return {...data,invoices:data.invoices.map((i:any)=>!isDeletedInvoice(i)&&(i.id===id||both&&i.readingId===selected.readingId)?{...i,date,due}:i)};
}
