import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{suggestedBillAmount}=require('../Mac/management.cjs');
const pdf=await import('../kildekode/node_modules/pdfjs-dist/legacy/build/pdf.mjs');
function invoicePDF(amount){
 const stream=`BT /F1 12 Tf 40 700 Td (Til betaling: ${amount}) Tj ET`;
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
 let text='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(text));text+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`}
 const start=Buffer.byteLength(text);text+=`xref\n0 6\n0000000000 65535 f \n`+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
 return new Uint8Array(Buffer.from(text));
}
for(const [raw,expected] of [['3 000,50',3000.5],['1.000,25',1000.25]]){
 const task=pdf.getDocument({data:invoicePDF(raw),useSystemFonts:true});try{const doc=await task.promise,page=await doc.getPage(1),content=await page.getTextContent();let text='';for(const item of content.items)if('str' in item)text+=item.str+(item.hasEOL?'\n':' ');assert.equal(suggestedBillAmount(text),expected)}finally{await task.destroy()}
}
console.log('Actual PDF text extraction passed for electricity and grid invoice totals.');
