export function newInvoiceAmounts(reading:any,rentValue:any=0){
 const rent=rentValue===''||rentValue===undefined?0:Number(rentValue);
 if(!Number.isFinite(rent)||rent<0||rent>10000000||Math.abs(rent*100-Math.round(rent*100))>0.00001)throw Error('Husleie må være et positivt beløp med maks to desimaler, eller 0.');
 const electricityTotal=Math.round(Number(reading.kwh)*Number(reading.cost)/Number(reading.house)*100)/100;
 if(!Number.isFinite(electricityTotal)||electricityTotal<0)throw Error('Ugyldig strømgrunnlag.');
 return {electricityTotal,rent,total:(Math.round(electricityTotal*100)+Math.round(rent*100))/100};
}
export function savedInvoiceAmounts(i:any){return {electricityTotal:Number(i.electricityTotal??i.total),rent:Number(i.rent??0),total:Number(i.total)};}
