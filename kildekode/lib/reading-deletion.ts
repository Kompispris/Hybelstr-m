export function deleteReadingRecord(data:any,id:string){
 const reading=data.readings.find((r:any)=>r.id===id);
 if(!reading)throw Error('Fant ikke forbruksregistreringen.');
 return {...data,readings:data.readings.filter((r:any)=>r.id!==id),deletedReadings:[...(data.deletedReadings||[]),{...reading,deletedAt:new Date().toISOString()}]};
}
export function restoreReadingRecord(data:any,id:string){
 const reading=(data.deletedReadings||[]).find((r:any)=>r.id===id);
 if(!reading)throw Error('Fant ikke den slettede registreringen.');
 if(data.readings.some((r:any)=>r.id===id||(r.customerId===reading.customerId&&r.month===reading.month)))throw Error('Kunden har allerede en registrering for denne måneden. Slett den nye registreringen før du gjenoppretter den gamle.');
 const {deletedAt,...restored}=reading;
 return {...data,readings:[...data.readings,restored],deletedReadings:data.deletedReadings.filter((r:any)=>r.id!==id)};
}
