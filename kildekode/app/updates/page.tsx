'use client';
import {useEffect,useState} from 'react';
export default function Updates(){
 const [release,setRelease]=useState<any>(null),[message,setMessage]=useState(''),[arch,setArch]=useState('arm64'),[installed,setInstalled]=useState(''),[installer,setInstaller]=useState(false);
 const availableArches=['arm64','x64'].filter(a=>release?.files?.[a]);
 const download=release?.files?.[arch];
 useEffect(()=>{const q=new URLSearchParams(location.search);if(q.get('arch')==='x64')setArch('x64');setInstalled(q.get('version')||'');setInstaller(q.get('installer')==='1');fetch('/api/releases/latest').then(async r=>{const x:any=await r.json();if(!r.ok)throw Error(x.error);setRelease(x)}).catch(e=>setMessage(e.message))},[]);
 return <main style={{maxWidth:720,margin:'40px auto',padding:24}}><section className="panel settingscard">
  <div className="eyebrow">HYBELSTRØM FOR MAC</div><h1>Oppdater programmet</h1>
  {release?<>
   <p>Nyeste versjon: <b>{release.version}</b>{installed&&<> · Din versjon: <b>{installed}</b></>}</p>
   {installed===release.version?<p role="status">Du har nyeste versjon.</p>:<p>Last ned nyeste programversjon nedenfor.</p>}
   <p>{release.notes}</p>
   <label>Mac-utgave<select value={arch} onChange={e=>setArch(e.target.value)}>
    {!download&&<option value={arch}>{arch==='x64'?'Intel':'Apple Silicon'} – ikke tilgjengelig</option>}
    {availableArches.map(a=><option key={a} value={a}>{a==='arm64'?'Apple Silicon (M1, M2, M3, M4 …)':'Intel'}</option>)}
   </select></label>
   {download?<a className="buttonlink primary" href={'/api/releases/download/'+release.version+'/'+arch}>{installer?'Last ned og installer':'Last ned versjon'} {release.version} · {Math.round(download.size/1024/1024)} MB</a>:<p role="status">Det finnes ingen oppdatering for denne Mac-utgaven i versjon {release.version}.</p>}
   <p>{installer?'Oppdateringen lagres i Documents/Hybelstrom/Oppdateringer. Når pakken er kontrollert, velger du «Installer og start på nytt». Kundedata og fakturaer beholdes.':'Første installasjon: avslutt Hybelstrøm, pakk ut ZIP-filen og legg Hybelstrom.app i Programmer. Fra versjon 1.6.0 kan fremtidige oppdateringer installeres direkte i programmet.'}</p>
   <p className="muted">Du bestemmer når oppdateringen installeres. Krever macOS 13 eller nyere.</p>
  </>:<p role="status">{message||'Ser etter oppdatering …'}</p>}
  <a href="/">Tilbake til nettversjonen</a>
 </section></main>;
}
