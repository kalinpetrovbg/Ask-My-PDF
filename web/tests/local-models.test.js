import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LOCAL_MODELS,localModel,localRequest,mergeRankings} from '../src/local-models.js';
test('exact requested models with FP32 compatibility variant',()=>{
  assert.deepEqual(Object.keys(LOCAL_MODELS),['fast','advanced']);
  assert.equal(localModel('fast').modelId,'Qwen2.5-0.5B-Instruct-q4f16_1-MLC');
  assert.equal(localModel('advanced').modelId,'Qwen3.5-4B-q4f16_1-MLC');
  assert.equal(localModel('advanced',false).modelId,'Qwen3.5-4B-q4f32_1-MLC');
  assert.throws(()=>localModel('openai'),/Unsupported/);
});
test('direct answers and larger advanced output budget',()=>{
  const messages=[{role:'user',content:'Question'}];
  assert.equal(localRequest('fast',messages).extra_body,undefined);
  assert.equal(localRequest('advanced',messages).extra_body.enable_thinking,false);
  assert.equal(localModel('fast',false).modelId,'Qwen2.5-0.5B-Instruct-q4f32_1-MLC');
  assert.equal(LOCAL_MODELS.fast.context,2048);
  assert.equal(LOCAL_MODELS.advanced.context,4096);
  assert.ok(localRequest('advanced',messages).max_tokens>localRequest('fast',messages).max_tokens);
  assert.ok(LOCAL_MODELS.advanced.passages>LOCAL_MODELS.fast.passages);
});
test('hybrid ranking rewards evidence supported by both retrieval methods',()=>{
  const a={id:1},b={id:2},c={id:3};
  assert.deepEqual(mergeRankings([a,b],[c,b],3).map(x=>x.id),[2,1,3]);
});
