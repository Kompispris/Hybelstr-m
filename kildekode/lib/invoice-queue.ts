import {activeInvoices} from './invoice-deletion';
/** Readings remain ready until a saved invoice exists; legacy invoices are unsent. */
export function invoiceQueue(readings:any[], invoices:any[]){
 invoices=activeInvoices(invoices);
 const electricity=invoices.filter(i=>i.kind!=='rent');
 const issued=new Set(electricity.map(i=>i.readingId));
 return {
  ready:readings.filter(r=>!issued.has(r.id)&&!electricity.some(i=>i.customer.id===r.customerId&&i.month===r.month)),
  unsent:invoices.filter(i=>i.status!=='sent'&&!i.sentAt),
  sent:invoices.filter(i=>i.status==='sent'||Boolean(i.sentAt)),
 };
}
