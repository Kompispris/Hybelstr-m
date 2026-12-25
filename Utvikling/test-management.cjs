const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const m=require('../Mac/management.cjs'),{createBackups}=require('../Mac/backups.cjs'),{createStore}=require('../Mac/store.cjs');
function data(){return m.normalizeData({customers:[{id:'c1',name:'Leieboer',email:'tenant@example.test',address:'Adresse',unit:'Hybel',monthlyRent:10000}],readings:[],invoices:[],settings:{name:'Utleier',address:'Adresse',email:'landlord@example.test',account:'12345678901',rent:10000,next:1,days:14}})}
const dates={date:'2026-10-01',due:'2026-10-15'};
test('manual invoices support electricity only and rent only in either order without duplicate components',()=>{
 const original=data();original.readings=[{id:'meter',customerId:'c1',month:'2026-10',kwh:500,house:2000,cost:4000,supplierBills:{electricity:{amount:3000,file:{id:'a'.repeat(64),name:'strom.pdf'}},grid:{amount:1000,file:{id:'b'.repeat(64),name:'nettleie.pdf'}},confirmed:true}}];
 for(const order of [['electricity','rent'],['rent','electricity']]){let d=structuredClone(original);for(const mode of order){const result=m.createManualInvoice(d,{...dates,customerId:'c1',month:'2026-10',mode});const invoice=result.invoices[0];assert.equal(invoice.kind,mode);assert.equal(invoice.total,mode==='rent'?10000:1000);assert.equal(invoice.rent,mode==='rent'?10000:0);assert.equal(Boolean(invoice.supplierBills),mode==='electricity');d=result.data}assert.equal(d.invoices.length,2);assert.equal(d.settings.next,3);for(const mode of order)assert.throws(()=>m.createManualInvoice(d,{...dates,customerId:'c1',month:'2026-10',mode}),/allerede fakturert|husleiebeløp/)}
 const rent=m.createManualInvoice(data(),{...dates,customerId:'c1',month:'2026-10',mode:'rent'});assert.equal(rent.invoices[0].electricityTotal,0);assert.equal(rent.invoices[0].kwh,0);assert.equal(rent.invoices[0].total,10000);
 assert.throws(()=>m.createManualInvoice(data(),{...dates,customerId:'c1',month:'2026-10',mode:'electricity'}),/Registrer strømforbruk/);
});
test('reading deletion preserves invoices and can be restored without duplicate monthly readings',()=>{
 let d=data();const reading={id:'r-delete',customerId:'c1',month:'2026-10',kwh:500,house:2000,cost:4000};d.readings=[reading];
 const prepared=m.recurringDrafts(d,'2026-10');d=m.issueRecurring(prepared,prepared.drafts[0],{...dates,includeElectricity:true,mode:'combined'});
 const invoices=structuredClone(d.invoices),removed=m.deleteReadingRecord(d,reading.id);
 assert.equal(removed.readings.length,0);assert.equal(removed.deletedReadings[0].id,reading.id);assert.ok(removed.deletedReadings[0].deletedAt);assert.deepEqual(removed.invoices,invoices);m.validateManagementData(removed);
 const restored=m.restoreReadingRecord(removed,reading.id);assert.deepEqual(restored.readings,[reading]);assert.deepEqual(restored.invoices,invoices);assert.equal(restored.deletedReadings.length,0);
 const replacement={...reading,id:'replacement'};const replaced={...removed,readings:[replacement]};assert.throws(()=>m.restoreReadingRecord(replaced,reading.id),/allerede en registrering/);
 const newDraft={id:'draft-replacement',customerId:'c1',month:'2026-10'};const rentRemoved={...replaced,invoices:replaced.invoices.map(i=>({...i,rent:0,total:i.electricityTotal}))};
 assert.throws(()=>m.issueRecurring({...rentRemoved,drafts:[newDraft]},newDraft,{...dates,includeElectricity:true,mode:'combined'}),/allerede fakturert/);
 assert.throws(()=>m.deleteReadingRecord(removed,reading.id),/Fant ikke/);assert.throws(()=>m.restoreReadingRecord(restored,reading.id),/Fant ikke/);
});
test('rent is prorated by real calendar days, including leap year and move-out',()=>{
 assert.equal(m.leaseRent({...data().customers[0],leaseStart:'2024-02-15'},'2024-02',data().settings).amount,5172.41);
 assert.equal(m.leaseRent({...data().customers[0],leaseEnd:'2026-10-15'},'2026-10',data().settings).amount,4838.71);
 assert.equal(m.leaseRent({...data().customers[0],leaseEnd:'2026-09-30'},'2026-10',data().settings).amount,0);
 assert.throws(()=>m.validateCustomer({...data().customers[0],leaseStart:'2026-10-10',leaseEnd:'2026-10-01'}));
});
test('monthly draft generation is idempotent and preserves invoice numbers until approval',()=>{
 const first=m.recurringDrafts(data(),'2026-10'),again=m.recurringDrafts(first,'2026-10');assert.equal(first.drafts.length,1);assert.equal(again.drafts.length,1);assert.equal(again.settings.next,1);assert.equal(again.invoices.length,0);
 const issued=m.issueRecurring(again,again.drafts[0],dates);assert.equal(issued.invoices[0].kind,'rent');assert.equal(issued.invoices[0].total,10000);assert.equal(issued.settings.next,2);assert.throws(()=>m.issueRecurring(issued,again.drafts[0],dates));
 assert.equal(m.recurringDrafts({...data(),customers:[{...data().customers[0],recurring:false}]},'2026-10').drafts.length,0);
});
test('combined and separate invoices use the registered electricity basis and do not duplicate rent',()=>{
 const d=data();d.readings=[{id:'r1',customerId:'c1',month:'2026-10',kwh:500,house:2000,cost:4000}];const prepared=m.recurringDrafts(d,'2026-10');
 const combined=m.issueRecurring(prepared,prepared.drafts[0],{...dates,includeElectricity:true,mode:'combined'});assert.equal(combined.invoices.length,1);assert.equal(combined.invoices[0].total,11000);
 const split=m.issueRecurring(prepared,prepared.drafts[0],{...dates,includeElectricity:true,mode:'separate'});assert.equal(split.invoices.length,2);assert.equal(split.invoices.reduce((n,i)=>n+i.total,0),11000);assert.equal(m.billedRent(split,'c1','2026-10'),10000);assert.equal(m.recurringDrafts(split,'2026-10').drafts.length,1);
});
test('payments support partial payments, exact cents, full payment, reversal and reject overpayment',()=>{
 let d=data();d.invoices=[{id:'i1',total:100.3,customer:{id:'c1'}}];d=m.addPayment(d,'i1',{amount:0.1,date:'2020-01-01'});d=m.addPayment(d,'i1',{amount:0.2,date:'2020-01-01'});assert.deepEqual(m.outstanding(d.invoices[0]),{paid:0.3,remaining:100,state:'Delbetalt'});assert.throws(()=>m.addPayment(d,'i1',{amount:100.01,date:'2020-01-01'}));
 d=m.addPayment(d,'i1',{amount:100,date:'2020-01-01'});assert.equal(m.outstanding(d.invoices[0]).state,'Betalt');const reversed=m.reversePayment(d,'i1',d.invoices[0].payments[2].id);assert.equal(m.outstanding(reversed.invoices[0]).remaining,100);assert.equal(reversed.invoices[0].payments.length,3);assert.throws(()=>m.addPayment(d,'i1',{amount:1,date:'2099-01-01'}));
});
test('preparing an email does not mark it sent, reminders preserve payment and delivery history',()=>{
 let d=data();d.invoices=[{id:'i1',total:100,status:'unsent',customer:{id:'c1'}}];d=m.recordDelivery(d,'i1','prepared','Outlook');assert.equal(d.invoices[0].status,'unsent');d=m.recordDelivery(d,'i1','sent','Outlook');d=m.recordDelivery(d,'i1','reminderPrepared','E-postutkast');d=m.recordDelivery(d,'i1','reminderSent','Annet');assert.equal(d.invoices[0].status,'sent');assert.equal(d.invoices[0].deliveryHistory.length,4);assert.equal(m.outstanding(d.invoices[0]).remaining,100);
});
test('consumption checks flag missing readings and genuine spikes but ignore ended leases',()=>{
 const d=data();d.customers.push({id:'c2',name:'Tidligere',leaseEnd:'2026-08-31'});assert.equal(m.consumptionWarnings(d,'2026-10').length,1);d.readings=[{customerId:'c1',month:'2026-09',kwh:100},{customerId:'c1',month:'2026-10',kwh:200}];assert.equal(m.consumptionWarnings(d,'2026-10').length,1);d.readings[1].kwh=120;assert.equal(m.consumptionWarnings(d,'2026-10').length,0);
});
test('daily and pre-restore backups retain actual data and can be restored through the store',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hybelstrom-data-test-')),backups=createBackups(path.join(dir,'backups')),store=createStore(path.join(dir,'data'),data(),state=>backups.create(state,'Automatisk',true));
 const original=store.read();backups.create(original,'Automatisk',true);backups.create(original,'Automatisk',true);assert.equal(backups.list().length,1);
 store.save({revision:0,data:{...original.data,settings:{...original.data.settings,rent:20000}}});backups.create(store.read(),'Før gjenoppretting');assert.equal(backups.list().length,2);
 const old=backups.read(backups.list().find(x=>x.reason==='Automatisk').id);store.importData(old.data);assert.equal(store.read().data.settings.rent,10000);assert.equal(backups.read(backups.list().find(x=>x.reason==='Før gjenoppretting').id).data.settings.rent,20000);assert.throws(()=>backups.read('../data/hybelstrom.json'));assert.throws(()=>store.save({revision:0,data:data()}));fs.rmSync(dir,{recursive:true,force:true});
});
