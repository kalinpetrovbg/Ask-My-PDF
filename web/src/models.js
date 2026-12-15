// Lazy workers keep heavy model execution away from the UI thread.
let worker,seq=0;const pending=new Map();
function getWorker(){
  if(worker)return worker;
  worker=new Worker(new URL('./model-worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{const job=pending.get(data.id);if(!job)return;if(data.progress!==undefined){job.progress(data.progress);return}pending.delete(data.id);if(data.error)job.reject(new Error(data.error));else job.resolve(data.result)};
  worker.onerror=()=>{resetModels(new Error('Local model worker failed. Try Fast or use OpenAI if configured.'))};
  return worker;
}
export function runModel(action,payload,progress=()=>{}){
  return new Promise((resolve,reject)=>{const id=++seq;const w=getWorker();pending.set(id,{resolve,reject,progress});w.postMessage({id,action,payload})});
}
export function resetModels(error=new Error('Model operation cancelled.')){worker?.terminate();worker=undefined;for(const p of pending.values())p.reject(error);pending.clear()}
