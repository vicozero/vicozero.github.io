import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const require=createRequire(import.meta.url),C=require('./field-core.js'),Q=require('./field-qr.js');
const dep=[{id:'mina',name:'Mina',aliases:['obra minera'],activo:true},{id:'taller',name:'Taller',activo:true}];
const admin={id:'admin',role:'admin',active:true},member={id:'member',role:'supervisor',active:true,restrictUnits:true,allowedUnitIds:['mina'],permissions:{}};
assert(C.departmentAllowed(member,dep[0]));assert(!C.departmentAllowed(member,dep[1]));assert(!C.departmentAllowed({...admin,active:false},dep[0]));assert(!C.departmentAllowed(admin,{...dep[0],activo:false}));
assert.deepEqual(C.scoped([{id:'a',ownerAccountId:'a'},{id:'b',assignedAccountId:'member'}],{user:member}).map(x=>x.id),['b']);
assert.equal(C.day('2026-02-30'),'');assert.equal(C.addMonths('2024-01-31',1),'2024-02-29');assert.equal(C.addMonths('2026-01-31',1),'2026-02-28');assert.equal(C.addMonths('2026-01-31',0),'');
const report={id:'r1',type:'training',status:'Finalizado',date:'2026-01-31',course:'Curso QA',departmentId:'mina',validity:'12',certificate:'Si',attendees:[{employee:'a',person:'QA A',status:'Aprobado'},{employee:'a',person:'QA A',status:'Aprobado'},{employee:'b',person:'QA B',status:'Reprobado'}]};
const data={reports:[report,{...report,id:'draft',status:'Borrador'},{id:'old',type:'incident',status:'Finalizado',date:'2026-10-08',eventDate:'2026-09-30T12:00',departmentId:'mina'}],
 actions:[{id:'a',due:'2026-12-01',status:'Pendiente',priority:'Alta',departmentId:'mina',area:'QA nivel',description:'QA pendiente'},{id:'b',due:'2026-12-07',status:'Cerrado',departmentId:'mina'}],
 findings:[{id:'f',risk:'Crítico',status:'Abierto',departmentId:'mina',area:'QA nivel'},{id:'f',risk:'Crítico',status:'Abierto',departmentId:'mina',area:'QA nivel'}],
 criticalControls:[{id:'cc',status:'No cumple',failedCount:1,departmentId:'mina',area:'QA nivel'}],
 incidents:[{id:'i',eventType:'casiAccidente',severity:'Alta',date:'2026-12-01',departmentId:'mina',area:'QA nivel',status:'Reportado'},{id:'i2',eventType:'accidente',date:'2026-11-30',status:'Cerrado',departmentId:'taller'},{id:'invalid',date:'2026-02-30'}],
 contractors:[{id:'ct',name:'QA compañía',departmentId:'taller',documents:[{name:'Documento',validUntil:'2026-12-06'}],trainings:[{name:'Curso',validUntil:'2026-12-01'}],authorizedPersonnel:[{id:'QA-1',role:'Operador',active:true}]}],
 workPermits:[{id:'pt',departmentId:'mina',status:'Autorizado',validFrom:'2026-12-08',validUntil:'2026-12-12',authorization:{approver:'QA'},activity:'QA trabajo'},{id:'pt2',status:'Autorizado',validFrom:'2026-12-01',validUntil:'2026-12-31'}],
 schedules:[{id:'s',title:'Plática QA',date:'2026-12-15',status:'Programada',departmentId:'mina'},{id:'s2',title:'Cancelada',date:'2026-12-16',status:'Cancelada'}]};
const map=C.riskMap(data,dep,'2026-12-06'),area=map.find(r=>r.area==='QA nivel');
assert.equal(area.level,3);assert.deepEqual(area.counts,{findings:1,criticalControls:1,actions:1,incidents:1});assert.equal(map.find(x=>x.department==='Taller'),undefined);assert(!area.records.some(r=>r.id==='b'));
const vig=C.validityRows(data,dep,'2026-12-06');assert.equal(vig.filter(x=>x.kind==='Capacitación').length,2);
assert.equal(vig.find(x=>x.person==='QA A').expiry,'2027-01-31');assert.equal(vig.find(x=>x.person==='QA A').tone,'green');assert.equal(vig.find(x=>x.person==='QA B').tone,'neutral');assert.equal(vig.find(x=>x.label==='Documento').status,'Vence hoy');assert.equal(vig.find(x=>x.label==='Curso').tone,'red');assert.equal(vig.find(x=>x.kind==='Autorización de personal').status,'Sin vigencia documentada');assert.equal(vig.find(x=>x.id==='pt').status,'Aún no inicia');assert.equal(vig.find(x=>x.id==='pt2').tone,'neutral');
const cal=C.calendar(data,'2026-12',dep,'2026-12-06');assert.equal(cal.days.length,42);assert.equal(cal.days[0].date,'2026-11-30');assert(cal.events.some(x=>x.id==='s'&&x.date==='2026-12-15'));assert(!cal.events.some(x=>x.id==='s2'||x.id==='b'));assert(cal.events.some(x=>x.id==='pt'));
const stats=C.incidentStats(data,'2026',dep);assert.equal(stats.events,2);assert.equal(stats.nearMisses,1);assert.equal(stats.legacy,1);assert.equal(stats.undated,1);assert.equal(stats.bins[8].legacy,1);assert.equal(stats.bins[11].events,1);assert.equal(stats.open,1);
const renewed=C.validityRows({reports:[report,{...report,id:'renewal',date:'2026-11-30',attendees:[{employee:'a',person:'QA A',status:'Aprobado'}]}]},dep,'2026-12-06');
assert.equal(renewed.filter(r=>r.person==='QA A').length,1);assert.equal(renewed.find(r=>r.person==='QA A').sourceId,'renewal');
assert.deepEqual(C.riskMap({},dep),[]);assert.deepEqual(C.validityRows({},dep),[]);
const url='https://vicozero.github.io/?inspeccion=mina',matrix=Q.encode(url);assert.equal(matrix.length,matrix[0].length);assert(matrix.length>=21);assert(matrix.every(row=>row.length===matrix.length&&row.every(v=>typeof v==='boolean')));assert.throws(()=>Q.encode(''));
fs.mkdirSync('.qa',{recursive:true});fs.writeFileSync('.qa/v33-qr-matrix.json',JSON.stringify({url,matrix}));
console.log('v29–v33: agrupación y deduplicación, permisos, vigencia de fin de mes, estados documentales, calendario, fuentes de incidentes separadas y QR local: OK');
