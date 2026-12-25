const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),version=require('../Mac/package.json').version;
// macOS/iCloud adds Finder metadata to app bundles in Documents. Sign in a
// temporary OS build directory; all retained source and releases stay in Hybelstrom.
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'Hybelstrom-signering-'));
const bundle=path.join(temporary,'Hybelstrom.app');
const run=(cmd,args)=>execFileSync(cmd,args,{stdio:'inherit'});
run('/usr/bin/ditto',['--noextattr','--norsrc','/Applications/Hybelstrom.app',bundle]);
run('/usr/bin/ditto',['--noextattr','--norsrc',path.join(root,'Mac'),path.join(bundle,'Contents/Resources/app')]);
const plist=path.join(bundle,'Contents/Info.plist');
for(const field of ['CFBundleShortVersionString','CFBundleVersion'])run('/usr/libexec/PlistBuddy',['-c',`Set :${field} ${version}`,plist]);
run('/usr/bin/xattr',['-cr',bundle]);
run('/usr/bin/codesign',['--force','--sign','-','--deep',bundle]);
run('/usr/bin/codesign',['--verify','--deep','--strict',bundle]);
run('/usr/bin/ditto',['-c','-k','--norsrc','--noextattr','--keepParent',bundle,path.join(root,'Oppdateringer',`Hybelstrom-${version}-arm64.zip`)]);
fs.writeFileSync(path.join(__dirname,'signering-build-path.txt'),temporary);
console.log('Built Mac '+version);
