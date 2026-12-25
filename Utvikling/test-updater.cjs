const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {newer,verifyRelease,verifyArchive,createUpdater}=require('../Mac/updater.cjs');
const root=path.resolve(__dirname,'..');
const version=require('../Mac/package.json').version;
const meta=JSON.parse(fs.readFileSync(path.join(root,`Oppdateringer/manifest-${version}.json`),'utf8'));
const archive=path.join(root,`Oppdateringer/Hybelstrom-${version}-arm64.zip`);
test('version ordering prevents downgrade and reinstall',()=>{assert.equal(newer('1.6.0','1.5.0'),true);assert.equal(newer('1.10.0','1.9.0'),true);assert.equal(newer('1.6.0','1.6.0'),false);assert.equal(newer('1.5.0','1.6.0'),false)});
test('signed metadata rejects modified version, architecture, size, hash and signature',()=>{
 assert.ok(verifyRelease(meta,'arm64','1.5.0'));
 for(const field of ['size','sha256','signature']){const copy=structuredClone(meta);copy.files.arm64[field]=field==='size'?copy.files.arm64.size+1:field==='sha256'?'0'.repeat(64):'A'.repeat(86)+'==';assert.throws(()=>verifyRelease(copy,'arm64','1.5.0'))}
 assert.throws(()=>verifyRelease({...meta,version:'999.0.0'},'arm64','1.5.0'));
 assert.throws(()=>verifyRelease(meta,'x64','1.5.0'));
});
test('the actual packaged Mac update matches the signed size and hash',async()=>{await verifyArchive(archive,meta,'arm64','1.5.0')});
test('a corrupted archive is rejected before extraction',async()=>{
 const corrupt=path.join(root,'Oppdateringer/test-corrupt.zip');fs.writeFileSync(corrupt,Buffer.from('invalid'));
 try{await assert.rejects(verifyArchive(corrupt,meta,'arm64','1.5.0'))}finally{fs.unlinkSync(corrupt)}
});
if(process.env.HYBELSTROM_PREPARE_TEST==='1')test('real Mac bundle extracts and passes bundle identity, architecture and code signature checks',async()=>{
 const app={isPackaged:true,getVersion:()=> '1.5.0',getPath:()=>path.join(root,'Utvikling/Testdata')};
 const updater=createUpdater({app});const prepared=await updater.prepare(archive,meta);
 assert.ok(fs.existsSync(path.join(prepared.staged,'Contents/MacOS/Hybelstrom')));
 fs.rmSync(prepared.staging,{recursive:true,force:true});
});
