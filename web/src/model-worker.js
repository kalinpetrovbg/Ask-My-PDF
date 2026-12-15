let embedder,engine;
const MODEL='Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const LLM='Qwen2.5-0.5B-Instruct-q4f16_1-MLC';
self.onmessage=async({data:{id,action,payload}})=>{
 const report=progress=>self.postMessage({id,progress});
 try{
   let result;
   if(action==='embed'){
     if(!embedder){
       report('Loading multilingual embedding model…');
       const {pipeline,env}=await import('@huggingface/transformers');
       env.allowLocalModels=false;env.useBrowserCache=true;
       env.backends.onnx.wasm.numThreads=1;
       embedder=await pipeline('feature-extraction',MODEL,{device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress'&&Number.isFinite(p.progress))report('Downloading embedding model: '+Math.round(p.progress)+'%')}});
     }
     result=[];
     for(let i=0;i<payload.length;i+=8){
       const output=await embedder(payload.slice(i,i+8),{pooling:'mean',normalize:true});
       result.push(...output.tolist());report('Embedding '+Math.min(i+8,payload.length)+' / '+payload.length);
     }
   }else if(action==='answer'){
     if(!self.navigator.gpu)throw new Error('WebGPU is not available on this device.');
     if(!engine){report('Downloading local language model…');const {CreateMLCEngine}=await import('@mlc-ai/web-llm');engine=await CreateMLCEngine(LLM,{initProgressCallback:p=>report(p.text||'Loading language model…')},{context_window_size:2048})}
     report('Generating on your device…');
     const reply=await engine.chat.completions.create({messages:payload,max_tokens:220,temperature:0.1});
     result=reply.choices[0]?.message?.content||'No answer generated.';
   }else throw new Error('Unknown model action');
   self.postMessage({id,result});
 }catch(e){self.postMessage({id,error:e instanceof Error?e.message:String(e)})}
};
