// Supported local profiles. Only one language model is loaded at a time.
export const LOCAL_MODELS=Object.freeze({
  fast:Object.freeze({name:'Qwen 2.5 0.5B',id:'Qwen2.5-0.5B-Instruct',passages:3,maxTokens:180,context:2048,passageChars:500}),
  advanced:Object.freeze({name:'Qwen 3.5 4B',id:'Qwen3.5-4B',passages:8,maxTokens:512,context:4096,passageChars:650})
});
export function localModel(mode,hasF16=true){
  const config=LOCAL_MODELS[mode];
  if(!Object.hasOwn(LOCAL_MODELS,mode)||!config)throw new Error('Unsupported local model.');
  return {...config,modelId:config.id+(hasF16?'-q4f16_1-MLC':'-q4f32_1-MLC')};
}
export function localRequest(mode,messages){
  const config=localModel(mode);
  return {messages,max_tokens:config.maxTokens,temperature:0.2,...(mode==='advanced'?{extra_body:{enable_thinking:false}}:{})};
}
export function mergeRankings(exact,semantic,k){
  const combined=new Map();
  for(const list of [exact,semantic])list.forEach((c,i)=>{
    const prior=combined.get(c.id);
    combined.set(c.id,{chunk:c,rank:(prior?.rank||0)+1/(10+i+1)});
  });
  return [...combined.values()].sort((a,b)=>b.rank-a.rank||a.chunk.id-b.chunk.id).slice(0,k).map(x=>x.chunk);
}
