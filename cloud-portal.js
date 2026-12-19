import {getFirestore,collection,doc,getDoc,getDocs,query,where,or,runTransaction,setDoc,serverTimestamp,updateDoc,writeBatch} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {and} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {getAuth,createUserWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
export async function connectPortal(app,user,perms,database=null){
 const db=database||getFirestore(app),authority=await getDoc(doc(db,'security','authority')),profile=await getDoc(doc(db,'profiles',user.uid));
 if(!profile.exists()||profile.data().active!==true)throw Error('Tu cuenta no está autorizada. Contacta al administrador.');
 const principalUid=authority.exists()?authority.data().administratorUid:null;
 const isPrincipal=!!principalUid&&principalUid===user.uid;
 const isAdmin=isPrincipal||profile.data().role==='admin';
 const me={...profile.data(),id:user.uid,role:isAdmin?'admin':profile.data().role,isOwner:isPrincipal,isPrincipal,departmentId:''};
 if(!isAdmin&&profile.data().role==='admin')throw Error('Tu perfil requiere revisión. Contacta al encargado de la administración.');
 me.permissions={...Object.fromEntries(Object.keys(perms[me.role]||perms.member||{}).map(key=>[key,false])),...(me.permissions||{})};
 if(isAdmin)me.permissions={...perms.admin};
 const allProfiles=await getDocs(collection(db,'profiles'));
 const directory=allProfiles.docs.map(d=>({...d.data(),id:d.id})).filter(u=>u.active);
 // Catálogo remoto opcional: si aún no existe, se usa el catálogo embebido sin romper nada.
 const departmentDocs=await getDocs(collection(db,'departments'));
 const departments=departmentDocs.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es'));
 if(departments.length&&globalThis.SMDepartments?.setCatalog)globalThis.SMDepartments.setCatalog(departments);
 const clean=x=>JSON.parse(JSON.stringify(x));
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
 // FASE 2: resolución aditiva de departamentos. Nunca sustituye department/unit/area/unidad.
 const departmentCatalog=()=>Array.isArray(globalThis.SM_DEPARTMENTS)&&globalThis.SM_DEPARTMENTS.length?globalThis.SM_DEPARTMENTS:(globalThis.SAFETY?.departments||globalThis.SMDepartments?.defaults||[]);
 const departmentId=value=>{const key=normalize(value);if(!key)return '';return departmentCatalog().find(d=>d.activo!==false&&(normalize(d.id)===key||normalize(d.name)===key||(d.aliases||[]).some(a=>normalize(a)===key)))?.id||''};
 const departmentOf=record=>record&&typeof record==='object'?(record.departmentId?departmentId(record.departmentId):[record.department,record.unit,record.area,record.unidad].map(departmentId).find(Boolean)||''):'';
 const departmentName=value=>{const key=departmentId(value);return key?(departmentCatalog().find(d=>d.id===key)?.name||key):String(value||'').trim()};
 const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
 const unitAllowed=record=>{
  if(isAdmin||!me.restrictUnits)return true;
  const legacy=Array.isArray(me.allowedUnits)?me.allowedUnits:[],ids=Array.isArray(me.allowedUnitIds)?me.allowedUnitIds:[];
  if(!legacy.length&&!ids.length)return false;
  if(legacy.some(unit=>normalize(unit)&&[record.unit,record.area,record.unidad].some(v=>normalize(unit)===normalize(v))))return true;
  const did=record.departmentId||departmentOf(record);
  return ids.length>0&&ids.includes(did);
 };
 me.departmentId=departmentOf(profile.data());
 const owns=record=>record.ownerAccountId===me.id||record.assignedAccountId===me.id;
 async function currentDirectory(){return (await getDocs(collection(db,'profiles'))).docs.map(d=>({...d.data(),id:d.id})).filter(p=>p.active===true);}
 function resolvePerson(people,record,idField,nameField){
  if(!isAdmin)return null;
  const byId=record[idField]&&people.find(p=>p.id===record[idField]);
  if(byId)return {target:byId,matchedBy:'uid',ambiguous:false,missing:false};
  const wanted=normalize(record[nameField]);
  if(!wanted)return {target:null,matchedBy:'none',ambiguous:false,missing:true};
  const matches=people.filter(p=>normalize(p.name)===wanted);
  if(matches.length===1)return {target:matches[0],matchedBy:'name',ambiguous:false,missing:false};
  if(matches.length>1)return {target:null,matchedBy:'name',ambiguous:true,missing:false,matches:matches.map(p=>({id:p.id,name:p.name,unit:p.unit||''}))};
  return {target:null,matchedBy:'name',ambiguous:false,missing:true};
 }
 const scopedCollections=['reports','actions','plans','findings','criticalControls','incidents','workPermits','contractors','maintenanceHandoffs','recurrenceConfirmations'];
 async function list(col){
   if(!isAdmin&&['reports','actions','plans'].includes(col)&&me.permissions[col==='plans'?'program':col]!==true)throw Error('Sin permiso de consulta para esta colección.');
   let target=collection(db,col);
   const seesAllRecords=isAdmin||!!(me.permissions&&me.permissions.view_all);
   if(col==='notices'){
     if(!isAdmin)target=query(target,or(where('toAccountId','==',me.id),where('fromAccountId','==',me.id)));
   }else if(col==='sessions'){
     if(!isAdmin)target=query(target,where('userId','==',me.id));
   }else if(col==='advanceAlerts'){
     if(!isAdmin)target=query(target,where('toAccountId','==',me.id));
   }else if(col==='inspectionTemplates'){
     // Plantillas de lectura compartida: no tienen propietario ni unidad.
   }else if(!seesAllRecords){
     target=query(target,or(where('ownerAccountId','==',me.id),where('assignedAccountId','==',me.id)));
   }
   let documents;
   if(scopedCollections.includes(col)&&!isAdmin&&me.restrictUnits){
     // Legacy unit aliases remain readable; query constraints enforce the same server rules.
     const found=new Map();
     for(const unit of (Array.isArray(me.allowedUnits)?me.allowedUnits:[]))for(const field of ['unit','area','unidad']){
       const constraints=[where(field,'==',unit)];
       if(!seesAllRecords)constraints.push(or(where('ownerAccountId','==',me.id),where('assignedAccountId','==',me.id)));
       for(const document of (await getDocs(query(collection(db,col),and(...constraints)))).docs)found.set(document.id,document);
     }
           for(const depId of (Array.isArray(me.allowedUnitIds)?me.allowedUnitIds:[])){
        const constraints=[where('departmentId','==',depId)];
        if(!seesAllRecords)constraints.push(or(where('ownerAccountId','==',me.id),where('assignedAccountId','==',me.id)));
        for(const document of (await getDocs(query(collection(db,col),and(...constraints)))).docs)found.set(document.id,document);
      }
      documents=[...found.values()];
   }else documents=(await getDocs(target)).docs;
   const rows=await Promise.all(documents.map(async d=>{
     const row={...d.data(),id:d.id};
     if(row.photoChunkIds?.length){
       let raw='';const missingChunks=[];
       for(const key of row.photoChunkIds){
         const chunk=await getDoc(doc(db,'evidenceChunks',key));
         if(!chunk.exists()){missingChunks.push(key);continue;}
         raw+=chunk.data().payload||'';
       }
       if(raw){
         try{row.photos=JSON.parse(raw);}catch{row._photoRecoveryError='Los datos de evidencia están dañados o incompletos.';}
       }
       if(missingChunks.length){
         row._missingPhotoChunks=missingChunks;
         row._photoRecoveryError=row._photoRecoveryError||('No se pudieron recuperar '+missingChunks.length+' fragmento(s) de evidencia. Se conservaron los fragmentos disponibles.');
       }
     }
     if(col==='notices'&&Array.isArray(row.attachments)&&row.attachments.length){
       const images=await Promise.all(row.attachments.map(async a=>{
         if(!a||!a.id)return null;
         const snap=await getDoc(doc(db,'noticeImages',a.id));
         return snap.exists()?{id:a.id,name:a.name||snap.data().name||'Imagen',type:a.type||snap.data().type||'image/jpeg',dataUrl:snap.data().dataUrl}:null;
       }));
       row.attachments=images.filter(Boolean);
     }
     return row;
   }));
   if(scopedCollections.includes(col)&&!isAdmin&&me.restrictUnits)return rows.filter(unitAllowed);
   return rows;
 }
 const nativeFetch=window.fetch.bind(window);
 const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
 window.fetch=async(input,init={})=>{
   const path=typeof input==='string'?input:input.url;
   if(!path.startsWith('/api/'))return nativeFetch(input,init);
   try{
     const url=new URL(path,location.origin),parts=url.pathname.slice(5).split('/'),[col,id]=parts;
     const method=(init.method||'GET').toUpperCase(),body=init.body?JSON.parse(init.body):{};
     if(col==='me')return response({user:me});
     if(col==='directory')return response((await currentDirectory()).map(u=>({id:u.id,name:u.name,unit:u.unit||'',departmentId:u.departmentId||departmentOf(u)||'',role:u.role})));
     if(col==='ops'){
       // Contrato agregado de OPERACION CRITICA. Las cinco colecciones nuevas
       // se leen con el mismo alcance de unidad que el resto del portal.
       const opsKinds=['criticalControls','incidents','workPermits','contractors','maintenanceHandoffs'];
       if(method==='GET'){
         const data={unavailableCollections:[]};
         for(const name of [...opsKinds,'findings','actions','plans','reports']){
           try{data[name]=await list(name);}catch(_error){data[name]=[];data.unavailableCollections.push(name);}
         }
         try{data.recurrences=await list('recurrenceConfirmations');}catch(_error){data.recurrences=[];data.unavailableCollections.push('recurrences');}
         try{
           const reads=await getDoc(doc(db,'opsAlertReads',me.id));
           const items=reads.exists()&&reads.data().items&&typeof reads.data().items==='object'?reads.data().items:{};
           data.alerts=Object.entries(items).map(([key,value])=>({id:String(value&&value.id||key),dedupeKey:key,read:!value||value.read!==false}));
         }catch(_error){data.alerts=[];data.unavailableCollections.push('alerts');}
         return response(data);
       }
       if(method!=='POST')return response({error:'Metodo no permitido.'},405);
       const target=String(body.collection||'');
       const opsRecord=body.record&&typeof body.record==='object'?body.record:{};
       if(target==='alerts'){
         const key=String(opsRecord.dedupeKey||opsRecord.id||'');
         if(!key)throw Error('La alerta requiere identificador.');
         const reference=doc(db,'opsAlertReads',me.id);
         await runTransaction(db,async tx=>{
           const snap=await tx.get(reference);
           const items=snap.exists()&&snap.data().items&&typeof snap.data().items==='object'?{...snap.data().items}:{};
           items[key]={id:String(opsRecord.id||key),dedupeKey:key,read:opsRecord.read!==false,markedAt:new Date().toISOString(),markedBy:me.id};
           tx.set(reference,{items,updatedAt:serverTimestamp()});
         });
         return response({...opsRecord,id:String(opsRecord.id||key),dedupeKey:key,read:opsRecord.read!==false});
       }
       if(!isAdmin&&!me.permissions.ops_critical)return response({error:'Se requiere permiso explicito de operacion critica.'},403);
       const collectionName=target==='recurrences'?'recurrenceConfirmations':target;
       if(![...opsKinds,'recurrenceConfirmations'].includes(collectionName))throw Error('Coleccion de operacion critica invalida.');
       const recordId=String(opsRecord.id||crypto.randomUUID());
       if(!recordId||recordId.includes('/'))throw Error('Identificador invalido.');
       const reference=doc(db,collectionName,recordId);
       const saved=await runTransaction(db,async tx=>{
         const prior=await tx.get(reference),old=prior.exists()?prior.data():null;
         if(collectionName==='contractors'&&old&&(opsRecord.revision||0)!==(old.revision||0))throw Error('El contratista cambió en otra sesión. Actualiza antes de guardar.');
         if(!isAdmin&&((old&&!owns(old))||!unitAllowed(opsRecord)||(old&&!unitAllowed(old))))throw Error('No tienes acceso a este registro o departamento.');
         const now=serverTimestamp();
         const resolvedDepartment=opsRecord.departmentId?(departmentId(opsRecord.departmentId)||String(opsRecord.departmentId)):departmentOf(opsRecord);
         const next={...opsRecord,id:recordId,ownerAccountId:old&&old.ownerAccountId||me.id,createdBy:old&&old.createdBy||me.id,
           createdAt:old&&old.createdAt||now,updatedAt:now,updatedBy:me.name,revision:(old&&old.revision||0)+1};
         if(resolvedDepartment)next.departmentId=resolvedDepartment;
         for(const key of Object.keys(next))if(next[key]===undefined)delete next[key];
         tx.set(reference,next);
         tx.set(doc(db,'auditTrail',crypto.randomUUID()),{actorUid:me.id,actorName:me.name,event:collectionName+'.'+(old?'update':'create'),targetCollection:collectionName,targetId:recordId,before:old?JSON.stringify(old).slice(0,50000):'',after:JSON.stringify(opsRecord).slice(0,50000),createdAt:serverTimestamp()});
         return next;
       });
       return response(saved);
     }
     if(col==='users'){
       if(!isAdmin)return response({error:'Permiso administrativo requerido.'},403);
       if(method==='GET')return response((await getDocs(collection(db,'profiles'))).docs.map(d=>({...d.data(),id:d.id,isOwner:d.id===principalUid})));
       if(method==='DELETE'){
         if(id===principalUid)throw Error('No puedes desactivar la cuenta del encargado principal. Transfiere la administración primero.');
         if(id===me.id)throw Error('No puedes desactivar tu propia cuenta administrativa.');
         await updateDoc(doc(db,'profiles',id),{active:false});return response({ok:true});
       }
       if(!['POST','PUT'].includes(method))return response({error:'Método no permitido.'},405);
       const profiles=(await getDocs(collection(db,'profiles'))).docs;
       const email=String(body.email||'').trim().toLowerCase();
       const existing=body.id?profiles.find(d=>d.id===body.id):profiles.find(d=>d.data().email?.toLowerCase()===email);
       if(body.id&&!existing)throw Error('Usuario no encontrado. Recarga la lista.');
       if(body.staffId&&profiles.some(d=>d.id!==existing?.id&&d.data().staffId===body.staffId))throw Error('Esta persona ya está vinculada a una cuenta.');
       if(!email||!String(body.name||'').trim())throw Error('Completa el nombre y el correo.');
       if(profiles.some(d=>d.id!==existing?.id&&d.data().email?.toLowerCase()===email))throw Error('Ese correo ya está asignado.');
       if(existing&&existing.data().email?.toLowerCase()!==email)throw Error('El correo de acceso debe cambiarse mediante Firebase Authentication antes de actualizar el perfil.');
       let uid=existing?.id;
       if(existing&&body.password)throw Error('Para cambiar una contraseña existente, usa Recuperar contraseña en el acceso. Los permisos se guardan dejando este campo vacío.');
       if(body.role==='admin'&&!isPrincipal)throw Error('Solo el encargado principal puede asignar el rol de administrador.');
       if(!uid){
         if(!body.password||body.password.length<8)throw Error('La contraseña inicial requiere al menos 8 caracteres.');
         const secondary=initializeApp(app.options,'create-user-'+crypto.randomUUID());
         try{const account=await createUserWithEmailAndPassword(getAuth(secondary),body.email,body.password);uid=account.user.uid;await signOut(getAuth(secondary));}finally{await deleteApp(secondary);}
       }
       const {password,...fields}=body;
        if(fields.allowedUnitIds!==undefined){
          if(!Array.isArray(fields.allowedUnitIds))throw Error('Los departamentos permitidos deben ser una lista.');
          fields.allowedUnitIds=[...new Set(fields.allowedUnitIds.filter(x=>typeof x==='string'&&x).map(x=>departmentId(x)||x))].slice(0,100);
        }
       const saved=await runTransaction(db,async tx=>{
         const ref=doc(db,'profiles',uid),snap=await tx.get(ref),prior=snap.exists()?snap.data():null;
         if((body.revision||0)!==(prior?.revision||0))throw Error('CONFLICT');
         if(uid===principalUid&&(fields.active===false||fields.role!=='admin'))throw Error('Transfiere la administración antes de cambiar el rol o desactivar la cuenta del encargado principal.');
         const record=clean({...prior,...fields,email,id:uid,isOwner:uid===principalUid,revision:(prior?.revision||0)+1,created:prior?.created||new Date().toISOString(),updated:new Date().toISOString()});
         tx.set(ref,record);return record;
       });
       return response(saved);
     }
     // Directorio operativo independiente de cuentas y programas mensuales.
     // Importación aditiva del programa. Una transacción impide escrituras parciales.
     if(col==='monthly-plans'&&method==='PUT'){
       if(!isAdmin)return response({error:'Se requiere administración.'},403);
       const {period,rows}=body;
       if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!Array.isArray(rows)||!rows.length||rows.length>200)throw Error('Selecciona un mes y un máximo de 200 filas.');
       const dirs=(await getDocs(collection(db,'departments'))).docs;
       const existing=(await getDocs(query(collection(db,'plans'),where('period','==',period)))).docs.map(d=>d.data());
       const profiles=await currentDirectory();
       const result=await runTransaction(db,async tx=>{
         const departments=(await Promise.all(dirs.map(d=>tx.get(d.ref)))).filter(d=>d.exists()).map(d=>({...d.data(),id:d.id}));
         const roster=globalThis.SMStaff.flatten(departments).filter(p=>p.active);
         const seen=new Set(),prepared=[];
         for(const row of rows){
           const matches=roster.filter(p=>p.staffId===row.staffId&&p.name===row.person&&p.departmentId===row.departmentId&&p.kpi===row.kpi);
           if(matches.length!==1||seen.has(row.staffId))throw Error('El directorio cambió o hay personas repetidas. Actualiza la vista previa.');
           seen.add(row.staffId);
           const p=matches[0],targets={};
           for(const k of ['inspection','leadership','pst','unsafe','talk','epp']){
             const value=row.targets?.[k];
             if(!Number.isInteger(value)||value<0||value>500||(p.kpi==='1'&&['talk','epp'].includes(k)&&value))throw Error('Meta inválida para '+p.name);
             targets[k]=value;
           }
           if(!Object.values(targets).some(Boolean)||!Number.isInteger(row.workTalks)||row.workTalks<0||row.workTalks>500)throw Error('Verifica las cantidades de '+p.name);
           const previous=existing.filter(v=>v.staffId===p.staffId||[p.name,...(p.aliases||[])].some(n=>normalize(n)===normalize(v.person)));
           if(previous.length){
             if(previous.length!==1||String(previous[0].kpi)!==p.kpi||previous[0].departmentId!==p.departmentId||Object.keys(targets).some(k=>Number(previous[0].targets?.[k]||0)!==targets[k])||(previous[0].workTalks||0)!==row.workTalks)throw Error('Ya existe un programa diferente para '+p.name+'. Revísalo antes de cargar.');
             continue;
           }
           const id='plan-'+period+'-'+p.staffId,ref=doc(db,'plans',id);
           const linked=profiles.filter(u=>u.staffId===p.staffId);
           const record={id,period,person:p.name,staffId:p.staffId,staffRole:p.role,unit:'La Guitarra',department:p.area,departmentId:p.departmentId,kpi:p.kpi,targets,workTalks:row.workTalks,source:'programa-mensual',ownerAccountId:me.id,revision:1,updated:new Date().toISOString(),updatedBy:me.name};
           if(linked.length===1)record.assignedAccountId=linked[0].id;
           prepared.push({ref,record});
         }
         const prior=await Promise.all(prepared.map(p=>tx.get(p.ref)));
         if(prior.some(d=>d.exists()))throw Error('Hay una carga simultánea. Vuelve a consultar el mes.');
         prepared.forEach(({ref,record})=>tx.set(ref,record));
         return {created:prepared.length,unchanged:rows.length-prepared.length};
       });
       return response(result);
     }
     if(col==='department-staff' && method==='POST'){
       if(!isAdmin)return response({error:'Se requiere administración.'},403);
       const rows=body.rows;
       if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error('Admite entre 1 y 500 filas.');
       const key=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
       const refs=(await getDocs(collection(db,'departments'))).docs.map(d=>d.ref);
       const added=await runTransaction(db,async tx=>{
         const docs=await Promise.all(refs.map(ref=>tx.get(ref)));
         const areas=new Map(),seen=new Map(),changed=new Set();
         for(const snap of docs){
           if(!snap.exists())throw Error('Actualiza el catálogo.');
           const d=snap.data(), staff=d.notes?.staff||[];
           areas.set(snap.id,{d,ref:snap.ref,staff});
           for(const p of staff){seen.set(key(p.name),[snap.id,p.role]);for(const n of p.aliases||[])seen.set(key(n),[snap.id,"alias"])}
         }
         let count=0;
         for(const {id:area,name,role} of rows){
           const a=areas.get(area);
           if(!a||a.d.activo===false||typeof name!=='string'||!key(name)||name.length>200||!['Supervisor','Jefe','Superintendente'].includes(role))throw Error('Revisa el departamento, nombre y puesto de cada fila.');
           if(body.edit){
             const before=body.edit,src=areas.get(before.departmentId);
             if(rows.length!==1||!src||typeof before.name!=='string'||typeof area!=='string'||typeof body.active!=='boolean')throw Error('Ficha de personal inválida.');
             const index=src.staff.findIndex(p=>p.name===before.name&&p.role===before.role&&(p.version||0)===before.version);
             if(index<0)throw Error('La ficha cambió. Recarga el directorio antes de editar.');
             const original=src.staff[index];
             if(key(original.name)!==key(name)&&seen.has(key(name))&&!(original.aliases||[]).some(n=>key(n)===key(name)))throw Error('El nombre ya existe en el directorio.');
             const trainingKey=original.trainingKey||'dir:'+before.departmentId+':'+key(original.name);
             const aliases=[...new Set([...(original.aliases||[]),original.name])].filter(n=>key(n)!==key(name));
             src.staff.splice(index,1);
             const saved={...original,name:name.trim(),role,active:body.active,trainingKey,aliases,version:before.version+1,
               staffId:original.staffId||globalThis.SMStaff.idFor(original,before.departmentId)};
             if(src===a)a.staff.splice(index,0,saved);else a.staff.push(saved);
             changed.add(src);changed.add(a);count++;continue;
           }
           const prior=seen.get(key(name));
           if(prior){
             if(prior[0]!==area||prior[1]!==role)throw Error('Ya existe con otra asignación: '+name);
             continue;
           }
           seen.set(key(name),[area,role]);
           a.staff.push({name:name.trim(),role,staffId:crypto.randomUUID(),active:true,version:1});
           changed.add(a);count++;
         }
         for(const {ref,d,staff} of changed){
           const notes=d.notes??{};
           tx.update(ref,{notes:{...(typeof notes==='object'&&!Array.isArray(notes)?notes:{text:notes}),staff},updatedAt:new Date().toISOString(),updatedBy:me.id});
         }
         return count;
       });
       return response({added});
     }
     if(col==='departments'){
        if(method==='GET')return response((await getDocs(collection(db,'departments'))).docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'es')));
        if(!isAdmin)return response({error:'Permiso administrativo requerido.'},403);
        if(!['POST','PUT'].includes(method))return response({error:'Método no permitido.'},405);
        const rawId=String(body.id||''),slug=departmentId(rawId)||normalize(rawId).replace(/\s+/g,'-');
        const idKey=normalize(slug).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
        if(!idKey||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(idKey))throw Error('El identificador debe usar minúsculas, números y guiones.');
        if(id&&id!==idKey)throw Error('El identificador del catálogo no coincide.');
        if(!String(body.name||'').trim())throw Error('Completa el nombre del departamento.');
        if(String(body.name).length>200)throw Error('El nombre es demasiado largo.');
        const ref=doc(db,'departments',idKey),prior=await getDoc(ref),old=prior.exists()?prior.data():null;
        if(method==='POST'&&old)throw Error('Ya existe un departamento con ese identificador.');
        if(method==='PUT'&&!old)throw Error('Departamento no encontrado. Recarga la lista.');
        const aliases=Array.isArray(body.aliases)?[...new Set(body.aliases.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()))].slice(0,100):[];
        if(globalThis.SMDepartments?.duplicateAliases){
          const others=(await getDocs(collection(db,'departments'))).docs.map(d=>({...d.data(),id:d.id})).filter(d=>d.id!==idKey);
          const duplicate=globalThis.SMDepartments.duplicateAliases([...others,{id:idKey,name:String(body.name).trim(),aliases}]);
          if(duplicate.length)throw Error('Alias duplicado: '+duplicate[0].alias+'. Ajusta los alias antes de guardar.');
        }
        const now=new Date().toISOString(),activo=body.activo===false||body.activo==='false'?false:true;
        const record=clean({id:idKey,name:String(body.name).trim(),aliases,activo,validFrom:String(body.validFrom||''),validTo:String(body.validTo||''),createdAt:old?.createdAt||now,createdBy:old?.createdBy||me.id,updatedAt:now,updatedBy:me.id});
        await setDoc(ref,record,{merge:true});
        const catalog=(await getDocs(collection(db,'departments'))).docs.map(d=>({...d.data(),id:d.id}));
        if(catalog.length&&globalThis.SMDepartments?.setCatalog)globalThis.SMDepartments.setCatalog(catalog);
        return response(record);
      }
      if(col==='notices'&&id&&parts[2]==='read'){
       await setDoc(doc(db,'noticeReads',me.id,'items',id),{at:serverTimestamp()});return response({ok:true});
     }
     if(col==='notices'){
       if(method==='GET'){
         const notices=await list(col);
         const result=await Promise.all(notices.map(async n=>({...n,incoming:n.toAccountId===me.id,read:(await getDoc(doc(db,'noticeReads',n.toAccountId,'items',n.id))).exists()})));
         return response(result.sort((a,b)=>String(b.created||'').localeCompare(String(a.created||''))));
       }
       if(method==='DELETE')return response({error:'Los avisos conservan su historial y no se eliminan de la nube.'},405);
       if(method!=='POST')return response({error:'Método no permitido.'},405);
       if(!me.permissions.send_notices&&!isAdmin)return response({error:'No tienes permiso para enviar avisos.'},403);
       const targets=[...new Set(Array.isArray(body.toAccountIds)?body.toAccountIds:[])];
       if(body.type==='Entrega de turno'&&(targets.length!==1||targets[0]===me.id))throw Error('La entrega requiere un único receptor activo distinto de quien envía.');
       const recipients=await currentDirectory();
       if(!targets.length||targets.length>300||targets.some(id=>!recipients.some(p=>p.id===id)))throw Error('Selecciona destinatarios activos válidos.');
       if(typeof body.text!=='string'||!body.text.trim()||body.text.length>5000)throw Error('Escribe un aviso de hasta 5000 caracteres.');
       if(body.type==='Observación'&&!isAdmin)throw Error('Las observaciones requieren permiso administrativo.');
       const batch=writeBatch(db);
       const attachmentRefs=[];
       for(const a of (Array.isArray(body.attachments)?body.attachments:[]).slice(0,10)){
         if(!a||!a.dataUrl)continue;
         if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$/.test(a.dataUrl))throw Error('Adjunta una imagen JPEG, PNG o WebP válida.');
         if(String(a.dataUrl).length>900000)throw Error('Una imagen es demasiado grande para la nube. Adjúntala de nuevo para reducirla.');
         const imageRef=doc(collection(db,'noticeImages'));
         batch.set(imageRef,clean({name:String(a.name||'imagen').slice(0,120),type:String(a.type||'image/jpeg').slice(0,40),dataUrl:String(a.dataUrl),fromAccountId:me.id,toAccountIds:targets,created:new Date().toISOString()}));
         attachmentRefs.push({id:imageRef.id,name:String(a.name||'imagen').slice(0,120),type:String(a.type||'image/jpeg').slice(0,40)});
       }
       for(const target of targets){
         const recipient=recipients.find(u=>u.id===target);
         const ref=doc(collection(db,'notices'));
         batch.set(ref,clean({id:ref.id,type:body.type||'Mensaje',severity:body.severity||'normal',text:body.text.trim(),fromAccountId:me.id,fromName:me.name,toAccountId:target,toName:recipient.name,created:new Date().toISOString(),referenceId:body.referenceId,referenceCollection:body.referenceCollection,referenceLabel:body.referenceLabel,legacyId:body.legacyId||null,attachments:attachmentRefs}));
       }
       await batch.commit();
       return response({count:targets.length});
     }
           // FASES 3-8: colecciones aditivas con auditoría inmutable.
      if(col==='auditTrail'){
       if(!isAdmin)return response({error:'El historial de auditoría es de solo lectura y administrativo.'},403);
       if(method!=='GET')return response({error:'Método no permitido.'},405);
       const rows=(await getDocs(collection(db,'auditTrail'))).docs.map(d=>({...d.data(),id:d.id}));
       rows.sort((a,b)=>String(b.createdAt?.toMillis?.()||b.createdAt||'').localeCompare(String(a.createdAt?.toMillis?.()||a.createdAt||'')));
       return response(id?rows.find(row=>row.id===id)||null:rows);
     }
     const advancedKinds=['findings','inspectionTemplates','advanceAlerts'];
      if(advancedKinds.includes(col)){
        if(method==='GET'){const rows=await list(col);return response(id?rows.find(row=>row.id===id)||null:rows);}
        if(!['PUT','POST'].includes(method))return response({error:'Método no permitido.'},405);
        if(!isAdmin&&!(me.permissions.edit_reports||me.permissions.edit_actions||me.permissions.send_notices))throw Error('Sin permiso para esta colección.');
        // Los hallazgos usan un ID determinista derivado de su clave de deduplicación.
        // Así un reintento apunta al mismo documento sin leer toda la colección:
        // una lectura de lista dentro de la transacción es denegada por las reglas
        // para operadores sin view_all (el client no puede filtrar una consulta
        // para convencer a Firestore Rules).
        const dedupeKeyFor=value=>String(value||[body.sourceReportId||'',body.checkIndex??'',String(body.findingType||'').trim().toLowerCase()].join('|'));
        const stableHash=value=>{let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(36);};
        let recordId=id||body.id||crypto.randomUUID();
        if(col==='findings'&&!id&&!body.id)recordId='fd-'+stableHash(dedupeKeyFor(body.dedupeKey));
        if(typeof recordId!=='string'||!recordId||recordId.includes('/'))throw Error('Identificador inválido.');
        const reference=doc(db,col,recordId);
        const saved=await runTransaction(db,async tx=>{
          const prior=await tx.get(reference),old=prior.exists()?prior.data():null;
          const record=clean({...body,id:recordId,ownerAccountId:old?.ownerAccountId||me.id,revision:(old?.revision||0)+1,updated:new Date().toISOString(),updatedBy:me.name});
          if(col==='advanceAlerts'){
            if(old?.createdAt)record.createdAt=old.createdAt;
            else{delete record.createdAt;record.createdAt=serverTimestamp();}
          }
          tx.set(reference,record);
          tx.set(doc(db,'auditTrail',crypto.randomUUID()),{actorUid:me.id,actorName:me.name,event:col+'.'+(old?'update':'create'),targetCollection:col,targetId:recordId,before:old?JSON.stringify(old).slice(0,50000):'',after:JSON.stringify(record).slice(0,50000),createdAt:serverTimestamp()});
          return record;
        });
        return response(saved);
      }
