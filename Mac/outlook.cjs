const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const execute=promisify(execFile);
const bundle='com.microsoft.Outlook';
const script=`on run argv
 set recipientAddress to item 1 of argv
 set messageSubject to item 2 of argv
 set messageBody to item 3 of argv
 set attachmentFile to POSIX file (item 4 of argv)
 tell application "Microsoft Outlook"
  set draftMessage to make new outgoing message with properties {subject:messageSubject, plain text content:messageBody}
  make new recipient at end of to recipients of draftMessage with properties {email address:{address:recipientAddress}}
  make new attachment at draftMessage with properties {file:attachmentFile}
  if (count of attachments of draftMessage) < 1 then error "PDF-vedlegget mangler."
  open draftMessage
  activate
 end tell
 return "draft"
end run`;
function invoiceEmail(invoice,test=false){
 const recipient=String(invoice.customer?.email||'').trim();
 if(!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(recipient))throw Error('Fyll inn en gyldig e-postadresse før du åpner Outlook.');
 const number=String(invoice.number).replace(/[^a-zA-Z0-9_-]/g,'');
 if(!number)throw Error('Fakturanummeret mangler.');
 const label=invoice.kind==='rent'?'husleie':Number(invoice.rent)>0?'husleie og strøm':'strøm';
 const total=new Intl.NumberFormat('nb-NO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(invoice.total);
 return {recipient,filename:'Faktura-'+number+'.pdf',subject:test?'Test fra Hybelstrøm – ikke betalingskrav':'Faktura '+number+' – '+label,
 body:test?'Hei!\n\nDette er et testutkast fra Hybelstrøm, med en PDF vedlagt. Det er ikke et betalingskrav. Ingen faktura er registrert i historikken.\n\nKontroller avsenderkonto, mottaker og PDF. Du velger selv om du vil sende testen.':`Hei!\n\nVedlagt finner du faktura ${number} for ${label} i ${invoice.month}.\n\nFakturadato: ${invoice.date}\nBeløp: ${total} kr\nForfall: ${invoice.due}\nKontonummer: ${invoice.sender.account}\n\nVennlig hilsen\n${invoice.sender.name}`};
}
async function openOutlook(run=execute){
 try{await run('/usr/bin/open',['-b',bundle],{timeout:20000});}catch{throw Error('Kunne ikke åpne Microsoft Outlook. Installer Outlook på Mac-en og legg til e-postkontoen der.');}
 return {ok:true,message:'Outlook er åpnet. Velg Outlook → Innstillinger → Kontoer → Legg til konto, eller bruk en konto du allerede har lagt til.'};
}
async function composeOutlookDraft(details,pdfPath,showFile,run=execute){
 try{await run('/usr/bin/osascript',['-e',script,'--',details.recipient,details.subject,details.body,pdfPath],{timeout:90000,maxBuffer:16384});
  return {ok:true,mode:'draft',message:'Utkast med PDF er klargjort i Outlook. Kontroller mottaker og avsenderkonto før du sender. Hvis vinduet ikke vises, finn fakturaen under Utkast.'};
 }catch{
  const uri='mailto:'+encodeURIComponent(details.recipient)+'?subject='+encodeURIComponent(details.subject)+'&body='+encodeURIComponent(details.body);
  try{await run('/usr/bin/open',['-b',bundle,uri],{timeout:20000});}catch{throw Error('Kunne ikke åpne Outlook. PDF-en er lagret; installer Outlook eller bruk Last ned e-postutkast.');}
  showFile(pdfPath);
  return {ok:true,mode:'manual',message:'E-posten er åpnet i Outlook. Automatisk PDF-vedlegg fungerte ikke i denne Outlook-versjonen eller ble ikke tillatt. PDF-en er markert i Finder: dra den inn i e-posten før du sender.'};
 }
}
module.exports={invoiceEmail,openOutlook,composeOutlookDraft};
