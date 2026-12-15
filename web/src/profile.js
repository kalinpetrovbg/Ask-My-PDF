const enabled=import.meta.env.VITE_PROFILE_API==='enabled';
let account=null;
export const getProfile=()=>account;
async function request(path,method='GET',body){
  const res=await fetch('./api/'+path,{method,credentials:'same-origin',cache:'no-store',
    headers:{'X-AskMyPDF':'1',...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{...(method==='POST'?{body:'',headers:{'X-AskMyPDF':'1'}}:{})})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(typeof data.detail==='string'?data.detail:'Request failed ('+res.status+').');
  return data;
}
export async function askOpenAI(question,context){return request('answer','POST',{question,context})}
export function setupProfile(onChange){
  const $=id=>document.getElementById(id);
  const settings=$('settings-view'),chat=$('chat-view'),msg=$('profile-status'),auth=$('profile-auth'),form=$('profile-settings'),key=$('api-key');
  function report(text,error=false){msg.textContent=text;msg.classList.toggle('error',error)}
  function show(){
    auth.hidden=!enabled||!!account;form.hidden=!enabled||!account;
    $('profile-unavailable').hidden=enabled;
    $('profile-name').textContent=account?'Signed in as '+account.username:'';
    $('key-status').textContent=account?.has_key?'API key saved (hidden).':'No API key saved.';
    if(account)$('api-model').value=account.model;
    key.value='';onChange(account);
  }
  function route(){const isSettings=location.hash==='#settings';settings.hidden=!isSettings;chat.hidden=isSettings;document.querySelector('[href="#settings"]').setAttribute('aria-current',isSettings?'page':'false');document.querySelector('[href="#chat"]').setAttribute('aria-current',isSettings?'false':'page')}
  window.addEventListener('hashchange',route);route();
  let pending=false;
  const busy=async fn=>{if(pending)return;pending=true;const controls=[...settings.querySelectorAll('button,input,select')];controls.forEach(e=>e.disabled=true);try{await fn()}catch(e){report(e.message,true)}finally{pending=false;controls.forEach(e=>e.disabled=false)}};
  auth.addEventListener('submit',e=>{e.preventDefault();const action=e.submitter?.value==='register'?'register':'login';busy(async()=>{try{account=await request(action,'POST',{username:$('profile-user').value,password:$('profile-password').value});report('Signed in.');show()}finally{$('profile-password').value=''}})});
  form.addEventListener('submit',e=>{e.preventDefault();busy(async()=>{try{account=await request('settings','PUT',{model:$('api-model').value,...(key.value.trim()?{api_key:key.value.trim()}:{})});report('Settings saved.');show()}finally{key.value=''}})});
  $('remove-key').addEventListener('click',()=>busy(async()=>{account=await request('settings/key','DELETE');report('API key removed.');show()}));
  $('profile-logout').addEventListener('click',()=>busy(async()=>{await request('logout','POST',{});account=null;report('Signed out.');show()}));
  show();
  if(enabled)busy(async()=>{try{account=await request('profile');show()}catch(e){if(e.message!=='Sign in first.')report('Account service: '+e.message,true)}});
}
