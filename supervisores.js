import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {initializeAuth,inMemoryPersistence,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,getAuth} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {getFirestore,doc,collection,getDocFromServer,getDocsFromServer,runTransaction,terminate} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
const by=id=>document.getElementById(id);
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
function key(){
 let v='Tmp!';
 while(v.length<22){const x=crypto.getRandomValues(new Uint8Array(1))[0];if(x<Math.floor(256/alphabet.length)*alphabet.length)v+=alphabet[x%alphabet.length]}
 return v+'9aA'
}
const loginFor=p=>'sup-'+p.staffId.toLowerCase().replace(/[^a-z0-9]/g,'').slice(-8);
const nameKey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const same=(u,p)=>u.staffId===p.staffId||[p.name,...(p.aliases||[])].some(n=>nameKey(n)===nameKey(u.name))||u.email?.toLowerCase()===p.email;
const roster=ds=>SMStaff.flatten(ds).filter(p=>p.active&&p.role==='Supervisor').sort((a,b)=>(a.area+a.name).localeCompare(b.area+b.name,'es'));
const read=async(db,k)=>(await getDocsFromServer(collection(db,k))).docs.map(d=>({...d.data(),id:d.id}));
const profileOK=(u,p)=>u?.active===true&&u.role==='supervisor'&&u.staffRole==='Supervisor'&&u.staffId===p.staffId&&u.departmentId===p.departmentId&&u.unit===p.area&&u.name===p.name&&u.email===p.email&&!u.permissions?.users&&!u.permissions?.view_all&&u.restrictUnits&&u.allowedUnitIds?.length===1&&u.allowedUnitIds[0]===p.departmentId;
async function cards(rows){
 const {PDFDocument,StandardFonts,rgb}=PDFLib;
 const file=await PDFDocument.create(),bold=await file.embedFont(StandardFonts.HelveticaBold),normal=await file.embedFont(StandardFonts.Helvetica),mono=await file.embedFont(StandardFonts.CourierBold);
 let page;
 rows.forEach((p,i)=>{
  if(i%3===0)page=file.addPage([612,792]);
  const y=770-252*(i%3);
  function line(str,dy,size,font=normal){
   const text=String(str).replace(/[^\x20-\xff]/g,' ');
   page.drawText(text,{x:42,y:y-dy,font,size:Math.min(size,525*size/Math.max(1,font.widthOfTextAtSize(text,size))),color:rgb(.05,.19,.29)})
  }
  page.drawRectangle({x:26,y:y-235,width:560,height:232,borderWidth:1,borderColor:rgb(.19,.42,.46)});
  line('CENTINELA   /   SIERRA MADRE     -     ACCESO PERSONAL     '+(i+1)+' / '+rows.length,24,12,bold);
  line(p.name,53,19,bold);line('Supervisor   /   '+p.area,77,15);
  line('Portal    https://vicozero.github.io/',103,15);
  line('Usuario         '+p.login,134,19,mono);line('Clave temporal  '+p.password,161,19,mono);
  line('Cambia la clave al ingresar. Usa 12 caracteres o más.',193,14,bold);
  line('Entrega individual y confidencial. Destruye esta ficha después del cambio.',216,12)
 });
 return URL.createObjectURL(new Blob([await file.save()],{type:'application/pdf'}))
}
export function mount(app,cloud,perms){
 const {me,db}=cloud;
 if(me.role!=='admin'||!by('addUser')||by('batchAccess'))return;
 const root=document.createElement('section');root.className='panel';root.id='batchAccess';
 root.innerHTML='<h3>Accesos de supervisores</h3><p>Solo para personal activo con puesto Supervisor. Se omiten las cuentas existentes. Las claves se generan en este dispositivo y solo se conservan en el PDF que descargues.</p><button id="prepareBatch" class="secondary">Revisar altas del directorio</button> <a id="cardsBatch" class="primary" hidden>Descargar fichas privadas</a> <button class="primary" id="runBatch" hidden>Crear y verificar primera cuenta</button><p role="status" style="font-size:18px;line-height:1.6" id="batchNote"></p>';
 by('addUser').parentElement.after(root);
 const prepare=by('prepareBatch'),download=by('cardsBatch'),run=by('runBatch'),note=by('batchNote');
 let rows=[],pos=0,ready=false,working=false;
 const guard=()=>{if(getAuth(app).currentUser?.uid!==me.id)throw Error('Sesión de administración cambiada.')};
 const lock=e=>{if(ready&&pos<rows.length){e.preventDefault();e.returnValue=''}};
 window.addEventListener('beforeunload',lock);
 prepare.onclick=async()=>{
  prepare.disabled=true;note.textContent='Consultando directorio y cuentas…';
  try{
   guard();
   const [deps,users]=await Promise.all([read(db,'departments'),read(db,'profiles')]);
   const people=roster(deps).map(p=>({...p,login:loginFor(p),email:loginFor(p)+'@centinela.invalid'}));
   if(people.some(p=>!p.name||!p.departmentId||!/^sup-[a-z0-9]{6,8}$/.test(p.login))||['login','staffId','name'].some(k=>new Set(people.map(p=>nameKey(p[k]))).size!==people.length))throw Error('Revisa identificadores o nombres repetidos antes de crear accesos.');
   rows=people.filter(p=>!users.some(u=>same(u,p))).map(p=>({...p,password:key()}));
   note.textContent=people.length+' supervisores activos · '+rows.length+' altas nuevas · '+(people.length-rows.length)+' coincidencias omitidas · '+new Set(rows.map(p=>p.departmentId)).size+' departamentos. Guarda el PDF en un lugar privado antes de iniciar. Solo entrega las fichas de cuentas verificadas.';
   if(!rows.length){prepare.disabled=false;return}
   download.href=await cards(rows);download.download='Centinela-Supervisores-'+rows.length+'-'+new Date().toISOString().slice(0,10)+'.pdf';download.hidden=false;
   download.onclick=()=>{ready=true;run.hidden=false}
  }catch(e){note.textContent='No se prepararon altas. '+(e.code||e.message);prepare.disabled=false}
 };
 async function issue(p){
  guard();
  const existing=(await read(db,'profiles')).filter(u=>same(u,p));
  if(existing.length&&!(existing.length===1&&existing[0].id===p.uid&&profileOK(existing[0],p)))throw Error('Coincidencia detectada. Se detuvo para evitar duplicados.');
  const depRef=doc(db,'departments',p.departmentId);
  function current(d){
   if(!d.exists()||!roster([{...d.data(),id:d.id}]).some(x=>x.staffId===p.staffId&&x.name===p.name&&x.area===p.area))throw Error('El directorio cambió. Revisa el alta.');
  }
  current(await getDocFromServer(depRef));
  const second=initializeApp(app.options,'supervisor-'+crypto.randomUUID()),auth=initializeAuth(second,{persistence:inMemoryPersistence});
  let client;
  try{
   if(!p.uid){
    guard();
    const a=await createUserWithEmailAndPassword(auth,p.email,p.password);
    p.uid=a.user.uid;await signOut(auth)
   }
   const ref=doc(db,'profiles',p.uid);
   if(!existing.length){
    const now=new Date().toISOString();
    const profile={id:p.uid,name:p.name,email:p.email,unit:p.area,department:p.area,departmentId:p.departmentId,staffId:p.staffId,staffRole:'Supervisor',role:'supervisor',active:true,permissions:{...perms,users:false,view_all:false,assign:false,departments:false,manage_team:false},restrictUnits:true,allowedUnits:[p.area],allowedUnitIds:[p.departmentId],revision:1,isOwner:false,created:now,updated:now};
    await runTransaction(db,async tx=>{
     guard();current(await tx.get(depRef));
     const prior=await tx.get(ref);
     if(prior.exists())throw Error('Perfil existente. Alta detenida.');
     tx.set(ref,profile)
    })
   }
   const login=await signInWithEmailAndPassword(auth,p.email,p.password);
   if(login.user.uid!==p.uid)throw Error('Identidad distinta.');
   client=getFirestore(second);
   const own=await getDocFromServer(doc(client,'profiles',p.uid));
   if(!profileOK(own.data(),p))throw Error('Revisa la vinculación del perfil.');
   if(pos===0){
    await getDocFromServer(doc(client,'security','authority'));
    await read(client,'profiles');await read(client,'departments');
    let blocked=false;
    try{await getDocFromServer(doc(client,'auditLog','check-admin-only'))}catch(e){if(e.code==='permission-denied')blocked=true;else throw e}
    if(!blocked)throw Error('No se ha confirmado la restricción de la bitácora.');
   }
  }finally{
   if(client)await terminate(client).catch(()=>{});
   await signOut(auth).catch(()=>{});await deleteApp(second)
  }
 }
 run.onclick=async()=>{
  if(!ready||working)return;
  working=true;run.disabled=true;
  const limit=pos===0?1:rows.length;
  try{
   while(pos<limit){
    const p=rows[pos];
    note.textContent='Verificadas '+pos+' de '+rows.length+'. Procesando ficha '+(pos+1)+'…';
    await issue(p);pos++;
   }
   note.textContent=pos+' de '+rows.length+' verificadas. Acceso, perfil y departamento confirmados. Bitácora administrativa restringida.';
   if(pos===rows.length){
    const users=await read(db,'profiles');
    const verified=rows.filter(p=>users.filter(u=>u.id===p.uid&&profileOK(u,p)).length===1).length;
    note.textContent+=' Relectura central · '+verified+' perfiles coincidentes. Departamentos · '+new Set(rows.map(p=>p.departmentId)).size+'.';
    run.hidden=true;download.hidden=true;URL.revokeObjectURL(download.href);download.removeAttribute('href');rows.forEach(p=>delete p.password);ready=false
   }else run.textContent='Crear y verificar las '+(rows.length-pos)+' cuentas restantes'
  }catch(e){
   note.textContent='Verificadas '+pos+' de '+rows.length+'. Detenido en ficha '+(pos+1)+' · '+(e.code||e.message)+'. Conserva esta pestaña y el PDF.';
   run.textContent='Reanudar verificación'
  }finally{working=false;run.disabled=false}
 };
}