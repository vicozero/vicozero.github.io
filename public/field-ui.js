/* CENTINELA v29–v33 · five tools over existing authorized records. */
(function(g){
'use strict';
const C=g.SMFieldCore,Q=g.SMFieldQR,d=g.document;
if(!C||!Q||!d||g.SMFieldUI)return;
const by=id=>d.getElementById(id), E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), list=v=>Array.isArray(v)?v:[], user=()=>g.AUTH?.user,can=k=>!!user()&&user().active!==false&&(user().role==='admin'||user().permissions?.[k]===true);
const names={risk:'Mapa de riesgos',qr:'Inspecciones QR',validity:'Vigencias',calendar:'Calendario preventivo',incidents:'Estadísticas de incidentes'};
const descriptions={risk:'Localiza señales de atención por área y departamento.',qr:'Etiquetas imprimibles y captura desde cámara del teléfono.',validity:'Capacitaciones, documentos, permisos y autorizaciones registradas.',calendar:'Compromisos, pláticas, registros y vencimientos por fecha.',incidents:'Tendencia anual, tipo, severidad y departamento.'};
const state={tab:'risk',account:'',period:'',year:'',riskKey:'',validFilter:'',validQuery:'',calendarKind:'',date:'',qrDept:'',busy:false,context:'',rendering:false};
let dialog,root,launcher,qrEntry,scopeObserver,links=[],validityRefs=[];
const active=()=>!!user()&&user().active!==false&&root&&!root.hidden;
const departments=()=>list(g.SMDepartments?.catalog?.()||g.SM_DEPARTMENTS||g.SAFETY?.departments).filter(x=>x.activo!==false);
const allowedDepartments=()=>departments().filter(x=>C.departmentAllowed(user(),x));
const tabAllowed=tab=>tab==='qr'?can('reports')&&can('edit_reports'):can('dashboard');
const safeScope=()=>JSON.stringify([user()?.id,user()?.role,user()?.permissions,user()?.restrictUnits,user()?.allowedUnitIds,user()?.allowedUnits,g.SM_SCOPE_ACCOUNT||'',by('supervisorFilter')?.value||'']);
function sources(){
 const u=user(),s=g.SMFieldWorkspace?.();if(!active()||!can('dashboard')||!s||s.accountId!==u.id)return null;
 const o=g.SMSafetyOpsUI?.state,ok=o?.loaded&&o.accountId===u.id,dep=allowedDepartments();
 const scope={account:s.scope,supervisor:s.query,user:u};
 const allowed=r=>!u.restrictUnits||u.role==='admin'||dep.some(x=>x.id===C.areaOf(r,departments()).departmentId);
 const ops=k=>ok&&!list(o.unavailableCollections).includes(k)?C.scoped(o.data[k],scope).filter(allowed):[];
 const status=k=>!ok?'loading':list(o.unavailableCollections).includes(k)?'error':'ready';
 const training=g.SMTrainingCalendar?.snapshot?.(),ts=training?.accountId===u.id?training.state:'loading';
 const reports=s.reportsState==='ready'?list(s.reports).filter(allowed):[], actions=s.actionsState==='ready'?list(s.actions).filter(allowed):[];
 return {reports,actions,findings:ops('findings'),criticalControls:ops('criticalControls'),incidents:ops('incidents'),contractors:ops('contractors'),workPermits:ops('workPermits'),
  schedules:ts==='ready'?C.scoped(training.schedules,scope).filter(allowed):[],states:{reports:s.reportsState,actions:s.actionsState,findings:status('findings'),criticalControls:status('criticalControls'),incidents:status('incidents'),contractors:status('contractors'),workPermits:status('workPermits'),schedules:ts},
  filtered:!!s.query||!!(s.scope&&(u.role==='admin'||u.permissions?.view_all)),scopeLabel:[s.scope&&by('userScope')?.selectedOptions?.[0]?.textContent,s.query?'Supervisor: '+s.query:''].filter(Boolean).join(' · ')||(u.role==='admin'||u.permissions?.view_all?'Vista general autorizada':'Mis registros autorizados')};
}
const sourceNames={reports:'Formatos',actions:'Acciones',findings:'Hallazgos',criticalControls:'Controles críticos',incidents:'Incidentes',contractors:'Contratistas',workPermits:'Permisos',schedules:'Pláticas programadas'};
function coverage(s,keys){
 const omitted=keys.filter(k=>s.states[k]!=='ready');
 return '<p class="v33-scope"><strong>'+E(s.scopeLabel)+'</strong> · Corte '+E(C.today())+'</p>'+(omitted.length?'<p class="v33-warning" role="status">Consulta parcial. No se interpretan como cero: '+omitted.map(k=>E(sourceNames[k])+' ('+E(({loading:'pendiente de consultar',error:'no disponible',denied:'sin permiso'})[s.states[k]]||'no disponible')+')').join(', ')+'.</p>':'<p class="v33-note">Fuentes disponibles para el alcance seleccionado. Los datos faltantes o no registrados no implican ausencia de riesgo.</p>');
}
function metrics(items){return '<div class="v33-metrics">'+items.map(([label,value,tone])=>'<article class="v33-metric '+E(tone||'neutral')+'"><span>'+E(label)+'</span><strong>'+E(value)+'</strong></article>').join('')+'</div>'}
function button(label,attrs='',className='secondary'){return '<button type="button" class="'+className+'" '+attrs+'>'+E(label)+'</button>'}
function route(name,label){return button(label,'data-field-route="'+E(name)+'"')}
function select(label,id,opts,current){return '<label>'+E(label)+'<select id="'+E(id)+'">'+opts.map(([k,v])=>'<option value="'+E(k)+'"'+(k===current?' selected':'')+'>'+E(v)+'</option>').join('')+'</select></label>'}
function empty(message){return '<div class="v33-empty">'+E(message)+'</div>'}
function link(kind,id,label='Abrir origen'){
 if(!id)return '';links.push({kind,id});return button(label,'data-field-record="'+(links.length-1)+'"','row-edit');
}
function typeRoute(kind){return ({findings:'advancedFindings',criticalControls:'opsControls',incidents:'opsIncidents',workPermits:'opsPermits',contractors:'opsContractors',talks:'talks',reports:'reports',actions:'actions'})[kind]}
function table(head,rows){return '<div class="v33-table"><table><thead><tr>'+head.map(h=>'<th scope="col">'+E(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'}
const td=v=>'<td>'+E(v)+'</td>', raw=v=>'<td>'+v+'</td>';
const chip=(status,tone='neutral')=>'<span class="v33-badge '+E(tone)+'">'+E(status)+'</span>';
function riskView(s){
 const keys=['findings','criticalControls','actions','incidents'],groups=C.riskMap(s,departments()),level=n=>['Sin señal registrada','Seguimiento','Atención alta','Atención crítica'][n]||'Seguimiento';
 const coveredDepartments=new Set(groups.map(r=>r.departmentId));
 const withoutSignals=allowedDepartments().filter(r=>!coveredDepartments.has(r.id));
 const current=groups.find(x=>x.key===state.riskKey);if(!current)state.riskKey='';
 const rowTone=n=>n===3?'red':n===2?'amber':'neutral';
 // Distinct sources can describe the same underlying event; do not sum them as events.
 return coverage(s,keys)+metrics([['Áreas con señales',groups.length],['Atención crítica',groups.filter(x=>x.level===3).length,'red'],['Atención alta',groups.filter(x=>x.level===2).length,'amber']])+
 '<p class="v33-note">Vista esquemática del catálogo y registros, no un plano de la mina ni una evaluación IPER. Colores por prioridad documentada, control incumplido o compromiso vencido; las fuentes pueden referirse al mismo evento.</p>'+
 '<div class="v33-toolbar">'+route('advancedFindings','Hallazgos')+route('opsControls','Controles críticos')+route('actions','Seguimiento')+'</div>'+
 (groups.length?'<div class="v33-areas">'+groups.map((r,i)=>'<button type="button" class="v33-area '+rowTone(r.level)+(r===current?' selected':'')+'" data-field-area="'+i+'" aria-pressed="'+(r===current)+'"><span>'+E(r.department)+'</span><strong>'+E(r.area)+'</strong>'+chip(level(r.level),rowTone(r.level))+'<small>'+r.counts.findings+' hallazgos · '+r.counts.criticalControls+' controles · '+r.counts.actions+' compromisos · '+r.counts.incidents+' incidentes</small></button>').join('')+'</div>':empty('No hay señales abiertas en las fuentes disponibles. No equivale a un área segura.'))+
 (withoutSignals.length?'<details class="v33-catalog"><summary>Otros departamentos del catálogo · sin señales abiertas en los datos disponibles ('+withoutSignals.length+')</summary><div class="v33-catalog-grid">'+withoutSignals.map(x=>'<span>'+E(x.name)+' · Sin señal registrada</span>').join('')+'</div></details>':'')+
 (current?'<h3>Detalle · '+E(current.area)+'</h3>'+table(['Registro','Señal documentada','Fecha','Origen'],current.records.sort((a,b)=>b.level-a.level).map(r=>'<tr>'+td(r.folio)+raw('<strong>'+E(r.reason)+'</strong><div>'+E(r.label)+'</div>')+td(r.date||'Sin fecha')+raw(link(r.kind,r.id))+'</tr>')):'<p class="v33-note">Selecciona una tarjeta para consultar sus registros de origen.</p>');
}
function editValidity(s,r){
 const original=s.contractors.find(x=>x.id===r.sourceId),u=user();
 if(!original||!r.itemKind||!can('ops_critical')||!(u.role==='admin'||original.ownerAccountId===u.id||original.assignedAccountId===u.id)||typeof g.SMSafetyOpsUI?.updateContractorValidity!=='function')return '';
 validityRefs.push({sourceId:r.sourceId,kind:r.itemKind,index:r.itemIndex,revision:r.sourceRevision||0,label:r.label,person:r.person,expiry:r.expiry});
 return button('Actualizar vigencia','data-field-validity-edit="'+(validityRefs.length-1)+'"','row-edit');
}
function validityView(s){
 const all=C.validityRows(s,departments()),q=C.norm(state.validQuery);
 const rows=all.filter(r=>(!state.validFilter||r.tone===state.validFilter)&&(!q||C.norm([r.person,r.label,r.department,r.kind,r.folio].join(' ')).includes(q)));
 return coverage(s,['reports','contractors','workPermits'])+metrics([['Vencidas / suspendidas',all.filter(r=>r.tone==='red').length,'red'],['Próximas · 30 días',all.filter(r=>r.tone==='amber').length,'amber'],['Revisión necesaria',all.filter(r=>r.tone==='neutral').length],['Dentro de vigencia',all.filter(r=>r.tone==='green').length,'green']])+
 '<p class="v33-note">La vigencia de capacitación se calcula a partir de formatos finalizados con aprobación y constancia declaradas; no valida por sí misma la competencia. Una plática no equivale a capacitación formal. El estado documental no es autorización operativa.</p>'+
 '<div class="v33-toolbar">'+select('Estado','v33ValidityFilter',[['','Todos'],['red','Vencidas / suspendidas'],['amber','Próximas'],['neutral','Revisión necesaria'],['green','Dentro de vigencia']],state.validFilter)+'<label>Buscar persona, documento o curso<input id="v33ValidityQuery" type="search" maxlength="120" value="'+E(state.validQuery)+'"></label>'+button('Descargar CSV','data-field-export="validity"')+(can('reports')&&can('edit_reports')?button('Registrar capacitación','data-field-training-new','primary'):'')+route('reports','Formatos de capacitación')+route('opsContractors','Contratistas')+route('opsPermits','Permisos')+'</div>'+
 (rows.length?table(['Persona / entidad','Documento o curso','Departamento','Vigencia','Estado','Origen'],rows.map(r=>'<tr>'+td(r.person)+raw('<strong>'+E(r.label)+'</strong><small>'+E(r.kind)+'</small>')+td(r.department)+td(r.expiry||'Sin fecha')+raw(chip(r.status,r.tone)+'<small>'+E(r.days==null?'':r.days<0?Math.abs(r.days)+' días después de la fecha':r.days+' días restantes')+'</small><small>'+E(r.evidence)+'</small>')+raw(link(r.kind==='Capacitación'?'reports':r.kind==='Permiso de trabajo'?'workPermits':'contractors',r.sourceId)+editValidity(s,r))+'</tr>')):empty('No hay vigencias documentadas con estos filtros.'));
}
function calendarView(s){
 const model=C.calendar(s,state.period,departments()),filtered=model.events.filter(x=>!state.calendarKind||x.kind===state.calendarKind),detail=state.date?filtered.filter(x=>x.date===state.date):filtered;
 const today=C.today();
 return coverage(s,['actions','reports','schedules','contractors','workPermits'])+
 '<div class="v33-toolbar"><label>Mes<input id="v33Month" type="month" min="2000-01" max="2099-12" value="'+E(state.period)+'"></label>'+button('Anterior','data-field-month="-1"')+button('Siguiente','data-field-month="1"')+select('Actividad','v33CalendarKind',[['','Todas'],['Compromiso','Compromisos'],['Plática programada','Pláticas'],['Formato','Formatos'],['Vigencia','Vencimientos']],state.calendarKind)+button('Actualizar pláticas','data-field-talk-refresh', 'secondary')+route('talks','Programar plática')+route('actions','Crear/atender compromiso')+button('Descargar CSV','data-field-export="calendar"')+(can('actions')&&can('edit_actions')&&state.date?button('Programar compromiso en este día','data-field-plan-day','primary'):'')+'</div>'+
 '<p class="v33-note">Metas mensuales sin día asignado no se convierten en eventos diarios. Los formatos muestran su fecha registrada, no una programación futura. '+model.missing+' compromiso(s) sin fecha válida no aparecen en el calendario.</p>'+
 '<div class="v33-calendar" role="group" aria-label="Calendario del mes">'+['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(n=>'<span class="v33-calendar-head">'+n+'</span>').join('')+
 model.days.map(x=>{const events=x.events.filter(e=>!state.calendarKind||e.kind===state.calendarKind),todayClass=x.date===today?' today':'';
 return '<button type="button" class="v33-day'+(x.outside?' outside':'')+todayClass+(x.date===state.date?' selected':'')+'" data-field-date="'+x.date+'" aria-pressed="'+(x.date===state.date)+'" aria-label="'+x.date+' · '+events.length+' actividades"><strong>'+Number(x.date.slice(8))+'</strong>'+(events.length?'<span class="v33-calendar-count">'+events.length+'</span><div class="v33-cal-label">'+events.slice(0,2).map(e=>'<small>'+E(e.kind)+'</small>').join('')+'</div>':'')+'</button>';
 }).join('')+'</div><div class="v33-toolbar"><h3>'+E(state.date||state.period)+' · '+detail.length+' registro(s)</h3>'+button('Ver todo el mes','data-field-date=""')+'</div>'+
 (detail.length?table(['Día','Actividad','Departamento','Estado','Origen'],detail.map(e=>'<tr>'+td(e.date)+raw('<strong>'+E(e.label)+'</strong><small>'+E(e.kind)+'</small>')+td(e.department)+td(e.status)+raw(link(e.source,e.id))+'</tr>')):empty('No hay actividades con fecha en la selección.'));
}
function barList(title,items){const max=Math.max(1,...items.map(x=>x.count));return '<article class="v33-chart-panel"><h3>'+E(title)+'</h3>'+(items.length?items.map(x=>'<div class="v33-bar"><div><span>'+E(x.label)+'</span><b>'+x.count+'</b></div><i style="--bar:'+Math.round(x.count/max*100)+'%"></i></div>').join(''):empty('Sin registros en la fuente disponible'))+'</article>'}
function incidentView(s){
 const m=C.incidentStats(s,state.year,departments()),ready=s.states.incidents==='ready',legacyReady=s.states.reports==='ready',max=Math.max(1,...m.bins.map(b=>Math.max(b.events,b.legacy)));
 return coverage(s,['incidents','reports'])+'<div class="v33-toolbar"><label>Año<input id="v33IncidentYear" type="number" min="2000" max="2099" value="'+E(state.year)+'"></label>'+route('opsIncidents','Registrar o investigar incidente')+route('reports','Formatos históricos')+button('Descargar CSV','data-field-export="incidents"')+'</div>'+
 metrics([['Eventos · operación crítica',ready?m.events:'—'],['Casi accidentes',ready?m.nearMisses:'—'],['Eventos abiertos',ready?m.open:'—','amber'],['Formatos históricos finalizados',legacyReady?m.legacy:'—']])+
 '<p class="v33-note">Las dos fuentes se muestran por separado: podrían describir los mismos eventos. No se suman. No se calculan tasas de frecuencia o gravedad sin horas-persona y datos validados. '+m.undated+' registro(s) sin fecha válida se excluyen de las gráficas.</p>'+
 '<article class="v33-chart-panel"><h3>Tendencia mensual '+E(state.year)+'</h3><div class="v33-chart-legend"><span>● Operación crítica</span><span>■ Formatos históricos</span></div><div class="v33-trend">'+m.bins.map((b,i)=>'<div class="v33-col"><div class="v33-columns"><span class="op" title="'+E(b.month+' · '+b.events+' eventos')+'" style="--height:'+Math.round(b.events/max*100)+'%">'+(ready?b.events:'—')+'</span><span class="legacy" title="'+E(b.month+' · '+b.legacy+' formatos')+'" style="--height:'+Math.round(b.legacy/max*100)+'%">'+(legacyReady?b.legacy:'—')+'</span></div><small>'+String(i+1).padStart(2,'0')+'</small></div>').join('')+'</div></article>'+
 '<div class="v33-chart-grid">'+barList('Tipo de evento',m.byType)+barList('Severidad registrada',m.bySeverity)+barList('Departamento',m.byDepartment)+'</div>'+
 '<h3>Eventos de operación crítica</h3>'+(m.rows.length?table(['Fecha','Folio','Tipo','Severidad','Estado','Departamento','Origen'],m.rows.map(r=>'<tr>'+td(C.day(r.date||r.datetime))+td(r.folio||r.id)+td(g.SMSafetyOpsCore?.INCIDENT_TYPES?.find(t=>t.id===r.eventType)?.name||r.eventType)+td(r.severity)+td(r.status)+td(C.areaOf(r,departments()).department)+raw(link('incidents',r.id))+'</tr>')):empty('No hay eventos disponibles en este año.'))+
 '<h3>Formatos históricos finalizados (separados)</h3>'+(m.legacyRows.length?table(['Fecha','Folio','Tipo','Severidad','Origen'],m.legacyRows.map(r=>'<tr>'+td(C.day(r.eventDate||r.date))+td(r.folio||r.id)+td(r.eventType)+td(r.severity)+raw(link('reports',r.id))+'</tr>')):empty('No hay formatos históricos disponibles en este año.'));
}
function qrURL(dept){const url=new URL('/',g.location.origin);url.searchParams.set('inspeccion',dept.id);return url.href}
function qrSvg(matrix){const n=matrix.length,p=matrix.flatMap((row,y)=>row.map((v,x)=>v?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'')).join('');return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(n+8)+' '+(n+8)+'" role="img" aria-label="Código QR de inspección" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="'+p+'"/></svg>'}
function qrView(){
 const deps=allowedDepartments(),dep=deps.find(d=>d.id===state.qrDept),url=dep?qrURL(dep):'';
 return '<p class="v33-note">El QR solo incluye un enlace público a Centinela y el identificador del departamento. No contiene registros, credenciales ni datos personales. La captura exige sesión y permiso de edición; no se guarda automáticamente.</p>'+
 '<div class="v33-toolbar">'+select('Departamento / área','v33QrDepartment',[['','Selecciona un departamento'],...deps.map(d=>[d.id,d.name])],dep?.id||'')+'</div>'+
 (dep?'<div class="v33-qr-preview"><div class="v33-qr-label"><span>SIERRA MADRE · CENTINELA</span><h3>'+E(dep.name)+'</h3>'+qrSvg(Q.encode(url))+'<strong>ESCANEA PARA INSPECCIONAR</strong><small>Inicia sesión · Completa y verifica el formato</small></div><div class="v33-qr-actions"><h3>Etiqueta para campo</h3><p>Imprime y coloca en un punto autorizado. La cámara del teléfono abre el formulario después de iniciar sesión.</p><label>Copias en PDF<select id="v33QrCopies"><option value="1">1 etiqueta</option><option value="4">4 etiquetas iguales</option></select></label>'+button('Descargar PDF carta','data-field-qr="pdf"','primary')+button('Descargar SVG vectorial','data-field-qr="svg"')+button('Copiar enlace','data-field-qr="copy"')+button('Abrir inspección ahora','data-field-qr="open"')+'<a class="v33-url" href="'+E(url)+'">'+E(url)+'</a><p class="v33-note">Sin conexión no se puede autenticar ni confirmar la sincronización.</p></div></div>':empty('Selecciona el departamento para generar su etiqueta.'));
}
function saveBlob(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=d.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
const csvCell=v=>'"'+(/^[\s\uFEFF]*[=+@\-\t\r]/.test(String(v??''))?"'":'')+String(v??'').replaceAll('"','""')+'"';
function saveCSV(rows,title){saveBlob('\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'Centinela_'+title+'.csv','text/csv;charset=utf-8')}
async function exportLabel(dep,copies){
 const lib=g.PDFLib;if(!lib)throw Error('Generador PDF no disponible. Utiliza SVG.');
 const pdf=await lib.PDFDocument.create(),font=await pdf.embedFont(lib.StandardFonts.Helvetica),bold=await pdf.embedFont(lib.StandardFonts.HelveticaBold),page=pdf.addPage([612,792]),matrix=Q.encode(qrURL(dep)),rgb=lib.rgb,ink=rgb(0.08,0.14,0.18),white=rgb(1,1,1),black=rgb(0,0,0);
 const clean=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'?');
 const centered=(s,x,y,w,f,size)=>{s=clean(s);while(f.widthOfTextAtSize(s,size)>w-14&&size>7)size--;if(f.widthOfTextAtSize(s,size)>w-14)s=s.slice(0,60)+'...';page.drawText(s,{x:x+(w-f.widthOfTextAtSize(s,size))/2,y,font:f,size,color:ink})};
 const w=copies===4?260:390,h=copies===4?340:500;
 for(let i=0;i<copies;i++){
  const x=copies===4?40+(i%2)*272:111,y=copies===4?408-Math.floor(i/2)*360:146,sz=copies===4?190:290,unit=sz/(matrix.length+8),left=x+(w-sz)/2,bottom=y+(h-sz)/2-8;
  page.drawRectangle({x,y,width:w,height:h,color:white,borderColor:ink,borderWidth:1});
  centered('SIERRA MADRE | CENTINELA',x,y+h-27,w,bold,12);centered(dep.name,x,y+h-49,w,bold,16);
  matrix.forEach((row,r)=>row.forEach((on,c)=>{if(on)page.drawRectangle({x:left+(c+4)*unit,y:bottom+(matrix.length+3-r)*unit,width:unit+.025,height:unit+.025,color:black})}));
  centered('ESCANEA PARA INSPECCIONAR',x,y+40,w,bold,12);centered('Inicia sesion y completa el formato autorizado.',x,y+23,w,font,9);centered('No es una autorizacion de trabajo.',x,y+11,w,font,8);
 }
 return pdf.save();
}
function status(message){const el=by('v33Status');if(el)el.textContent=message}
function routeTo(name){
 if(!active())return false;
 const target=name==='talks'?d.querySelector('[data-training-suite-view="talks"]'):Array.from(d.querySelectorAll('#sidebar nav [data-view]')).find(b=>b.dataset.view===name);
 if(!target||target.hidden||target.disabled||target.style.display==='none'||(['reports','actions','dashboard','program','progress','team','notices'].includes(name)&&!can(name))||(user().role!=='admin'&&user().permissions?.[name]===false)){status('El módulo no está disponible para esta cuenta.');return false}
 if(dialog.open)dialog.close();target.click();return true;
}
function openRecord(ref){
 if(!ref||!active())return;
 const s=sources();if(!s)return;
 if(ref.kind==='actions'&&can('actions')&&s.actions.some(r=>r.id===ref.id)&&typeof g.openWorkspaceAction==='function'){if(!can('edit_actions'))return routeTo('actions');dialog.close();g.openWorkspaceAction(ref.id);return}
 if(ref.kind==='reports'&&can('reports')&&s.reports.some(r=>r.id===ref.id)&&typeof g.openReport==='function'){if(!can('edit_reports'))return routeTo('reports');dialog.close();g.openReport(ref.id);return}
 if(typeRoute(ref.kind))routeTo(typeRoute(ref.kind));
}
function openInspection(dept){
 if(!active()||!tabAllowed('qr')||!C.departmentAllowed(user(),dept)||typeof g.openReport!=='function'){status('No tienes permiso para capturar en este departamento.');return false}
 if([...d.querySelectorAll('dialog[open]')].some(x=>x!==dialog))return false;
 if(dialog.open)dialog.close();g.openReport(null,'inspection',{qrDepartment:dept.id});return !!by('editor')?.open;
}
function refreshTraining(){
 if(state.busy)return;
 const service=g.SMTrainingCalendar;if(!service){status('El programa de pláticas no está disponible. Abre ese módulo para conectar.');return}
 state.busy=true;status('Consultando programación autorizada…');
 Promise.resolve(service.refresh()).then(()=>{if(dialog?.open)render()}).catch(()=>status('No se pudo consultar la programación.')).finally(()=>{state.busy=false;if(dialog?.open)render()});
}
function render(){
 if(!dialog?.open||state.rendering)return;
 if(!active()||state.account!==user()?.id||!tabAllowed(state.tab)){dialog.close();return}
 if(state.tab==='validity'&&state.context===safeScope()&&by('v33Content')?.querySelector('.v33-renew'))return;
 state.rendering=true;
 try{
  const context=safeScope();if(context!==state.context){state.context=context;state.riskKey='';state.date=''}
  state.tab=names[state.tab]?state.tab:'risk';links=[];validityRefs=[];
  const tabbar=by('v33Tabs');tabbar.innerHTML=Object.entries(names).filter(([k])=>tabAllowed(k)).map(([k,v])=>'<button type="button" role="tab" aria-selected="'+(state.tab===k)+'" aria-controls="v33Content" class="'+(state.tab===k?'selected':'')+'" data-field-tab="'+k+'">'+E(v)+'</button>').join('');
  by('v33Title').textContent=names[state.tab];
  const box=by('v33Content'),s=state.tab==='qr'?null:sources();
  box.innerHTML=state.tab==='qr'?qrView():!s?empty('Esperando los registros autorizados. Reintenta cuando el tablero esté conectado.'):({risk:riskView,validity:validityView,calendar:calendarView,incidents:incidentView}[state.tab])(s);
 }catch(e){by('v33Content').textContent='No fue posible preparar esta vista: '+e.message}finally{state.rendering=false}
}
function open(tab){
 if(!active()||!tabAllowed(tab)||[...d.querySelectorAll('dialog[open]')].some(x=>x!==dialog))return false;
 state.account=user().id;state.tab=tab;state.period=/^\d{4}-\d{2}$/.test(by('period')?.value||'')?by('period').value:C.today().slice(0,7);state.year=state.period.slice(0,4);state.date='';state.riskKey='';state.context=safeScope();
 if(!dialog.open)dialog.showModal();render();
 if(tab==='calendar'&&g.SMTrainingCalendar?.snapshot?.()?.state!=='ready')refreshTraining();
 return true;
}
function exportData(kind){
 const s=sources();if(!s)return;const keys=kind==='validity'?['reports','contractors','workPermits']:kind==='calendar'?['reports','actions','schedules','contractors','workPermits']:['incidents','reports'];
 const meta=[['Centinela · '+names[kind],s.scopeLabel,'Corte',C.today()],['Fuentes',keys.map(k=>sourceNames[k]+': '+s.states[k]).join(' | ')]];
 if(kind==='validity'){
  const rows=C.validityRows(s,departments()).filter(r=>(!state.validFilter||r.tone===state.validFilter)&&(!state.validQuery||C.norm([r.person,r.label,r.department,r.kind,r.folio].join(' ')).includes(C.norm(state.validQuery))));
  saveCSV([...meta,['Persona / entidad','Tipo','Curso / documento','Departamento','Vigencia','Estado','Referencia'],...rows.map(r=>[r.person,r.kind,r.label,r.department,r.expiry,r.status,r.folio])],'vigencias_'+C.today());
 }else if(kind==='calendar'){
  const rows=C.calendar(s,state.period,departments()).events.filter(r=>(!state.calendarKind||r.kind===state.calendarKind)&&(!state.date||r.date===state.date));
  saveCSV([...meta,['Fecha','Tipo','Actividad','Departamento','Estado'],...rows.map(r=>[r.date,r.kind,r.label,r.department,r.status])],'calendario_'+state.period);
 }else{
  const m=C.incidentStats(s,state.year,departments());saveCSV([...meta,['Fuentes independientes; no sumar eventos y formatos.'],['Mes','Eventos registrados','Casi accidentes','Formatos finalizados'],...m.bins.map(b=>[b.month,s.states.incidents==='ready'?b.events:'No disponible',s.states.incidents==='ready'?b.nearMisses:'No disponible',s.states.reports==='ready'?b.legacy:'No disponible']),['Tipo de evento','Cantidad'],...m.byType.map(x=>[x.label,x.count]),['Severidad','Cantidad'],...m.bySeverity.map(x=>[x.label,x.count]),['Departamento','Cantidad'],...m.byDepartment.map(x=>[x.label,x.count])],'incidentes_'+state.year);
 }
 status('Archivo generado para la selección actual.');
}
function sync(){
 if(!active()){if(dialog?.open)dialog.close();if(launcher)launcher.hidden=true;if(qrEntry)qrEntry.hidden=true;return}
 if(launcher){launcher.hidden=!can('dashboard');launcher.querySelectorAll('[data-field-launch]').forEach(b=>b.hidden=!tabAllowed(b.dataset.fieldLaunch));}
 if(dialog?.open&&state.context!==safeScope())render();
 const raw=new URL(g.location.href).searchParams.get('inspeccion');if(!raw||!qrEntry)return;
 const dep=allowedDepartments().find(x=>x.id===raw),permitted=dep&&tabAllowed('qr');
 qrEntry.hidden=false;
 qrEntry.innerHTML='<div><strong>Inspección mediante QR</strong><p>'+E(permitted?'Área: '+dep.name+'. Completa el formato y confirma su guardado.':'El código no identifica un departamento activo autorizado para tu cuenta.')+'</p></div>'+(permitted?button('Abrir inspección','data-field-deep="open"','primary'):'')+button('Cerrar acceso QR','data-field-deep="dismiss"');
}
function mount(){
 root=by('appRoot');const dashboard=by('dashboard'),main=d.querySelector('main');if(!root||!dashboard||!main||dialog)return;
 launcher=d.createElement('section');launcher.id='v33Operations';launcher.className='v33-launcher';launcher.setAttribute('aria-label','Herramientas de operación en campo');
 launcher.innerHTML='<div class="v33-launch-head"><div><span class="eyebrow">CENTINELA · OPERACIÓN EN CAMPO</span><h2>Prevención, control y seguimiento</h2><p>Herramientas integradas con los registros autorizados.</p></div><span class="v33-badge neutral">v29–v33</span></div><div class="v33-launch-grid">'+Object.entries(names).map(([k,v],i)=>'<button type="button" data-field-launch="'+k+'"><span class="v33-launch-index">0'+(i+1)+'</span><strong>'+E(v)+'</strong><small>'+E(descriptions[k])+'</small><span class="v33-launch-arrow" aria-hidden="true">↗</span></button>').join('')+'</div>';
 const executive=by('v24Dashboard');if(executive)executive.insertAdjacentElement('afterend',launcher);else dashboard.append(launcher);
 qrEntry=d.createElement('div');qrEntry.id='v33QrEntry';qrEntry.className='v33-qr-entry';qrEntry.hidden=true;main.prepend(qrEntry);
 dialog=d.createElement('dialog');dialog.id='v33FieldDialog';dialog.className='v22-dialog v33-dialog';dialog.setAttribute('aria-labelledby','v33Title');dialog.innerHTML='<div class="dialog-top"><div><span class="eyebrow">CENTINELA · OPERACIÓN EN CAMPO</span><h2 id="v33Title">Herramientas de operación</h2></div><button type="button" class="close" data-field-close aria-label="Cerrar herramientas de campo">×</button></div><div id="v33Tabs" class="v33-tabs" role="tablist" aria-label="Herramientas"></div><div id="v33Content" class="v33-body" role="tabpanel"></div><p id="v33Status" class="v33-status" role="status"></p>';
 root.append(dialog);
 launcher.addEventListener('click',e=>{const b=e.target.closest('[data-field-launch]');if(b)open(b.dataset.fieldLaunch)});
 qrEntry.addEventListener('click',e=>{const b=e.target.closest('[data-field-deep]');if(!b)return;const raw=new URL(g.location.href).searchParams.get('inspeccion');if(b.dataset.fieldDeep==='open'){openInspection(allowedDepartments().find(x=>x.id===raw));return}const url=new URL(g.location.href);url.searchParams.delete('inspeccion');g.history.replaceState(null,'',url);qrEntry.hidden=true});
 dialog.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||!active()||state.account!==user().id)return;
  if(b.hasAttribute('data-field-close')){dialog.close();return}
  if(b.dataset.fieldTab){if(tabAllowed(b.dataset.fieldTab)){state.tab=b.dataset.fieldTab;status('');render();if(state.tab==='calendar'&&g.SMTrainingCalendar?.snapshot?.()?.state!=='ready')refreshTraining()}return}
  if(b.dataset.fieldArea!==undefined){const s=sources();if(s){state.riskKey=C.riskMap(s,departments())[Number(b.dataset.fieldArea)]?.key||'';render()}return}
  if(b.hasAttribute('data-field-training-new')){if(can('reports')&&can('edit_reports')&&typeof g.openReport==='function'){dialog.close();g.openReport(null,'training')}return}
  if(b.hasAttribute('data-field-plan-day')){if(can('actions')&&can('edit_actions')&&C.day(state.date)&&typeof g.openWorkspaceAction==='function'){const date=state.date;dialog.close();g.openWorkspaceAction(null,{start:date,due:date,source:'Otro'})}return}
  if(b.dataset.fieldRoute){routeTo(b.dataset.fieldRoute);return}
  if(b.dataset.fieldValidityEdit!==undefined){
   const r=validityRefs[Number(b.dataset.fieldValidityEdit)],s=sources();if(!r||!s||!can('ops_critical')||!s.contractors.some(x=>x.id===r.sourceId))return;
   const form=d.createElement('form');form.className='v33-renew';form.innerHTML='<h3>Actualizar fecha documentada</h3><p>'+E(r.person)+' · '+E(r.label)+'</p><label>Vigencia confirmada en documento<input name="expiry" type="date" min="2000-01-01" max="2099-12-31" value="'+E(r.expiry)+'" required></label><label>Referencia documental revisada<input name="reference" required maxlength="400" placeholder="Folio o referencia de la constancia"></label><p class="v33-note">No concede autorización ni cambia el estado del personal. Conserva la fecha anterior en el registro de auditoría.</p><div class="v33-toolbar"><button class="primary" type="submit">Guardar vigencia</button><button class="secondary" type="button" data-field-renew-cancel>Cancelar</button></div><p data-renew-status role="status"></p>';
   by('v33Content').querySelector('.v33-renew')?.remove();by('v33Content').prepend(form);form.elements.expiry.focus();
   const context=safeScope();form.onsubmit=async ev=>{ev.preventDefault();if(!active()||!can('ops_critical')||safeScope()!==context||!form.reportValidity())return;const send=form.querySelector('[type=submit]'),message=form.querySelector('[data-renew-status]');send.disabled=true;try{await g.SMSafetyOpsUI.updateContractorValidity(r.sourceId,r.kind,r.index,form.elements.expiry.value,form.elements.reference.value,r.revision);if(dialog.open&&safeScope()===context){form.remove();render();status('Vigencia actualizada con referencia y auditoría.')}}catch(error){message.textContent=error.message;send.disabled=false}};
   return
  }
  if(b.hasAttribute('data-field-renew-cancel')){b.closest('form')?.remove();render();return}
  if(b.dataset.fieldRecord!==undefined){openRecord(links[Number(b.dataset.fieldRecord)]);return}
  if(b.dataset.fieldExport){exportData(b.dataset.fieldExport);return}
  if(b.dataset.fieldMonth){const day=C.addMonths(state.period+'-01',1);state.period=(b.dataset.fieldMonth==='1'?day:C.addDays(state.period+'-01',-1)).slice(0,7);state.date='';render();return}
  if(b.dataset.fieldDate!==undefined){state.date=b.dataset.fieldDate;render();return}
  if(b.hasAttribute('data-field-talk-refresh')){refreshTraining();return}
  if(b.dataset.fieldQr){const dep=allowedDepartments().find(x=>x.id===state.qrDept);if(!dep)return;try{
    if(b.dataset.fieldQr==='open'){openInspection(dep);return}
    if(b.dataset.fieldQr==='copy'){await g.navigator.clipboard.writeText(qrURL(dep));status('Enlace copiado.');return}
    if(b.dataset.fieldQr==='svg'){saveBlob(qrSvg(Q.encode(qrURL(dep))),'Centinela_QR_'+dep.id+'.svg','image/svg+xml');status('Etiqueta vectorial generada.');return}
    if(b.dataset.fieldQr==='pdf'){const copies=by('v33QrCopies')?.value==='4'?4:1,context=safeScope();b.disabled=true;status('Generando etiquetas…');const pdf=await exportLabel(dep,copies);if(!active()||state.account!==user()?.id||context!==safeScope()||state.tab!=='qr'||!dialog.open||state.qrDept!==dep.id)return;saveBlob(pdf,'Centinela_QR_'+dep.id+'.pdf','application/pdf');status('PDF de etiquetas generado.');b.disabled=false; }
  }catch(error){status(error.message);b.disabled=false}}
 });
 dialog.addEventListener('change',e=>{const el=e.target;
  if(el.id==='v33QrDepartment')state.qrDept=el.value;
  else if(el.id==='v33ValidityFilter')state.validFilter=el.value;
  else if(el.id==='v33Month'&&/^\d{4}-\d{2}$/.test(el.value)){state.period=el.value;state.date=''}
  else if(el.id==='v33CalendarKind'){state.calendarKind=el.value;state.date=''}
  else if(el.id==='v33IncidentYear'&&/^20\d{2}$/.test(el.value))state.year=el.value;
  else if(el.id==='v33ValidityQuery')state.validQuery=el.value;
  else return;render()
 });
 dialog.addEventListener('input',e=>{if(e.target.id==='v33ValidityQuery'){const el=e.target,position=el.selectionStart;state.validQuery=el.value;render();const next=by('v33ValidityQuery');next?.focus();next?.setSelectionRange(position,position)}});
 dialog.addEventListener('close',()=>{links=[];by('v33Content')?.querySelector('.v33-renew')?.remove();status('')});
 scopeObserver=new MutationObserver(sync);scopeObserver.observe(root,{attributes:true,attributeFilter:['hidden']});sync();
 d.addEventListener('change',e=>{if(['userScope','supervisorFilter','period'].includes(e.target.id))sync()});
 for(const evt of ['sm:field-source','sm:executive','sm:auth'])g.addEventListener(evt,()=>{sync();if(dialog?.open&&state.tab!=='qr')render()});
}
g.SMFieldUI={open,render,qrURL,qrSvg,exportLabel};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(globalThis);
