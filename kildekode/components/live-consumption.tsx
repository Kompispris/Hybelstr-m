'use client';
import {useEffect,useRef,useState} from 'react';
import {checkedExport} from '../lib/ha-export';
const interval=30000;
const fmt=(n:number)=>new Intl.NumberFormat('nb-NO',{maximumFractionDigits:3}).format(n);
export default function LiveConsumption({request,onSettings}:{request:(x:any)=>Promise<any>;onSettings:()=>void}){
 const requestRef=useRef(request);requestRef.current=request;
 const refreshRef=useRef<()=>void>(()=>{});
 const [configured,setConfigured]=useState<boolean|null>(null),[sample,setSample]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[paused,setPaused]=useState(false),[now,setNow]=useState(Date.now()),[lastFetched,setLastFetched]=useState(0),[history,setHistory]=useState<{at:number;kwh:number;month:string}[]>([]);
 useEffect(()=>{
  let mounted=true,inFlight=false,timer:ReturnType<typeof setTimeout>|undefined;
  async function refresh(){
   if(!mounted||inFlight)return;
   clearTimeout(timer);
   if(document.hidden){setPaused(true);return}
   inFlight=true;setPaused(false);setBusy(true);
   try{
    const config=await requestRef.current({action:'config'});if(!mounted)return;
    setConfigured(Boolean(config.configured));
    if(!config.configured){setError('');return}
    const result=checkedExport(await requestRef.current({action:'read'}));if(!mounted)return;
    const at=Date.now();setSample(result);setLastFetched(at);setNow(at);setError('');
    setHistory(rows=>[...rows.filter(r=>r.month===result.current.month),{at,kwh:result.current.kwh,month:result.current.month}].slice(-60));
   }catch(e:any){if(mounted)setError(e.message||'Kunne ikke hente målingen.')}
   finally{inFlight=false;if(mounted){setBusy(false);timer=setTimeout(refresh,interval)}}
  }
  refreshRef.current=()=>{void refresh()};
  const visibility=()=>{if(document.hidden){clearTimeout(timer);setPaused(true)}else void refresh()};
  document.addEventListener('visibilitychange',visibility);
  const clock=setInterval(()=>setNow(Date.now()),5000);
  void refresh();
  return()=>{mounted=false;clearTimeout(timer);clearInterval(clock);document.removeEventListener('visibilitychange',visibility);refreshRef.current=()=>{}};
 },[]);
 const stale=Boolean(sample)&&(Boolean(error)||paused||now-lastFetched>60000||now-Date.parse(sample.observed_at)>300000);
 const status=paused?'Oppdatering satt på pause':error?'Forbindelsen er brutt':configured===false?'Ikke tilkoblet':busy&&!sample?'Henter måling …':sample?(stale?'Sist kjente måling':'Tilkoblet · oppdateres hvert 30. sekund'):'Kobler til …';
 const values=history.map(x=>x.kwh),low=Math.min(...values),high=Math.max(...values),span=Math.max(high-low,0.001);
 const points=history.map((x,i)=>`${20+i/Math.max(1,history.length-1)*760},${170-(x.kwh-low)/span*140}`).join(' ');
 return <div className="billingsections"><section className="panel settingscard"><div className="panelhead"><div><h2>Strømforbruk Live</h2><p>Pågående månedsforbruk fra Home Assistant i kWh.</p></div><div className="actions"><button disabled={busy||paused} onClick={()=>refreshRef.current()}>{busy?'Henter …':'Oppdater nå'}</button><button onClick={onSettings}>Åpne Home Assistant-innstillinger</button></div></div><p role="status" className={stale||error?'live-status stale':'live-status'}>{status}</p>{configured===false&&<p>Legg inn Home Assistant-koblingen under Min info for å vise oppdaterte målinger her.</p>}{error&&<p role="alert">{error}{sample?' Tallene nedenfor er fra siste vellykkede henting.':''}</p>}<p className="muted">Målingene lagres ikke i forbruksloggen og brukes ikke automatisk på fakturaer. Oppdatering pauser når vinduet eller fanen er skjult.</p></section>{sample&&<><div className={stale?'stats live-stale':'stats'}><div><span>Hybel · denne måneden</span><strong>{fmt(sample.current.kwh)} <small>kWh</small></strong><p>{sample.current.month}{stale?' · sist kjente verdi':''}</p></div><div><span>Hele huset · denne måneden</span><strong>{sample.house?fmt(sample.house.kwh):'—'} <small>kWh</small></strong><p>{sample.house?sample.house.month:'Husets sensor er ikke tilgjengelig'}{stale?' · sist kjente verdi':''}</p></div><div><span>Hybelens andel av huset</span><strong>{sample.house?.kwh>0?fmt(sample.current.kwh/sample.house.kwh*100):'—'} <small>%</small></strong><p>Beregnet fra månedens kWh</p></div></div><section className="panel settingscard"><h2>Målinger mens Live-fanen er åpen</h2><p>Kumulativt månedsforbruk for hybelen. Grafen starter på nytt ved månedsskifte.</p>{history.length>1?<><svg className="live-chart" viewBox="0 0 800 200" role="img" aria-label={`Hybelens månedsforbruk fra ${fmt(history[0].kwh)} til ${fmt(history[history.length-1].kwh)} kWh`}><line x1="20" y1="170" x2="780" y2="170" stroke="#dce5e1"/><polyline points={points} fill="none" stroke="#295d46" strokeWidth="3"/><text x="20" y="195" fontSize="12" fill="#60756a">{new Date(history[0].at).toLocaleTimeString('nb-NO')}</text><text x="780" y="195" textAnchor="end" fontSize="12" fill="#60756a">{new Date(history[history.length-1].at).toLocaleTimeString('nb-NO')}</text></svg><p>{fmt(low)}–{fmt(high)} kWh · {history.length} målinger</p></>:<p>Grafen vises etter neste oppdatering.</p>}<p>Sist hentet: <b>{new Date(lastFetched).toLocaleString('nb-NO')}</b><br/>Målingstid fra eksporten: {new Date(sample.observed_at).toLocaleString('nb-NO')}</p>{sample.previous&&<p>Forrige måned ({sample.previous.month}): <b>{fmt(sample.previous.kwh)} kWh</b>{!sample.previous.complete?' · ufullstendig periode':''}</p>}</section></>}</div>;
}
