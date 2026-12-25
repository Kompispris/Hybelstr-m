const fs=require('node:fs'),path=require('node:path'),readline=require('node:readline'),{execFileSync}=require('node:child_process');
if(process.stdin.isTTY)execFileSync('/bin/stty',['-echo'],{stdio:['inherit','ignore','inherit']});
console.log('Ready for release credentials on stdin (hidden).');
const rl=readline.createInterface({input:process.stdin});
rl.once('line',async line=>{
 try{
  const config=JSON.parse(line),root=path.resolve(__dirname,'..'),version=require('../Mac/package.json').version;
  const meta=JSON.parse(fs.readFileSync(path.join(root,'Oppdateringer',`manifest-${version}.json`),'utf8'));
  const base='https://hybelstrom-emil.emil-haraldsen.chatgpt.site/api/releases/admin';
  async function send(method,data,query=''){
   const response=await fetch(base+query,{method,headers:{'OAI-Sites-Authorization':'Bearer '+config.serviceToken,'X-Release-Upload-Key':config.uploadKey,...(Buffer.isBuffer(data)?{}:{'Content-Type':'application/json'})},body:Buffer.isBuffer(data)?data:JSON.stringify(data),signal:AbortSignal.timeout(180000)});
   if(!response.ok)throw Error('Release API returned '+response.status);return response.json();
  }
  const arch='arm64',file=meta.files[arch],bytes=fs.readFileSync(path.join(root,'Oppdateringer',`Hybelstrom-${version}-${arch}.zip`));
  const {uploadId}=await send('POST',{action:'init',version,arch,sha256:file.sha256});
  const parts=[],size=8*1024*1024;
  for(let start=0;start<bytes.length;start+=size){const part=parts.length+1;parts.push(await send('PUT',bytes.subarray(start,start+size),'?'+new URLSearchParams({version,arch,uploadId,part:String(part)})));console.log('Uploaded part '+part)}
  await send('POST',{action:'complete',version,arch,uploadId,parts});
  await send('POST',{...meta,action:'publish'});
  console.log(JSON.stringify({version,published:true,signed:true}));process.exit(0);
 }catch(error){console.error(error.message);process.exit(1)}
});
