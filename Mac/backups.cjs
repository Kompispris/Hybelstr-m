const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function createBackups(directory){
 fs.mkdirSync(directory,{recursive:true,mode:0o700});
 function create(state,reason='Automatisk',daily=false){
  const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Oslo'}),id=daily?'daglig-'+day+'.json':'kopi-'+Date.now()+'-'+crypto.randomUUID()+'.json',file=path.join(directory,id);
  if(daily&&fs.existsSync(file))return;
  const payload={...state,schemaVersion:2,createdAt:new Date().toISOString(),reason};
  const temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify(payload,null,2),{mode:0o600});fs.renameSync(temp,file);return id;
 }
 function list(){return fs.readdirSync(directory).filter(n=>/^(daglig-\d{4}-\d{2}-\d{2}|kopi-\d+-[a-f0-9-]+)\.json$/.test(n)).map(id=>{try{const x=JSON.parse(fs.readFileSync(path.join(directory,id),'utf8'));return {id,createdAt:x.createdAt,reason:x.reason}}catch{return null}}).filter(Boolean).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}
 function read(id){if(typeof id!=='string'||!list().some(b=>b.id===id))throw Error('Fant ikke sikkerhetskopien.');const x=JSON.parse(fs.readFileSync(path.join(directory,id),'utf8'));return {data:x.data};}
 return {create,list,read,directory};
}
module.exports={createBackups};
