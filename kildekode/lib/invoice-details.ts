import {activeInvoices} from './invoice-deletion';
export function invoiceDetails(data:any,customerId:string,readingId:string){
 const customer=data.customers.find((c:any)=>c.id===customerId);
 const months=data.readings.filter((r:any)=>r.customerId===customerId).sort((a:any,b:any)=>b.month.localeCompare(a.month));
 const reading=months.find((r:any)=>r.id===readingId);
 const existingInvoices=reading?activeInvoices(data.invoices).filter((i:any)=>i.readingId===reading.id):[];
 const existing=existingInvoices[0];
 return {customer,months,reading,existing,existingInvoices};
}
export function firstReading(data:any,customerId:string){
 const {months}=invoiceDetails(data,customerId,'');
 return months.find((r:any)=>!activeInvoices(data.invoices).some((i:any)=>i.readingId===r.id))||months[0];
}
