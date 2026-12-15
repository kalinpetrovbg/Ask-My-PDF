export function isOverview(question){
  const q=String(question).toLowerCase().trim().replace(/[?!.,]+$/g,'');
  return /^(?:what (?:is|are) (?:this|the|these|my|our) (?:file|files|pdf|pdfs|document|documents|report|text) about|what (?:is|are) (?:it|they) about|what is the (?:main )?(?:topic|subject|purpose)(?: of (?:this|the) (?:file|document|pdf|report))?|(?:please )?(?:summarize|summarise|give (?:me )?(?:a |an )?(?:summary|overview) of|describe) (?:this|the|these|my) (?:file|files|pdf|pdfs|document|documents|report|text)|(?:за какво (?:се отнася|става дума|е) (?:този |това |тези )?(?:файл|документ|pdf|файлове|документи)|обобщи (?:този |тези )?(?:файл|документ|pdf|документи)|какво съдържа (?:този )?(?:файл|документ|pdf)))$/iu.test(q);
}
export function overviewPassages(chunks,k=4){
  if(!chunks.length||k<1)return [];
  const docs=new Map();
  for(const c of chunks){if(!docs.has(c.document))docs.set(c.document,[]);docs.get(c.document).push(c)}
  const out=[],seen=new Set();
  const add=c=>{if(c&&!seen.has(c.id)&&out.length<k){out.push(c);seen.add(c.id)}};
  // Every document's opening excerpt first, then sample the rest by page.
  for(const group of docs.values())add(group[0]);
  for(const fraction of [.45,.85,.25,.65,1]){
    for(const group of docs.values()){
      const pages=[...new Set(group.map(c=>c.page))];
      const page=pages[Math.round((pages.length-1)*fraction)];
      add(group.find(c=>c.page===page));
    }
  }
  for(const c of chunks)add(c);
  return out;
}
export function fullPageContext(docs,max=120000){
  const blocks=docs.flatMap(d=>d.pages.filter(p=>p.text.trim()).map(p=>JSON.stringify({filename:p.document,page:p.page,text:p.text})));
  const context=blocks.join('\n');
  if(!context)throw new Error('No selectable PDF text.');
  if(context.length>max)throw new Error('OpenAI mode supports up to 120,000 extracted characters per question. Select fewer PDFs. No text was sent.');
  return context;
}
