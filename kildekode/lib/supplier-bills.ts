export const MAX_BILL_BYTES=8*1024*1024;
export function billType(bytes:Uint8Array){
 if(bytes.length<8||bytes.length>MAX_BILL_BYTES)throw Error('Velg PDF, PNG eller JPEG på maks 8 MB.');
 if(new TextDecoder().decode(bytes.slice(0,5))==='%PDF-')return {mime:'application/pdf',ext:'pdf'};
 if([137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x))return {mime:'image/png',ext:'png'};
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return {mime:'image/jpeg',ext:'jpg'};
 throw Error('Filen må være en PDF, PNG eller JPEG.');
}
export function billMoney(value:any){
 const cleaned=typeof value==='string'?value.replace(/[−–]/g,'-').replace(/[\s\u00a0]/g,'').replace(',','.'):value;
 const n=typeof cleaned==='string'?Number(cleaned.endsWith('-')?'-'+cleaned.slice(0,-1):cleaned):cleaned;
 if(value===''||value==null||!Number.isFinite(n)||Math.abs(n)>10000000||Math.abs(n*100-Math.round(n*100))>0.00001)throw Error('Kontroller fakturabeløpet. Bruk kroner med maks to desimaler.');
 return Math.round(n*100);
}
export function suggestedBillAmount(text:string){
 const lines=text.replace(/[−–]/g,'-').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),found:number[]=[];
 for(let i=0;i<lines.length;i++){
  const match=/(?:totalt?\s+(?:å|a)\s+betale|beløp\s+(?:å|a)\s+betale|(?:å|a)\s+betale|til\s+betaling|sum\s+(?:å|a)\s+betale|fakturabeløp|(?:beløp\s+)?til\s+gode)\s*[:(]?/i.exec(lines[i]);
  if(!match)continue;
  const tail=lines[i].slice(match.index+match[0].length),source=tail.match(/\d/)?tail:lines[i+1]||'';
  const amounts=source.match(/(?:-\s*)?(?:\d{1,3}(?:[ .\u00a0]\d{3})+|\d+)[,.]\d{2}(?!\d)-?/g)||[];
  if(amounts.length===1){const normalized=amounts[0].includes(',')?amounts[0].replace(/\./g,''):amounts[0];try{const amount=billMoney(normalized);found.push(/til\s+gode/i.test(match[0])?-Math.abs(amount):amount)}catch{}}
 }
 const unique=[...new Set(found)];if(unique.length===2&&unique.includes(0)&&unique.some(x=>x<0))return unique.find(x=>x<0)!/100;
 return unique.length===1?unique[0]/100:null;
}
export function supplierReading(input:any){
 const bills=input.supplierBills;
 if(!bills||!bills.electricity?.file?.id||!bills.grid?.file?.id)throw Error('Last opp både strømfaktura og nettleiefaktura.');
 if(!bills.confirmed)throw Error('Bekreft at beløp og fakturaperiode er kontrollert.');
 if(bills.electricity.file.id===bills.grid.file.id)throw Error('Samme fil er valgt to ganger. Bruk separate fakturaer for strøm og nettleie.');
 for(const b of [bills.electricity,bills.grid])if(!/^[a-f0-9]{64}$/.test(b.file.id)||typeof b.file.name!=='string'||b.file.name.length>180)throw Error('Ugyldig fakturavedlegg.');
 const electric=billMoney(bills.electricity.amount),grid=billMoney(bills.grid.amount),cost=(electric+grid)/100;
 if(cost<0)throw Error('Samlet fakturagrunnlag kan ikke være negativt.');
 const kwh=Number(input.kwh),house=Number(input.house);
 if(!input.customerId||!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)||input.kwh===''||input.house===''||![kwh,house].every(Number.isFinite)||kwh<0||house<=0||kwh>house)throw Error('Legg inn måned og gyldig kWh for hybelen og hele huset. Hybelens forbruk kan ikke overstige husets.');
 return {...input,kwh,house,cost,supplierBills:{...bills,electricity:{...bills.electricity,amount:electric/100},grid:{...bills.grid,amount:grid/100}}};
}
