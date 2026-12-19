export const initializeApp=()=>({}),getFirestore=()=>({}),getAuth=()=>({authStateReady:async()=>{},currentUser:{uid:localStorage.uid||'s1'}}),onAuthStateChanged=()=>{};
const profiles={ad:{role:'admin',name:'Instructora',active:true},s1:{role:'supervisor',name:'Ana Demo',active:true,unit:'Mina'},s2:{role:'supervisor',name:'José Demo',active:true,unit:'Planta'},x:{role:'supervisor',active:false}};
const deps={m:{name:'Mina',notes:{staff:[{role:'Supervisor',name:'ANA DEMO'},{role:'Jefe',name:'No aplica'},{role:'Supervisor',name:'Beto Demo'}]}}};
export const doc=(_,k,id)=>[k,id],collection=(_,k)=>k,where=()=>true,query=k=>k,serverTimestamp=()=>Date.now();
export const getDoc=async ([k,id])=>({data:()=>k==='profiles'?profiles[id]:{administratorUid:'ad'}});
export async function getDocsFromServer(k){
 if(localStorage.uid!=='ad')throw Error();
 const data=k==='departments'?deps:k==='profiles'?(localStorage.empty?{ad:profiles.ad}:profiles):JSON.parse(localStorage.events||'{}');
 return {docs:Object.entries(data).map(([id,d])=>({id,data:()=>({...d,createdAt:{toMillis:()=>d.createdAt}})}))}
}
export async function setDoc([k,id],d){
 const a=JSON.parse(localStorage.events||'{}');
 if(k!=='auditLog'||a[id]||d.actorUid!==(localStorage.uid||'s1')||!d.createdAt||!d.target||!d.action)throw Error();
 a[id]=d;localStorage.events=JSON.stringify(a)
}
export function onSnapshot(q,fn){window.notifyCenter=()=>fn({metadata:{},size:1});fn({metadata:{},size:0})}