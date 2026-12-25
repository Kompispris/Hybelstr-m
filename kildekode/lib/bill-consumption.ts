// Only period totals are candidates; annual estimates, tariff parts and Norgespris
// compensation volumes must not be used as the household's monthly consumption.
export function suggestedBillConsumption(text:string){
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),found:number[]=[];
 const number='(?:\\d{1,3}(?:[ \\u00a0]\\d{3})+|\\d+)(?:[.,]\\d+)?';
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/årsforbruk|årsestimat|antatt|fjor|forrige år|norgespris|strømstøtte|energiledd|natt og helg|hverdag/i.test(line))continue;
  const context=line+' '+(lines[i-1]||'');
  if(!/strømforbruk|total(?:t)?(?:\s+forbruk)?|samlet(?:\s+forbruk)?|målt forbruk|energi\b|periodens forbruk|forbruk(?:\s*\(kwh\))?\s*[:=]/i.test(context))continue;
  const matches=[...line.matchAll(new RegExp('('+number+')\\s*kW[ht]\\b','gi'))];
  if(matches.length===1){const n=Number(matches[0][1].replace(/[\s\u00a0]/g,'').replace(',','.'));if(Number.isFinite(n)&&n>=0&&n<=10000000)found.push(n)}
  if(!matches.length){const m=new RegExp('(?:total(?:t)?\\s+forbruk|strømforbruk|periodens forbruk|forbruk)\\s*\\(kW[ht]\\)\\s*[:=]?\\s*('+number+')','i').exec(line);if(m)found.push(Number(m[1].replace(/[\s\u00a0]/g,'').replace(',','.')))}
 }
 const unique=[...new Set(found)];return unique.length===1?unique[0]:null;
}
export function reconcileBillConsumption(bills:any){
 const values=[bills.electricity?.kwh,bills.grid?.kwh].filter((x:any)=>typeof x==='number'&&Number.isFinite(x)&&x>=0);
 if(!values.length)return {kwh:null,conflict:false};
 if(Math.max(...values)-Math.min(...values)>0.010001)return {kwh:null,conflict:true};
 // Two suppliers can show the same total rounded to two or three decimals.
 const precise=[...values].sort((a,b)=>(String(b).split('.')[1]?.length||0)-(String(a).split('.')[1]?.length||0));
 return {kwh:precise[0],conflict:false};
}
