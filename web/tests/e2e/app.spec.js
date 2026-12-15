import {test,expect} from '@playwright/test';
function pdf(){
 const content='BT /F1 14 Tf 40 700 Td (The budget is 42000 euros.) Tj ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream'];
 let s='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(s.length);s+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}const xref=s.length;s+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(s);
}
test('sample retrieval and clearing',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'Ask PDF'})).toBeDisabled();await page.getByRole('button',{name:'Try sample'}).click();await page.getByLabel('Question about your PDF').fill('What is the project budget?');await page.getByRole('button',{name:'Ask PDF'}).click();await expect(page.locator('#history')).toContainText('120,000 euros');await expect(page.locator('#history')).toContainText('page 1');await page.getByRole('button',{name:'Clear all'}).click();await expect(page.locator('#history')).toBeEmpty()});
test('real PDF upload and page reference',async({page})=>{await page.goto('/');await page.locator('#upload').setInputFiles({name:'budget.pdf',mimeType:'application/pdf',buffer:pdf()});await expect(page.locator('#counts')).toContainText('1 document');await page.getByLabel('Question about your PDF').fill('budget');await page.getByRole('button',{name:'Ask PDF'}).click();await expect(page.locator('#history')).toContainText('42000 euros');await expect(page.locator('#history')).toContainText('budget.pdf · page 1')});
test('invalid file fails without enabling chat',async({page})=>{await page.goto('/');await page.locator('#upload').setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});await expect(page.locator('#status')).toContainText('Not a valid PDF');await expect(page.getByRole('button',{name:'Ask PDF'})).toBeDisabled()});
test('no match and narrow viewport',async({page})=>{await page.goto('/');await page.getByRole('button',{name:'Try sample'}).click();await page.getByLabel('Question about your PDF').fill('unicorn');await page.getByRole('button',{name:'Ask PDF'}).click();await expect(page.locator('#history')).toContainText('No sufficiently relevant');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy()});

test('compact light interface and accessible controls',async({page})=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Ask a question'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Documents'})).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color','rgb(244, 244, 245)');
  await expect(page.locator('.app-bar')).toHaveCSS('background-color','rgb(167, 42, 50)');
  await expect(page.getByLabel('Answer mode')).toHaveValue('keyword');
  await page.getByLabel('Answer mode').selectOption('semantic');
  await expect(page.locator('#mode-info')).toContainText('multilingual');
  await page.getByText('About local AI',{exact:true}).click();
  await expect(page.getByText('AI modes download model weights',{exact:false})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
