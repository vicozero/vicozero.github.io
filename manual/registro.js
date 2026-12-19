// Registro de eventos del curso en la bitácora privada del portal.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {getFirestore,doc,collection,getDoc,getDocsFromServer,onSnapshot,query,where,serverTimestamp,setDoc} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
const config={apiKey:'AIzaSyAukoVwasMxI2-uRHd7u13ycxb53h2wbeY',authDomain:'sierra-madre-seguridad.firebaseapp.com',projectId:'sierra-madre-seguridad',storageBucket:'sierra-madre-seguridad.firebasestorage.app',messagingSenderId:'260475494499',appId:'1:260475494499:web:b3ef3d6a9ca392842cd856'};
const app=initializeApp(config),auth=getAuth(app),db=getFirestore(app),action='curso.supervision.17.v1';
export async function session(){
 await auth.authStateReady();
 const uid=auth.currentUser?.uid;
 if(!uid||localStorage.getItem('sm-local-session'))return null;
 const p=(await getDoc(doc(db,'profiles',uid))).data();
 if(!p?.active)return null;
 const owner=(await getDoc(doc(db,'security','authority'))).data()?.administratorUid;
 return {uid,name:p.name,admin:uid===owner||p.role==='admin',owner,role:p.role}
}
export function watch(uid){onAuthStateChanged(auth,u=>{if(u?.uid!==uid){document.body.replaceChildren();location.reload()}})}
export async function record(uid,id,data){
 if(!uid||auth.currentUser?.uid!==uid)throw Error('Cambio de sesión');
 await setDoc(doc(db,'auditLog','curso17-'+id),{...data,action,target:id,actorUid:uid,createdAt:serverTimestamp()})
}
export async function read(){
 const rows=async q=>(await getDocsFromServer(q)).docs.map(d=>({...d.data(),id:d.id}));
 const [profiles,deps,events]=await Promise.all([rows(collection(db,'profiles')),rows(collection(db,'departments')),rows(query(collection(db,'auditLog'),where('action','==',action)))]);
 return {profiles,deps,events}
}
export function updates(refresh,fail){
 let ready=false;
 return onSnapshot(query(collection(db,'auditLog'),where('action','==',action)),snap=>{
  if(snap.metadata.fromCache)return;
  if(ready||snap.size)refresh();
  ready=true
 },fail)
}