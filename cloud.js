import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,signInAnonymously} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getDatabase,ref,get,set,update,onValue,onChildAdded,onChildChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import {create,visible,act} from './engine.js';
export async function connect(config,mode,room,render){
const app=initializeApp(config),auth=getAuth(app);await auth.authStateReady();if(!auth.currentUser)await signInAnonymously(auth);
const id=auth.currentUser.uid,db=getDatabase(app),root=ref(db,'rooms/'+room),at=k=>ref(db,'rooms/'+room+'/'+k);
let state,queue=Promise.resolve();
function run(fn){const job=queue.then(fn);queue=job.catch(()=>{});return job}
async function commit(next,extra={}){const changes={state:JSON.stringify(next),public:JSON.stringify(visible(next,'')),...extra};for(const key of Object.keys(next.members))changes['views/'+key]=JSON.stringify(visible(next,key));await update(root,changes);state=next;render({...visible(next,''),admin:next})}
if(mode==='host'){const owner=(await get(at('owner'))).val();if(!owner)await set(at('owner'),id);else if(owner!==id)throw Error('Этой комнатой управляет другой ведущий');
const old=(await get(at('state'))).val();await commit(old?JSON.parse(old):create());
const handleReq=snap=>run(async()=>{if(!snap.exists())return;let msg;try{msg=JSON.parse(snap.val());const next=structuredClone(state);act(next,snap.key,msg.action);await commit(next,{['requests/'+snap.key]:null,['answers/'+snap.key]:JSON.stringify({token:msg.token})})}catch(e){await update(root,{['requests/'+snap.key]:null,['answers/'+snap.key]:JSON.stringify({token:msg?.token,error:e.message})})}});
onChildAdded(at('requests'),handleReq);
onChildChanged(at('requests'),handleReq);
return a=>run(async()=>{let next=structuredClone(state);act(next,id,a,true);await commit(next)})}
let personal;onValue(at('public'),snap=>{if(snap.exists()&&!personal)render(JSON.parse(snap.val()))});
if(mode==='player')onValue(at('views/'+id),snap=>{if(snap.exists()){personal=JSON.parse(snap.val());render(personal)}});
return async action=>{let token=crypto.randomUUID();await set(at('requests/'+id),JSON.stringify({token,action}));await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{off();reject(Error('Нет ответа ведущего. Проверьте подключение.'))},15000);const off=onValue(at('answers/'+id),snap=>{if(!snap.exists())return;let v=JSON.parse(snap.val());if(v.token===token){clearTimeout(timer);off();v.error?reject(Error(v.error)):resolve()}})})}
}
