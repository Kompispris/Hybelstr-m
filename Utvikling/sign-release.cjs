const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {signedPayload}=require('../Mac/updater.cjs');
const root=path.resolve(__dirname,'..'),version=require('../Mac/package.json').version;
const archive=path.join(root,'Oppdateringer',`Hybelstrom-${version}-arm64.zip`);
const file={size:fs.statSync(archive).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex')};
file.signature=crypto.sign(null,signedPayload(version,'arm64',file),fs.readFileSync(path.join(__dirname,'signering','private.pem'))).toString('base64');
const release={version,notes:'Velg Kun strøm eller Kun husleie ved opprettelse av faktura. Husleie kan faktureres uten strømregistrering, og hver type kan faktureres separat for samme måned.',files:{arm64:file}};
fs.writeFileSync(path.join(root,'Oppdateringer',`manifest-${version}.json`),JSON.stringify(release,null,2)+'\n');
console.log(JSON.stringify({version,size:file.size,signed:true}));