if(['reports','actions','plans'].includes(col)){
       if(method==='GET'){const rows=await list(col);return response(id?rows.find(row=>row.id===id)||null:rows);}
              if(method==='DELETE'&&id){
         return response({error:'Los registros y su historial se conservan en la nube; no se eliminan.'},405);
       }
       if(!['PUT','POST'].includes(method))return response({error:'Método no permitido.'},405);
       
       if(!isAdmin&&!unitAllowed(body))throw Error('No tienes permiso para este departamento/unidad/área.');
       if(!isAdmin&&col==='reports'&&!me.permissions.edit_reports)throw Error('No tienes permiso para editar formatos.');
       if(!isAdmin&&col==='actions'&&!me.permissions.edit_actions)throw Error('No tienes permiso para editar acciones.');
       if(!isAdmin&&col==='plans')throw Error('El programa mensual solo lo administra la cuenta principal.');
       if(col==='reports'&&['veo','incident','training'].includes(body.type)){
         if(!['Borrador','Finalizado'].includes(body.status))throw Error('Estado de formato inválido.');
         if(body.status==='Finalizado'){
           if(!globalThis.SAFETY?.validateOperationalReport)throw Error('Recarga la página para validar el formato.');
           const error=globalThis.SAFETY.validateOperationalReport(body);if(error)throw Error(error);
         }
       }
       const recordId=id||body.id;
       if(typeof recordId!=='string'||!recordId||recordId.includes('/'))throw Error('El registro requiere un identificador válido.');
       const reference=doc(db,col,recordId);
       const photoChunkIds=[];
       if(body.photos?.length){
         const raw=JSON.stringify(body.photos),version=crypto.randomUUID();
         for(let offset=0;offset<raw.length;offset+=120000){
           const key=recordId+'-'+version+'-'+photoChunkIds.length;
           await setDoc(doc(db,'evidenceChunks',key),{ownerAccountId:me.id,recordCollection:col,recordId,payload:raw.slice(offset,offset+120000)});photoChunkIds.push(key);
         }
       }
       const people=isAdmin?await currentDirectory():[];
       const saved=await runTransaction(db,async tx=>{
         const prior=await tx.get(reference),old=prior.exists()?prior.data():null;
         if(!isAdmin&&old&&(!owns(old)||!unitAllowed(old)))throw Error('No tienes acceso a este registro.');
         if((body.revision||0)!==(old?.revision||0)){
           // Una confirmación perdida no debe duplicar la revisión ni sobrescribir cambios ajenos.
           if(col==='reports'&&body.clientWriteId&&old?.clientWriteId===body.clientWriteId&&
              old.revision===(body.revision||0)+1&&old.status===body.status&&old.updatedBy===me.name)return old;
           throw Error('CONFLICT');
         }
         let record={...body,id:recordId,ownerAccountId:(isAdmin&&body.ownerAccountId)||old?.ownerAccountId||me.id,revision:(old?.revision||0)+1,updated:new Date().toISOString(),updatedBy:me.name};
          const resolvedDepartment=record.departmentId?(departmentId(record.departmentId)||String(record.departmentId)):departmentOf(record);
          if(resolvedDepartment)record.departmentId=resolvedDepartment;
         if(!isAdmin){
           if(old?.assignedAccountId)record.assignedAccountId=old.assignedAccountId;else if(col!=='reports')record.assignedAccountId=me.id;else delete record.assignedAccountId;
           if(col==='reports'&&!old){
             const linked=globalThis.SMStaff?.account(me);
             record.supervisor=linked?.name||me.name;
           }
           if(col==='actions'&&old){
             if(old.status==='Cerrado')throw Error('La acción cerrada requiere revisión administrativa.');
             for(const key of ['description','owner','unit','requester','source','start','due','priority'])record[key]=old[key];
           }
         }else if(col!=='reports'){
           const linked=record.staffId&&people.filter(p=>p.staffId===record.staffId);
           const resolved=linked?.length===1?{target:linked[0]}:linked?.length>1?{ambiguous:true}:resolvePerson(people,record,'assignedAccountId',col==='plans'?'person':'owner');
           if(resolved?.target){record.assignedAccountId=resolved.target.id;if(!record.staffId)record[col==='plans'?'person':'owner']=resolved.target.name;}
           else if(resolved?.ambiguous){
             // No reasignar automáticamente cuando la identidad es ambigua; conservar UID/nombre existentes.
             record._identityWarning='Responsable ambiguo: existen varias cuentas con el mismo nombre. Revisa y asigna por UID.';
           }
         }
         if(col==='actions'){
           if(!['Pendiente','Por verificar','Cerrado'].includes(record.status)||!Number.isInteger(record.progress)||record.progress<0||record.progress>100)throw Error('Estado o avance de acción inválido.');
           if(!validDate(record.start)||!validDate(record.due)||record.start>record.due)throw Error('Revisa las fechas de inicio y compromiso.');
           if(record.status!=='Pendiente'&&record.progress!==100)throw Error('Completa el 100% antes de solicitar verificación.');
           if(record.status==='Cerrado'&&(!validDate(record.verifiedDate)||record.verifiedDate<record.start))throw Error('El cierre requiere una fecha de verificación válida.');
           record.history=[...(old?.history||[]),{at:record.updated,by:me.name,status:record.status,progress:record.progress,comment:body.newComment||'Actualización de seguimiento.'}];delete record.newComment;
           if(record.status==='Cerrado'){if(!isAdmin)throw Error('El cierre requiere verificación administrativa.');record.verifier=me.name;}
           else{record.verifier='';record.verifiedDate='';}
         }
         const safe=clean({...record,photos:body.photos===undefined?(old?.photos||[]):[],photoChunkIds:body.photos===undefined?(old?.photoChunkIds||[]):photoChunkIds});
         if(new TextEncoder().encode(JSON.stringify(safe)).length>850000)throw Error('El registro excede el límite de esta versión. Conserva las fotografías y reduce su tamaño antes de guardar.');
         tx.set(reference,safe);return safe;
       });
       if(body.photos===undefined)return response((await list(col)).find(row=>row.id===recordId)||saved);
       return response({...saved,photos:body.photos});
     }
     if(col==='assignable'&&isAdmin){const name=url.searchParams.get('collection');if(!['reports','actions','plans'].includes(name))throw Error('Colección inválida');return response((await list(name)).map(r=>({id:r.id,label:r.folio||r.person||r.id,detail:r.supervisor||r.owner||'',accountId:r.assignedAccountId||r.ownerAccountId})));}
     if(col==='assign'&&isAdmin){
       if(!['reports','actions','plans'].includes(body.collection))throw Error('Colección inválida');
       const target=(await currentDirectory()).find(p=>p.id===body.accountId);if(!target)throw Error('Selecciona una cuenta activa.');
       await runTransaction(db,async tx=>{const ref=doc(db,body.collection,body.id),snap=await tx.get(ref);if(!snap.exists())throw Error('Registro no encontrado.');const old=snap.data();
         const fields={assignedAccountId:target.id,updated:new Date().toISOString(),updatedBy:me.name,revision:(old.revision||0)+1};
         if(body.collection==='reports'){fields.ownerAccountId=target.id;fields.supervisor=target.name;}
         else fields[body.collection==='plans'?'person':'owner']=target.name;
         tx.update(ref,fields);
       });return response({ok:true});
     }
     if(col==='inconsistencies'){
       if(!isAdmin)return response({error:'Permiso administrativo requerido.'},403);
       const people=await currentDirectory();
       const [reports,actions,plans]=await Promise.all([list('reports'),list('actions'),list('plans')]);
        const departmentCatalogRows=(await getDocs(collection(db,'departments'))).docs.map(d=>({...d.data(),id:d.id}));
        if(departmentCatalogRows.length&&globalThis.SMDepartments?.setCatalog)globalThis.SMDepartments.setCatalog(departmentCatalogRows);
        const allRecords=[...reports.map(r=>({...r,_collection:'reports'})),...actions.map(r=>({...r,_collection:'actions'})),...plans.map(r=>({...r,_collection:'plans'}))];
       const nameGroups={}; for(const p of people){const k=normalize(p.name);if(!k)continue;(nameGroups[k]=nameGroups[k]||[]).push({id:p.id,name:p.name,unit:p.unit||''});}
       const homonyms=Object.values(nameGroups).filter(g=>g.length>1);
       const issues=[];
       const referencedChunks=new Set();
       const check=(collection,rows,idField,nameField)=>{
         for(const row of rows){
           if(Array.isArray(row.photoChunkIds)) for(const id of row.photoChunkIds) referencedChunks.add(id);
           if(row._missingPhotoChunks?.length) issues.push({collection,id:row.id,label:row.folio||row.id,type:'evidencia_incompleta',detail:'Faltan '+row._missingPhotoChunks.length+' fragmento(s) de evidencia referenciados.',chunks:row._missingPhotoChunks.slice(0,20)});
           const wanted=normalize(row[nameField]);
           const byId=row[idField]&&people.find(p=>p.id===row[idField]);
           const matches=wanted?people.filter(p=>normalize(p.name)===wanted):[];
           if(row[idField]&&!byId)issues.push({collection,id:row.id,label:row.folio||row.id,type:'uid_sin_perfil',detail:'El UID asignado no corresponde a un perfil activo.',name:row[nameField]||'',uid:row[idField]});
           if(!row[idField]&&wanted&&matches.length===0)issues.push({collection,id:row.id,label:row.folio||row.id,type:'responsable_sin_cuenta',detail:'El nombre no coincide con una cuenta activa.',name:row[nameField]||''});
           if(!wanted)issues.push({collection,id:row.id,label:row.folio||row.id,type:'responsable_vacio',detail:'No tiene responsable/nombre válido.',name:''});
           if(!row[idField]&&matches.length>1)issues.push({collection,id:row.id,label:row.folio||row.id,type:'homonimo',detail:'Varias cuentas activas tienen el mismo nombre normalizado.',name:row[nameField]||'',matches:matches.map(p=>({id:p.id,name:p.name,unit:p.unit||''}))});
         }
       };
       check('reports',reports,'ownerAccountId','supervisor');
       check('actions',actions,'assignedAccountId','owner');
       check('plans',plans,'assignedAccountId','person');
        const grouper=globalThis.SMDepartments?.byDepartment;
        const byDepartment=grouper?grouper(allRecords):[];
        const withoutId=globalThis.SMDepartments?.withoutId?globalThis.SMDepartments.withoutId(allRecords):allRecords.filter(r=>!r.departmentId&&(r.department||r.unit||r.area||r.unidad));
        for(const row of withoutId)issues.push({collection:row._collection||'',id:row.id,label:row.folio||row.person||row.id,type:'departamento_sin_id',detail:'El registro tiene texto de departamento/unidad pero no departmentId; se conserva el texto original.',department:row.department||row.unit||row.area||row.unidad||''});
        const noDepartment=allRecords.filter(r=>!r.departmentId&&!departmentOf(r));
        for(const row of noDepartment)issues.push({collection:row._collection||'',id:row.id,label:row.folio||row.person||row.id,type:'sin_departamento',detail:'No se pudo resolver un departamento; el registro se conserva sin asignar.'});
        const duplicates=globalThis.SMDepartments?.duplicateAliases?globalThis.SMDepartments.duplicateAliases(departmentCatalogRows):[];
        for(const dup of duplicates)issues.push({collection:'departments',id:'',label:'Catálogo',type:'alias_duplicado',detail:'El alias "'+dup.alias+'" apunta a más de un departamento ('+dup.ids.join(', ')+').',alias:dup.alias,ids:dup.ids});
       let orphanChunks=[];
       try{
         const chunks=await getDocs(collection(db,'evidenceChunks'));
         orphanChunks=chunks.docs.filter(d=>!referencedChunks.has(d.id)).map(d=>({id:d.id,recordCollection:d.data().recordCollection||'',recordId:d.data().recordId||'',ownerAccountId:d.data().ownerAccountId||''})).slice(0,500);
       }catch(e){ issues.push({collection:'evidenceChunks',id:'',label:'evidenceChunks',type:'orphan_scan_unavailable',detail:'No se pudo listar fragmentos para detectar huérfanos: '+(e.message||e)}); }
       return response({generatedAt:new Date().toISOString(),homonyms,issues,orphanChunks,byDepartment,departments:departmentCatalogRows,counts:{reports:reports.length,actions:actions.length,plans:plans.length,departments:departmentCatalogRows.length,withoutDepartmentId:withoutId.length,duplicateAliases:duplicates.length,issues:issues.length,referencedChunks:referencedChunks.size,orphanChunks:orphanChunks.length}});
     }
     return response({error:'Operación pendiente de integración.'},404);
   }catch(error){return response({error:error.message},error.message==='CONFLICT'?409:403);}
 };
 return {db,me,directory,departments,users:isAdmin?allProfiles.docs.map(d=>({...d.data(),id:d.id})):[],list,updateName:name=>updateDoc(doc(db,'profiles',me.id),{name})};
}

