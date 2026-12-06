import fs from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc} from 'firebase/firestore';
import {ref,uploadBytes,getMetadata,deleteObject} from 'firebase/storage';
const env=await initializeTestEnvironment({projectId:'demo-sierra-madre',firestore:{host:'127.0.0.1',port:8087},storage:{host:'127.0.0.1',port:9199,rules:fs.readFileSync('storage.rules','utf8')}});
try{
 await env.withSecurityRulesDisabled(async context=>{
  const db=context.firestore();
  await setDoc(doc(db,'security/authority'),{administratorUid:'admin-test'});
  for(const [id,extra] of [['owner-test',{}],['other-test',{}],['inactive-test',{active:false}],['unit-test',{restrictUnits:true,allowedUnits:['Mina']}],['readonly-test',{permissions:{reports:true,edit_reports:false}}],['missing-permissions-test',{permissions:{}}],['empty-scope-test',{restrictUnits:true,allowedUnits:[],allowedUnitIds:[]}],['valid-scope-test',{restrictUnits:true,allowedUnitIds:['taller']}]])await setDoc(doc(db,'profiles',id),{active:true,role:'operator',permissions:{reports:true,edit_reports:true},...extra});
  await setDoc(doc(db,'reports/evidence-test'),{ownerAccountId:'owner-test',assignedAccountId:'readonly-test',unit:'Taller'});
  await setDoc(doc(db,'reports/unit-test'),{ownerAccountId:'unit-test',unit:'Taller'});
  for(const owner of ['missing-permissions-test','empty-scope-test','valid-scope-test']){
    await setDoc(doc(db,'reports',owner),{ownerAccountId:owner,unit:'Taller',departmentId:'taller'});
  }
  await setDoc(doc(db,'notices/notice-test'),{fromAccountId:'owner-test',toAccountId:'readonly-test'});
 });
 const object=(id,path)=>ref((id?env.authenticatedContext(id):env.unauthenticatedContext()).storage(),path);
 const path='evidence/reports/evidence-test/photo.png',bytes=new Uint8Array([1,2,3]),options={contentType:'image/png'};
 await assertSucceeds(uploadBytes(object('owner-test',path),bytes,options));
 await assertSucceeds(getMetadata(object('readonly-test',path)));
 for(const id of [null,'other-test','inactive-test'])await assertFails(getMetadata(object(id,path)));
 await assertFails(uploadBytes(object('readonly-test','evidence/reports/evidence-test/other.png'),bytes,options));
 await assertFails(uploadBytes(object('owner-test',path),new Uint8Array([4,5,6,7]),options));
 await assertFails(deleteObject(object('owner-test',path)));
 await assertFails(uploadBytes(object('unit-test','evidence/reports/unit-test/photo.png'),bytes,options));
 // Ausencia de permiso y alcance vacío no habilitan evidencia, ni siquiera propia.
 for(const id of ['missing-permissions-test','empty-scope-test']){
   const evidence='evidence/reports/'+id+'/photo.png';
   await assertSucceeds(uploadBytes(object('admin-test',evidence),bytes,options));
   await assertFails(getMetadata(object(id,evidence)));
   await assertFails(uploadBytes(object(id,'evidence/reports/'+id+'/other.png'),bytes,options));
 }
 const scoped='evidence/reports/valid-scope-test/photo.png';
 await assertSucceeds(uploadBytes(object('valid-scope-test',scoped),bytes,options));
 await assertSucceeds(getMetadata(object('valid-scope-test',scoped)));
 await assertSucceeds(uploadBytes(object('owner-test','notices/notice-test/photo.png'),bytes,options));
 await assertSucceeds(getMetadata(object('readonly-test','notices/notice-test/photo.png')));
 await assertFails(getMetadata(object('other-test','notices/notice-test/photo.png')));
 await assertFails(uploadBytes(object('readonly-test','notices/notice-test/reply.png'),bytes,options));
 console.log('Storage: aislamiento, cuentas inactivas, unidad, solo lectura, destinatarios y evidencias inmutables: OK');
}finally{await env.cleanup();}
