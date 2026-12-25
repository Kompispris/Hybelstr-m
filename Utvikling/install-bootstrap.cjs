const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync,spawn}=require('node:child_process');
const {verifyArchive}=require('../Mac/updater.cjs');
async function main(){
 const root=path.resolve(__dirname,'..'),updates=path.join(root,'Oppdateringer'),target='/Applications/Hybelstrom.app';
 const releaseVersion=require('../Mac/package.json').version;
 const meta=JSON.parse(fs.readFileSync(path.join(updates,`manifest-${releaseVersion}.json`),'utf8'));
 const archive=path.join(updates,`Hybelstrom-${releaseVersion}-arm64.zip`);
 const version=execFileSync('/usr/libexec/PlistBuddy',['-c','Print :CFBundleShortVersionString',target+'/Contents/Info.plist'],{encoding:'utf8'}).trim();
 await verifyArchive(archive,meta,'arm64',version);
 const staging=fs.mkdtempSync('/Applications/.hybelstrom-bootstrap-'),staged=path.join(staging,'Hybelstrom.app');
 execFileSync('/usr/bin/ditto',['-x','-k',archive,staging]);
 execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',staged]);
 const token=crypto.randomUUID(),ack='startet-'+token,backup='/Applications/.Hybelstrom-forrige-'+token+'.app';
 const data=path.join(require('node:os').homedir(),'Library/Application Support/Hybelstrom/hybelstrom.json');
 if(fs.existsSync(data))fs.copyFileSync(data,path.join(updates,'data-for-oppdatering-'+token+'.json'));
 fs.writeFileSync(path.join(updates,'pending.json'),JSON.stringify({version:meta.version,target,ack,backup}),{mode:0o600});
 // Only terminate the verified Hybelstrom process belonging to this data lock.
 const lock=path.join(require('node:os').homedir(),'Library/Application Support/Hybelstrom/SingletonLock');
 let pid=0;try{pid=Number(fs.readlinkSync(lock).split('-').pop())}catch{}
 if(pid){
  let executable='';try{executable=execFileSync('/bin/ps',['-p',String(pid),'-o','comm='],{encoding:'utf8'}).trim()}catch{}
  if(executable===target+'/Contents/MacOS/Hybelstrom')process.kill(pid,'SIGTERM');
  else if(executable)throw Error('The data lock belongs to another process. No app was replaced.');
  else pid=0;
 }
 const child=spawn('/bin/bash',[path.join(root,'Mac/update-installer.sh'),String(pid||99999999),target,staged,backup,path.join(updates,'status.txt'),path.join(updates,ack)],{stdio:'inherit'});
 child.once('exit',code=>{console.log(fs.readFileSync(path.join(updates,'status.txt'),'utf8').trim());process.exit(code??1)});
}
main().catch(e=>{console.error(e.message);process.exit(1)});
