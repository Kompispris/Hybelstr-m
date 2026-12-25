import {isDeletedInvoice} from './invoice-deletion';
import {savedInvoiceAmounts} from './invoice-amounts';
export type ReportFilters={customerId?:string;year?:string;month?:string};
const blank=()=>({electricityTotal:0,rent:0,total:0,count:0});
const cents=(v:number)=>Math.round(v*100);
export function billingReport(data:any,filters:ReportFilters={}){
 const groups=new Map<string,any>(),totals=blank();
 for(const i of data.invoices||[]){
  if(isDeletedInvoice(i))continue;
  if(!/^\d{4}-\d{2}$/.test(i.month||''))continue;
  const customerId=String(i.customer?.id||i.customer?.name||'unknown');
  if(filters.customerId&&filters.customerId!==customerId||filters.year&&filters.year!==i.month.slice(0,4)||filters.month&&filters.month!==i.month.slice(5))continue;
  const amounts=savedInvoiceAmounts(i);if(![amounts.electricityTotal,amounts.rent,amounts.total].every(Number.isFinite))throw Error('En faktura inneholder ugyldige beløp.');
  let g=groups.get(customerId);if(!g){const c=data.customers?.find((c:any)=>c.id===customerId)||i.customer;g={customerId,name:c?.name||'Ukjent leieboer',unit:c?.unit||'Hybel',...blank(),months:new Map<string,any>()};groups.set(customerId,g);}
  let m=g.months.get(i.month);if(!m){m={month:i.month,...blank(),invoices:[]};g.months.set(i.month,m);}m.invoices.push(i);
  for(const target of [totals,g,m]){target.electricityTotal+=cents(amounts.electricityTotal);target.rent+=cents(amounts.rent);target.total+=cents(amounts.total);target.count++;}
 }
 const normalize=(x:any)=>({...x,electricityTotal:x.electricityTotal/100,rent:x.rent/100,total:x.total/100});
 const customers=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'nb')).map(g=>{const months=[...g.months.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(normalize);const years=[...new Set(months.map(m=>m.month.slice(0,4)))].map(year=>{const items=months.filter(m=>m.month.startsWith(year));return {year,months:items,...items.reduce((t,m)=>({electricityTotal:t.electricityTotal+cents(m.electricityTotal),rent:t.rent+cents(m.rent),total:t.total+cents(m.total),count:t.count+m.count}),blank())}}).map(y=>({...y,electricityTotal:y.electricityTotal/100,rent:y.rent/100,total:y.total/100}));return {...normalize(g),months,years};});
 return {customers,totals:normalize(totals),filters};
}
export function reportScope(f:ReportFilters={}){return (f.year||'Alle år')+' · '+(f.month?'Måned '+f.month:'alle måneder');}
