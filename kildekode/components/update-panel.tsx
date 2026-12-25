'use client';
import {useEffect,useState} from 'react';
export default function UpdatePanel({local}:{local?:boolean}){
 const [info,setInfo]=useState<any>(null),[message,setMessage]=useState('');
 useEffect(()=>{if(local)(window as any).hybelstrom.appInfo().then(setInfo).catch(()=>setMessage('Kunne ikke lese programversjonen.'))},[local]);
 async function check(browser=false){try{const x=await (window as any).hybelstrom.updates({browser});if(x.error)throw Error(x.error)}catch(e:any){setMessage(e.message)}}
 return <section className="panel settingscard"><h2>Oppdater Hybelstrøm</h2><p>{local?'Installert versjon: '+(info?.version||'…'):'Nettversjonen oppdateres når en ny versjon publiseres.'}</p><p>Se nyeste Mac-versjon og last ned oppdateringen. Du velger når programmet skal erstattes.</p>{local?<div className="actions"><button className="primary" onClick={()=>check()}>Se etter oppdatering</button><button onClick={()=>check(true)}>Åpne i nettleser</button></div>:<a className="buttonlink primary" href="/updates" target="_blank" rel="noopener">Last ned Mac-programmet</a>}<p className="muted">Nedlastingssiden er privat. Logg inn med ChatGPT hvis du blir bedt om det. Avslutt programmet og erstatt det i Programmer etter nedlasting. Lagrede data beholdes.</p>{message&&<p role="status">{message}</p>}</section>;
}
