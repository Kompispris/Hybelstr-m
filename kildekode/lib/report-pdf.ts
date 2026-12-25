import {pdfFonts} from './pdf-fonts';
import {reportScope} from './billing-report';
export function makeReportPDF(report:any){
 const money=(v:number)=>new Intl.NumberFormat('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v).replace(/[\u00a0\u202f]/g,' ');
 const encode=(v:any)=>String(v??'').replace(/[\u2013\u2014]/g,'-').replace(/[^\x20-\xff]/g,'?').replace(/[\\()]/g,'\\$&');
 const width=(s:string,size:number,bold=false)=>[...s].reduce((a,c)=>a+(pdfFonts[bold?1:0].widths[c.charCodeAt(0)-32]??600)*size/1000,0);
 const streams:string[]=[];let stream='',y=0,page=0;
 const text=(v:any,x:number,h:number,size=10,bold=false,right=false,color='0.14 0.23 0.21')=>{const s=String(v??'');stream+=color+' rg BT /'+(bold?'F2':'F1')+' '+size+' Tf 1 0 0 1 '+(right?x-width(s,size,bold):x).toFixed(2)+' '+h+' Tm ('+encode(s)+') Tj ET\n';};
 const rect=(h:number,height:number,color='0.91 0.95 0.92')=>{stream+=color+' rg 48 '+h+' 499 '+height+' re f\n';};
 const wrap=(s:string,h:number,size=12,bold=false)=>{let row='';for(const c of String(s)){if(width(row+c,size,bold)>499){text(row,48,h,size,bold);h-=size+4;row='';}row+=c;}if(row)text(row,48,h,size,bold);return h-size-4;};
 const finish=()=>{text('Hybelstrøm · Fakturert oversikt',48,40,8);text('Side '+page,547,40,8,false,true);streams.push(stream);stream='';};
 const begin=(c:any)=>{if(stream)finish();page++;text('FAKTURERT OVERSIKT',48,789,20,true);text(reportScope(report.filters),48,765,10);text('Opprettede fakturaer, også de som venter på utsending. Beløp viser ikke innbetaling.',48,747,8);
  for(const [label,v,x] of [['STRØM',report.totals.electricityTotal,48],['HUSLEIE',report.totals.rent,217],['SAMLET I UTVALGET',report.totals.total,386]] as const){text(label,x,716,8,true);text(money(v)+' kr',x,696,14,true);}
  y=wrap(c.name,655,12,true);y=wrap(c.unit,y,9);y-=10;rect(y-20,25,'0.14 0.35 0.30');text('ÅR / MÅNED',60,y-11,8,true,false,'1 1 1');text('FAKTURAER',253,y-11,8,true,true,'1 1 1');text('STRØM (kr)',350,y-11,8,true,true,'1 1 1');text('HUSLEIE (kr)',447,y-11,8,true,true,'1 1 1');text('TOTALT (kr)',535,y-11,8,true,true,'1 1 1');y-=43;
 };
 const row=(label:string,m:any,bold=false)=>{if(bold)rect(y-7,24);text(label,60,y,10,bold);text(m.count,253,y,10,bold,true);text(money(m.electricityTotal),350,y,10,bold,true);text(money(m.rent),447,y,10,bold,true);text(money(m.total),535,y,10,bold,true);y-=26;};
 for(const c of report.customers){begin(c);for(const year of c.years){if(y<135)begin(c);row(year.year+' · sum',year,true);for(const m of year.months){if(y<105){begin(c);text(year.year+' · fortsetter',60,y,9,true);y-=25;}row(new Date(m.month+'-01T12:00:00').toLocaleDateString('nb-NO',{month:'long'}),m);}y-=10;}if(y<115)begin(c);row(report.filters.year||report.filters.month?'Totalt i utvalget':'Leieforhold totalt',c,true);}
 if(!report.customers.length){begin({name:'Ingen fakturerte beløp i utvalget',unit:''});}if(stream)finish();
 const objects:string[]=[];objects.push('<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+streams.map((_,n)=>(9+n*2)+' 0 R').join(' ') +'] /Count '+streams.length+' >>');
 for(const [n,f] of pdfFonts.entries())objects.push('<< /Type /Font /Subtype /TrueType /BaseFont /'+f.name+' /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths ['+f.widths.join(' ')+'] /FontDescriptor '+(5+n*2)+' 0 R >>');
 for(const [n,f] of pdfFonts.entries()){const binary=atob(f.data);objects.push('<< /Type /FontDescriptor /FontName /'+f.name+' /Flags 32 /FontBBox ['+f.bbox.join(' ')+'] /ItalicAngle 0 /Ascent '+f.ascent+' /Descent '+f.descent+' /CapHeight 730 /StemV 80 /FontFile2 '+(6+n*2)+' 0 R >>','<< /Length '+binary.length+' /Length1 '+binary.length+' >>\nstream\n'+binary+'\nendstream');}
 streams.forEach((s,n)=>{objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(10+n*2)+' 0 R >>','<< /Length '+s.length+' >>\nstream\n'+s+'endstream');});
 let out='%PDF-1.4\n';const offsets=[0];objects.forEach((o,n)=>{offsets.push(out.length);out+=(n+1)+' 0 obj\n'+o+'\nendobj\n';});const x=out.length;out+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF';return Uint8Array.from(out,c=>c.charCodeAt(0));
}
