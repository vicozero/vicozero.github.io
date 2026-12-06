import fs from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,getDocs,collection,setDoc,updateDoc,deleteDoc,serverTimestamp,query,where} from 'firebase/firestore';

const env=await initializeTestEnvironment({projectId:'demo-sierra-madre',firestore:{host:'127.0.0.1',port:8087,rules:fs.readFileSync('firestore.rules','utf8')}});
const principal='Kgwk4gK0yxYJQMZZaggIyl2xtnh2';
const admin=env.authenticatedContext(principal).firestore();
const stranger=env.authenticatedContext('stranger').firestore();
const ops=env.authenticatedContext('ops-op').firestore();
const limited=env.authenticatedContext('limited-op').firestore();
const unit=env.authenticatedContext('unit-op').firestore();
const scoped=env.authenticatedContext('scoped').firestore(),empty=env.authenticatedContext('empty').firestore();
const COLLECTIONS=['criticalControls','incidents','workPermits','contractors','maintenanceHandoffs'];
const messages=[];
try {
  // Aislamiento explícito: esta suite se ejecuta después de otras en el mismo
  // emulador, por lo que no debe depender del estado de bootstrap previo.
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const seed=context.firestore();
    await setDoc(doc(seed,'security/authority'),{administratorUid:principal,updatedAt:serverTimestamp()});
    await setDoc(doc(seed,'profiles/ops-op'),{role:'operator',active:true,permissions:{ops_critical:true}});
    await setDoc(doc(seed,'profiles/limited-op'),{role:'operator',active:true,permissions:{}});
    await setDoc(doc(seed,'profiles/scoped'),{role:'operator',active:true,permissions:{ops_critical:true,view_all:true},restrictUnits:true,allowedUnitIds:['mantenimiento']});
    await setDoc(doc(seed,'profiles/empty'),{role:'operator',active:true,permissions:{ops_critical:true,view_all:true},restrictUnits:true,allowedUnitIds:[]});
    await setDoc(doc(seed,'profiles/unit-op'),{role:'operator',active:true,permissions:{ops_critical:true},restrictUnits:true,allowedUnitIds:['mantenimiento']});
  });

  for(const name of COLLECTIONS){
    const payload={
      id:'r1',folio:'SM-OPS-0001',departmentId:'mantenimiento',unit:'Taller',
      ownerAccountId:'ops-op',createdBy:'ops-op',createdAt:serverTimestamp(),
      updatedAt:serverTimestamp(),revision:1,status:'Borrador',description:'Registro sintético'
    };
    await assertFails(setDoc(doc(stranger,name+'/r1'),payload),name+': desconocido no puede crear');
    await assertFails(setDoc(doc(limited,name+'/r1'),payload),name+': permiso implícito no concedido');
    await assertFails(setDoc(doc(unit,name+'/cross'),{...payload,departmentId:'minas'}),name+': acceso cruzado por unidad');
    await assertSucceeds(setDoc(doc(ops,name+'/r1'),payload),name+': creación con permiso explícito');
    await assertSucceeds(getDoc(doc(ops,name+'/r1')),name+': lectura propia');
    await assertFails(getDoc(doc(limited,name+'/r1')),name+': lectura ajena denegada');
    await assertSucceeds(getDoc(doc(admin,name+'/r1')),name+': administrador lee');
    await assertFails(getDocs(collection(ops,name)),name+': listado sin view_all denegado');
    await assertSucceeds(getDocs(collection(admin,name)),name+': administrador lista');
    await assertSucceeds(getDocs(query(collection(scoped,name),where('departmentId','==','mantenimiento'))));
    await assertFails(getDocs(collection(scoped,name)));
    await assertFails(getDocs(query(collection(scoped,name),where('departmentId','==','mina'))));
    await assertFails(getDoc(doc(empty,name+'/r1')));
    await assertFails(getDocs(collection(empty,name)));
    await assertFails(updateDoc(doc(ops,name+'/r1'),{revision:9,status:'Cerrado'}),name+': salto de revisión');
    await assertFails(updateDoc(doc(ops,name+'/r1'),{revision:2,ownerAccountId:'limited-op'}),name+': cambio de propietario');
    await assertFails(updateDoc(doc(limited,name+'/r1'),{revision:2,status:'Cerrado'}),name+': edición ajena');
    await assertSucceeds(updateDoc(doc(ops,name+'/r1'),{revision:2,status:'Cerrado',updatedAt:serverTimestamp()}),name+': actualización válida');
    await assertFails(deleteDoc(doc(admin,name+'/r1')),name+': borrado prohibido');
    messages.push(name+' OK');
  }

  for(const name of COLLECTIONS){
    await assertSucceeds(setDoc(doc(ops,'auditTrail/'+name),{actorUid:'ops-op',event:name+'.create',targetCollection:name,targetId:'r1',createdAt:serverTimestamp()}));
  }
  await assertFails(setDoc(doc(ops,'auditTrail/unknown'),{actorUid:'ops-op',event:'x',targetCollection:'secretCollection',targetId:'r1',createdAt:serverTimestamp()}));
  messages.push('auditTrail enum ampliado y colección desconocida denegada OK');

  // Soportes de operación crítica: confirmación humana y lectura por cuenta.
  const recurrence={id:'REC-1',status:'Confirmada',departmentId:'mantenimiento',ownerAccountId:'ops-op',createdBy:'ops-op',createdAt:serverTimestamp(),updatedAt:serverTimestamp(),revision:1};
  await assertFails(setDoc(doc(limited,'recurrenceConfirmations/REC-1'),recurrence),'reincidencia: sin permiso explícito');
  await assertSucceeds(setDoc(doc(ops,'recurrenceConfirmations/REC-1'),recurrence),'reincidencia: confirmación humana persistida');
  await assertFails(deleteDoc(doc(admin,'recurrenceConfirmations/REC-1')),'reincidencia: no se elimina');
  await assertSucceeds(setDoc(doc(ops,'opsAlertReads/ops-op'),{items:{alert1:{read:true}},updatedAt:serverTimestamp()}),'alertas: lectura propia');
  await assertFails(setDoc(doc(limited,'opsAlertReads/ops-op'),{items:{alert1:{read:false}},updatedAt:serverTimestamp()}),'alertas: no puede escribir lectura ajena');
  await assertFails(getDoc(doc(limited,'opsAlertReads/ops-op')),'alertas: no puede leer lectura ajena');
  messages.push('soportes de reincidencia y alertas OK');
} finally {
  await env.cleanup();
}
console.log('Operación crítica · reglas Firestore: '+messages.join(' | '));
