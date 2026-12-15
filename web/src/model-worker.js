import {localModel,localRequest} from './local-models.js';
let embedder,engine,loadedModel;
const MODEL='Xenova/paraphrase-multilingual-MiniLM-L12-v2';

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
   }else if(action==='check'){
     const adapter=await self.navigator.gpu?.requestAdapter();
     if(!adapter)throw new Error('WebGPU is not available on this device.');
     result={f16:adapter.features.has('shader-f16')};
   }else if(action==='answer'){
     const adapter=await self.navigator.gpu?.requestAdapter();
     if(!adapter)throw new Error('WebGPU is not available on this device.');
     const config=localModel(payload.mode,adapter.features.has('shader-f16'));
     if(embedder){
       report('Releasing embedding model…');
       try{await embedder.dispose()}finally{embedder=undefined}
     }
     if(engine&&loadedModel!==config.modelId){
       report('Releasing previous model…');
       try{await engine.unload()}finally{engine=undefined;loadedModel=undefined}
     }
     if(!engine){
       report('Loading '+config.name+'…');
       const {CreateMLCEngine,prebuiltAppConfig}=await import('@mlc-ai/web-llm');
       if(!prebuiltAppConfig.model_list.some(x=>x.model_id===config.modelId))throw new Error('Model is missing from this WebLLM release.');
       engine=await CreateMLCEngine(config.modelId,{initProgressCallback:p=>report(p.text||'Loading '+config.name+'…')},{context_window_size:config.context});
       loadedModel=config.modelId;
     }
     report('Generating with '+config.name+' on your device…');
     const reply=await engine.chat.completions.create(localRequest(payload.mode,payload.messages));
     const text=(reply.choices[0]?.message?.content||'').replace(/<think>[\s\S]*?<\/think>/g,'').trim();
     if(!text||text.includes('<think>'))throw new Error('Local model did not return a complete answer.');
     result={answer:text,model:config.name};
   }else throw new Error('Unknown model action');
   self.postMessage({id,result});
 }catch(e){self.postMessage({id,error:e instanceof Error?e.message:String(e)})}
};
