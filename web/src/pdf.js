import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { LIMITS } from './rag.js';
GlobalWorkerOptions.workerSrc=workerUrl;
export async function readPDF(file,remaining,onProgress=()=>{}){
  if(!/\.pdf$/i.test(file.name))throw new Error('Only PDF files are supported.');
  if(!file.size||file.size>LIMITS.bytes)throw new Error('PDF is empty or exceeds 30 MB.');
  const name=file.webkitRelativePath||file.name;
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!new TextDecoder().decode(bytes.slice(0,1024)).includes('%PDF-'))throw new Error('Not a valid PDF file.');
  const root=new URL('./',window.location.href);
  const task=getDocument({data:bytes,isEvalSupported:false,cMapUrl:new URL('cmaps/',root).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',root).href});
  let chars=0;const pages=[];
  try{
    const pdf=await task.promise;
    if(pdf.numPages>remaining)throw new Error('Maximum 200 pages across the library.');
    for(let n=1;n<=pdf.numPages;n++){
      const page=await pdf.getPage(n);const content=await page.getTextContent();
      const text=content.items.map(i=>typeof i.str==='string'?i.str+(i.hasEOL?'\n':' '):'').join('').trim();
      chars+=text.length;if(chars>2_000_000)throw new Error('Extracted text exceeds the browser limit.');
      pages.push({document:name,page:n,text});page.cleanup();onProgress(n,pdf.numPages);
    }
    if(!pages.some(p=>p.text))throw new Error('No selectable text found. Scanned PDFs require OCR.');
    return {name,pages,total:pdf.numPages};
  }finally{await task.destroy()}
}
