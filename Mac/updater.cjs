const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFile,spawn}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
const ORIGIN='https://hybelstrom-emil.emil-haraldsen.chatgpt.site';
const PUBLIC_KEY='-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEARQ5tePH9duDIkUVJqCi64aMXiO3VMhjsKWfuG50ALXc=\n-----END PUBLIC KEY-----\n';
function newer(candidate,current){
 if(!/^\d+\.\d+\.\d+$/.test(candidate)||!/^\d+\.\d+\.\d+$/.test(current))return false;
 const a=candidate.split('.').map(Number),b=current.split('.').map(Number);
 for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]>b[i]}return false;
}
function signedPayload(version,arch,file){return Buffer.from(`hybelstrom-update-v1\n${version}\n${arch}\n${file.size}\n${file.sha256}\n`)}
function verifyRelease(meta,arch,current){
 const f=meta?.files?.[arch];
 if(!newer(meta?.version,current))throw Error('Ingen nyere oppdatering er tilgjengelig.');
 if(!f||!Number.isSafeInteger(f.size)||f.size<1||f.size>500*1024*1024||!/^[a-f0-9]{64}$/.test(f.sha256||'')||typeof f.signature!=='string'||!crypto.verify(null,signedPayload(meta.version,arch,f),PUBLIC_KEY,Buffer.from(f.signature,'base64')))throw Error('Oppdateringen mangler en gyldig signatur fra Hybelstrøm. Ingen filer er installert.');
 return f;
}
async function verifyArchive(file,meta,arch,current){
 const expected=verifyRelease(meta,arch,current),hash=crypto.createHash('sha256');let size=0;
 for await(const chunk of fs.createReadStream(file)){size+=chunk.length;hash.update(chunk)}
 if(size!==expected.size||hash.digest('hex')!==expected.sha256)throw Error('Nedlastingen stemmer ikke med den signerte oppdateringen.');
}
function createUpdater({app,BrowserWindow,dialog,shell,getWindow}){
 let updateWindow,busy=false;
 const directory=path.join(app.getPath('documents'),'Hybelstrom','Oppdateringer');
 const pendingFile=path.join(directory,'pending.json');
 function acknowledge(){
  if(!fs.existsSync(pendingFile))return;
  try{const pending=JSON.parse(fs.readFileSync(pendingFile,'utf8'));if(pending.version===app.getVersion()&&pending.target===path.dirname(path.dirname(path.dirname(process.execPath))))fs.writeFileSync(path.join(directory,pending.ack),'ok',{mode:0o600})}catch{}
 }
 async function prepare(archive,meta){
  await verifyArchive(archive,meta,process.arch,app.getVersion());
  const target=path.dirname(path.dirname(path.dirname(process.execPath)));
  if(process.platform!=='darwin'||!app.isPackaged||!target.endsWith('.app')||fs.lstatSync(target).isSymbolicLink())throw Error('Oppdatering krever at den installerte Mac-appen kjører.');
  const parent=path.dirname(target);
  let staging;
  try{staging=fs.mkdtempSync(path.join(parent,'.hybelstrom-update-'))}catch{throw Error('Hybelstrøm mangler skrivetilgang til appmappen. Flytt appen til en mappe du kan skrive til, og prøv igjen.')}
  try{
   const listing=(await run('/usr/bin/unzip',['-Z1',archive],{maxBuffer:4*1024*1024})).stdout.trim().split('\n');
   if(!listing.length||listing.some(x=>!x||x.startsWith('/')||x.includes('\\')||x.split('/').includes('..')||!x.startsWith('Hybelstrom.app/')))throw Error('Oppdateringspakken har et ugyldig innhold.');
   await run('/usr/bin/ditto',['-x','-k',archive,staging]);
   const staged=path.join(staging,'Hybelstrom.app');
   function checkLinks(folder){for(const entry of fs.readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,entry.name);if(entry.isSymbolicLink()){const real=fs.realpathSync(file);if(!real.startsWith(staged+path.sep))throw Error('Ugyldig lenke i oppdateringspakken.')}else if(entry.isDirectory())checkLinks(file)}}
   checkLinks(staged);
   const plist=path.join(staged,'Contents','Info.plist');
   const field=async name=>(await run('/usr/libexec/PlistBuddy',['-c','Print :'+name,plist])).stdout.trim();
   if(await field('CFBundleIdentifier')!=='no.hybelstrom.local'||await field('CFBundleShortVersionString')!==meta.version||await field('CFBundleExecutable')!=='Hybelstrom')throw Error('Oppdateringen er ikke riktig Hybelstrøm-versjon.');
   const binary=path.join(staged,'Contents','MacOS','Hybelstrom');
   const architecture=(await run('/usr/bin/lipo',['-archs',binary])).stdout.trim().split(/\s+/);
   if(!architecture.includes(process.arch==='arm64'?'arm64':'x86_64'))throw Error('Oppdateringen er laget for en annen Mac-utgave.');
   const pkg=JSON.parse(fs.readFileSync(path.join(staged,'Contents','Resources','app','package.json'),'utf8'));
   if(pkg.version!==meta.version)throw Error('Programversjonen stemmer ikke.');
   await run('/usr/bin/codesign',['--verify','--deep','--strict',staged]);
   return {target,staged,staging};
  }catch(error){fs.rmSync(staging,{recursive:true,force:true});throw error}
 }
 async function install(archive,meta){
  if(busy)throw Error('En oppdatering behandles allerede.');busy=true;
  let prepared;
  try{
   prepared=await prepare(archive,meta);
   const choice=await dialog.showMessageBox(getWindow(),{type:'question',buttons:['Avbryt','Installer og start på nytt'],defaultId:1,cancelId:0,message:`Installer Hybelstrøm ${meta.version}?`,detail:'Oppdateringen er kontrollert. Kundedata og fakturaer beholdes. Programmet avsluttes og starter igjen automatisk.'});
   if(choice.response!==1){fs.rmSync(prepared.staging,{recursive:true,force:true});return {cancelled:true}}
   const token=crypto.randomUUID(),ack='startet-'+token;
   const backup=path.join(path.dirname(prepared.target),'.Hybelstrom-forrige-'+token+'.app');
   // The old data file is copied before quitting, independent of the app bundle.
   const data=path.join(app.getPath('userData'),'hybelstrom.json');
   if(fs.existsSync(data))fs.copyFileSync(data,path.join(directory,'data-for-oppdatering-'+token+'.json'));
   fs.writeFileSync(pendingFile,JSON.stringify({version:meta.version,target:prepared.target,ack,backup}),{mode:0o600});
   const helper=path.join(directory,'installer-'+token+'.sh');
   fs.copyFileSync(path.join(__dirname,'update-installer.sh'),helper);
   const child=spawn('/bin/bash',[helper,String(process.pid),prepared.target,prepared.staged,backup,path.join(directory,'status.txt'),path.join(directory,ack)],{detached:true,stdio:'ignore'});
   await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)});child.unref();app.quit();return {ok:true};
  }finally{busy=false}
 }
 async function open(options={}){
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  if(options.browser){await shell.openExternal(ORIGIN+'/updates');return {ok:true}}
  if(updateWindow&&!updateWindow.isDestroyed()){updateWindow.focus();return {ok:true}}
  const session=require('electron').session.fromPartition('persist:hybelstrom-updates');
  try{
   const response=await session.fetch(ORIGIN+'/api/releases/latest');
   if(response.ok){const meta=await response.json();if(!newer(meta.version,app.getVersion())){await dialog.showMessageBox(getWindow(),{message:'Du har nyeste versjon av Hybelstrøm.'});return {ok:true}}verifyRelease(meta,process.arch,app.getVersion())}
  }catch(error){if(error.message.includes('signatur'))throw error}
  updateWindow=new BrowserWindow({width:850,height:760,title:'Oppdater Hybelstrøm',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,partition:'persist:hybelstrom-updates'}});
  session.setPermissionRequestHandler((_,__,cb)=>cb(false));
  const allowed=url=>{try{const u=new URL(url);return u.protocol==='https:'&&(u.origin===ORIGIN||['chatgpt.com','auth.openai.com','auth0.openai.com'].includes(u.hostname))}catch{return false}};
  updateWindow.webContents.on('will-navigate',(event,url)=>{if(!allowed(url))event.preventDefault()});
  updateWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  const download=async(_event,item)=>{
   let url;try{url=new URL(item.getURL())}catch{item.cancel();return}
   const match=/^\/api\/releases\/download\/(\d+\.\d+\.\d+)\/(arm64|x64)$/.exec(url.pathname);
   if(url.origin!==ORIGIN||!match||match[2]!==process.arch||!newer(match[1],app.getVersion())||busy){item.cancel();return}
   const file=path.join(directory,'Hybelstrom-'+match[1]+'-'+match[2]+'-'+crypto.randomUUID()+'.zip');item.setSavePath(file);
   item.once('done',async(_,state)=>{
    if(state==='cancelled')return;
    try{if(state!=='completed')throw Error('Nedlastingen mislyktes. Prøv igjen.');const response=await session.fetch(ORIGIN+'/api/releases/latest?version='+match[1]);if(!response.ok)throw Error('Kunne ikke bekrefte oppdateringen.');const meta=await response.json();if(meta.version!==match[1])throw Error('Feil oppdateringsversjon.');await install(file,meta)}
    catch(error){await dialog.showMessageBox(getWindow(),{type:'error',message:'Oppdateringen ble ikke installert.',detail:error.message})}
   });
  };
  session.on('will-download',download);
  updateWindow.once('closed',()=>{session.removeListener('will-download',download);updateWindow=null});
  await updateWindow.loadURL(ORIGIN+'/updates?installer=1&version='+app.getVersion()+'&arch='+process.arch);return {ok:true};
 }
 return {open,acknowledge,prepare};
}
module.exports={createUpdater,newer,signedPayload,verifyRelease,verifyArchive};
