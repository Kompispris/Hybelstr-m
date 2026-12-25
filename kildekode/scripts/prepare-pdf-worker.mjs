import fs from 'node:fs';
const target=new URL('../public/pdf.worker.min.mjs',import.meta.url);
fs.mkdirSync(new URL('../public/',import.meta.url),{recursive:true});
fs.copyFileSync(new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',import.meta.url),target);
