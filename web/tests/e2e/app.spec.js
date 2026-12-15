import {test,expect} from '@playwright/test';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
// Keep CI deterministic: intercept only the model worker, not the real PDF.js worker.
// Default stub represents a machine without WebGPU; selected tests replace it with a fake model.
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    const NativeWorker=window.Worker;
    window.Worker=class {
      constructor(url,options){
        if(!String(url).includes('model-worker'))return new NativeWorker(url,options);
        this.onmessage=null;this.onerror=null;
      }
      postMessage({id,action,payload}){
        queueMicrotask(()=>{
          const enabled=window.__testModelAvailable===true;
          if(!enabled){this.onmessage?.({data:{id,error:'WebGPU is not available on this device.'}});return}
          const result=action==='check'?{f16:true}:action==='embed'?payload.map(()=>[1,0]):{answer:'Mock PDF answer: '+payload.mode,model:payload.mode==='advanced'?'Qwen 3.5 4B':'Qwen 2.5 0.5B'};
          this.onmessage?.({data:{id,result}});
        });
      }
      terminate(){}
    };
  });
});
function pdf(){
 const content='BT /F1 14 Tf 40 700 Td (The budget is 42000 euros.) Tj ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream'];
 let s='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(s.length);s+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}const xref=s.length;s+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(s);
}
test('sample retrieval and clearing',async({page})=>{await page.goto('/');
  await page.locator('#mode').selectOption('fast');await expect(page.getByRole('button',{name:'Ask PDF'})).toBeDisabled();await page.getByRole('button',{name:'Try sample'}).click();await page.getByLabel('Question about your PDF').fill('What is the project budget?');await page.getByRole('button',{name:'Ask PDF'}).click();await expect(page.locator('#history')).toContainText('120,000 euros');await expect(page.locator('#history')).toContainText('page 1');await page.getByRole('button',{name:'Clear all'}).click();await expect(page.locator('#history')).toBeEmpty()});
test('real PDF upload and page reference',async({page})=>{await page.goto('/');
  await page.locator('#mode').selectOption('fast');await page.locator('#upload').setInputFiles({name:'budget.pdf',mimeType:'application/pdf',buffer:pdf()});await expect(page.locator('#counts')).toContainText('1 document');await page.getByLabel('Question about your PDF').fill('budget');await page.getByRole('button',{name:'Ask PDF'}).click();await expect(page.locator('#history')).toContainText('42000 euros');await expect(page.locator('#history')).toContainText('budget.pdf · page 1')});
test('invalid file fails without enabling chat',async({page})=>{await page.goto('/');
  await page.locator('#mode').selectOption('fast');await page.locator('#upload').setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});await expect(page.locator('#status')).toContainText('Not a valid PDF');await expect(page.getByRole('button',{name:'Ask PDF'})).toBeDisabled()});
test('no match and narrow viewport',async({page})=>{await page.goto('/');
  await page.locator('#mode').selectOption('fast');await page.getByRole('button',{name:'Try sample'}).click();await page.getByLabel('Question about your PDF').fill('unicorn');await page.getByRole('button',{name:'Ask PDF'}).click();await expect(page.locator('#history')).toContainText('No sufficiently relevant');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy()});

