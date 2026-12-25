const {validateManagementData}=require('./management.cjs');
const fs=require('node:fs');
const path=require('node:path');
function validData(d){validateManagementData(d);if(!d||!Array.isArray(d.customers)||!Array.isArray(d.readings)||!Array.isArray(d.invoices)||!d.settings)throw Error('Filen inneholder ikke gyldige Hybelstrøm-data.');for(const r of d.readings){if(!r.id||!r.customerId||!/^\d{4}-\d{2}$/.test(r.month)||![r.kwh,r.house,r.cost].every(Number.isFinite)||r.house<=0||r.kwh<0||r.cost<0||r.kwh>r.house)throw Error('Forbruksloggen inneholder ugyldige tall.');}return d;}
function createStore(directory,seed,onBackup=()=>{}){const file=path.join(directory,'hybelstrom.json');fs.mkdirSync(directory,{recursive:true});
 function read(){if(!fs.existsSync(file))write({revision:0,data:validData(seed)});const state=JSON.parse(fs.readFileSync(file,'utf8'));validData(state.data);if(!Number.isInteger(state.revision))throw Error('Ugyldig lokal dataversjon.');return state;}
 function write(state){if(fs.existsSync(file))onBackup(JSON.parse(fs.readFileSync(file,'utf8')));const temp=file+'.tmp';const fd=fs.openSync(temp,'w',0o600);try{fs.writeFileSync(fd,JSON.stringify(state,null,2));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}if(fs.existsSync(file))fs.copyFileSync(file,file+'.bak');fs.renameSync(temp,file);}
 function save({data,revision}){validData(data);const current=read();if(revision!==current.revision)throw Error('Data er endret. Lukk og åpne programmet før du fortsetter.');const next={data,revision:revision+1};write(next);return {revision:next.revision};}
 function importData(data){const current=read();validData(data);const next={data,revision:current.revision+1};write(next);return next;}
 return {read,save,importData,file};}
module.exports={createStore,validData};
