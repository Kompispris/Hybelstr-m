const assert=require('node:assert/strict'),{JSDOM}=require('./qa/node_modules/jsdom');
const dom=new JSDOM('<div id="root"></div>',{url:'https://qa.example',pretendToBeVisual:true});
for(const k of ['window','document','HTMLElement','Event'])global[k]=dom.window[k];
global.IS_REACT_ACT_ENVIRONMENT=true;
const React=require('../kildekode/node_modules/react'),{createRoot}=require('../kildekode/node_modules/react-dom/client'),Live=require('./qa/live.cjs').default;
const {ENTITY,HOUSE_ENTITY}=require('../Mac/ha-export.cjs');
const timers=new Map(),originalSet=global.setTimeout,originalClear=global.clearTimeout;let timerId=0;
global.setTimeout=(fn,delay,...args)=>delay===30000?(timers.set(++timerId,fn),timerId):originalSet(fn,delay,...args);
global.clearTimeout=id=>timers.has(id)?timers.delete(id):originalClear(id);
let configured=false,failure=false,kwh=100,reads=0,settings=0;
const request=async x=>{if(x.action==='config')return {configured};reads++;if(failure)throw Error('QA forbindelsesfeil');return {entity_id:ENTITY,unit:'kWh',observed_at:new Date().toISOString(),current:{month:'2026-10',kwh},previous:{month:'2026-09',kwh:90,complete:true},house:{entity_id:HOUSE_ENTITY,unit:'kWh',month:'2026-10',kwh:400}}};
const ui=createRoot(document.getElementById('root'));
async function click(label){const b=[...document.querySelectorAll('button')].find(b=>b.textContent===label);assert.ok(b);await React.act(async()=>b.click())}
async function tick(){const [id,fn]=timers.entries().next().value;timers.delete(id);await React.act(async()=>fn())}
async function main(){try{
 await React.act(async()=>ui.render(React.createElement(Live,{request,onSettings:()=>settings++})));
 assert.match(document.body.textContent,/Ikke tilkoblet/);assert.equal(reads,0);await click('Åpne Home Assistant-innstillinger');assert.equal(settings,1);
 configured=true;await click('Oppdater nå');assert.match(document.body.textContent,/Tilkoblet · oppdateres hvert 30/);assert.match(document.body.textContent,/25/);assert.equal(reads,1);
 kwh=101;await tick();assert.equal(reads,2);assert.ok(document.querySelector('svg'));assert.match(document.body.textContent,/101/);
 failure=true;await tick();assert.match(document.body.textContent,/Forbindelsen er brutt/);assert.match(document.body.textContent,/sist kjente verdi/);assert.match(document.body.textContent,/101/);
 failure=false;await click('Oppdater nå');assert.match(document.body.textContent,/Tilkoblet · oppdateres/);
 Object.defineProperty(document,'hidden',{configurable:true,value:true});await React.act(async()=>document.dispatchEvent(new Event('visibilitychange')));assert.equal(timers.size,0);assert.match(document.body.textContent,/pause/);
 Object.defineProperty(document,'hidden',{configurable:true,value:false});await React.act(async()=>document.dispatchEvent(new Event('visibilitychange')));assert.match(document.body.textContent,/Tilkoblet/);assert.equal(timers.size,1);
 await React.act(async()=>ui.unmount());assert.equal(timers.size,0);
 console.log('Live tests passed: setup, kWh/house/share, automatic refresh, chart, failure/recovery, visibility pause and cleanup.');
 }finally{global.setTimeout=originalSet;global.clearTimeout=originalClear}}
main().catch(e=>{console.error(e);process.exitCode=1});