test('spacious light interface and accessible controls',async({page})=>{
  await page.goto('/');
  await page.locator('#mode').selectOption('fast');
  await expect(page.getByRole('heading',{name:'Ask a question'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Documents'})).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color','rgb(244, 244, 245)');
  await expect(page.locator('.app-bar')).toHaveCSS('background-color','rgb(167, 42, 50)');
  await expect(page.getByLabel('Answer mode')).toHaveValue('fast');
  await page.getByLabel('Answer mode').selectOption('advanced');
  await expect(page.locator('#mode-info')).toContainText('Qwen 3.5 4B');
  await page.getByText('About local AI',{exact:true}).click();
  await expect(page.getByText('AI modes download model weights',{exact:false})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('desktop layout uses available width and readable text',async({page},testInfo)=>{
  test.skip(testInfo.project.name==='mobile','Desktop viewport regression');
  for(const width of [1280,1920]){
    await page.setViewportSize({width,height:1080});
    await page.goto('/');
  await page.locator('#mode').selectOption('fast');
    const metrics=await page.evaluate(()=>{
      const main=document.querySelector('main'),chat=document.querySelector('.chat'),library=document.querySelector('.library'),question=document.querySelector('#question');
      return {viewport:innerWidth,main:main.clientWidth,chat:chat.clientWidth,library:library.clientWidth,bodyFont:parseFloat(getComputedStyle(document.body).fontSize),questionHeight:question.clientHeight,chatHeight:chat.clientHeight,overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    expect(metrics.main).toBeGreaterThanOrEqual(width*.94);
    expect(metrics.chat).toBeGreaterThan(width*.60);
    expect(metrics.library).toBeGreaterThanOrEqual(298);
    expect(metrics.bodyFont).toBeGreaterThanOrEqual(17);
    expect(metrics.questionHeight).toBeGreaterThanOrEqual(120);
    expect(metrics.chatHeight).toBeGreaterThanOrEqual(510);
    expect(metrics.overflow).toBeFalsy();
  }
});
test('mobile layout keeps readable controls without overflow',async({page},testInfo)=>{
  test.skip(testInfo.project.name!=='mobile','Mobile viewport regression');
  await page.goto('/');
  await page.locator('#mode').selectOption('fast');
  const metrics=await page.evaluate(()=>{
    const library=document.querySelector('.library').getBoundingClientRect(),chat=document.querySelector('.chat').getBoundingClientRect();
    return {font:parseFloat(getComputedStyle(document.body).fontSize),stacked:chat.top>=library.bottom,overflow:document.documentElement.scrollWidth>innerWidth+1,question:parseFloat(getComputedStyle(document.querySelector('#question')).fontSize)};
  });
  expect(metrics.font).toBeGreaterThanOrEqual(16);
  expect(metrics.question).toBeGreaterThanOrEqual(16);
  expect(metrics.stacked).toBeTruthy();
  expect(metrics.overflow).toBeFalsy();
});

test('folder upload reads nested PDFs and ignores other files',async({page})=>{
  const dir=await mkdtemp(join(tmpdir(),'askmypdf-folder-'));
  try{
    await mkdir(join(dir,'nested'));await writeFile(join(dir,'budget.pdf'),pdf());await writeFile(join(dir,'nested','budget.pdf'),pdf());await writeFile(join(dir,'notes.txt'),'ignored');
    await page.goto('/');
  await page.locator('#mode').selectOption('fast');
    await expect(page.getByRole('button',{name:'Choose Files'})).toBeEnabled();
    await expect(page.getByRole('button',{name:'Choose Folder'})).toBeEnabled();
    await page.locator('#folder').setInputFiles(dir);
    await expect(page.locator('#counts')).toContainText('2 document');
    await expect(page.locator('#status')).toContainText('1 non-PDF file(s) ignored');
    await expect(page.locator('#documents')).toContainText('nested/budget.pdf');
    await page.getByLabel('Question about your PDF').fill('budget');
    await page.getByRole('button',{name:'Ask PDF'}).click();
    await expect(page.locator('#history')).toContainText('nested/budget.pdf · page 1');
    await page.locator('#folder').setInputFiles(dir);
    await expect(page.locator('#status')).toContainText('already loaded');
    await expect(page.locator('#counts')).toContainText('2 document');
  }finally{await rm(dir,{recursive:true,force:true})}
});
test('folder upload explains no PDF and limit errors',async({page})=>{
  const dir=await mkdtemp(join(tmpdir(),'askmypdf-limit-'));
  try{
    await writeFile(join(dir,'notes.txt'),'not a PDF');
    await page.goto('/');
  await page.locator('#mode').selectOption('fast');
    await page.locator('#folder').setInputFiles(dir);
    await expect(page.locator('#status')).toContainText('No PDF files found');
    for(let i=0;i<6;i++)await writeFile(join(dir,'doc'+i+'.pdf'),pdf());
    await page.locator('#folder').setInputFiles(dir);
    await expect(page.locator('#status')).toContainText('Maximum five documents');
    await expect(page.locator('#counts')).toHaveText('No documents loaded');
  }finally{await rm(dir,{recursive:true,force:true})}
});

test('free AI is default and settings explains static hosting',async({page})=>{
  await page.goto('/');
  await expect(page.getByLabel('Answer mode')).toHaveValue('fast');
  await expect(page.locator('#mode-info')).toContainText('less accurate');
  await expect(page.locator('option[value="openai"]')).toBeDisabled();
  await page.getByRole('link',{name:'Settings',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Account service unavailable'})).toBeVisible();
  await page.getByRole('link',{name:'PDF chat',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Ask a question'})).toBeVisible();
});
test('overview without a model returns opening evidence',async({page})=>{
  await page.goto('/');
  await page.locator('#mode').selectOption('fast');
  await page.getByRole('button',{name:'Try sample'}).click();
  await page.getByLabel('Question about your PDF').fill('What is this file about?');
  await page.getByRole('button',{name:'Ask PDF'}).click();
  await expect(page.locator('#history')).toContainText('Aurora research project');
  await expect(page.locator('#history')).toContainText('representative excerpts');
});

test('three modes only and local model routing',async({page})=>{
  await page.goto('/');
  expect(await page.locator('#mode option').evaluateAll(options=>options.map(o=>o.value))).toEqual(['fast','advanced','openai']);
  await page.evaluate(()=>{window.__testModelAvailable=true});
  await page.getByRole('button',{name:'Try sample'}).click();
  for(const [mode,model] of [['fast','Qwen 2.5 0.5B'],['advanced','Qwen 3.5 4B'],['fast','Qwen 2.5 0.5B']]){
    await page.locator('#mode').selectOption(mode);
    await page.getByLabel('Question about your PDF').fill('What is this file about?');
    await page.getByRole('button',{name:'Ask PDF'}).click();
    await expect(page.locator('#history .exchange').last()).toContainText('Mock PDF answer: '+mode);
    await expect(page.locator('#history .exchange').last()).toContainText(model);
    await expect(page.getByRole('button',{name:'Ask PDF'})).toBeEnabled();
  }
});
test('unavailable GPU fallback is explicitly not an AI answer',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Try sample'}).click();
  await page.locator('#mode').selectOption('advanced');
  await page.getByLabel('Question about your PDF').fill('budget');
  await page.getByRole('button',{name:'Ask PDF'}).click();
  await expect(page.locator('#status')).toContainText('not a generated answer');
  await expect(page.locator('#history')).toContainText('120,000 euros');
});
