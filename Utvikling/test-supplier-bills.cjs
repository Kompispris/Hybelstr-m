const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {billMoney,supplierReading,suggestedBillAmount,billType,validateManagementData}=require('../Mac/management.cjs'),{createSupplierFiles}=require('../Mac/supplier-files.cjs');
const {suggestedBillConsumption,reconcileBillConsumption}=require('../Mac/management.cjs');
const id='a'.repeat(64),other='b'.repeat(64);
function reading(){return {id:'r',customerId:'c',month:'2026-11',kwh:'500',house:'2000',supplierBills:{electricity:{amount:'3000.50',file:{id,name:'strom.pdf'}},grid:{amount:'1000.25',file:{id:other,name:'nettleie.pdf'}},confirmed:true}}}
test('monthly kWh excludes annual estimates, tariff parts, prices and Norgespris compensation volumes',()=>{
 assert.equal(suggestedBillConsumption('Strømforbruk: november 2026\n2 514,67 kWt à 269,95 øre/kWt.'),2514.67);
 assert.equal(suggestedBillConsumption('Antatt årsforbruk 21 964 kWh\n01.11.26 - 01.12.26 Energi 2514.671 kWh Avlest av nettselskapet\nEnergiledd hverdag 1216,434 kWh\nEnergiledd Natt og Helg 1298,237 kWh\nNorgespris 2514,671 kWh -2,1995 kr/kWh'),2514.671);
 assert.equal(suggestedBillConsumption('Totalt forbruk (kWh): 2514,671'),2514.671);
 assert.equal(suggestedBillConsumption('Antatt årsforbruk 21964 kWh\nNorgespris 5000 kWh\nEnergiledd 1216 kWh'),null);
 assert.equal(suggestedBillConsumption('Totalt forbruk 100 kWh\nTotalt forbruk 200 kWh'),null);
});
test('supplier kWh agrees after rounding, preserves precision and flags different periods or meters',()=>{
 assert.deepEqual(reconcileBillConsumption({electricity:{kwh:2514.67},grid:{kwh:2514.671}}),{kwh:2514.671,conflict:false});
 assert.deepEqual(reconcileBillConsumption({electricity:{kwh:2514.67}}),{kwh:2514.67,conflict:false});
 assert.deepEqual(reconcileBillConsumption({electricity:{kwh:2500},grid:{kwh:2514.671}}),{kwh:null,conflict:true});
 assert.deepEqual(reconcileBillConsumption({}),{kwh:null,conflict:false});
});
test('supplier invoices are summed exactly and prorated by manual consumption',()=>{
 const r=supplierReading(reading());assert.equal(r.cost,4000.75);assert.equal(Math.round(r.kwh*r.cost/r.house*100)/100,1000.19);
 const negative=reading();negative.supplierBills.grid.amount='-100.50';assert.equal(supplierReading(negative).cost,2900);
 const data={customers:[],readings:[r],invoices:[],settings:{}};assert.ok(validateManagementData(data));assert.throws(()=>validateManagementData({...data,readings:[{...r,cost:12}]}));
 assert.equal(billMoney('1 234,56'),123456);
});
test('supplier basis rejects missing invoices, duplicates, unconfirmed amounts and invalid kWh',()=>{
 for(const edit of [r=>r.supplierBills.grid.file=null,r=>r.supplierBills.grid.file.id=id,r=>r.supplierBills.confirmed=false,r=>r.house=0,r=>r.kwh=3000,r=>r.month='2026-13',r=>r.supplierBills.electricity.amount='',r=>r.supplierBills.electricity.amount='-9000',r=>r.supplierBills.electricity.amount='1.234']){const r=reading();edit(r);assert.throws(()=>supplierReading(r))}
});
test('amount suggestions are conservative for Norwegian invoices and conflicting totals',()=>{
 for(const [text,expected] of [['Å betale: 1 234,56',1234.56],['Til betaling\nNOK 1.234,56',1234.56],['Fakturabeløp: 450.50',450.5],['Å betale -123,45',-123.45],['Til betaling 0,00',0],['Å betale 100,00\nÅ betale 200,00',null],['Kontonummer 12345678901\nForbruk 1500 kWh\nSum eks mva 1200,00',null],['Å betale 100,00 200,00',null]])assert.equal(suggestedBillAmount(text),expected,text);
});
test('Elvia credit totals are subtracted once, including positive til-gode notation and alternate minus signs',()=>{
 for(const text of ['Til gode -4 139,02 kr','Til gode\n4 139,02 kr','Til gode −4 139,02 kr','Til gode - 4 139,02 kr','Fakturabeløp 4 139,02-','Til betaling 0,00\nTil gode 4 139,02'])assert.equal(suggestedBillAmount(text),-4139.02,text);
 assert.equal(suggestedBillAmount('Norgespris -5 531,07\nTil gode -4 139,02'),-4139.02);
 assert.equal(suggestedBillAmount('Til betaling 200,00\nTil gode 100,00'),null);
 const r=reading();r.supplierBills.electricity.amount='6922.90';r.supplierBills.grid.amount=suggestedBillAmount('Til gode -4 139,02');assert.equal(supplierReading(r).cost,2783.88);
 assert.equal(Math.round(supplierReading(r).cost*500/2000*100)/100,695.97);
});
test('native attachments persist outside the app and reject traversal or unsupported file types',()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'hybelstrom-bills-'));try{
 const files=createSupplierFiles(folder),bytes=Buffer.from('%PDF-1.4\nQA invoice'),result=files.save({name:'strom.pdf',base64:bytes.toString('base64')});assert.deepEqual(fs.readFileSync(files.resolve(result.file.id)),bytes);assert.equal(result.file.mime,'application/pdf');
 assert.throws(()=>files.resolve('../../other'));assert.throws(()=>billType(Buffer.from('<html>unsafe</html>')));assert.throws(()=>files.resolve('c'.repeat(64)));
 }finally{fs.rmSync(folder,{recursive:true,force:true})}
});
