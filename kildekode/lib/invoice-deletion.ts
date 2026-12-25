export const isDeletedInvoice=(i:any)=>Boolean(i.deletedAt)||i.status==='deleted';
export const activeInvoices=(invoices:any[])=>invoices.filter(i=>!isDeletedInvoice(i));
export function deleteInvoiceRecords(data:any,id:string,both=false,when=new Date().toISOString()){
 const target=activeInvoices(data.invoices).find(i=>i.id===id);if(!target)throw Error('Fant ikke fakturaen.');
 return {...data,invoices:data.invoices.map((i:any)=>!isDeletedInvoice(i)&&(i.id===id||both&&i.readingId===target.readingId)?{...i,statusBeforeDeletion:i.status||'unsent',status:'deleted',deletedAt:when}:i)};
}
export function restoreInvoiceRecord(data:any,id:string){
 const target=data.invoices.find((i:any)=>i.id===id&&isDeletedInvoice(i));if(!target)throw Error('Fant ikke den slettede fakturaen.');
 const kind=(i:any)=>i.kind||(Number(i.rent)>0?'combined':'electricity');
 if(activeInvoices(data.invoices).some(i=>(i.readingId===target.readingId||i.customer.id===target.customer.id&&i.month===target.month)&&(kind(i)==='combined'||kind(target)==='combined'||kind(i)===kind(target))))throw Error('Det finnes allerede en faktura for dette beløpet og måneden. Slett den nye fakturaen før du gjenoppretter den gamle.');
 return {...data,invoices:data.invoices.map((i:any)=>i.id===id?{...i,status:i.statusBeforeDeletion||'unsent',deletedAt:undefined,statusBeforeDeletion:undefined}:i)};
}
