/* Centinela v29–v33: projections of authorized source records only.
 * No simulated hazards, automatic authorizations, or changes to source records. */
(function(root){
'use strict';
const list=v=>Array.isArray(v)?v:[], norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const day=v=>{const d=String(v||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d?d:''};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const daysBetween=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
const addMonths=(date,months)=>{const d=day(date),n=Number(months);if(!d||!Number.isInteger(n)||n<=0||n>1200)return '';const [y,m,z]=d.split('-').map(Number),last=new Date(Date.UTC(y,m-1+n+1,0)).getUTCDate();return new Date(Date.UTC(y,m-1+n,Math.min(z,last))).toISOString().slice(0,10)};
const unique=rows=>[...new Map(list(rows).filter(r=>r&&r.id).map(r=>[r.id,r])).values()];
const closed=v=>['cerrado','cerrada','cancelado','cancelada','descartado','descartada','verificado','verificada','cumplido'].includes(norm(v));
const text=(...s)=>s.find(v=>typeof v==='string'&&v.trim())?.trim()||'';
const severity=v=>['critico','critica','fatal','grave','4'].includes(norm(v))?3:['alta','alto','3'].includes(norm(v))?2:['media','medio','moderado','2'].includes(norm(v))?1:0;
function departmentAllowed(user,department){
 if(!user||user.active===false||!department||department.activo===false)return false;
 if(user.role==='admin'||!user.restrictUnits)return true;
 return list(user.allowedUnitIds).includes(department.id)||list(user.allowedUnits).some(v=>[department.id,department.name,...list(department.aliases)].some(a=>norm(v)===norm(a)));
}
function scoped(rows,{account='',supervisor='',user}={}){
 if(!user||user.active===false)return [];
 const query=norm(supervisor),restrict=account||((user.role!=='admin'&&user.permissions?.view_all!==true)?user.id:'');
 return unique(rows).filter(r=>(!restrict||r.ownerAccountId===restrict||r.assignedAccountId===restrict)&&(!query||[r.supervisor,r.owner,r.responsible,r.instructor,r.person,r.updatedBy].some(v=>norm(v).includes(query))));
}
function areaOf(r,departments=[]){
 const supplied=text(r.departmentId,r.department,r.unit,r.area,r.unidad);
 const dep=departments.find(d=>[d.id,d.name,...list(d.aliases)].some(v=>norm(v)===norm(supplied)));
 const department=dep?.name||text(supplied,'Sin departamento asignado');
 return {departmentId:dep?.id||'',department,area:text(r.area,r.location,r.place,r.unit,department)};
}
function riskMap(data,departments,ref=today()){
 const groups=new Map(),put=(r,kind,level,reason)=>{
  const place=areaOf(r,departments),key=norm(place.department)+'|'+norm(place.area);
  if(!groups.has(key))groups.set(key,{...place,key,level:0,counts:{findings:0,criticalControls:0,actions:0,incidents:0},records:[]});
  const g=groups.get(key);g.level=Math.max(g.level,level);g.counts[kind]++;
  g.records.push({id:r.id,kind,reason,level,folio:text(r.folio,r.id),label:text(r.description,r.deviation,r.categoryName,r.title,r.activity,'Sin descripción'),date:day(r.date||r.due||r.start)});
 };
 for(const r of unique(data.findings))if(!closed(r.status))put(r,'findings',Math.max(1,severity(r.risk||r.severity||r.priority)),'Hallazgo abierto');
 for(const r of unique(data.criticalControls))if(!closed(r.status)&&(/no cumple/i.test(r.status||'')||Number(r.failedCount)>0))put(r,'criticalControls',3,'Control crítico sin conformidad');
 for(const r of unique(data.actions))if(!closed(r.status)){
   const due=day(r.due||r.dueDate),late=due&&due<ref;
   put(r,'actions',Math.max(1,severity(r.priority||r.risk),late?2:0),late?'Compromiso vencido':'Compromiso abierto');
 }
 for(const r of unique(data.incidents))if(!closed(r.status))put(r,'incidents',Math.max(1,severity(r.severity),severity(r.severityPotential)),'Incidente abierto');
 return [...groups.values()].sort((a,b)=>b.level-a.level||a.department.localeCompare(b.department,'es')||a.area.localeCompare(b.area,'es'));
}
function dateStatus(expiry,ref=today(),window=30){
 if(!day(expiry))return {status:'Sin vigencia documentada',days:null,tone:'neutral'};
 const days=daysBetween(ref,day(expiry));return days<0?{status:'Vencida',days,tone:'red'}:days<=window?{status:days===0?'Vence hoy':'Por vencer',days,tone:'amber'}:{status:'Dentro de vigencia registrada',days,tone:'green'};
}
function validityRows(data,departments,ref=today(),window=30){
 const out=[],latest=new Map(),push=(r,kind,id,person,label,expiry,extra={})=>{
  const d=day(expiry),v=dateStatus(d,ref,window);
  out.push({kind,id,sourceId:r.id,folio:text(r.folio,r.id),person,label,department:areaOf(r,departments).department,expiry:d,...v,...extra});
 };
 // Formal training only: finalised records. No credit for a short safety talk.
 for(const r of unique(data.reports).filter(r=>r.type==='training'&&r.status==='Finalizado')){
   const expiry=addMonths(r.date,r.validity),seen=new Set();
   for(const [i,p] of list(r.attendees).entries()){
     const person=text(p.person,p.employee,'Persona sin identificar'),key=p.employee?'id:'+norm(p.employee):'row:'+i;if(seen.has(key))continue;seen.add(key);
     const approved=norm(p.status)==='aprobado',cert=norm(r.certificate)==='si';
     const extra={evidence:approved&&cert?'Aprobación y constancia declaradas':'Acreditación no confirmada'};
     if(!approved||!cert){extra.status=norm(p.status)==='reprobado'?'Reprobada; no acredita':'Acreditación no confirmada';extra.tone='neutral'}
     const course=text(r.course,r.topic,'Curso sin nombre');
     // A newer documented approval for an identified employee/course replaces the old
     // certificate for monitoring, without deleting any historical source report.
     const identity=approved&&cert&&norm(p.employee)&&norm(r.course)&&day(r.date)?norm(p.employee)+'|'+norm(r.course):'';
     if(identity){const prior=latest.get(identity);if(prior&&prior.date>day(r.date))continue;if(prior){const oldIndex=out.findIndex(x=>x.id===prior.id);if(oldIndex>=0)out.splice(oldIndex,1)}latest.set(identity,{id:r.id+'-'+i,date:day(r.date)})}
     push(r,'Capacitación',r.id+'-'+i,person,course,expiry,extra);
   }
 }
 for(const r of unique(data.contractors)){
   for(const [kind,label] of [['trainings','Capacitación contratista'],['documents','Documento contratista']]){
     for(const [i,p] of list(r[kind]).entries())push(r,label,r.id+'-'+kind+'-'+i,text(r.name,r.identifier),text(p.name,'Sin nombre'),p.validUntil,{itemKind:kind,itemIndex:i,sourceRevision:r.revision,evidence:'Fecha declarada en padrón; no certifica competencia'});
   }
   for(const [i,p] of list(r.authorizedPersonnel).entries())push(r,'Autorización de personal',r.id+'-person-'+i,text(p.id,'Sin identificador'),text(p.role,'Sin rol'),p.validUntil,{status:p.active===false?'Inactiva':day(p.validUntil)?dateStatus(p.validUntil,ref,window).status:'Sin vigencia documentada',tone:p.active===false?'neutral':dateStatus(p.validUntil,ref,window).tone,itemKind:'authorizedPersonnel',itemIndex:i,sourceRevision:r.revision,evidence:'Padrón de contratistas; requiere validación de Seguridad'});
 }
 for(const r of unique(data.workPermits)){
   const expiry=day(r.validUntil),from=day(r.validFrom),status=norm(r.status);
   let extra={evidence:'Estado documental; no autoriza ejecutar trabajos'};
   if(status!=='autorizado')extra={...extra,status:text(r.status,'Sin estado'),tone:status==='suspendido'||status==='vencido'?'red':'neutral'};
   else if(!from||!expiry||expiry<from||!r.authorization)extra={...extra,status:'Autorización sin evidencia o fechas válidas',tone:'neutral'};
   else if(from>ref)extra={...extra,status:'Aún no inicia',tone:'neutral'};
   push(r,'Permiso de trabajo',r.id,text(r.responsible,'Sin responsable'),text(r.activity,'Sin actividad'),expiry,extra);
 }
 return out.sort((a,b)=>({red:0,amber:1,neutral:2,green:3}[a.tone]-{red:0,amber:1,neutral:2,green:3}[b.tone])||String(a.expiry||'9999').localeCompare(b.expiry||'9999')||a.person.localeCompare(b.person,'es'));
}
function calendar(data,period,departments,ref=today()){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))return {days:[],events:[],missing:0};
 const first=period+'-01',last=addDays(addMonths(first,1),-1),events=[],event=(r,date,kind,label,status,source)=>{
  const d=day(date);if(!d||d<first||d>last)return;
  events.push({date:d,kind,label,status,source,id:r.id,department:areaOf(r,departments).department});
 };
 for(const r of unique(data.actions))if(!closed(r.status))event(r,r.due||r.dueDate,'Compromiso',text(r.description,r.folio),day(r.due||r.dueDate)<ref?'Vencido':text(r.status,'Pendiente'),'actions');
 for(const r of unique(data.reports))event(r,r.type==='incident'?(r.eventDate||r.date):r.date,'Formato',text(r.typeLabel,r.course,r.folio,r.type),text(r.status,'Sin estado'),'reports');
 for(const r of unique(data.schedules))if(norm(r.status)!=='cancelada')event(r,r.date,'Plática programada',text(r.title,r.topicId,'Plática'),text(r.status,'Programada'),'talks');
 for(const row of validityRows(data,departments,ref)){
  if(row.kind==='Permiso de trabajo'&&['cerrado','suspendido','cancelado'].includes(norm(row.status)))continue;
  if(row.expiry)event({id:row.sourceId,department:row.department},row.expiry,'Vigencia',row.label+' · '+row.person,row.status,row.kind==='Permiso de trabajo'?'workPermits':row.kind==='Capacitación'?'reports':'contractors');
 }
 const uniqueEvents=[...new Map(events.map(r=>[JSON.stringify([r.date,r.kind,r.id,r.label,r.source]),r])).values()].sort((a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind)||a.label.localeCompare(b.label,'es'));
 const start=addDays(first,-((new Date(first+'T00:00:00Z').getUTCDay()+6)%7)),days=[];
 for(let i=0;i<42;i++){const date=addDays(start,i);days.push({date,outside:date<first||date>last,events:uniqueEvents.filter(e=>e.date===date)})}
 return {days,events:uniqueEvents,missing:unique(data.actions).filter(r=>!closed(r.status)&&!day(r.due||r.dueDate)).length};
}
function incidentStats(data,year,departments){
 if(!/^\d{4}$/.test(String(year)))return null;
 const valid=r=>day(r.date||r.datetime),all=unique(data.incidents),legacy=unique(data.reports).filter(r=>r.type==='incident'&&r.status==='Finalizado');
 const bins=Array.from({length:12},(_,i)=>({month:String(year)+'-'+String(i+1).padStart(2,'0'),events:0,nearMisses:0,legacy:0}));
 const byType=new Map(),bySeverity=new Map(),byDepartment=new Map(),increment=(map,k)=>map.set(k,(map.get(k)||0)+1);
 const rows=all.filter(r=>valid(r).startsWith(year+'-')),legacyRows=legacy.filter(r=>day(r.eventDate||r.date).startsWith(year+'-'));
 for(const r of rows){
  const b=bins[Number(valid(r).slice(5,7))-1],near=norm(r.eventType).replace(/\s/g,'')==='casiaccidente';
  b.events++;if(near)b.nearMisses++;
  increment(byType,text(root.SMSafetyOpsCore?.INCIDENT_TYPES?.find(t=>t.id===r.eventType)?.name,r.eventType,'Sin tipo'));
  increment(bySeverity,text(r.severity,'Sin clasificación'));increment(byDepartment,areaOf(r,departments).department);
 }
 for(const r of legacyRows)bins[Number(day(r.eventDate||r.date).slice(5,7))-1].legacy++;
 const entries=map=>[...map].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'es'));
 return {bins,events:rows.length,nearMisses:bins.reduce((n,b)=>n+b.nearMisses,0),open:rows.filter(r=>!closed(r.status)).length,legacy:legacyRows.length,undated:all.filter(r=>!valid(r)).length+legacy.filter(r=>!day(r.eventDate||r.date)).length,byType:entries(byType),bySeverity:entries(bySeverity),byDepartment:entries(byDepartment),rows,legacyRows};
}
const api={day,today,addDays,addMonths,daysBetween,unique,norm,closed,departmentAllowed,scoped,areaOf,riskMap,dateStatus,validityRows,calendar,incidentStats};
root.SMFieldCore=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
