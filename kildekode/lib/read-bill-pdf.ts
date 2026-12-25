import {suggestedBillAmount} from './supplier-bills';
import {suggestedBillConsumption} from './bill-consumption';
export async function readBillPDF(bytes:Uint8Array){
 const pdf=await import('pdfjs-dist/legacy/build/pdf.mjs');
 pdf.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',document.baseURI).href;
 const task=pdf.getDocument({data:bytes.slice(),useSystemFonts:true});
 try{
  const doc=await task.promise;if(doc.numPages>30)throw Error('PDF-en har mer enn 30 sider.');
  let text='';for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),content=await page.getTextContent();for(const item of content.items)if('str' in item)text+=item.str+(item.hasEOL?'\n':' ');text+='\n';page.cleanup()}
  return {amount:suggestedBillAmount(text),kwh:suggestedBillConsumption(text)};
 }finally{await task.destroy()}
}
