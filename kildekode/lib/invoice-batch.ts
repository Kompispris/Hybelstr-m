import {activeInvoices} from './invoice-deletion';
import {newInvoiceAmounts} from './invoice-amounts';
import {assertInvoiceDates} from './invoice-dates';
export function invoiceLabel(i:any){return i.kind==='rent'?'Husleie':Number(i.rent)>0?'Husleie og strøm':'Strøm';}
export function createInvoiceBatch(data:any,r:any,c:any,options:any,id=()=>crypto.randomUUID()){
 assertInvoiceDates(options.date,options.due);
 const rentOnly=options.mode==='rent'||String(r.id).startsWith('rent:');
 const s=data.settings,amounts=newInvoiceAmounts(rentOnly?{kwh:0,cost:0,house:1}:r,options.mode==='electricity'?0:options.rent??s.rent??0);
 const monthInvoices=activeInvoices(data.invoices).filter((i:any)=>i.customer.id===c.id&&i.month===r.month);
 if(!rentOnly&&monthInvoices.some((i:any)=>i.kind!=='rent'))throw Error('Strøm for denne kunden og måneden er allerede fakturert.');
 if(amounts.rent>0&&monthInvoices.some((i:any)=>i.kind==='rent'||Number(i.rent)>0))throw Error('Husleie for denne kunden og måneden er allerede fakturert.');
 const split=options.mode==='separate'&&amounts.rent>0;
 const count=split?2:1,next=Number(s.next);
 if(!Number.isSafeInteger(next)||next<1||!Number.isSafeInteger(next+count))throw Error('Neste fakturanummer er ugyldig.');
 const numbers=Array.from({length:count},(_,n)=>String(next+n).padStart(5,'0'));
 if(numbers.some(number=>data.invoices.some((i:any)=>i.number===number)))throw Error('Fakturanummeret er brukt. Endre neste nummer under Min info.');
 const base={...(!rentOnly&&r.supplierBills?{supplierBills:structuredClone(r.supplierBills)}:{}),status:'unsent',readingId:rentOnly?'rent:'+c.id+':'+r.month:r.id,customer:{...c},sender:{...s},date:options.date,due:options.due,month:r.month,kwh:rentOnly?0:r.kwh,house:rentOnly?1:r.house,cost:rentOnly?0:r.cost,rate:rentOnly?0:r.cost/r.house};
 const invoices=split?[
  {...base,id:id(),number:numbers[0],kind:'electricity',electricityTotal:amounts.electricityTotal,rent:0,total:amounts.electricityTotal},
  {...base,id:id(),number:numbers[1],kind:'rent',electricityTotal:0,rent:amounts.rent,total:amounts.rent},
 ]:[{...base,id:id(),number:numbers[0],kind:rentOnly?'rent':amounts.rent>0?'combined':'electricity',...amounts}];
 return {invoices,next:next+count};
}
