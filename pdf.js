/* Prax PDF text extraction — local PDF.js build only; no CDN or hosted API. */
(()=>{"use strict";
let libraryPromise;
const MAX_PAGES=2000,MAX_TEXT=20*1024*1024;
const makeId=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
async function library(){
 if(!libraryPromise)libraryPromise=import("./vendor/pdfjs/pdf.mjs").then(pdfjs=>{
  pdfjs.GlobalWorkerOptions.workerSrc=new URL("./vendor/pdfjs/pdf.worker.mjs",document.baseURI).href;
  return pdfjs;
 }).catch(error=>{libraryPromise=null;throw Error("The local PDF.js files are missing or could not be loaded. Prax needs vendor/pdfjs/pdf.mjs and its matching pdf.worker.mjs. "+(error?.message||""))});
 return libraryPromise;
}
function explain(error){
 if(error?.name==="PasswordException")return "This PDF is password-protected. Remove the password from a copy before importing it.";
 if(error?.name==="InvalidPDFException")return "This PDF appears to be damaged or invalid.";
 if(error?.name==="MissingPDFException")return "The PDF file could not be read.";
 return error?.message||"PDF text extraction failed.";
}
async function extractPdf(file,documentId){
 if(!file||file.size>50*1024*1024)throw Error("PDF exceeds Prax's 50 MB per-file limit.");
 const pdfjs=await library(),data=new Uint8Array(await file.arrayBuffer());
 const task=pdfjs.getDocument({data,useSystemFonts:true,isEvalSupported:false,disableFontFace:true});
 let doc;
 try{
  doc=await task.promise;
  if(doc.numPages>MAX_PAGES)throw Error("This PDF has "+doc.numPages+" pages. Prax currently limits extraction to "+MAX_PAGES+" pages per file.");
  const segments=[],warnings=[];let totalText=0,emptyPages=0,stopped=false;
  for(let pageNumber=1;pageNumber<=doc.numPages;pageNumber++){
   const page=await doc.getPage(pageNumber);
   try{
    const content=await page.getTextContent({includeMarkedContent:false});
    const pageText=content.items.filter(item=>typeof item.str==="string").map(item=>item.str+(item.hasEOL?"\n":" ")).join("").replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
    if(!pageText){emptyPages++;continue}
    if(totalText+pageText.length>MAX_TEXT){warnings.push("Extraction stopped at page "+(pageNumber-1)+" because the 20 MB extracted-text safety limit was reached.");stopped=true;break}
    totalText+=pageText.length;
    segments.push({id:makeId(),documentId,ordinal:segments.length,locatorType:"page",locator:"Page "+pageNumber,text:pageText,method:"pdfjs-text",confidence:null,extractedAt:new Date().toISOString()});
   }finally{page.cleanup?.()}
  }
  if(emptyPages)warnings.push(emptyPages+" page(s) contained no selectable text. They may be blank or scanned images; OCR is not included yet.");
  if(stopped)warnings.push("This is a partial text extraction; the original PDF remains available.");
  if(!segments.length)throw Error("No selectable text was found. This may be a scanned/image-only PDF; OCR is not included yet.");
  return {segments,method:"pdfjs-text",warnings};
 }catch(error){throw Error(explain(error))}
 finally{try{await task.destroy()}catch{}}
}
window.praxPdf={extractPdf};
})();