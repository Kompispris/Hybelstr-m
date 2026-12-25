'use client';
import {useState} from 'react';
import {openBillFile} from '../lib/bill-files-client';
const money=(n:number)=>new Intl.NumberFormat('nb-NO',{maximumFractionDigits:2}).format(n);
export default function SupplierBillBasis({reading}:{reading:any}){
 const [error,setError]=useState(''),bills=reading.supplierBills;if(!bills)return null;
 return <details className="bill-basis"><summary>Fakturagrunnlag og vedlegg</summary><p>Strøm: {money(bills.electricity.amount)} kr<br/>Nettleie etter Norgespris: {money(bills.grid.amount)} kr<br/>Sum: {money(reading.cost)} kr<br/>{money(reading.kwh)} / {money(reading.house)} kWh × {money(reading.cost)} kr = <b>{money(Math.round(reading.kwh*reading.cost/reading.house*100)/100)} kr</b></p>{[['Strømfaktura',bills.electricity.file],['Nettleiefaktura',bills.grid.file]].map(([label,file]:any)=><button key={label} type="button" onClick={async()=>{try{setError('');await openBillFile(file)}catch(e:any){setError(e.message)}}}>{label} · {file.name}</button>)}{error&&<p role="alert">{error}</p>}</details>;
}
