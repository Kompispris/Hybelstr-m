import {supplierReading} from './supplier-bills';
export {suggestedBillConsumption,reconcileBillConsumption} from './bill-consumption';
export {billType,MAX_BILL_BYTES,billMoney,suggestedBillAmount,supplierReading} from './supplier-bills';
import {activeInvoices} from './invoice-deletion';
import {assertInvoiceDates,validInvoiceDate} from './invoice-dates';
import {createInvoiceBatch} from './invoice-batch';
export {deleteReadingRecord,restoreReadingRecord} from './reading-deletion';
export const osloToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Oslo'});
export const cents=(value:any)=>{const n=Number(value);if(!Number.isFinite(n)||n<0||n>10000000||Math.abs(n*100-Math.round(n*100))>0.00001)throw Error('Beløpet må være 0–10 000 000 kr med maks to desimaler.');return Math.round(n*100)};
export function normalizeData(data:any){return {...data,schemaVersion:2,drafts:data.drafts||[],deletedReadings:data.deletedReadings||[],settings:{...data.settings},customers:data.customers||[],readings:data.readings||[],invoices:data.invoices||[]};}
export function validateCustomer(c:any){
 if(!String(c.name||'').trim())throw Error('Fyll inn kundens navn.');
 for(const k of ['leaseStart','leaseEnd'])if(c[k]&&!validInvoiceDate(c[k]))throw Error('Leieperioden må ha gyldige datoer.');
 if(c.leaseStart&&c.leaseEnd&&c.leaseEnd<c.leaseStart)throw Error('Sluttdato kan ikke være før startdato.');
 if(c.monthlyRent!==''&&c.monthlyRent!=null)cents(c.monthlyRent);
}
export function monthPeriod(month:string){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Ugyldig måned.');
 const [year,m]=month.split('-').map(Number),days=new Date(Date.UTC(year,m,0)).getUTCDate();
 return {start:month+'-01',end:month+'-'+String(days).padStart(2,'0'),days};
}
export function leaseRent(c:any,month:string,settings:any){
 const period=monthPeriod(month),start=c.leaseStart&&c.leaseStart>period.start?c.leaseStart:period.start,end=c.leaseEnd&&c.leaseEnd<period.end?c.leaseEnd:period.end;
 const days=end<start?0:Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
 const full=cents(c.monthlyRent===''||c.monthlyRent==null?settings.rent||0:c.monthlyRent);
 return {amount:Math.round(full*days/period.days)/100,days,totalDays:period.days,start,end,full:full/100};
}
export function billedRent(data:any,customerId:string,month:string){return activeInvoices(data.invoices).filter(i=>i.customer.id===customerId&&i.month===month).reduce((a,i)=>a+cents(i.rent||0),0)/100;}
export function createManualInvoice(data:any,options:any){
 if(!['electricity','rent','combined','separate'].includes(options.mode))throw Error('Velg hva fakturaen skal inneholde.');
 const c=data.customers.find((x:any)=>x.id===options.customerId);if(!c)throw Error('Velg kunde.');validateCustomer(c);monthPeriod(options.month);
 if(!c.address||!c.email||!data.settings.name||!data.settings.address||!data.settings.email||!data.settings.account)throw Error('Fyll inn kundeopplysninger og Min info før fakturering.');
 const period=leaseRent(c,options.month,data.settings),rent=options.mode==='electricity'?0:options.rent??Math.max(0,period.amount-billedRent(data,c.id,options.month));
 if(options.mode==='rent'&&(!period.days||cents(rent)<=0))throw Error('Kontroller husleiebeløp og leieperiode.');
 const reading=options.mode==='rent'?{id:'rent:'+c.id+':'+options.month,customerId:c.id,month:options.month,kwh:0,house:1,cost:0}:data.readings.find((r:any)=>r.customerId===c.id&&r.month===options.month);
 if(!reading)throw Error('Registrer strømforbruk og fakturagrunnlag for denne måneden først.');
 const batch=createInvoiceBatch(data,reading,c,{...options,rent});const invoices=batch.invoices.map(i=>({...i,...(i.rent>0?{leasePeriod:period}:{})}));
 return {data:{...data,invoices:[...invoices,...data.invoices],settings:{...data.settings,next:batch.next}},invoices};
}
export function outstanding(i:any){const paid=(i.payments||[]).filter((p:any)=>!p.reversedAt).reduce((n:number,p:any)=>n+cents(p.amount),0);const total=cents(i.total);return {paid:paid/100,remaining:Math.max(0,total-paid)/100,state:paid>=total?'Betalt':paid>0?'Delbetalt':'Ubetalt'};}
export function addPayment(data:any,id:string,input:any){
 const invoice=activeInvoices(data.invoices).find(i=>i.id===id);if(!invoice)throw Error('Fant ikke fakturaen.');
 const amount=cents(input.amount);if(!amount||amount>cents(outstanding(invoice).remaining))throw Error('Betalingen må være større enn 0 og kan ikke overstige restbeløpet.');
 if(!validInvoiceDate(input.date)||input.date>osloToday())throw Error('Betalingsdatoen må være gyldig og kan ikke være i fremtiden.');
 const payment={id:crypto.randomUUID(),amount:amount/100,date:input.date,note:String(input.note||'').slice(0,200),createdAt:new Date().toISOString()};
 return {...data,invoices:data.invoices.map((i:any)=>i.id===id?{...i,payments:[...(i.payments||[]),payment]}:i)};
}
export function reversePayment(data:any,id:string,paymentId:string){return {...data,invoices:data.invoices.map((i:any)=>i.id===id?{...i,payments:(i.payments||[]).map((p:any)=>p.id===paymentId?{...p,reversedAt:new Date().toISOString()}:p)}:i)};}
export function recordDelivery(data:any,id:string,kind:string,method:string,note=''){
 if(!['prepared','sent','reminderPrepared','reminderSent'].includes(kind)||!['Outlook','E-postutkast','Annet'].includes(method))throw Error('Ugyldig utsendingsregistrering.');
 const event={id:crypto.randomUUID(),kind,method,note:note.slice(0,200),at:new Date().toISOString()};
 return {...data,invoices:data.invoices.map((i:any)=>i.id===id?{...i,...(kind==='sent'?{status:'sent',sentAt:event.at}:{}),deliveryHistory:[...(i.deliveryHistory||[]),event]}:i)};
}
export function recurringDrafts(data:any,month:string){
 data=normalizeData(data);monthPeriod(month);
 const drafts=[...data.drafts];
 for(const c of data.customers){const rent=leaseRent(c,month,data.settings);if(c.recurring===false||rent.amount<=0||billedRent(data,c.id,month)>=rent.amount||drafts.some(d=>d.customerId===c.id&&d.month===month))continue;
  drafts.push({id:crypto.randomUUID(),customerId:c.id,month,createdAt:new Date().toISOString(),state:'pending'});
 }
 return {...data,drafts};
}
export function issueRecurring(data:any,draft:any,options:any){
 const c=data.customers.find((x:any)=>x.id===draft.customerId);if(!c)throw Error('Fant ikke kunden.');validateCustomer(c);
 if(!c.address||!c.email||!data.settings.name||!data.settings.address||!data.settings.email||!data.settings.account)throw Error('Fyll inn kundeopplysninger og Min info før fakturering.');
 assertInvoiceDates(options.date,options.due);
 const rent=Math.max(0,leaseRent(c,draft.month,data.settings).amount-billedRent(data,c.id,draft.month));
 if(!rent)throw Error('Husleien for denne måneden er allerede fakturert eller leieperioden er avsluttet.');
 const reading=data.readings.find((r:any)=>r.customerId===c.id&&r.month===draft.month);
 if(options.includeElectricity&&(!reading||activeInvoices(data.invoices).some(i=>i.readingId===reading.id)))throw Error('Registrer strøm først, eller velg bare husleie.');
 const r=options.includeElectricity?reading:{id:'rent:'+c.id+':'+draft.month,customerId:c.id,month:draft.month,kwh:0,house:1,cost:0};
 const batch=createInvoiceBatch(data,r,c,{...options,rent,mode:options.includeElectricity?options.mode:'combined'});
 const invoices=batch.invoices.map(i=>({...i,...(!options.includeElectricity?{kind:'rent'}:{}),leasePeriod:{...leaseRent(c,draft.month,data.settings)}}));
 return {...data,invoices:[...invoices,...data.invoices],settings:{...data.settings,next:batch.next},drafts:data.drafts.map((d:any)=>d.id===draft.id?{...d,state:'issued',invoiceIds:invoices.map(i=>i.id)}:d)};
}
export function consumptionWarnings(data:any,month:string){
 const warnings:any[]=[];monthPeriod(month);
 for(const c of data.customers){if(!leaseRent(c,month,data.settings).days)continue;const r=data.readings.find((r:any)=>r.customerId===c.id&&r.month===month);
  if(!r){warnings.push({customerId:c.id,month,message:c.name+': mangler måling for '+month});continue;}
  const previous=data.readings.filter((x:any)=>x.customerId===c.id&&x.month<month).sort((a:any,b:any)=>b.month.localeCompare(a.month)).slice(0,3);
  if(previous.length){const average=previous.reduce((n:number,x:any)=>n+x.kwh,0)/previous.length;if(r.kwh>average*1.5&&r.kwh-average>=50)warnings.push({customerId:c.id,month,message:c.name+': '+Math.round((r.kwh/Math.max(1,average)-1)*100)+' % høyere forbruk enn snittet av de '+previous.length+' foregående målingene.'});}
 }
 return warnings;
}
export function validateManagementData(data:any){
 if(!data||!Array.isArray(data.customers)||!Array.isArray(data.invoices)||!Array.isArray(data.readings)||!data.settings)throw Error('Ugyldig sikkerhetskopi.');
 for(const c of data.customers)validateCustomer(c);
 if(data.settings.rent!=null)cents(data.settings.rent);
 if(data.settings.days!=null&&(!Number.isInteger(Number(data.settings.days))||Number(data.settings.days)<1||Number(data.settings.days)>365))throw Error('Betalingsfrist må være 1–365 dager.');
 if(data.settings.next!=null&&(!Number.isSafeInteger(Number(data.settings.next))||Number(data.settings.next)<1))throw Error('Neste fakturanummer må være et positivt heltall.');
 if(data.deletedReadings!==undefined&&!Array.isArray(data.deletedReadings))throw Error('Ugyldige slettede registreringer.');
 for(const r of [...data.readings,...(data.deletedReadings||[])])if(!r.id||!r.customerId||!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month)||![r.kwh,r.house,r.cost].every(Number.isFinite)||r.kwh<0||r.house<=0||r.cost<0||r.kwh>r.house)throw Error('Ugyldig forbruksregistrering.');
 for(const r of [...data.readings,...(data.deletedReadings||[])])if(r.supplierBills){const checked=supplierReading(r);if(checked.cost!==r.cost)throw Error('Fakturagrunnlaget stemmer ikke med strøm og nettleie.');}
 for(const i of data.invoices){cents(i.total);for(const p of i.payments||[]){if(!p.id||!validInvoiceDate(p.date))throw Error('Ugyldig betalingsregistrering.');cents(p.amount)}if((i.payments||[]).filter((p:any)=>!p.reversedAt).reduce((n:number,p:any)=>n+cents(p.amount),0)>cents(i.total))throw Error('Innbetalinger overstiger fakturabeløpet.');}
 if(data.drafts!==undefined&&!Array.isArray(data.drafts))throw Error('Ugyldige fakturautkast.');
 return normalizeData(data);
}
