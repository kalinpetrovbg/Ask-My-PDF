import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isOverview,overviewPassages,fullPageContext} from '../src/overview.js';
test('general questions are not keyword searches',()=>{
  for(const q of ['What is this file about?','What is the document about?','Summarize this PDF','За какво е този документ?'])assert.ok(isOverview(q),q);
  for(const q of ['What is the budget?','What is this file about engines?','How much power does it have?'])assert.ok(!isOverview(q),q);
});
test('overview includes opening and distributed pages',()=>{
  const chunks=Array.from({length:13},(_,i)=>({id:i,document:'report.pdf',page:i+1,text:'Page '+(i+1)}));
  const result=overviewPassages(chunks,3);
  assert.equal(result[0].page,1);assert.equal(result.length,3);assert.ok(result[2].page>=10);
  assert.deepEqual(overviewPassages([],3),[]);
});
test('all pages are preserved, oversized requests rejected',()=>{
  const docs=[{pages:[{document:'a.pdf',page:1,text:'Intro'},{document:'a.pdf',page:2,text:'Budget 100'}]}];
  const result=fullPageContext(docs);
  assert.match(result,/Intro/);assert.match(result,/Budget 100/);assert.match(result,/"page":2/);
  assert.throws(()=>fullPageContext(docs,5),/No text was sent/);
});
