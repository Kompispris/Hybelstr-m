const {makeInvoicePacket}=require('./invoice-packet.cjs');
const {createSupplierFiles}=require('./supplier-files.cjs');
const {createBackups}=require('./backups.cjs');
const {outstanding}=require('./management.cjs');
const {createUpdater}=require('./updater.cjs');
const {invoiceEmail,openOutlook,composeOutlookDraft}=require('./outlook.cjs');
const {app,BrowserWindow,ipcMain,dialog,shell,Menu,clipboard}=require('electron');
const fs=require('node:fs');const path=require('node:path');const {pathToFileURL}=require('node:url');
const {exportURL,readExport}=require('./ha-export.cjs');
const {billingReport,makeReportPDF,makeReportXlsx}=require('./report-export.cjs');
const {createStore}=require('./store.cjs');const {makePDF}=require('./pdf.cjs');
app.setName('Hybelstrøm');app.setPath('userData',path.join(app.getPath('appData'),'Hybelstrom'));
const index=pathToFileURL(path.join(__dirname,'dist','index.html')).href;
let window,store,updatesWindow,backups;
const updateOrigin='https://hybelstrom-emil.emil-haraldsen.chatgpt.site';
function handler(channel,fn){ipcMain.handle(channel,async(event,arg)=>{try{if(event.senderFrame?.url!==index)throw Error('Ugyldig lokal forespørsel.');return await fn(arg);}catch(e){return {error:e.message||'Handlingen mislyktes.'};}});}
function createWindow(){window=new BrowserWindow({width:1320,height:880,minWidth:700,minHeight:600,title:'Hybelstrøm',backgroundColor:'#f5f7f6',webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',(event,url)=>{if(url!==index)event.preventDefault();});window.webContents.session.setPermissionRequestHandler((_,__,callback)=>callback(false));window.loadFile(path.join(__dirname,'dist','index.html'));}
if(!app.requestSingleInstanceLock()){app.quit();}else{
app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.focus();}});
app.whenReady().then(()=>{
 backups=createBackups(path.join(app.getPath('documents'),'Hybelstrom','Sikkerhetskopier'));
 store=createStore(app.getPath('userData'),JSON.parse(fs.readFileSync(path.join(__dirname,'starter-data.json'),'utf8')),state=>backups.create(state,'Automatisk',true));
 backups.create(store.read(),'Automatisk',true);
 handler('backups',async x=>{if(x?.action==='list')return {backups:backups.list()};if(x?.action==='read')return backups.read(x.id);if(x?.action==='create'){backups.create(store.read(),'Manuell');return {ok:true}}if(x?.action==='folder'){const error=await shell.openPath(backups.directory);if(error)throw Error(error);return {ok:true}}throw Error('Ugyldig sikkerhetskopihandling.')});
 handler('app-info',()=>({version:app.getVersion(),arch:process.arch}));
 const updater=createUpdater({app,BrowserWindow,dialog,shell,getWindow:()=>window});
 handler('updates',x=>updater.open(x));
 handler('copy-export-key',async key=>{if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))throw Error('Ugyldig eksportnøkkel.');await clipboard.writeText(key);return {ok:true};});
 handler('home-assistant',async x=>{const file=path.join(app.getPath('userData'),'ha-connection.json');const old=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
 if(x?.action==='config')return {url:old?.url||'',configured:!!old};
 if(x?.action==='save'){exportURL(x.url);const key=x.key||old?.key;if(!/^[a-f0-9]{64}$/.test(key||''))throw Error('Lag en egen eksportnøkkel på 64 tegn.');fs.writeFileSync(file+'.tmp',JSON.stringify({url:x.url,key}),{mode:0o600});fs.renameSync(file+'.tmp',file);return {ok:true};}
 if(x?.action!=='read'||!old)throw Error('Lagre koblingen først.');return await readExport(old.url,old.key);});
 handler('outlook',async x=>{
 if(x?.action==='open')return await openOutlook();
 const data=store.read().data;let invoice,test=false;
 if(x?.action==='test'){test=true;const s=data.settings;const date=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Oslo'});invoice={number:'TEST',kind:'electricity',customer:{...s},sender:{...s},month:date.slice(0,7),date,due:date,kwh:0,house:1,cost:0,rate:0,electricityTotal:0,rent:0,total:0};}
 else if(x?.action==='compose'){invoice=data.invoices.find(i=>i.id===x.id&&!i.deletedAt&&i.status!=='deleted');if(!invoice)throw Error('Fant ikke en aktiv faktura.');}
 else throw Error('Ugyldig Outlook-handling.');
 const details=invoiceEmail(invoice,test);if(x?.reminder){const p=outstanding(invoice);if(!p.remaining)throw Error('Fakturaen er allerede betalt.');details.subject='Betalingspåminnelse – faktura '+invoice.number;details.body='Hei! Vi minner om faktura '+invoice.number+' med forfall '+invoice.due+'. Gjenstående beløp: '+p.remaining.toLocaleString('nb-NO')+' kr. Betal til konto '+invoice.sender.account+' og merk betalingen med fakturanummeret. Se bort fra påminnelsen dersom du allerede har betalt. Originalfakturaen er vedlagt.';}const folder=path.join(app.getPath('documents'),'Hybelstrom','Fakturaer');fs.mkdirSync(folder,{recursive:true});const output=path.join(folder,details.filename);fs.writeFileSync(output,await makeInvoicePacket(invoice,async file=>new Uint8Array(fs.readFileSync(supplierFiles.resolve(file.id)))),{mode:0o600});
 return await composeOutlookDraft(details,output,file=>shell.showItemInFolder(file));
 });
 const supplierFiles=createSupplierFiles(path.join(app.getPath('documents'),'Hybelstrom','Leverandorfakturaer'));
 handler('supplier-bills',async x=>{if(x?.action==='save')return supplierFiles.save(x);if(x?.action==='read')return {base64:fs.readFileSync(supplierFiles.resolve(x.id)).toString('base64')};if(x?.action==='open'){const error=await shell.openPath(supplierFiles.resolve(x.id));if(error)throw Error(error);return {ok:true}}throw Error('Ugyldig vedleggshandling.')});
 handler('load',()=>store.read());handler('save',x=>{if(JSON.stringify(x).length>2000000)throw Error('Datamengden er for stor.');return store.save(x);});
 handler('pdf',async x=>{const i=store.read().data.invoices.find(i=>i.id===x?.id);if(!i)throw Error('Fant ikke fakturaen.');const filename='Faktura-'+String(i.number).replace(/[^a-zA-Z0-9_-]/g,'')+'.pdf';const folder=path.join(app.getPath('documents'),'Hybelstrom','Fakturaer');fs.mkdirSync(folder,{recursive:true});let output=path.join(folder,filename);if(x.save){const choice=await dialog.showSaveDialog(window,{title:'Lagre PDF-faktura',defaultPath:output,filters:[{name:'PDF-faktura',extensions:['pdf']}]});if(choice.canceled)return {cancelled:true};output=choice.filePath;}fs.writeFileSync(output,await makeInvoicePacket(i,async file=>new Uint8Array(fs.readFileSync(supplierFiles.resolve(file.id)))));if(!x.save){const error=await shell.openPath(output);if(error)throw Error(error);}return {ok:true};});
 handler('report',async x=>{if(!x||!['pdf','xlsx'].includes(x.format))throw Error('Ugyldig eksportformat.');const filters={customerId:String(x.customerId||''),year:String(x.year||''),month:String(x.month||'')};if(filters.customerId.length>100||filters.year&&!/^\d{4}$/.test(filters.year)||filters.month&&!/^(0[1-9]|1[0-2])$/.test(filters.month))throw Error('Ugyldig filter.');const report=billingReport(store.read().data,filters);const choice=await dialog.showSaveDialog(window,{title:'Eksporter fakturert oversikt',defaultPath:path.join(app.getPath('documents'),'Hybelstrom-fakturert-oversikt.'+x.format),filters:[{name:x.format==='pdf'?'PDF':'Excel',extensions:[x.format]}]});if(choice.canceled)return {cancelled:true};fs.writeFileSync(choice.filePath,x.format==='pdf'?makeReportPDF(report):makeReportXlsx(report));return {ok:true};});
 handler('backup',async()=>{const choice=await dialog.showSaveDialog(window,{title:'Lagre sikkerhetskopi',defaultPath:path.join(app.getPath('documents'),'Hybelstrom-sikkerhetskopi.json'),filters:[{name:'Hybelstrøm-data',extensions:['json']}]});if(choice.canceled)return {cancelled:true};fs.writeFileSync(choice.filePath,JSON.stringify(store.read().data,null,2),{mode:0o600});return {ok:true};});
 handler('import',async()=>{const choice=await dialog.showOpenDialog(window,{title:'Importer Hybelstrøm-data',properties:['openFile'],filters:[{name:'Hybelstrøm-data',extensions:['json']}]});if(choice.canceled)return {cancelled:true};const file=choice.filePaths[0];if(fs.statSync(file).size>2000000)throw Error('Importfilen er for stor.');const imported=JSON.parse(fs.readFileSync(file,'utf8'));const confirm=await dialog.showMessageBox(window,{type:'question',buttons:['Avbryt','Importer'],defaultId:0,cancelId:0,title:'Importer data',message:'Erstatt lokale opplysninger med denne sikkerhetskopien?',detail:'Tidligere lokale data blir lagret som hybelstrom.json.bak i datamappen.'});if(confirm.response!==1)return {cancelled:true};return store.importData(imported.data||imported);});
 handler('folder',async()=>{const error=await shell.openPath(app.getPath('userData'));if(error)throw Error(error);return {ok:true};});
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Hybelstrøm',submenu:[{role:'about'},{label:'Se etter oppdatering …',click:()=>updater.open().catch(e=>dialog.showMessageBox(window,{type:'error',message:e.message}))},{type:'separator'},{role:'hide'},{role:'hideOthers'},{role:'unhide'},{type:'separator'},{role:'quit'}]},{label:'Rediger',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},{label:'Vis',submenu:[{role:'reload'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]},{label:'Vindu',submenu:[{role:'minimize'},{role:'close'}]}]));
 createWindow();window.webContents.once('did-finish-load',()=>updater.acknowledge());app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
 });app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});}
