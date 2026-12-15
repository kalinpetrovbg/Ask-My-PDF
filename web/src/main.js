import './style.css';
import { LIMITS,chunkPages,keywordSearch,semanticSearch,makePrompt,extractiveAnswer } from './rag.js';
import { runModel,resetModels } from './models.js';
import { setupProfile,getProfile,askOpenAI } from './profile.js';
import { isOverview,overviewPassages,fullPageContext } from './overview.js';
const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['upload','folder','choose-files','choose-folder','sample','clear','documents','mode','mode-info','counts','status','history','ask','question','submit'].map(id=>[id,$(id)]));
let docs=[],chunks=[],vectors=null,busy=false;
const folderSupported='webkitdirectory' in ui.folder;
if(!folderSupported){ui['choose-folder'].disabled=true;$('folder-help').textContent='Folder selection is unavailable in this browser. Use Choose Files.';}
ui['choose-files'].addEventListener('click',()=>ui.upload.click());
ui['choose-folder'].addEventListener('click',()=>ui.folder.click());
const descriptions={keyword:'Free keyword search. Shows matching passages, not generated answers.',ai:'Free local AI (Qwen 2.5 0.5B). Less accurate than a capable OpenAI model; requires WebGPU and a first-use model download. If unavailable, shows excerpts instead.',openai:'Uses your saved OpenAI key. Typically more accurate; extracted PDF text and questions are sent to OpenAI. API charges apply.'};
function status(text,error=false){ui.status.textContent=text;ui.status.classList.toggle('error',error)}
function setBusy(value){busy=value;for(const el of [ui.upload,ui.folder,ui['choose-files'],ui.sample,ui.clear,ui.mode])el.disabled=value;ui['choose-folder'].disabled=value||!folderSupported;ui.submit.disabled=value||!chunks.length}
function render(){
  ui.documents.replaceChildren();
  for(const d of docs){const li=document.createElement('li');li.textContent=d.name;const s=document.createElement('small');s.textContent=d.total+' page(s)';li.append(s);ui.documents.append(li)}
  ui.counts.textContent=docs.length?docs.length+' document(s) · '+chunks.length+' passages':'No documents loaded';
  ui.submit.disabled=busy||!chunks.length;
}
function replaceLibrary(next){
  const nextChunks=chunkPages(next.flatMap(d=>d.pages));
  docs=next;chunks=nextChunks;vectors=null;ui.history.replaceChildren();render();
}
ui.mode.addEventListener('change',()=>{ui['mode-info'].textContent=descriptions[ui.mode.value]});
ui.clear.addEventListener('click',()=>{if(busy)return;replaceLibrary([]);resetModels();status('Library and answers cleared.')});
ui.sample.addEventListener('click',()=>{
  if(busy)return;
  replaceLibrary([{name:'Sample — Research project',total:2,pages:[{document:'Sample — Research project',page:1,text:'The Aurora research project started in March 2025. Its purpose is to study solar energy storage. The team has a budget of 120,000 euros. The lead researcher is Dr. Elena Marin.'},{document:'Sample — Research project',page:2,text:'The first pilot will run for six months. Results are evaluated using battery efficiency, reliability and maintenance costs. The final report is scheduled for September 2025.'}]}]);
  status('Sample loaded. Try: What is the project budget?');
});
async function importSelection(input,isFolder=false){
  if(busy)return;
  const raw=Array.from(input.files||[]);input.value='';if(!raw.length)return;
  const selected=isFolder?raw.filter(file=>/\.pdf$/i.test(file.name)):raw;
  const skipped=raw.length-selected.length;
  if(!selected.length){status('No PDF files found in the selected folder.',true);return}
  const nameOf=file=>file.webkitRelativePath||file.name;
  const seen=new Set(docs.map(d=>d.name));
  const pending=selected.filter(file=>{const name=nameOf(file);if(seen.has(name))return false;seen.add(name);return true});
  const duplicates=selected.length-pending.length;
  if(!pending.length){status('Selected PDFs are already loaded.');return}
  if(pending.length+docs.length>LIMITS.files){status('Selection contains '+pending.length+' new files; only '+(LIMITS.files-docs.length)+' more PDF(s) can be loaded. Maximum five documents. Choose a smaller folder or clear the library.',true);return}
  setBusy(true);let next=[...docs],errors=[];
  try{
    const {readPDF}=await import('./pdf.js');
    for(const file of pending){
      const name=nameOf(file);
      try{const parsed=await readPDF(file,LIMITS.pages-next.reduce((n,d)=>n+d.total,0),(page,total)=>status('Reading '+name+' · '+page+'/'+total));
        chunkPages([...next,parsed].flatMap(d=>d.pages));next.push(parsed)
      }catch(e){errors.push(name+': '+e.message)}
    }
    const added=next.length-docs.length;
    if(added)replaceLibrary(next);
    const notes=[added+' PDF(s) added.',skipped?skipped+' non-PDF file(s) ignored.':'',duplicates?duplicates+' duplicate(s) skipped.':'',...errors].filter(Boolean);
    status(notes.join(' '),!!errors.length);
  }catch(e){status('PDF processing failed: '+e.message,true)}finally{setBusy(false)}
}
ui.upload.addEventListener('change',()=>importSelection(ui.upload));
ui.folder.addEventListener('change',()=>importSelection(ui.folder,true));
function display(question,answer,hits,label){
  const article=document.createElement('article');article.className='exchange';
  const h=document.createElement('h3');h.textContent=question;article.append(h);
  const cap=document.createElement('div');cap.className='fine';cap.textContent=label;article.append(cap);
  const a=document.createElement('p');a.className='answer';a.textContent=answer;article.append(a);
  for(const [i,hit] of hits.entries()){const div=document.createElement('div');div.className='source';const title=document.createElement('strong');title.textContent='['+(i+1)+'] '+hit.document+' · page '+hit.page;div.append(title,document.createTextNode(hit.text));article.append(div)}
  ui.history.append(article);article.scrollIntoView({block:'nearest'});
}
ui.ask.addEventListener('submit',async e=>{
  e.preventDefault();const question=ui.question.value.trim();if(busy||!chunks.length||!question)return;
  const mode=ui.mode.value;setBusy(true);status('Searching documents…');
  let hits=[],answer='',label='Quick search',warning='';
  try{
    if(mode==='openai'){
      if(!getProfile()?.has_key)throw new Error('Save your OpenAI API key in Settings first.');
      status('Sending extracted PDF text to OpenAI…');
      const result=await askOpenAI(question,fullPageContext(docs));
      display(question,result.answer,[],'OpenAI · '+result.model+' · verify cited pages');
      ui.question.value='';status('Ready for another question.');return;
    }
    const overview=isOverview(question);
    if(overview){hits=overviewPassages(chunks,mode==='ai'?3:4);label='Document overview · representative excerpts';}
    else if(mode==='keyword')hits=keywordSearch(chunks,question);
    else {
      try{if(!vectors)vectors=await runModel('embed',chunks.map(c=>c.text),status);
        const [q]=await runModel('embed',[question],status);const exact=keywordSearch(chunks,question,3),semantic=semanticSearch(chunks,vectors,q,3);hits=[...new Map([...exact,...semantic].map(x=>[x.id,x])).values()].slice(0,3);label='Hybrid retrieval';
      }catch(e){warning='Semantic model unavailable; using quick search: '+e.message;hits=keywordSearch(chunks,question,mode==='ai'?3:4);label='Quick search fallback'}
    }
    if(mode==='ai'&&!hits.length){hits=overviewPassages(chunks,3);label='Limited document excerpts';warning+=(warning?' · ':'')+'No strong matches; the AI will use limited representative excerpts.'}
    answer=overview?'Representative excerpts from the document are shown below. This is not a generated summary.':extractiveAnswer(hits);
    if(mode==='ai'&&hits.length){
      try{answer=await runModel('answer',makePrompt(question,hits),status);label='Local AI-generated answer · verify sources'}
      catch(e){warning+=(warning?' · ':'')+'AI model unavailable; showing retrieved passages: '+e.message}
    }
    display(question,answer,hits,label);ui.question.value='';status(warning||'Ready for another question.',!!warning);
  }catch(e){status('Search failed: '+e.message,true)}finally{setBusy(false)}
});
setupProfile(profile=>{
  const option=ui.mode.querySelector('option[value="openai"]');option.disabled=!profile?.has_key;
  if(option.disabled&&ui.mode.value==='openai')ui.mode.value='ai';
  ui['mode-info'].textContent=descriptions[ui.mode.value];
});
render();
