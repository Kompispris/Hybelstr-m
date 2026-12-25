const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function createSupplierFiles(directory){
 fs.mkdirSync(directory,{recursive:true,mode:0o700});
 const {billType,MAX_BILL_BYTES}=require('./management.cjs');
 function save(x){
  if(typeof x.base64!=='string'||x.base64.length>Math.ceil(MAX_BILL_BYTES/3)*4)throw Error('Filen er for stor. Maks 8 MB.');
  const bytes=Buffer.from(x.base64,'base64'),type=billType(bytes),id=crypto.createHash('sha256').update(bytes).digest('hex');
  const name=String(x.name||'Faktura').replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,180),file={id,name,mime:type.mime,size:bytes.length};
  const output=path.join(directory,id+'.'+type.ext);fs.writeFileSync(output,bytes,{mode:0o600});return {file};
 }
 function resolve(id){if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Ugyldig vedlegg.');const file=['pdf','png','jpg'].map(ext=>path.join(directory,id+'.'+ext)).find(p=>fs.existsSync(p));if(!file)throw Error('Fant ikke vedlegget. Kontroller mappen Leverandorfakturaer.');return file}
 return {save,resolve};
}
module.exports={createSupplierFiles};
