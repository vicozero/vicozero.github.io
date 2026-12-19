import {session,read,record,watch,updates} from './registro.js';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const validId=s=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>typeof v==='boolean');
const valid=d=>d?.course==='supervision17'&&validId(d.ticket)&&vector(d.correct,17)&&vector(d.cases,3)&&/^[a-zA-Z0-9_-]{2,24}$/.test(d.code)&&Number.isSafeInteger(d.taken)&&d.taken>0&&d.taken<8640000000000000;
const sum=a=>a.filter(Boolean).length,pct=(a,b)=>b?Math.round(a*100/b)+' %':'—',date=n=>new Date(n).toLocaleString('es-MX',{timeZone:'America/Mexico_City'});
const name=id=>esc(SAFETY.types.find(t=>t.id===id)?.name||id);
const score=r=>r.points+'/17 ('+pct(r.points,17)+') · '+sum(r.data.cases)+'/3 capturas';
const folio=r=>'CS17-'+r.data.ticket.replaceAll('-','').toUpperCase();
let me,list=[],tickets,certs;
function build({deps,profiles,events}){
 const admins=new Set([me.owner,...profiles.filter(p=>p.role==='admin').map(p=>p.id)].filter(Boolean));
 const staff=deps.filter(d=>d.activo!==false).flatMap(d=>(Array.isArray(d.notes?.staff)?d.notes.staff:[]).filter(p=>p.active!==false&&p.role==='Supervisor'&&p.name).map(p=>({name:p.name,area:d.name,staffId:p.staffId,key:p.trainingKey||'dir:'+d.id+':'+norm(p.name)})));
 const users=profiles.filter(p=>p.active&&p.role==='supervisor');
 list=staff.slice();
 for(const u of users){
  const same=staff.filter(p=>u.staffId&&p.staffId?p.staffId===u.staffId:norm(p.name)===norm(u.name));
  if(!same.length&&deps.some(d=>d.notes?.staff?.some(p=>(p.active===false||p.role!=='Supervisor'||d.activo===false)&&(u.staffId&&p.staffId?u.staffId===p.staffId:[p.name,...(p.aliases||[])].some(n=>norm(n)===norm(u.name))))))continue;
  const area=deps.find(d=>d.id===u.departmentId)?.name||u.unit||u.department;
  const exact=same.filter(p=>norm(p.area)===norm(area));
  const candidates=users.filter(v=>norm(v.name)===norm(u.name));
  const matched=candidates.length===1&&same.length===1?same[0]:exact.length===1&&candidates.length===1?exact[0]:null;
  if(matched)matched.uid=u.id;
  else list.push({name:u.name||'Sin nombre',uid:u.id,key:'uid:'+u.id,area:area||'Sin departamento'})
 }
 list.sort((a,b)=>a.name.localeCompare(b.name,'es'));
 tickets=new Set();certs=new Map();
 const rows=events.filter(e=>e.createdAt?.toMillis&&e.id==='curso17-'+e.target&&validId(e.target)).sort((a,b)=>a.createdAt.toMillis()-b.createdAt.toMillis());
 for(const p of list)p.history=[];
 for(const e of rows){
  const d=e.data;
  if(!valid(d)||e.target!==d.ticket)continue;
  const p=e.kind==='attempt'?list.find(p=>p.uid===e.actorUid):e.kind==='import'&&admins.has(e.actorUid)?list.find(p=>p.key===e.person||p.uid&&'uid:'+p.uid===e.person):null;
  if(!p||tickets.has(d.ticket))continue;
  tickets.add(d.ticket);
  const points=sum(d.correct);
  p.history.unshift({data:d,points,pass:points>=14&&sum(d.cases)===3,at:e.createdAt.toMillis(),source:e.kind})
 }
 for(const p of list){
  p.pass=p.history.some(r=>r.pass);p.status=p.pass?'Capacitado':p.history.length?'Refuerzo':'Pendiente';
  for(const r of p.history){
   const e=rows.find(v=>v.kind==='issue'&&admins.has(v.actorUid)&&v.attempt===r.data.ticket&&v.actorUid!==p.uid&&v.createdAt.toMillis()>=r.at);
   if(r.pass&&e){r.issued=e.createdAt.toMillis();r.snapshot=e.snapshot;r.by=profiles.find(a=>a.id===e.actorUid)?.name||'Administración';certs.set(r.data.ticket,{p,r})}
  }
 }
 const linked=staff.filter(p=>p.uid).length;
 const n=events.filter(e=>e.kind==='attempt').length,m=events.filter(e=>e.kind==='import').length;
 const visible=list.flatMap(p=>p.history),auto=visible.filter(r=>r.source==='attempt').length;
 const unmatched=n+m-visible.length;
 $('audit').innerHTML='<h2>Consulta global al servidor</h2><p>'+date(Date.now())+' · Hora del centro de México. Los filtros no cambian este resumen.</p>'+
 '<p><strong>'+staff.length+' supervisores de directorio · '+users.length+' cuentas activas con rol Supervisor</strong></p>'+
 '<p>Cuentas vinculadas · '+linked+'<br>Sin vínculo en el directorio · '+(staff.length-linked)+'<br>Cuentas sin vínculo activo · '+(users.length-linked)+'</p>'+
 '<p>Intentos desde cuentas · '+auto+' visibles de '+n+' recibidos<br>Importaciones · '+(visible.length-auto)+' visibles de '+m+' recibidas<br>Resultados sin asociar o inválidos · '+unmatched+'</p>'+
 (!users.length?'<p><strong>Sin cuentas de supervisor activas.</strong> El alta en Departamentos solo agrega personal. Para enviar resultados automáticamente se requiere un acceso individual con rol Supervisor en Usuarios y permisos.</p>':'')+
 (unmatched?'<p>Revisa las bajas, cambios de perfil e identificadores antes de volver a importar.</p>':'')+
 (n===0?'<p>Aún no se puede comprobar un envío real desde una cuenta de supervisor.</p>':'');
}
function bar(title,n,total,label,cls=''){
 return '<div class="bar '+cls+'"><b>'+label+'</b>'+title+'<progress aria-label="'+title+'" value="'+n+'" max="'+Math.max(1,total)+'"></progress></div>'
}
function render(){
 const group=list.filter(p=>!$('area').value||p.area===$('area').value),n=group.length,a=sum(group.map(p=>p.pass)),b=sum(group.map(p=>p.status==='Refuerzo'));
 $('stats').innerHTML=[[n,'Supervisores'],[a,'Capacitados'],[n-a,'Por aprobar · '+b+' en refuerzo'],[pct(a,n),'Cumplimiento']].map(([v,t])=>'<div><b>'+v+'</b>'+t+'</div>').join('');
 $('departments').innerHTML=[...new Set(group.map(p=>p.area))].sort().map(area=>{
 const all=group.filter(p=>p.area===area),ok=sum(all.map(p=>p.pass));return bar(esc(area),ok,all.length,ok+'/'+all.length+' · '+pct(ok,all.length))
 }).join('')||'Sin supervisores activos.';
 const attempts=group.flatMap(p=>p.history);
 const errors=lessons.map(([id],i)=>{
 const j=finals.findIndex(x=>x[0]===id);
 return {id,n:sum(attempts.map(r=>!r.data.correct[i]))+(j<0?0:sum(attempts.map(r=>!r.data.cases[j]))),total:attempts.length*(j<0?1:2)}
 }).filter(x=>x.n).sort((a,b)=>b.n-a.n);
 $('mistakes').innerHTML=errors.map(x=>bar(name(x.id),x.n,x.total,x.n+' de '+x.total,'err')).join('')||(attempts.length?'Sin errores registrados.':'Sin intentos registrados.');
 $('people').innerHTML=group.filter(p=>(!$('status').value||p.status===$('status').value)&&norm(p.name).includes(norm($('search').value))).map(p=>'<div class="row"><div><strong>'+esc(p.name)+'</strong><br>'+esc(p.area)+' · '+(p.uid?'Cuenta de supervisor':'Sin vínculo de supervisor')+' · '+p.history.length+' intentos</div><span class="badge">'+p.status+'</span><div>'+(p.history.length?'Último · '+score(p.history[0]):'Sin evaluar')+'</div><button data-person="'+list.indexOf(p)+'">Historial</button></div>').join('')||'Sin coincidencias.';
}
function show(html){
 $('panel').hidden=true;$('details').hidden=false;$('details').innerHTML='<button id="back">← Volver al centro</button>'+html;
 $('back').onclick=home;window.scrollTo(0,0)
}
function home(){
 if(location.hash)history.replaceState(null,'',location.pathname);
 $('details').hidden=true;$('panel').hidden=false;$('info').textContent='';render()
}
function historyView(p){
 show('<h2>'+esc(p.name)+'</h2><p>'+esc(p.area)+' · '+p.status+'</p>'+
 '<details><summary>Importar resultado de una práctica sin cuenta</summary><p>Comprueba el código contra la lista del instructor y el PDF presencial. El archivo JSON se asignará a esta persona.</p><input id="file" type="file" accept=".json" aria-label="Archivo de resultado"></details><p id="message" role="status"></p>'+
 p.history.map((r,i)=>{
 const wrong=lessons.flatMap(([id],k)=>r.data.correct[k]?[]:[name(id)]),cases=finals.flatMap(([id],k)=>r.data.cases[k]?[]:[name(id)]);
 return '<article><h3>Intento '+(p.history.length-i)+' · '+(r.pass?'Aprobado':'Refuerzo')+'</h3><p>'+score(r)+'</p><p>Código '+esc(r.data.code)+' · '+(r.source==='import'?'Importado':'Cuenta de supervisor')+' · Registro '+date(r.at)+'</p><p>Teoría por repasar · '+(wrong.join(', ')||'Sin errores')+'</p><p>Capturas por repasar · '+(cases.join(', ')||'Sin errores')+'</p>'+
 (r.issued?'<button data-show="'+i+'">Ver constancia</button>':r.pass?'<button class="go" data-issue="'+i+'">Validar y emitir constancia</button>':'')+'</article>'
 }).join(''));
 async function write(id,body,open){
  const msg=$('message');msg.textContent='Registrando…';$('details').querySelectorAll('button,input').forEach(b=>b.disabled=true);
  try{
   await record(me.uid,id,body);await load();
   const current=list.find(x=>x.key===p.key);
   if(open&&certs.has(open))return certificate(open);
   if(current)historyView(current);else home()
  }catch{
   msg.textContent='Sin confirmación. Actualiza el centro antes de reintentar. Un resultado ya registrado no se puede sobrescribir.';
   $('back').disabled=false
  }
 }
 $('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   if(file.size>6000)throw Error();
   const {course,ticket,taken,code,correct,cases}=JSON.parse(await file.text()),data={course,ticket,taken,code,correct,cases};
   if(!valid(data))throw Error();
   if(tickets.has(ticket))return $('message').textContent='Este intento ya está registrado.';
   if(confirm('¿Verificaste el informe de '+p.name+' con el instructor? Código '+code+' · '+date(taken)+' · '+sum(correct)+'/17 y '+sum(cases)+'/3. La asignación quedará en el historial.'))await write(ticket,{kind:'import',person:p.key,data})
  }catch{$('message').textContent='Archivo inválido. Usa el JSON descargado desde la evaluación.'}
 };
 $('details').querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>certificate(p.history[b.dataset.show].data.ticket));
 $('details').querySelectorAll('[data-issue]').forEach(b=>b.onclick=()=>{
  const r=p.history[b.dataset.issue];
  if(confirm('¿Confirmas la identidad de '+p.name+' y la revisión presencial del intento '+r.data.code+' con el instructor?'))write(crypto.randomUUID(),{kind:'issue',attempt:r.data.ticket,snapshot:{name:p.name,area:p.area}},r.data.ticket)
 })
}
function certificate(id){
 const entry=certs.get(id);
 if(!entry)return show('<h2>Folio sin validar</h2><p>No se encontró una constancia emitida para este intento en el directorio activo.</p>');
 const {p,r}=entry,url=location.origin+location.pathname+'#'+id;
 history.replaceState(null,'',url);
 const m=SMFieldQR.encode(url),side=m.length+8;
 const svg='<svg role="img" aria-label="QR de verificación" viewBox="0 0 '+side+' '+side+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="black" d="'+m.map((row,y)=>row.map((v,x)=>v?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'').join('')).join('')+'"/></svg>';
 show('<button id="print">Imprimir o guardar PDF</button><div class="cert"><img src="/assets/sierra-madre.png" alt="Sierra Madre"><h2>Constancia de capacitación</h2><p>Centinela · La Guitarra</p><h3>'+esc(r.snapshot?.name||p.name)+'</h3><p>'+esc(r.snapshot?.area||p.area)+'</p><p>Aprobó la capacitación en el uso de los 17 formatos de supervisión.</p><strong>'+score(r)+'</strong><p>Emitida el '+date(r.issued)+' · Hora del centro de México</p>'+svg+'<p><strong>'+folio(r)+'</strong></p><p>Verificación con acceso de administrador en Centinela</p><hr><p>'+esc(r.by)+' · Validación</p><footer>Uso interno. Acredita el manejo del portal. Las autorizaciones para trabajar en campo se gestionan por separado.</footer></div>');
 $('print').onclick=()=>window.print()
}
async function load(){
 build(await read());
 const old=$('area').value;
 $('area').innerHTML='<option value="">Todos</option>'+[...new Set(list.map(p=>p.area))].sort().map(a=>'<option>'+esc(a)+'</option>').join('');
 $('area').value=old;if($('area').selectedIndex<0)$('area').selectedIndex=0;
 render()
}
$('big').onclick=()=>document.body.classList.toggle('big');
$('contrast').onclick=()=>document.body.classList.toggle('dark');
$('reload').onclick=()=>location.reload();
$('people').onclick=e=>{if(e.target.dataset.person!=null)historyView(list[e.target.dataset.person])};
for(const id of ['search','area','status'])$(id).oninput=render;
try{
 me=await session();
 if(!me?.admin)$('info').textContent='Acceso exclusivo para administración. Inicia sesión con tu cuenta de administrador en Portal y vuelve a abrir este enlace.';
 else{
  watch(me.uid);await load();$('info').textContent='';
  const route=()=>location.hash?certificate(location.hash.slice(1)):home();
  window.onhashchange=route;route();
  let pending=false;
  const failed=()=>{$('info').textContent='Actualización automática interrumpida. Pulsa Actualizar para volver a consultar.'};
  const refresh=async()=>{
   if($('panel').hidden){pending=true;return}
   pending=false;try{await load()}catch{failed()}
  };
  updates(refresh,failed);
  new MutationObserver(()=>{if(pending&&!$('panel').hidden)refresh()}).observe($('panel'),{attributes:true,attributeFilter:['hidden']})
 }
}catch(error){$('info').textContent='No se pudo consultar el centro. Revisa la sesión, la conexión y los permisos de la base de datos.'}