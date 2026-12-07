/* CENTINELA v34–v40 · management projections, no third-party records.
 * Uses the existing authenticated plan/report/action/control sources.
 * No external services, no assumed hierarchy, no automatic approvals. */
(function(g){
'use strict';
const L=x=>Array.isArray(x)?x:[], C=g.SMFieldCore;
if(!C)return;
const day=C.day,norm=C.norm,uniq=C.unique,today=C.today;
const factors=[['inspection','Inspecciones'],['leadership','Liderazgo visible'],['pst','Evaluaciones PST'],['unsafe','Hallazgos preventivos'],['talk','Pláticas'],['epp','Inspección EPP'],['veo','Verificación de estándares'],['observation','Observaciones'],['training','Capacitaciones'],['critical','Evaluaciones críticas v34+']];
const tareoStates=['Día programado','Noche programada','Descanso programado','Día laborado','Noche laborado','Descanso confirmado','Vacaciones','Permiso','Ausencia registrada'];
const futureAllowed=tareoStates.slice(0,3);
const clean=v=>typeof v==='string'?v.trim().slice(0,240):'';
const periodOK=p=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(String(p));
const days=p=>periodOK(p)?Array.from({length:new Date(Date.UTC(+p.slice(0,4),+p.slice(5),0)).getUTCDate()},(_,i)=>p+'-'+String(i+1).padStart(2,'0')):[];
const pct=(a,b)=>b>0?Math.round(a*100/b):null;
const personId=(r,kind)=>kind==='plan'?clean(r.assignedAccountId):kind==='action'?clean(r.assignedAccountId||r.ownerAccountId):clean(r.assignedAccountId||r.ownerAccountId);
const dept=(r,catalog)=>C.areaOf(r,catalog).departmentId;
const factorFor=r=>r.group||g.SAFETY?.types?.find(t=>t.id===r.type)?.group||r.type;
const match=(row,plan,kind,deps)=>{
 if(!personId(plan,'plan')||personId(row,kind)!==personId(plan,'plan'))return false;
 const a=dept(row,deps),b=dept(plan,deps);if(!a||!b||a!==b)return false;
 // Historical admin-created/imported formats can name someone other than the account holder.
 const name=kind==='action'?row.owner:row.supervisor;
 return !clean(name)||norm(name)===norm(plan.person);
};
function validatePlanPatch(plan,patch,ref=today()){
 const result={},p=plan.period;if(!periodOK(p)||!patch||typeof patch!=='object'||Object.keys(patch).some(k=>!['tareo','idsCriticalTarget','idsWeights'].includes(k)))return {ok:false,error:'Programa o campos inválidos.'};
 if('idsCriticalTarget'in patch){const n=patch.idsCriticalTarget;if(!Number.isInteger(n)||n<0||n>500)return {ok:false,error:'Meta de controles: entero entre 0 y 500.'};result.idsCriticalTarget=n}
 if('idsWeights'in patch){const w=patch.idsWeights;if(!w||typeof w!=='object'||Array.isArray(w)||Object.keys(w).some(k=>!factors.some(f=>f[0]===k))||Object.values(w).some(v=>!Number.isInteger(v)||v<1||v>100))return {ok:false,error:'Los pesos deben ser enteros de 1 a 100.'};result.idsWeights={...w}}
 if('tareo'in patch){const t=patch.tareo,valid=days(p);if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!valid.includes(k)||!tareoStates.includes(t[k])||(k>ref&&!futureAllowed.includes(t[k]))))return {ok:false,error:'Tareo inválido: solo fechas del programa; no se registra asistencia futura.'};result.tareo={...t}}
 return {ok:true,patch:result}
}
function taskRows(actions,account,period,ref=today()){
 const last=days(period).at(-1),first=period+'-01';if(!last)return [];
 return uniq(actions).filter(a=>{
  const due=day(a.due||a.dueDate),start=day(a.start),closed=['cerrado','cancelado'].includes(norm(a.status));
  if(norm(a.status)==='cancelado'||start&&start>last)return false;
  return !closed||due&&due>=first&&due<=last;
 }).filter(a=>!account||a.assignedAccountId===account||a.ownerAccountId===account||a.requesterAccountId===account).map(a=>{
  const due=day(a.due||a.dueDate),closed=norm(a.status)==='cerrado',verify=norm(a.status)==='por verificar';
  const role=account?(personId(a,'action')===account?'Responsable':a.requesterAccountId===account||a.ownerAccountId===account?'Solicitante / origen':'Relacionado'):'Alcance general';
  const state=closed?'Cerrada':verify?'Por verificar':due&&due<ref?'Vencida':'Pendiente';
  return {...a,due,role,state,late:!closed&&!!due&&due<ref};
 }).sort((a,b)=>Number(b.late)-Number(a.late)||String(a.due||'9999').localeCompare(b.due||'9999'));
}
function ids(data,period,deps,ref=today()){
 const last=days(period).at(-1),first=period+'-01',cut=last&&last<ref?last:ref;
 if(!last)return {rows:[],groups:[],ambiguous:[],period,cut,coverage:data.states||{}};
 const plans=uniq(data.plans).filter(p=>p.period===period),seen=new Map(),ambiguous=[];
 for(const p of plans){const key=personId(p,'plan')+'|'+dept(p,deps);if(!personId(p,'plan')||!dept(p,deps)){ambiguous.push(p);continue}if(!seen.has(key))seen.set(key,[]);seen.get(key).push(p)}
 const reports=uniq(data.reports).filter(r=>r.status==='Finalizado'&&!r.pendingSync&&day(r.date)>=first&&day(r.date)<=cut);
 const controls=uniq(data.criticalControls).filter(r=>r.assessmentVersion===34&&r.assessment?.pending===0&&r.assessment?.applicable>0&&day(r.date)>=first&&day(r.date)<=cut);
 const actions=uniq(data.actions).filter(r=>norm(r.status)!=='cancelado'&&day(r.due||r.dueDate)>=first&&day(r.due||r.dueDate)<=cut);
 const ready=k=>data.states?.[k]==='ready';
 const rows=[];
 for(const ps of seen.values()){
  if(ps.length!==1){ambiguous.push(...ps);continue}const p=ps[0],d=dept(p,deps),id=personId(p,'plan'),cells=[];
  for(const [key,label] of factors){
   const target=Number(key==='critical'?p.idsCriticalTarget:p.targets?.[key]),goal=Number.isInteger(target)&&target>0?target:0;
   const available=ready(key==='critical'?'criticalControls':'reports'),source=key==='critical'?controls:reports.filter(r=>factorFor(r)===key);
   const actual=available?source.filter(r=>match(r,p,key==='critical'?'control':'report',deps)).length:null;
   const weight=Number.isInteger(p.idsWeights?.[key])&&p.idsWeights[key]>0&&p.idsWeights[key]<=100?p.idsWeights[key]:1;
   if(goal||actual)cells.push({key,label,goal,actual,weight,credit:actual==null||!goal?null:Math.min(actual,goal),score:actual==null||!goal?null:pct(Math.min(actual,goal),goal)});
  }
  const eligible=cells.filter(x=>x.goal>0),complete=ready('plans')&&eligible.length>0&&eligible.every(x=>x.score!==null);
  const weight=eligible.reduce((n,r)=>n+r.weight,0),weighted=eligible.reduce((n,r)=>n+(r.credit==null?0:r.credit/r.goal*r.weight),0);
  const due=ready('actions')?actions.filter(r=>match(r,p,'action',deps)):null;
  const credited=due?.filter(r=>norm(r.status)==='cerrado'&&clean(r.verifier)&&day(r.verifiedDate)&&day(r.verifiedDate)<=day(r.due||r.dueDate)&&(!day(r.start)||day(r.verifiedDate)>=day(r.start))).length??null;
  const actionScore=due===null?null:pct(credited,due.length);
  const preventive=complete?pct(weighted,weight):null;
  const beforeCut=ref>=first;
  rows.push({id:p.id,accountId:id,name:p.person,departmentId:d,department:C.areaOf(p,deps).department,level:String(p.kpi)==='1'?'Jefatura / superintendencia':String(p.kpi)==='2'?'Supervisión':'Sin nivel',cells,preventive:beforeCut?preventive:null,actionScore:beforeCut?actionScore:null,score:beforeCut&&preventive!==null&&actionScore!==null?Math.round((preventive+actionScore)/2):null,weight:complete?weight:0,weighted:complete?weighted:0,due:due?.length??null,credited,plan:p});
 }
 const groups=[];for(const dim of ['department','level']){
  const map=new Map();for(const r of rows){const key=dim==='department'?r.departmentId:r.level;if(!map.has(key))map.set(key,{dimension:dim,label:dim==='department'?r.department:r.level,rows:[]});map.get(key).rows.push(r)}
  for(const x of map.values()){
   const a=x.rows,valid=a.filter(r=>r.preventive!==null),validA=a.filter(r=>r.actionScore!==null),weight=valid.reduce((n,r)=>n+r.weight,0),weighted=valid.reduce((n,r)=>n+r.weighted,0),due=validA.reduce((n,r)=>n+r.due,0),credited=validA.reduce((n,r)=>n+r.credited,0),pre=pct(weighted,weight),action=pct(credited,due);
   const incomplete=valid.length!==a.length||a.some(r=>r.due===null);
   groups.push({...x,people:a.length,scored:valid.length,preventive:pre,actionScore:action,score:!incomplete&&pre!==null&&action!==null?Math.round((pre+action)/2):null,due,credited});
  }
 }
 return {rows:rows.sort((a,b)=>a.name.localeCompare(b.name,'es')),groups,ambiguous,period,cut,coverage:data.states||{}};
}
function location(r,deps){
 const departmentId=dept(r,deps),department=C.areaOf(r,deps).department;
 const loc={departmentId,department,locationKind:clean(r.locationKind),mineZone:clean(r.mineZone),mineLevel:clean(r.mineLevel),mineVein:clean(r.mineVein),mineLabor:clean(r.mineLabor),locationDetail:clean(r.locationDetail),place:clean(r.place||r.area||r.location||r.unit)};
 const parts=[loc.locationKind,loc.mineZone,loc.mineLevel,loc.mineVein,loc.mineLabor,loc.locationDetail,loc.place];
 if(!departmentId||!parts.some(Boolean))return null;
 loc.key=JSON.stringify([departmentId,...parts.map(norm)]);loc.label=parts.filter(Boolean).join(' / ');return loc;
}
function locations(data,deps){
 const map=new Map();for(const [kind,rs] of [['reports',data.reports],['criticalControls',data.criticalControls],['findings',data.findings],['incidents',data.incidents]])for(const row of uniq(rs)){
  if(kind==='reports'&&row.status!=='Finalizado')continue;const v=location(row,deps);if(!v)continue;
  if(!map.has(v.key))map.set(v.key,{...v,refs:[]});map.get(v.key).refs.push({kind,id:row.id,folio:row.folio||row.id,date:day(row.date||row.eventDate)});
 }
 return [...map.values()].sort((a,b)=>a.department.localeCompare(b.department,'es')||a.label.localeCompare(b.label,'es'));
}
function flashes(data,period){return uniq(data.reports).filter(r=>r.type==='flash'&&day(r.date).startsWith(period+'-')).sort((a,b)=>String(b.date).localeCompare(a.date))}
function hallazgos(data,period){return uniq(data.reports).filter(r=>['unsafe','observation'].includes(r.type)&&day(r.date).startsWith(period+'-')).sort((a,b)=>String(b.date).localeCompare(a.date))}
const core={factors,tareoStates,days,periodOK,validatePlanPatch,taskRows,ids,location,locations,flashes,hallazgos};
g.SMManagementCore=core;
if(typeof module!=='undefined'&&module.exports)module.exports=core;
if(!g.document||g.SMManagementUI)return;
const d=g.document,by=id=>d.getElementById(id),U=()=>g.AUTH?.user,can=k=>!!U()&&U().active!==false&&(U().role==='admin'||U().permissions?.[k]===true);
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const score=v=>v==null?'—':v+' %',deps=()=>L(g.SMDepartments?.catalog?.()||g.SM_DEPARTMENTS).filter(x=>C.departmentAllowed(U(),x));
const titles={ids:'IDS individual',unit:'IDS por unidad',tasks:'Tareas y tareo',locations:'Ubicaciones y hallazgos',flash:'Flash Report',reports:'Reportes de gestión'};
const descriptions={ids:'Metas, factores, tendencias y atención de acciones.',unit:'Consolidado por departamento y nivel de programa.',tasks:'Bandeja por responsable y registro de jornadas.',locations:'Ubicaciones documentadas, actos y condiciones.',flash:'Captura inicial por clase de incidente.',reports:'Consolidado, PDF carta y Excel editable.'};
const state={tab:'ids',period:'',person:'',taskAccount:'',filter:'',department:'',class:'',location:'',editing:false,account:'',context:'',busy:false};
let root,launcher,dialog,refs=[];
const context=()=>JSON.stringify([U()?.id,U()?.role,U()?.permissions,U()?.restrictUnits,U()?.allowedUnitIds,U()?.allowedUnits,g.SM_SCOPE_ACCOUNT||'',by('supervisorFilter')?.value||'']);
const active=()=>U()&&U().active!==false&&can('dashboard')&&root&&!root.hidden;
const permittedNew=()=>can('reports')&&can('edit_reports')&&typeof g.openReport==='function';
function data(){
 const u=U(),s=g.SMFieldWorkspace?.(),o=g.SMSafetyOpsUI?.state;if(!active()||!s||s.accountId!==u.id)return null;
 const catalog=L(g.SMDepartments?.catalog?.()||g.SM_DEPARTMENTS),allowed=deps(),scope={account:s.scope,supervisor:s.query,user:u};
 const allow=r=>!u.restrictUnits||u.role==='admin'||allowed.some(x=>x.id===C.areaOf(r,catalog).departmentId);
 const op=k=>o?.loaded&&o.accountId===u.id&&!L(o.unavailableCollections).includes(k)?'ready':o?.loaded&&o.accountId===u.id?'error':'loading';
 const safe=(rs,k)=>s[k+'State']==='ready'?uniq(rs).filter(allow):[];
 return {account:u.id,scope:s.scope,query:s.query,scopeLabel:s.scope||s.query?'Alcance filtrado en el portal':u.role==='admin'||u.permissions?.view_all?'Alcance general autorizado':'Mi cuenta autorizada',
  plans:safe(s.plans,'plans'),reports:safe(s.reports,'reports'),actions:safe(s.actions,'actions'),
  criticalControls:op('criticalControls')==='ready'?C.scoped(o.data.criticalControls,scope).filter(allow):[],findings:op('findings')==='ready'?C.scoped(o.data.findings,scope).filter(allow):[],incidents:op('incidents')==='ready'?C.scoped(o.data.incidents,scope).filter(allow):[],
  states:{plans:s.plansState||'loading',reports:s.reportsState,actions:s.actionsState,criticalControls:op('criticalControls'),findings:op('findings'),incidents:op('incidents')}};
}
const button=(label,attr='',primary=false)=>'<button type="button" class="'+(primary?'primary':'secondary')+'" '+attr+'>'+E(label)+'</button>';
const label=(key,value)=>'<span class="v33-badge">'+E(key)+' · '+E(value)+'</span>';
const metrics=items=>'<div class="v33-metrics">'+items.map(([k,v,t])=>'<article class="v33-metric '+(t||'neutral')+'"><span>'+E(k)+'</span><strong>'+E(v)+'</strong></article>').join('')+'</div>';
const select=(title,id,opts,val)=>'<label>'+E(title)+'<select id="'+id+'">'+opts.map(([k,v])=>'<option value="'+E(k)+'"'+(k===val?' selected':'')+'>'+E(v)+'</option>').join('')+'</select></label>';
const table=(head,rows)=>'<div class="v33-table"><table><thead><tr>'+head.map(x=>'<th scope="col">'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
const td=v=>'<td>'+E(v)+'</td>',raw=v=>'<td>'+v+'</td>',empty=m=>'<div class="v33-empty">'+E(m)+'</div>';
const meter=(v)=>v==null?'<span class="v40-score">Sin indicador</span>':'<div class="v40-score"><progress value="'+v+'" max="100" aria-label="Cumplimiento '+v+' por ciento"></progress><b>'+v+' %</b></div>';
function link(kind,id,name='Abrir registro'){refs.push({kind,id});return button(name,'data-v40-ref="'+(refs.length-1)+'"')}
const sourceNames={plans:'Programas',reports:'Formatos',actions:'Acciones',criticalControls:'Evaluaciones críticas',findings:'Hallazgos avanzados',incidents:'Incidentes'};
function coverage(s,keys){const unavailable=keys.filter(k=>s.states[k]!=='ready');return '<p class="v33-scope">'+E(s.scopeLabel)+' · '+E(state.period)+' · Corte '+E(today())+'</p>'+(unavailable.length?'<p class="v33-warning" role="status">Fuentes no disponibles: '+unavailable.map(k=>E(sourceNames[k])).join(', ')+'. No se interpretan como cero.</p>':'')}
function optionsForPeriod(model,selected){return [['','Seleccionar responsable'],...model.rows.map(r=>[r.id,r.name+' · '+r.department])]}
function results(s,p=state.period){return ids(s,p,deps())}
function personView(s){
 const m=results(s);let r=m.rows.find(x=>x.id===state.person);if(!r&&m.rows.length===1){r=m.rows[0];state.person=r.id}
 const bar=coverage(s,['plans','reports','actions','criticalControls'])+'<div class="v33-toolbar">'+select('Responsable / programa','v40Person',optionsForPeriod(m),state.person)+(U().role==='admin'&&can('program')?button('Administrar metas','data-v40-route="team"'):'')+'</div>';
 const note='<p class="v33-note">IDS propuesto: promedio de desempeño preventivo ponderado y atención oportuna de acciones. No hay IDS final cuando falta alguno. Las metas provienen del programa registrado; un excedente no compensa otros factores. No se puntúa la ausencia de incidentes ni el número de lesiones. La evaluación reconoce registros documentados, no competencia ni seguridad de un área.</p>';
 if(!r)return bar+note+empty(m.ambiguous.length?'Hay programas sin identidad/departamento verificable o duplicados. Corrige su asignación en Responsables y metas.':'Selecciona un programa mensual con responsable y departamento asignados.');
 const previous=n=>{let p=state.period+'-01';for(let i=0;i<n;i++)p=C.addDays(p,-1).slice(0,7)+'-01';return p.slice(0,7)};
 const trend=[previous(2),previous(1),state.period].map(p=>{const a=results(s,p).rows.find(x=>x.accountId===r.accountId&&x.departmentId===r.departmentId);return [p,score(a?.preventive),score(a?.actionScore),score(a?.score)]});
 return bar+metrics([['IDS combinado',score(r.score)],['Prevención',score(r.preventive)],['Acciones en plazo',score(r.actionScore)],['Acciones elegibles',r.due??'—']])+note+
  '<h3>'+E(r.name)+' · '+E(r.level)+'</h3><p class="v33-note">'+E(r.department)+' · Cierres oportunos '+E(r.credited??'—')+' de '+E(r.due??'—')+'</p>'+
  table(['Factor','Meta','Real','Peso','Cumplimiento'],r.cells.map(c=>'<tr>'+td(c.label)+td(c.goal)+td(c.actual??'—')+td(c.weight)+raw(meter(c.score))+'</tr>'))+
  '<h3>Comparación de tres periodos</h3>'+table(['Mes','Prevención','Acciones','IDS'],trend.map(row=>'<tr>'+row.map(td).join('')+'</tr>'))+
  (U().role==='admin'?button('Configurar ponderación y meta crítica','data-v40-config="'+E(r.id)+'"',true):'')+
  (m.ambiguous.length?'<p class="v33-warning">'+m.ambiguous.length+' programa(s) excluidos por identidad o asignación ambigua.</p>':'');
}
function unitView(s){
 const m=results(s),rows=m.groups.filter(a=>!state.filter||a.dimension===state.filter);
 return coverage(s,['plans','reports','actions','criticalControls'])+'<div class="v33-toolbar">'+select('Agrupar por','v40Filter',[['','Departamento y nivel'],['department','Departamento'],['level','Nivel de programa']],state.filter)+'</div>'+
 '<p class="v33-note">Agrupación por departamento e indicador de nivel KPI 1/2 del programa. No presupone subordinación ni colaboradores directos; no atribuye resultados sin identidad vinculada. Los parciales indican cuántos programas aportan datos.</p>'+
 metrics([['Programas identificados',m.rows.length],['Excluidos / ambiguos',m.ambiguous.length,'amber'],['Con IDS combinado',m.rows.filter(r=>r.score!==null).length]])+
 (rows.length?table(['Unidad / nivel','Programas puntuados','Prevención','Atención de acciones','IDS'],rows.map(r=>'<tr>'+td(r.label)+td(r.scored+' / '+r.people)+raw(meter(r.preventive))+raw(meter(r.actionScore))+raw(meter(r.score))+'</tr>')):empty('No hay programas identificados en el periodo.'))+
 '<h3>Detalle de responsables</h3>'+(m.rows.length?table(['Responsable','Departamento','Nivel','Prevención','Acciones','IDS'],m.rows.map(r=>'<tr>'+raw(button(r.name,'data-v40-person="'+E(r.id)+'"'))+td(r.department)+td(r.level)+td(score(r.preventive))+td(score(r.actionScore))+td(score(r.score))+'</tr>')):empty('Sin responsables con programa identificado.'));
}
function tasksView(s){
 const allowAll=U().role==='admin'||U().permissions?.view_all===true,account=s.scope||state.taskAccount||(allowAll?'':U().id);
 const people=new Map(s.plans.map(p=>[p.assignedAccountId,p.person]));for(const a of s.actions){if(a.assignedAccountId&&a.owner)people.set(a.assignedAccountId,a.owner)}
 const result=taskRows(s.actions,account,state.period),rows=result.filter(r=>!state.filter||r.state===state.filter||(state.filter==='Atrasada'&&r.late));
 const known=s.states.actions==='ready',count=k=>known?result.filter(r=>r.state===k).length:'—';
 const plans=s.plans.filter(p=>p.period===state.period&&(!account||p.assignedAccountId===account)),tareo=plans.find(p=>p.id===state.person)||(plans.length===1?plans[0]:null);
 if(tareo)state.person=tareo.id;
 return coverage(s,['actions','plans'])+
 '<div class="v33-toolbar">'+(allowAll&&!s.scope?select('Cuenta / responsable','v40TaskAccount',[['','Todas las autorizadas'],[U().id,'Mi cuenta'],...[...people].filter(([k])=>k&&k!==U().id).map(([k,v])=>[k,v])],state.taskAccount):'')+select('Estado','v40Filter',[['','Todos'],['Vencida','Vencidas'],['Pendiente','Pendientes'],['Por verificar','Por verificar (incluye atrasadas)'],['Atrasada','Todos los atrasos'],['Cerrada','Cerradas']],state.filter)+(can('actions')&&can('edit_actions')?button('Nueva acción','data-v40-new-action',true):'')+'</div>'+
 metrics([['Total',known?result.length:'—'],['Vencidas',count('Vencida'),'red'],['Pendientes',count('Pendiente'),'amber'],['Por verificar',count('Por verificar')],['Cerradas',count('Cerrada'),'green']])+
 '<p class="v33-note">Las acciones vencidas por verificar conservan su etapa y se marcan atrasadas. Se incluyen compromisos abiertos anteriores; los cerrados se muestran por fecha compromiso del mes. Solicitante identificado por cuenta de origen, no por semejanza de nombres.</p>'+
 (rows.length?table(['Folio / origen','Descripción','Responsable / relación','Vencimiento','Avance','Estado','Acción'],rows.map(r=>'<tr>'+raw('<strong>'+E(r.folio||r.id)+'</strong><small>'+E(r.source)+'</small>')+td(r.description)+raw(E(r.owner)+'<small>'+E(r.role)+'</small>')+td(r.due||'No documentada')+td(r.progress==null?'—':r.progress+' %')+raw(label(r.state,r.late?'Atrasada':r.state==='Cerrada'?'Cierre registrado':'En atención'))+raw(link('actions',r.id))+'</tr>')):empty(known?'No hay acciones en la selección.':'Acciones no disponibles.'))+
 '<h3>Tareo del programa mensual</h3><div class="v33-toolbar">'+select('Programa','v40Person',[['','Seleccionar'],...plans.map(p=>[p.id,p.person+' · '+C.areaOf(p,deps()).department])],tareo?.id||'')+(tareo&&U().role==='admin'?button('Editar tareo','data-v40-tareo="'+E(tareo.id)+'"',true):'')+'</div>'+
 '<p class="v33-note">Solo jornadas registradas. Los turnos programados no prueban asistencia; no se infieren días laborados ni descansos.</p>'+
 (tareo?'<div class="v40-tareo">'+days(state.period).map(date=>'<div><b>'+date.slice(8)+'</b><span>'+E(tareo.tareo?.[date]||'Sin registro')+'</span></div>').join('')+'</div>':empty('Selecciona un programa con acceso autorizado.'));
}
function locView(s){
 const locations=core.locations(s,deps()).filter(r=>!state.department||r.departmentId===state.department),rows=hallazgos(s,state.period).filter(r=>!state.department||dept(r,deps())===state.department);
 return coverage(s,['reports','findings','criticalControls','incidents'])+'<div class="v33-toolbar">'+select('Departamento','v40Department',[['','Todos'],...deps().map(x=>[x.id,x.name])],state.department)+
 (permittedNew()?button('Registrar acto o condición','data-v40-new="unsafe"',true)+button('Registrar inspección','data-v40-new="inspection"'):'')+'</div>'+
 '<p class="v33-note">Catálogo reutilizable derivado de ubicaciones documentadas en formatos finalizados y registros de operación crítica. No se inventan niveles, vetas ni labores. Para incorporar una ubicación nueva, regístrala en un formato autorizado y completa sus datos; los registros históricos no se reescriben.</p>'+
 (locations.length?table(['Departamento','Ubicación documentada','Registros de origen','Reutilizar'],locations.map(l=>'<tr>'+td(l.department)+td(l.label)+td(l.refs.length)+raw(permittedNew()?button('Nuevo hallazgo aquí','data-v40-location="'+E(l.key)+'"'):link(l.refs[0].kind,l.refs[0].id))+'</tr>')):empty('Sin ubicaciones documentadas en el alcance.'))+
 '<h3>Actos, condiciones y observaciones del mes</h3>'+(rows.length?table(['Folio','Fecha','Clasificación','Ubicación','Descripción','Estado','Origen'],rows.map(r=>'<tr>'+td(r.folio||r.id)+td(r.date)+td(r.hazardType||r.typeLabel||'Sin clasificar')+td(location(r,deps())?.label||r.place||'Sin ubicación')+raw(E(r.condition||r.activity||r.eventDescription||'Consultar formato')+'<small>'+E(r.riskLevel||'Prioridad no documentada')+'</small>')+td(r.status)+raw(link('reports',r.id))+'</tr>')):empty('Sin formatos de hallazgos en el mes.'));
}
const flashClasses=['Primeros auxilios','Atención médica / trabajo restringido','Lesión con tiempo perdido','Fatalidad','Daño a maquinaria o vehículo','Daño a instalaciones o propiedad','Casi accidente de alto potencial','Casi accidente','Evento ambiental','Otra / pendiente de clasificación'];
function flashView(s){
 const rows=flashes(s,state.period).filter(r=>!state.filter||r.eventClass===state.filter),f=flashes(s,state.period),ready=s.states.reports==='ready';
 return coverage(s,['reports'])+metrics([['Reportes flash',ready?f.length:'—'],['Finalizados',ready?f.filter(r=>r.status==='Finalizado').length:'—'],['Borradores',ready?f.filter(r=>r.status==='Borrador').length:'—']])+
 '<p class="v33-note">Reporte inicial, no conclusión de la investigación. No sustituye protocolos de emergencia, atención ni notificación oficial. No capture diagnósticos, datos médicos sensibles ni documentos personales. La clasificación definitiva la valida Seguridad.</p>'+
 '<div class="v33-toolbar">'+select('Clase del nuevo reporte','v40FlashClass',[['','Seleccionar clase'],...flashClasses.map(n=>[n,n])],state.class)+(permittedNew()?button('Abrir Flash Report','data-v40-flash-new',true):'')+(can('ops_critical')?button('Investigación de incidentes','data-v40-route="opsIncidents"'):'')+select('Filtrar historial','v40Filter',[['','Todos'],...flashClasses.map(n=>[n,n])],state.filter)+'</div>'+
 (rows.length?table(['Folio','Fecha','Clase preliminar','Equipo / ubicación','Gravedad','Estado','Registro'],rows.map(r=>'<tr>'+raw('<strong>'+E(r.folio||r.id)+'</strong><small>'+E(r.eventTitle)+'</small>')+td(r.date)+td(r.eventClass||r.eventType||'Sin clasificar')+td([r.equipmentId,location(r,deps())?.label].filter(Boolean).join(' · '))+td(r.flashSeverity||'Pendiente')+td(r.status)+raw(link('reports',r.id))+'</tr>')):empty('No hay reportes flash en la selección.'))+
 '<p class="v33-note">Las fotografías, evidencias y compromisos se adjuntan y guardan en el formato original. Los Flash Report no se suman automáticamente a los incidentes investigados, para evitar duplicidades.</p>';
}
function reportModel(s,p=state.period){
 const m=results(s,p),tasks=taskRows(s.actions,s.scope,p),fl=flashes(s,p),controlCount=s.states.criticalControls==='ready'?s.criticalControls.filter(r=>day(r.date).startsWith(p+'-')).length:null,flCount=s.states.reports==='ready'?fl.length:null;
 return {period:p,cut:m.cut,scope:s.scopeLabel,states:s.states,m,tasks,controlCount,flCount,flashFinal:s.states.reports==='ready'?fl.filter(r=>r.status==='Finalizado').length:null,hallCount:s.states.reports==='ready'?hallazgos(s,p).filter(r=>r.status==='Finalizado').length:null};
}
function reportsView(s){
 const v=reportModel(s),m=v.m;
 return coverage(s,['plans','reports','actions','criticalControls'])+metrics([['Programas con IDS',m.rows.filter(r=>r.score!==null).length],['Controles registrados',v.controlCount??'—'],['Hallazgos finalizados',v.hallCount??'—'],['Flash Report',v.flCount??'—']])+
 '<div class="v33-toolbar">'+button('Descargar PDF carta','data-v40-export="pdf"',true)+button('Descargar Excel (.xlsx)','data-v40-export="xlsx"')+'</div>'+
 '<p class="v33-note">Exportaciones para revisión interna: solo el alcance autorizado, con evidencia de cobertura, periodo y metodología; sin nombres de afectados, diagnósticos, fotografías ni credenciales. Los indicadores sin denominador quedan sin evaluar. El archivo Excel incluye datos editables, sin macros.</p>'+
 '<h3>Consolidado por departamento</h3>'+(m.groups.filter(x=>x.dimension==='department').length?table(['Departamento','Programas','Prevención','Acciones','IDS'],m.groups.filter(x=>x.dimension==='department').map(r=>'<tr>'+td(r.label)+td(r.people)+raw(meter(r.preventive))+raw(meter(r.actionScore))+raw(meter(r.score))+'</tr>')):empty('Sin programas identificados.'));
}
const views={ids:personView,unit:unitView,tasks:tasksView,locations:locView,flash:flashView,reports:reportsView};
function render(){
 if(!dialog?.open||!active()||state.editing||state.busy)return;const s=data();refs=[];
 by('v40Title').textContent=titles[state.tab];by('v40Tabs').innerHTML=Object.entries(titles).map(([k,v])=>'<button role="tab" type="button" data-v40-tab="'+k+'" aria-selected="'+(state.tab===k)+'" class="'+(state.tab===k?'selected':'')+'">'+E(v)+'</button>').join('');
 by('v40Body').innerHTML='<div class="v33-toolbar"><label>Periodo<input id="v40Period" type="month" min="2000-01" max="2099-12" value="'+E(state.period)+'"></label></div>'+(s?views[state.tab](s):empty('Esperando fuentes autorizadas. No se muestran datos de otra sesión.'));
}
function notify(v){const el=by('v40Status');if(el)el.textContent=v||''}
function open(tab){if(!active()||!views[tab])return false;state.tab=tab;state.period=periodOK(by('period')?.value)?by('period').value:today().slice(0,7);state.filter='';state.editing=false;state.context=context();state.account=U().id;if(!dialog.open)dialog.showModal();render();return true}
function route(view){dialog.close();const permission={team:'program',actions:'actions',reports:'reports',opsControls:'ops_critical',opsIncidents:'ops_critical',advancedFindings:'reports'}[view];if(!permission||!can(permission))return;const b=d.querySelector('[data-view="'+view+'"]');if(b&&!b.hidden&&b.getClientRects().length)b.click();else if(typeof g.navigate==='function')g.navigate(view)}
function record(ref){
 const s=data();if(!s||!ref)return;
 if(ref.kind==='reports'&&s.reports.some(r=>r.id===ref.id)&&can('reports')){if(can('edit_reports')&&typeof g.openReport==='function'){dialog.close();g.openReport(ref.id)}else route('reports')}
 if(ref.kind==='actions'&&s.actions.some(r=>r.id===ref.id)&&can('actions')){if(can('edit_actions')&&typeof g.openWorkspaceAction==='function'){dialog.close();g.openWorkspaceAction(ref.id)}else route('actions')}
 if(ref.kind==='criticalControls'&&s.criticalControls.some(r=>r.id===ref.id))route('opsControls');
 if(ref.kind==='findings'&&s.findings.some(r=>r.id===ref.id))route('advancedFindings');
 if(ref.kind==='incidents'&&s.incidents.some(r=>r.id===ref.id))route('opsIncidents');
}
function editPlan(id,kind){
 const s=data(),p=s?.plans.find(x=>x.id===id);if(!p||U()?.role!=='admin'||typeof g.SMSaveManagementPlan!=='function'||p.period!==state.period)return;
 state.editing=true;const ctx=context(),form=d.createElement('form');form.className='v40-edit';
 form.innerHTML='<h3>'+E(kind==='tareo'?'Registro de tareo':'Configuración IDS')+' · '+E(p.person)+'</h3><p class="v33-note">Los cambios se guardan en el programa mensual existente. No modifican los resultados originales.</p>'+
 (kind==='tareo'?'<div class="v40-tareo-edit">'+days(p.period).map(date=>'<label>'+date+'<select name="day-'+date+'"><option value="">Sin registro</option>'+tareoStates.filter(v=>date<=today()||futureAllowed.includes(v)).map(v=>'<option'+(p.tareo?.[date]===v?' selected':'')+'>'+E(v)+'</option>').join('')+'</select></label>').join('')+'</div>':
 '<label>Meta mensual de evaluaciones de controles críticos v34+ (0 = sin meta)<input name="critical" type="number" min="0" max="500" step="1" value="'+E(p.idsCriticalTarget??0)+'" required></label><div class="v40-tareo-edit">'+factors.map(([k,v])=>'<label>'+E(v)+' · peso relativo<input name="weight-'+k+'" type="number" min="1" max="100" step="1" value="'+E(p.idsWeights?.[k]??1)+'" required></label>').join('')+'</div><p class="v33-note">La meta de los demás factores se ajusta en Responsables y metas. Los pesos se normalizan únicamente entre factores con metas positivas.</p>')+
 '<div class="v33-toolbar"><button class="primary" type="submit">Guardar programa</button>'+button('Cancelar','data-v40-cancel-edit')+'</div><p role="status" data-v40-edit-status></p>';
 by('v40Body').replaceChildren(form);
 form.onsubmit=async e=>{e.preventDefault();if(state.busy||context()!==ctx||!active()||!form.reportValidity())return;
   let patch;if(kind==='tareo')patch={tareo:Object.fromEntries(days(p.period).map(date=>[date,form.elements['day-'+date].value]).filter(([,v])=>v))};
   else patch={idsCriticalTarget:Number(form.elements.critical.value),idsWeights:Object.fromEntries(factors.map(([k])=>[k,Number(form.elements['weight-'+k].value)]))};
   const valid=validatePlanPatch(p,patch);if(!valid.ok){form.querySelector('[data-v40-edit-status]').textContent=valid.error;return}
   state.busy=true;const submit=form.querySelector('[type=submit]');submit.disabled=true;
   try{await g.SMSaveManagementPlan(id,p.revision||0,patch);if(context()===ctx&&dialog.open){state.editing=false;notify('Programa actualizado y guardado.')}}catch(error){form.querySelector('[data-v40-edit-status]').textContent=error.message}finally{state.busy=false;submit.disabled=false;render()}
 };
}
function sheets(v){
 const m=v.m;
 return [
 {name:'Resumen',widths:[37,75],rows:[['Indicador','Valor'],['Periodo',v.period],['Corte',v.cut],['Alcance',v.scope],['Programas identificados',m.rows.length],['Programas ambiguos excluidos',m.ambiguous.length],['Controles registrados',v.controlCount],['Hallazgos finalizados',v.hallCount],['Flash Report (fuente separada)',v.flCount],...Object.entries(v.states).map(([k,x])=>[sourceNames[k]||k,x]),['Método','Prevención ponderada con metas explícitas, acciones cerradas y verificadas en plazo. IDS promedio 50/50 solo con ambos indicadores. No es autorización de trabajo.']]},
 {name:'IDS individual',widths:[35,29,29,16,16,16,16,16],rows:[['Responsable','Departamento','Nivel','Prevención %','Acciones %','IDS %','Elegibles','En plazo'],...m.rows.map(r=>[r.name,r.department,r.level,r.preventive,r.actionScore,r.score,r.due,r.credited])]},
 {name:'Factores IDS',widths:[32,30,40,12,12,12,14],rows:[['Responsable','Departamento','Factor','Meta','Real','Peso','Crédito'],...m.rows.flatMap(r=>r.cells.map(c=>[r.name,r.department,c.label,c.goal,c.actual,c.weight,c.credit]))]},
 {name:'Consolidado',widths:[26,35,15,15,15,15,15],rows:[['Agrupación','Unidad o nivel','Programas','Puntuados','Prevención %','Acciones %','IDS %'],...m.groups.map(r=>[r.dimension==='level'?'Nivel':'Departamento',r.label,r.people,r.scored,r.preventive,r.actionScore,r.score])]},
 {name:'Acciones',widths:[22,32,60,16,20,16,16],rows:[['Folio','Responsable','Origen','Compromiso','Estado','Atrasada','Avance %'],...v.tasks.map(r=>[r.folio||r.id,r.owner,r.source||'Sin origen',r.due,r.state,r.late?'Sí':'No',r.progress??null])]},
 {name:'Tareo registrado',widths:[35,29,18,30],rows:[['Responsable','Departamento','Fecha','Estado'],...m.rows.flatMap(r=>Object.entries(r.plan.tareo||{}).filter(([k,x])=>k.startsWith(v.period+'-')&&tareoStates.includes(x)).map(([k,x])=>[r.name,r.department,k,x]))]}
 ];
}
async function exportPDF(v){
 const lib=g.PDFLib;if(!lib)throw Error('Generador PDF no disponible.');
 const pdf=await lib.PDFDocument.create(),f=await pdf.embedFont(lib.StandardFonts.Helvetica),b=await pdf.embedFont(lib.StandardFonts.HelveticaBold),rgb=lib.rgb,ink=rgb(.10,.18,.23),muted=rgb(.32,.39,.44),white=rgb(1,1,1),gold=rgb(.74,.57,.28),green=rgb(.18,.53,.39);let p,y;
 const txt=x=>String(x??'—').normalize('NFC').replace(/[–—]/g,'-').replace(/[^\x20-\x7e\xa0-\xff\n]/g,' ');
 const draw=(s,x,yy,size=10,font=f,color=ink)=>p.drawText(txt(s),{x,y:yy,size,font,color});
 const page=()=>{p=pdf.addPage([612,792]);p.drawRectangle({x:0,y:724,width:612,height:68,color:ink});p.drawRectangle({x:0,y:722,width:612,height:2,color:gold});draw('CENTINELA | SIERRA MADRE',36,760,16,b,white);draw('GESTIÓN PREVENTIVA · '+v.period,36,741,10,f,white);y=697};
 const line=(s,size=10,font=f)=>{let words=txt(s).split(/\s+/),current='';const lines=[];for(const word of words){if(f.widthOfTextAtSize(current+' '+word,size)>540){if(current)lines.push(current);current=''}if(f.widthOfTextAtSize(word,size)>540){let chunk='';for(const ch of word){if(f.widthOfTextAtSize(chunk+ch,size)>540){lines.push(chunk);chunk=''}chunk+=ch}current=chunk}else current+=(current?' ':'')+word}if(current)lines.push(current);for(const l of lines){if(y<52)page();draw(l,36,y,size,font);y-=size+5}};
 const head=s=>{if(y<92)page();y-=9;line(s,13,b);y-=4};
 page();line('Informe de desempeño y operación',17,b);line('Alcance: '+v.scope+' | Corte: '+v.cut);line('Programas identificados: '+v.m.rows.length+' | Excluidos por identidad: '+v.m.ambiguous.length);line('Controles: '+(v.controlCount??'Sin datos')+' | Hallazgos: '+(v.hallCount??'Sin datos')+' | Flash: '+(v.flCount??'Sin datos'));line('Fuentes: '+Object.entries(v.states).map(([k,x])=>(sourceNames[k]||k)+': '+x).join(' · '));
 head('Consolidado por departamento');
 for(const r of v.m.groups.filter(x=>x.dimension==='department')){
   if(y<95)page();line(r.label+' | '+r.scored+'/'+r.people+' programas puntuados',11,b);line('Prevención: '+score(r.preventive)+' | Acciones: '+score(r.actionScore)+' | IDS: '+score(r.score));if(r.preventive!==null){p.drawRectangle({x:36,y:y-1,width:540,height:8,color:rgb(.88,.91,.92)});p.drawRectangle({x:36,y:y-1,width:540*r.preventive/100,height:8,color:green});y-=16}
 }
 if(!v.m.groups.length)line('Sin programas identificados.');
 head('Responsables y factores');
 for(const r of v.m.rows){line(r.name+' | '+r.department+' | IDS '+score(r.score),11,b);line('Prevención '+score(r.preventive)+' · Acciones '+score(r.actionScore)+' · '+(r.credited??'—')+'/'+(r.due??'—')+' en plazo');for(const c of r.cells)line(c.label+': '+(c.actual??'—')+'/'+c.goal+' · peso '+c.weight+' · '+score(c.score),9);y-=5}
 head('Acciones en seguimiento');for(const r of v.tasks)line([r.folio||r.id,r.owner,r.due||'Sin fecha',r.state,r.late?'Atrasada':'',r.source].filter(Boolean).join(' | '),9);
 if(!v.tasks.length)line(v.states.actions==='ready'?'Sin compromisos en el alcance.':'Fuente de acciones no disponible.');
 head('Metodología y límites');line('Prevención: promedio ponderado de ejecución acreditable por meta positiva; cada factor se limita a 100%. Acciones: cierres verificados dentro de fecha compromiso entre acciones exigibles del mes. IDS combinado: media de los dos; sin denominador no hay calificación. No se califican accidentes como incumplimiento personal. Flash e investigación son fuentes distintas. La consulta no sustituye evaluación en campo ni autorización.');
 const pages=pdf.getPages();pages.forEach((pg,i)=>{p=pg;draw('USO INTERNO · Centinela v40',36,23,8,f,muted);draw('Página '+(i+1)+' de '+pages.length,490,23,8,f,muted)});pdf.setTitle('Centinela | Informe de gestión '+v.period);return await pdf.save()
}
function download(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=d.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
async function exportFile(format){
 const s=data();if(!s||state.busy)return;const ctx=context(),v=reportModel(s);state.busy=true;notify('Preparando documento…');
 try{const bytes=format==='pdf'?await exportPDF(v):g.generateManagementWorkbook?.(sheets(v));if(!bytes)throw Error('Generador no disponible. Recarga la página.');
  if(active()&&context()===ctx&&dialog.open){download(bytes,'Centinela_Gestion_'+v.period+'.'+format,format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');notify('Documento generado.')}
 }catch(error){notify(error.message)}finally{state.busy=false}
}
function sync(){
 if(!root)return;const ctx=context();launcher.hidden=!active();const controls=launcher.querySelector('[data-v40-controls]');if(controls)controls.hidden=!can('ops_critical');
 if(dialog?.open&&(!active()||state.context!==ctx)){dialog.close();state.editing=false;state.busy=false;refs=[]}
 if(state.account!==U()?.id){state.account=U()?.id;state.person='';state.taskAccount='';state.department='';state.filter='';state.class='';}
 if(dialog?.open)render();
}
function mount(){
 root=by('appRoot');const dash=by('dashboard');if(!root||!dash||dialog)return;
 launcher=d.createElement('section');launcher.id='v40Management';launcher.className='v33-launcher';launcher.innerHTML='<div class="v33-launch-head"><div><span class="eyebrow">CENTINELA · GESTIÓN PREVENTIVA</span><h2>Desempeño y seguimiento operativo</h2><p>Indicadores, tareas y reportes con fuentes reales y alcance autorizado.</p></div><span class="v33-badge">v34–v40</span></div><div class="v40-launch-grid">'+Object.entries(titles).map(([k,v],i)=>'<button type="button" data-v40-launch="'+k+'"><span class="v33-launch-index">0'+(i+1)+'</span><strong>'+E(v)+'</strong><small>'+E(descriptions[k])+'</small></button>').join('')+'</div><div class="v33-toolbar">'+button('Evaluar controles críticos','data-v40-controls',true)+'</div>';
 const field=by('v33Operations');if(field)field.insertAdjacentElement('afterend',launcher);else dash.append(launcher);
 dialog=d.createElement('dialog');dialog.id='v40Dialog';dialog.className='v22-dialog v33-dialog';dialog.setAttribute('aria-labelledby','v40Title');dialog.innerHTML='<div class="dialog-top"><div><span class="eyebrow">CENTINELA · GESTIÓN PREVENTIVA</span><h2 id="v40Title">Gestión preventiva</h2></div><button type="button" class="close" data-v40-close aria-label="Cerrar gestión preventiva">×</button></div><div id="v40Tabs" class="v33-tabs" role="tablist" aria-label="Herramientas de gestión"></div><div id="v40Body" class="v33-body" role="tabpanel"></div><p id="v40Status" class="v33-status" role="status"></p>';root.append(dialog);
 launcher.onclick=e=>{const b=e.target.closest('button');if(!b||!active())return;if(b.dataset.v40Launch)open(b.dataset.v40Launch);else if(b.hasAttribute('data-v40-controls')&&can('ops_critical'))g.SMSafetyOpsUI?.openView('opsControls')};
 dialog.onclick=e=>{
   const b=e.target.closest('button');if(!b||!active()||context()!==state.context)return;
   if(b.hasAttribute('data-v40-close')){dialog.close();return}if(state.busy)return;
   if(b.hasAttribute('data-v40-cancel-edit')){state.editing=false;render();return}if(state.editing)return;
   if(b.dataset.v40Tab){if(views[b.dataset.v40Tab]){state.tab=b.dataset.v40Tab;state.filter='';render()}return}
   if(b.dataset.v40Ref!==undefined){record(refs[Number(b.dataset.v40Ref)]);return}
   if(b.dataset.v40Person){state.tab='ids';state.person=b.dataset.v40Person;state.filter='';render();return}
   if(b.dataset.v40Config){editPlan(b.dataset.v40Config,'ids');return}if(b.dataset.v40Tareo){editPlan(b.dataset.v40Tareo,'tareo');return}
   if(b.dataset.v40Route){route(b.dataset.v40Route);return}
   if(b.hasAttribute('data-v40-new-action')&&can('actions')&&can('edit_actions')&&typeof g.openWorkspaceAction==='function'){dialog.close();g.openWorkspaceAction(null);return}
   if(b.dataset.v40New&&permittedNew()&&['unsafe','inspection'].includes(b.dataset.v40New)){dialog.close();g.openReport(null,b.dataset.v40New);return}
   if(b.dataset.v40Location&&permittedNew()){const s=data(),loc=s&&locations(s,deps()).find(r=>r.key===b.dataset.v40Location);if(loc){dialog.close();g.openReport(null,'unsafe',{managementLocation:loc})}return}
   if(b.hasAttribute('data-v40-flash-new')&&permittedNew()){if(!flashClasses.includes(state.class)){notify('Selecciona la clase preliminar del incidente.');return}dialog.close();g.openReport(null,'flash',{flashClass:state.class});return}
   if(b.dataset.v40Export)exportFile(b.dataset.v40Export);
 };
 dialog.onchange=e=>{if(state.editing)return;const el=e.target;
  if(el.id==='v40Period'&&periodOK(el.value)){state.period=el.value;state.person=''}else if(el.id==='v40Person')state.person=el.value;else if(el.id==='v40Filter')state.filter=el.value;else if(el.id==='v40TaskAccount'){state.taskAccount=el.value;state.person=''}else if(el.id==='v40Department')state.department=el.value;else if(el.id==='v40FlashClass')state.class=el.value;else return;render()};
 dialog.addEventListener('close',()=>{state.editing=false;refs=[];notify('')});new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
 d.addEventListener('change',e=>{if(['userScope','supervisorFilter','period'].includes(e.target.id))sync()});for(const ev of ['sm:auth','sm:executive','sm:field-source'])g.addEventListener(ev,sync);sync();
}
g.SMManagementUI={open,render,reportModel,sheets,exportPDF};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(globalThis);
