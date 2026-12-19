'use strict';
(()=>{
const by=id=>document.getElementById(id), app=by('app'),cat=id=>SAFETY.types.find(t=>t.id===id),key='sm-curso-v52';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[. ,;]+$/,'').replace(/\s+/g,' ').toLowerCase();
const blank=()=>({code:'',done:{},drafts:{},tries:{},exam:null,last:null,attempt:0});
let state=blank();
const cloud=import('./registro.js').then(async api=>({api,user:await api.session()})).catch(()=>null);
function sync(r){
 const status=by('delivery'),retry=by('retry');
 if(!r.ticket){status.textContent='Informe anterior disponible en PDF.';by('exportFile').hidden=true;return}
 const data={ticket:r.ticket,code:state.code,correct:r.correct,cases:r.results.map(x=>!x.missed.length),course:'supervision17',taken:r.taken};
 by('exportFile').onclick=()=>{
  const a=document.createElement('a');a.download='Centinela-'+data.code+'-'+data.ticket+'.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 };
 if(r.sent){status.textContent='Registrado en el Centro de capacitación.';return}
 if(!r.uid){status.textContent='Guarda el archivo de resultado y entrégalo al administrador para registrarlo.';return}
 retry.onclick=()=>sync(r);retry.hidden=true;status.textContent='Guardando intento… Si tarda, descarga el archivo antes de salir.';
 cloud.then(async c=>{
  if(c?.user?.uid!==r.uid)throw Error();
  await c.api.record(r.uid,r.ticket,{kind:'attempt',data});
  r.sent=true;persist();status.textContent='Registrado en el Centro de capacitación.'
 }).catch(()=>{retry.hidden=false;status.textContent='Registro sin confirmar. Reintenta con la misma cuenta o entrega el archivo al administrador.'})
}
try{const tmp=JSON.parse(sessionStorage.getItem(key));if(tmp?.done&&tmp.drafts&&tmp.tries)state=tmp}catch{}
function persist(){try{sessionStorage.setItem(key,JSON.stringify(state))}catch{by('status').textContent='Sin almacenamiento de sesión. Conserva abierta la página hasta imprimir el resultado.'}}
const count=()=>lessons.filter(([id])=>state.done[id]).length;
const btn=(id,title,style='')=>'<button type="button" id="'+id+'" class="'+style+'">'+title+'</button>';
by('large').onclick=()=>by('large').setAttribute('aria-pressed',document.body.classList.toggle('big'));
by('dark').onclick=()=>document.body.classList.toggle('dark');
function screen(markup,report=false){
 by('status').textContent='';
 by('head').innerHTML=btn('home','← Temario')+'<strong>'+count()+' de 17 prácticas</strong><progress aria-label="Prácticas completadas" value="'+count()+'" max="17"></progress><small>SIMULADOR · 17 FORMATOS</small>';
 by('home').onclick=home;app.className=report?'result':'';app.innerHTML=markup;
 window.scrollTo(0,0);app.focus({preventScroll:true});persist()
}
const goals=['Agregar una interacción y recuperar el folio','Distinguir un acto de una condición','Asignar responsable y vencimiento','Completar el cuestionario','Registrar duración y asistencia','Seleccionar la plantilla de taller','Revisar la lista de planta','Identificar una desviación en mina','Evaluar el equipo por persona','Documentar una reposición','Separar detección, prevención y respuesta','Dar seguimiento a un incumplimiento','Identificar una conducta segura','Ordenar las fechas del evento y reporte','Capturar una calificación individual','Registrar una acción para un control NC','Distinguir el aviso inicial de la investigación'];
const blocks=[[0,5,'01 · Captura y seguimiento'],[5,10,'02 · Inspecciones y EPP'],[10,14,'03 · Riesgos y eventos'],[14,17,'04 · Capacitación, controles y reporte inicial']];
function home(){
 const next=lessons.findIndex(([id])=>!state.done[id]);
 screen('<section class="hero"><small>SIERRA MADRE · LA GUITARRA</small><h2>Aprende a usar los 17 formatos</h2><p>Trabaja con las fichas ficticias de cada turno. Copia los datos indicados, guarda el avance y revisa las correcciones. Los ejercicios reproducen campos del portal y se mantienen separados de los registros reales.</p><div class="barra">'+(next>=0?btn('continue',count()?'Continuar práctica':'Comenzar práctica','go'):'')+btn('test',state.exam?'Reanudar evaluación':'Evaluación final',next<0?'go':'')+(state.last?btn('view','Ver último resultado'):'')+'</div></section>'+
 '<details><summary>Plan del instructor y criterios de aprobación</summary><p><a href="instructor.pdf" target="_blank" rel="noopener">Guía del instructor y lista de resultados (PDF)</a></p><p>Organiza cuatro sesiones de 30 a 45 minutos y una evaluación individual de 30 minutos. En cada sesión demuestra el primer caso del bloque, deja que cada persona complete los demás y revisen juntos los errores. Los tiempos son orientativos.</p><p>Usa una pestaña independiente por participante. Pide que localice una plantilla, recupere un borrador y explique cómo confirmar un folio finalizado. No introduzcas datos personales ni fotografías de la operación.</p><p>Al completar las 17 prácticas se habilitan 17 preguntas y tres capturas nuevas. Criterio propuesto para esta capacitación: 14 aciertos de 17 y las tres capturas correctas. Al terminar, guarda el resultado como PDF y revisa los temas pendientes con cada participante.</p></details>'+
 '<p class="muted">El avance se conserva al recargar esta pestaña. Solo se registra la evaluación final cuando confirmas tu cuenta de supervisor. Guarda el resultado antes de cerrarla o cambiar de participante. '+(state.code?'Código actual · '+esc(state.code):'')+'</p>'+
 blocks.map(([a,b,label])=>'<h3>'+label+'</h3><div class="grid">'+lessons.slice(a,b).map(([id],j)=>'<button type="button" data-i="'+(a+j)+'" class="'+(state.done[id]?'done':'')+'"><small>'+String(a+j+1).padStart(2,'0')+' / '+(state.done[id]?'✓ Completada':state.drafts[id]?'Borrador':'Por practicar')+'</small><strong>'+esc(cat(id).name)+'</strong><span>'+goals[a+j]+'</span></button>').join('')+'</div>').join('')+
 '<div class="barra">'+btn('bottom','Ir a la evaluación','go')+btn('clear','Cambiar participante')+'</div>');
 by('home').hidden=true;app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>practice(+b.dataset.i));
 if(by('continue'))by('continue').onclick=()=>practice(next);
 by('bottom').onclick=by('test').onclick=()=>state.exam?resume():intro();
 if(by('view'))by('view').onclick=report;
 by('clear').onclick=()=>{if(confirm('Se borrarán el progreso, los borradores y el resultado de esta pestaña. ¿Ya guardaste el informe y quieres cambiar de participante?')){state=blank();home()}}
}
function schema(item,exam=false){
 const [id,,values,row]=item,t=cat(id),fields=[];
 const push=(section,k,label,value,type='text',options=[])=>fields.push({section,k,label,value,type:type||'text',options});
 if(exam)push('Elige la plantilla','template','Formato para el caso',t.name,'select',SAFETY.types.map(x=>x.name));
 push('Datos generales','date','Fecha','2027-04-10','date');
 push('Datos generales','shift','Turno','Día / Turno 1','select',['Día / Turno 1','Noche / Turno 2']);
 push('Datos generales','supervisor','Supervisor / observador','Demo');
 push('Datos generales','department','Departamento del observador','Mantenimiento');
 push('Datos generales','place','Área / lugar de trabajo',values.location||row?.place||({areaPlanta:'Planta',areaMina:'Mina',eppPlant:'Planta',inspection:'Bodega'}[id]||'Taller'));
 push('Datos generales','kpi','Nivel de programa','2 · Supervisor','select',['1 · Superintendente / Jefe','2 · Supervisor']);
 for(const [k,v] of Object.entries(values)){
  const d=t.fields.find(x=>x[0]===k);push('Datos del formato',k,d[1],v,d[2],d[4])
 }
 if(t.checks&&t.checks!=='acts'){
  const labels=SAFETY.areaTemplates[values.areaTemplate]||SAFETY[t.checks];
  labels.forEach((label,i)=>{
   const pst=id==='pst',fail=i===({pst:4,area:5,areaPlanta:0,areaMina:3,veo:0}[id]);
   push('Lista de verificación','check'+i,(i+1)+'. '+label,pst?(fail?'No':'Sí'):(fail?'No cumple':'Cumple'),'select',pst?['Sí','No']:['Cumple','No cumple','No aplica'])
  })
 }
 if(row)for(const [k,v] of Object.entries(row)){
  const d=t.table?.columns.find(x=>x[0]===k)||['person','Trabajador'];
  push(t.table?.title||'Revisión por trabajador','row_'+k,d[1],v,k==='score'?'number':d[2],d[3])
 }
 if(t.epp)SAFETY[t.epp].forEach((label,i)=>push('Revisión por trabajador','row_epp'+i,label,i===1?(t.epp==='plant'?'M · Malo':'E · Entregado o reposición'):'B · Bueno','select',['B · Bueno','M · Malo','N/A · No aplica','E · Entregado o reposición']));
 return fields
}
function control(f,v){
 const {k,label,type,options}=f;let args=' name="'+k+'" autocomplete="off"';
 return '<label>'+esc(label)+(type==='select'?'<select'+args+'><option value="">Selecciona…</option>'+options.map(o=>'<option'+(v===o?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select>':type==='textarea'?'<textarea maxlength="200"'+args+'>'+esc(v)+'</textarea>':'<input type="'+type+'"'+args+' value="'+esc(v)+'" '+(type==='number'?'step="any"':'maxlength="100"')+'>')+'</label>'
}
function errors(fields,v){
 return fields.filter(f=>{const a=v[f.k];return !a?.trim()||(f.type==='number'?Number(a.replace(',','.'))!==Number(f.value):clean(a)!==clean(f.value))})
}
function practice(i){
 const id=lessons[i][0],draft=state.drafts[id];
 if(!draft)return editor(i);
 screen('<section class="panel"><small>BORRADOR · PRÁCTICA '+(i+1)+'</small><h2>'+esc(cat(id).name)+'</h2><p>Folio de prueba SIM-'+(101+i)+'. Tu avance se conserva en esta pestaña.</p><div class="barra">'+btn('recover','Continuar borrador','go')+btn('restart','Reiniciar ejercicio')+'</div></section>');
 by('recover').onclick=()=>{draft.resumed=true;editor(i)};
 by('restart').onclick=()=>{if(confirm('¿Descartar el borrador de esta práctica?')){delete state.drafts[id];editor(i)}}
}
function editor(i,exam=false){
 const item=(exam?finals:lessons)[i], [id,brief,,row]=item,t=cat(id),fields=schema(item,exam);
 let draft=exam?state.exam.work[i]:state.drafts[id];
 if(!draft)draft={v:{},added:false,resumed:false};
 const v=draft.v,place=fields.find(f=>f.k==='place').value;
 const general='10 de abril de 2027 · Día / Turno 1 · Supervisor Demo · Departamento Mantenimiento · Lugar '+place+' · Nivel 2.';
 let groups='',last='';
 for(const f of fields){
  if(f.section!==last){
   if(last)groups+='</div></section>';
   const repeated=f.k.startsWith('row_');
   groups+='<section class="panel"><h3>'+esc(f.section)+'</h3>'+(repeated?btn('add',t.epp?'Agregar trabajador':'Agregar fila'):'')+'<div class="fields" '+(repeated?'id="repeat"':'')+'>';
   last=f.section
  }
  groups+=control(f,v[f.k])
 }
 groups+='</div></section>';
 const code=exam?'Evaluación · Caso '+(i+1)+' de 3':'SIM-'+(101+i)+' · Práctica '+(i+1)+' de 17';
 screen('<div class="board"><div class="case"><section class="hero"><small>'+code+'</small><h2>'+(exam?'Captura individual':esc(t.name))+'</h2><p>'+esc(brief)+'</p></section><p class="note">'+esc(general)+'</p><p>Transcribe el texto de la ficha. Se aceptan diferencias de mayúsculas y acentos.</p>'+
 (!exam?'<details><summary>Ver pantalla y consultar la guía</summary><figure><img src="pics/fmt-'+id+'.jpg" alt="Ejemplo del formato"></figure><a href="manual.html?perfil=S&id=fmt-'+id+'" target="_blank" rel="noopener">Abrir instrucciones</a></details>':'')+'</div>'+
 '<div><form id="exercise" novalidate>'+groups+
 (i===0&&!exam?'<section class="panel"><h3>Evidencia simulada</h3><p>Elige la evidencia que corresponda a esta interacción de relevo.</p><label>Referencia<select name="evidence"><option value="">Selecciona…</option><option>Entrega de turno</option><option>Curso de soldadura</option></select></label></section>':'')+
 '<div id="feedback" role="status" tabindex="-1"></div><div class="barra">'+(exam?'':btn('draft','Guardar avance'))+'<button class="go" id="finish" type="submit">'+(exam?'Entregar caso '+(i+1):'Finalizar práctica')+'</button></div></form></div></div>');
 const form=by('exercise');
 const save=()=>{
  draft.v=Object.fromEntries(new FormData(form));
  if(exam)state.exam.work[i]=draft;else state.drafts[id]=draft;
  persist()
 };
 if(row){
  const toggle=()=>{by('repeat').style.display=draft.added?'grid':'none';by('add').hidden=draft.added};
  toggle();by('add').onclick=()=>{draft.added=true;toggle();save();by('repeat').querySelector('input,select,textarea').focus()}
 }
 if(form.elements.evidence)form.elements.evidence.value=v.evidence||'';
 form.oninput=save;form.onchange=save;
 if(!exam)by('draft').onclick=()=>{save();practice(i)};
 form.onsubmit=e=>{
  e.preventDefault();save();
  const missed=errors(fields,draft.v),issues=[];
  if(row&&!draft.added)issues.push(t.epp?'Pulsa Agregar trabajador y completa la revisión.':'Pulsa Agregar fila y registra los datos solicitados.');
  if(!exam&&i===0){
   if(!draft.resumed)issues.push('Guarda el avance y pulsa Continuar borrador para recuperar el folio.');
   if(draft.v.evidence!=='Entrega de turno')issues.push('Elige la evidencia relacionada con el relevo.')
  }
  if(exam){
   if(!confirm('¿Entregar este caso? No podrás cambiar sus respuestas.'))return;
   state.exam.results.push({id,missed:[...issues,...missed.map(f=>f.label)]});
   delete state.exam.work[i];persist();resume();return
  }
  state.tries[id]=(state.tries[id]||0)+1;
  for(const f of fields)form.elements[f.k].setAttribute('aria-invalid',missed.includes(f));
  if(missed.length||issues.length){
   const fb=by('feedback');
   fb.innerHTML='<div class="note"><strong>Revisa antes de finalizar</strong>'+issues.map(s=>'<p>'+esc(s)+'</p>').join('')+missed.filter(f=>!f.k.startsWith('row_')||draft.added).slice(0,6).map(f=>'<p>'+esc(f.label)+' → '+esc(f.value)+'</p>').join('')+(missed.length>6?'<p>También revisa los campos marcados en el formulario.</p>':'')+'</div>';
   fb.focus();persist();return
  }
  state.done[id]=true;delete state.drafts[id];const next=lessons.findIndex(([k])=>!state.done[k]);
  screen('<section class="hero"><small>✓ PRÁCTICA FINALIZADA · SIM-'+(101+i)+'</small><h2>'+esc(t.name)+'</h2><p>'+esc(item[8])+'</p><div class="barra">'+btn('next',next<0?'Preparar evaluación':'Siguiente práctica','go')+btn('redo','Repetir')+'</div></section>');
  by('next').onclick=()=>next<0?intro():practice(next);by('redo').onclick=()=>editor(i)
 }
}
function intro(){
 const locked=count()<17;
 screen('<section class="panel"><h2>Evaluación individual</h2><p>Primero completa las 17 prácticas. Después responde una pregunta por formato y resuelve tres casos nuevos sin consultar el manual.</p><p><strong>Para aprobar</strong> necesitas al menos 14 de 17 aciertos y las 3 capturas correctas. Una captura requiere todos los campos solicitados. Revisa los datos antes de entregar cada caso.</p>'+
 (locked?'<p class="note">Te faltan '+(17-count())+' prácticas.</p>'+btn('pending','Continuar capacitación','go'):
 '<label>Código del participante, sin datos personales<input id="code" maxlength="24" placeholder="Ej. SUP-07" value="'+esc(state.code)+'" '+(state.code?'readonly':'')+'></label><p>El instructor debe verificar el código y presenciar la evaluación. Con tu cuenta de supervisor se registrará cada intento en el centro. En otros casos entrega el archivo al administrador. Guarda tu PDF antes de cerrar.</p>'+btn('start','Comenzar evaluación','go'))+'</section>');
 if(locked){by('pending').onclick=home;return}
 by('start').onclick=async()=>{
  const code=by('code').value.trim();
  if(!/^[a-zA-Z0-9_-]{2,24}$/.test(code)){by('status').textContent='Usa de 2 a 24 letras, números, guion o guion bajo.';return}
  const start=by('start');start.disabled=true;
  const c=await Promise.race([cloud,new Promise(resolve=>setTimeout(resolve,4000))]);
  if(!start.isConnected)return;
  const u=c?.user;
  const uid=u&&!u.admin&&u.role==='supervisor'?u.uid:null;
  if(uid&&!confirm('El intento quedará asociado a '+u.name+'. ¿Es tu cuenta?')){start.disabled=false;return}
  state.code=code;state.attempt++;state.exam={uid,answers:{},work:{},results:[],order:shuffle(lessons.map((_,i)=>i)),choices:lessons.map(()=>shuffle([5,6,7])),submitted:false};resume()
 }
}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function resume(){
 const ex=state.exam;
 if(!ex.submitted){
  screen('<h2>Evaluación · Uso del portal</h2><p>Elige una respuesta por pregunta. Luego realizarás tres capturas de prueba.</p><form id="quiz">'+ex.order.map((i,j)=>'<fieldset><legend>'+(j+1)+'. '+esc(lessons[i][4])+'</legend>'+ex.choices[i].map(k=>'<label><input required type="radio" name="q'+i+'" value="'+k+'" '+(ex.answers['q'+i]==k?'checked':'')+'>'+esc(lessons[i][k])+'</label>').join('')+'</fieldset>').join('')+'<button class="go" id="sendQuiz">Entregar respuestas y pasar a captura</button></form>');
  const q=by('quiz');q.onchange=()=>{ex.answers=Object.fromEntries(new FormData(q));persist()};
  q.onsubmit=e=>{e.preventDefault();if(!confirm('¿Entregar las 17 respuestas?'))return;q.onchange();ex.submitted=true;resume()};return
 }
 if(ex.results.length<3)return editor(ex.results.length,true);
 state.last={uid:ex.uid||null,ticket:crypto.randomUUID(),taken:Date.now(),date:new Date().toLocaleString('es-MX'),attempt:state.attempt,correct:lessons.map((_,i)=>ex.answers['q'+i]==='5'),results:ex.results};
 state.exam=null;report()
}
function report(){
 const r=state.last,ok=r.correct.filter(Boolean).length,pr=r.results.filter(x=>!x.missed.length).length,pass=ok>=14&&pr===3;
 screen('<div class="hero"><small>RESULTADO · INTENTO '+r.attempt+'</small><h2>'+(pass?'Aprobado':'Requiere refuerzo')+' · '+esc(state.code)+'</h2><p>'+esc(r.date)+' · Prácticas 17/17 · Teoría '+ok+'/17 ('+Math.round(ok*100/17)+' %) · Capturas '+pr+'/3</p></div><p class="note">Criterio de capacitación: mínimo 14 aciertos y 3 capturas correctas. Revisión del instructor requerida. Este informe no acredita competencias de seguridad en campo.</p><div class="barra">'+btn('print','Imprimir o guardar PDF','go')+btn('again','Nueva evaluación')+btn('return','Temario')+'</div>'+
 '<section class="noprint"><p id="delivery" role="status"></p><button id="retry" hidden>Reintentar registro</button> <button id="exportFile">Descargar resultado para el administrador</button></section><h3>Capturas de evaluación</h3>'+r.results.map(x=>'<div class="check"><span>'+esc(cat(x.id).name)+(x.missed.length?' · Revisar '+esc(x.missed.join(', ')):'')+'</span><b>'+(x.missed.length?'Revisar':'Correcta')+'</b></div>').join('')+
 '<h3>Resultado por formato</h3>'+lessons.map(([id],i)=>'<div class="check"><span>'+(i+1)+'. '+esc(cat(id).name)+'</span><b>'+(r.correct[i]?'Correcta':'Revisar')+'</b></div>'+(!r.correct[i]?'<details><summary>Ver explicación</summary><p>'+esc(lessons[i][8])+'</p></details>':'')).join('')+
 '<p class="signature">Nombre y firma del instructor &nbsp; · &nbsp; Fecha de revisión</p><p class="noprint">Entrega el PDF al instructor antes de cambiar de participante. La siguiente evaluación reemplazará este resultado al completarse.</p>',true);
 sync(r);by('print').onclick=()=>window.print();by('again').onclick=()=>state.exam?resume():intro();by('return').onclick=home
}
state.exam?resume():home();
})();