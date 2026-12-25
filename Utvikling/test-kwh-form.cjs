const assert=require('node:assert/strict'),{JSDOM}=require('./qa/node_modules/jsdom');
const dom=new JSDOM('<div id="root"></div>',{url:'file:///qa/index.html'});for(const k of ['window','document','HTMLInputElement','Event'])global[k]=dom.window[k];global.IS_REACT_ACT_ENVIRONMENT=true;
const React=require('../kildekode/node_modules/react'),{createRoot}=require('../kildekode/node_modules/react-dom/client'),Form=require('./qa/supplier-form.cjs').default;
let uploaded=0;window.hybelstrom={supplierBills:async x=>({file:{id:(++uploaded).toString(16).repeat(64),name:x.name,mime:'application/pdf'}})};
const ui=createRoot(document.getElementById('root'));
const field=label=>[...document.querySelectorAll('label')].find(x=>x.textContent.startsWith(label)).querySelector('input');
async function upload(label,kwh){global.kwhTestResult={amount:100,kwh};const el=field(label),bytes=new TextEncoder().encode('%PDF-1.4\nQA');Object.defineProperty(el,'files',{configurable:true,value:[{name:'QA.pdf',arrayBuffer:async()=>bytes.buffer}]});await React.act(async()=>el.dispatchEvent(new Event('change',{bubbles:true})))}
async function main(){
 await React.act(async()=>ui.render(React.createElement(Form,{customers:[{id:'c',name:'QA'}],initial:{month:'2026-11'},busy:false,onSave:async()=>true})));
 await upload('Last opp strømfaktura',2514.67);assert.equal(field('Hele husets').value,'2514.67');
 await upload('Last opp nettleiefaktura',2514.671);assert.equal(field('Hele husets').value,'2514.671');assert.equal(field('Hybelens').value,'');
 const el=field('Hele husets');await React.act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'2400');el.dispatchEvent(new Event('input',{bubbles:true}))});
 await upload('Last opp nettleiefaktura',2514.671);assert.equal(field('Hele husets').value,'2400');
 const use=[...document.querySelectorAll('button')].find(x=>x.textContent==='Bruk forbruk fra faktura');await React.act(async()=>use.click());assert.equal(field('Hele husets').value,'2514.671');
 await upload('Last opp nettleiefaktura',3000);assert.equal(field('Hele husets').value,'');assert.match(document.body.textContent,/Fakturaene viser ulikt forbruk/);
 await React.act(async()=>ui.unmount());console.log('kWh form passed: autofill, precision, manual override, restore suggestion, conflict and manual tenant kWh.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
