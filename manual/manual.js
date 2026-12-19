'use strict';
const $=id=>document.getElementById(id), query=new URLSearchParams(location.search), embedded=parent!==window;
const guides={S:'Captura y seguimiento de turno. Comprueba siempre el folio y la sincronización.',A:'Configuración, asignaciones y verificación. Revisa el alcance antes de modificar registros.',G:'Consulta y análisis. Confirma el periodo y las fuentes antes de presentar indicadores.'};
const post=(action,id)=>parent.postMessage({source:'centinela-manual',action,id},location.origin);
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
let all=[],filtered=[],current,voice;
const role=()=>$('perfil').value;
function stop(){if(voice){speechSynthesis.cancel();voice=null}$('voz').textContent='Escuchar'}
function list(){
 const terms=norm($('buscar').value).trim().split(/\s+/);
 filtered=all.filter(x=>x.r.includes(role())&&terms.every(t=>norm([x.t,...x.a].join(' ')).includes(t)));
 $('lista').replaceChildren();$('conteo').textContent=filtered.length?filtered.length+(filtered.length===1?' tema':' temas'):'Sin coincidencias. Prueba con otra palabra.';
 filtered.forEach(x=>{const b=document.createElement('button');b.textContent=x.t;b.dataset.topic=x.k;b.onclick=()=>show(x,true);$('lista').append(b)});
}
function show(x,focus=false){
 stop();current=x;$('ficha').hidden=!x;if(!x)return;
 const i=filtered.indexOf(x);
 $('grupo').textContent=(x.k.startsWith('fmt-')?'FORMATO':'TEMA')+'  '+(i+1)+' / '+filtered.length;
 $('titulo').textContent=x.t;$('foto').src='pics/'+x.k+(x.k==='mobile'?'.png':'.jpg');$('foto').alt='Captura de '+x.t;$('aviso').textContent='';
 $('pasos').replaceChildren(...x.a.slice(0,3).map(s=>{const li=document.createElement('li');li.textContent=s;return li}));
 $('nota').textContent=x.a[3];
 for(const b of $('lista').children){if(b.dataset.topic===x.k)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
 $('next').disabled=i===filtered.length-1;$('prev').disabled=i<=0;
 if(focus){$('ficha').focus({preventScroll:true});$('ficha').scrollIntoView({block:'start'})}
}
function loadTopic(k){
 $('intro').textContent=guides[role()]+' El perfil de lectura no cambia tus permisos.';
 $('libro').href='manual-'+role()+'.pdf';$('libro').target='_blank';$('libro').rel='noopener';
 $('buscar').value='';list();show(filtered.find(x=>x.k===k)||filtered[0]);
}
$('perfil').onchange=()=>loadTopic(({S:'newReport',A:'users',G:'v26CenterOpen'})[role()]);
$('buscar').oninput=()=>{list();show(filtered[0])};
$('prev').onclick=()=>show(filtered[filtered.indexOf(current)-1],true);
$('next').onclick=()=>show(filtered[filtered.indexOf(current)+1],true);
$('tema').onclick=()=>document.body.classList.toggle('dark');
$('letra').onclick=()=>$('letra').setAttribute('aria-pressed',document.body.classList.toggle('big'));
$('salir').textContent=embedded?'Cerrar':'Ir al portal';
$('salir').onclick=()=>{stop();if(embedded)post('close');else location.href='/'};
$('tour').onclick=()=>{stop();if(embedded)post('tour',current.k);else $('aviso').textContent='Abre el módulo en Centinela y pulsa Ayuda de esta pantalla para recorrer sus controles.'};
$('zoom').onclick=$('foto').onclick=()=>{$('grande').src=$('foto').src;$('grande').alt=$('foto').alt;$('visor').showModal()};
$('regresa').onclick=()=>$('visor').close();
$('voz').onclick=()=>{
 if(voice)return stop();
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){$('aviso').textContent='El dispositivo no ofrece lectura en voz alta.';return}
 const u=new SpeechSynthesisUtterance([current.t,...current.a].join('. '));u.lang='es-MX';u.rate=.92;voice=u;
 u.onend=()=>{if(voice===u){voice=null;$('voz').textContent='Escuchar'}};
 u.onerror=()=>{if(voice===u){u.onend();$('aviso').textContent='Revisa la voz en español del dispositivo.'}};
 $('voz').textContent='Detener lectura';speechSynthesis.speak(u)
};
addEventListener('pagehide',stop);
const tasks={
 S:['Registrar y verificar una acción','El trabajo del taller terminó. Hay una fotografía y todavía falta la revisión del encargado.',[
 ['Avance real',['50 %','100 %','0 %'],1,'Indica 100 % porque el trabajo terminó.'],
 ['Evidencia',['Sin comentario','Solo el título','Foto y descripción de lo realizado'],2,'Incluye evidencia y una descripción verificable.'],
 ['Estado que corresponde',['Cerrado','Por verificar','Cancelado'],1,'Deja la acción Por verificar hasta que la revisen.']]],
 A:['Asignar el programa mensual','Una supervisora de Mantenimiento Mecánico tendrá su primer programa de diciembre. Ya tiene cuenta y solo requiere captura de su unidad.',[
 ['Nivel',['KPI 1','KPI 2'],1,'KPI 2 corresponde a supervisión.'],
 ['Acceso',['Solo su unidad y captura','Administrador','Todas las unidades'],0,'Limita la cuenta a las tareas autorizadas.'],
 ['Dónde registrar las metas',['Sesiones','Seguimiento de acciones','Responsables y metas'],2,'Usa Asignar programa en Responsables y metas.']]],
 G:['Revisar un corte semanal','Hay 10 actividades programadas, 7 finalizadas y 2 borradores. El tablero indica que faltan fuentes de acciones.',[
 ['Actividades ejecutadas',['9','7','10'],1,'Cuenta solo los 7 formatos finalizados.'],
 ['Cumplimiento de actividades',['90 %','100 %','70 %'],2,'Divide 7 entre 10 y multiplica por 100.'],
 ['Cómo presentar las acciones',['Indicar consulta parcial','Informar cero vencidas','Confirmar cierre total'],0,'Una fuente pendiente impide confirmar el total.']]]
};
function practice(){
 stop();const [title,brief,fields]=tasks[role()];$('caso').textContent=title;$('reto').textContent=brief;$('resultado').textContent='';$('campos').replaceChildren();
 fields.forEach(([name,options])=>{const l=document.createElement('label');l.textContent=name;const s=document.createElement('select');s.add(new Option('Elige una respuesta',''));options.forEach((v,i)=>s.add(new Option(v,i)));l.append(s);$('campos').append(l)});
 const sim=document.createElement('div');sim.id='sim';
 sim.innerHTML='<strong>Ensayo de captura · Solo en memoria</strong><label>Referencia ficticia<input maxlength="50" placeholder="Ej. TALLER-01" autocomplete="off"></label><button type="button">Guardar borrador de prueba</button><output></output>';
 const field=sim.querySelector('input'),msg=sim.querySelector('output'),save=sim.querySelector('button');
 let draft='';
 save.onclick=()=>{
 if(field.disabled){field.disabled=false;field.value=draft;field.focus();msg.textContent='Borrador recuperado. Puedes corregirlo.';save.textContent='Guardar borrador de prueba';return}
 if(!field.value.trim()){msg.textContent='Escribe una referencia de prueba.';return}
 draft=field.value.trim();field.disabled=true;field.value='';msg.textContent='Borrador de práctica listo. Se borra al salir.';save.textContent='Retomar borrador'
 };
 $('campos').append(sim);
 if(!$('lab').open)$('lab').showModal()
}
$('practica').onclick=$('otra').onclick=practice;
$('fin').onclick=()=>$('lab').close();
$('lab').onclose=()=>{$('campos').replaceChildren();$('resultado').textContent=''};
$('comprobar').onclick=()=>{
 const hints=[];[...$('campos').querySelectorAll('select')].forEach((s,i)=>{const f=tasks[role()][2][i],bad=s.value!==String(f[2]);s.setAttribute('aria-invalid',bad);if(bad)hints.push(f[3])});
 $('resultado').textContent=(3-hints.length)+' de 3. '+(hints.join(' ')||'Ejercicio completado. No se guardaron registros.');
};
(async()=>{try{
 const r=await fetch('temas.json');if(!r.ok)throw Error();all=await r.json();
 const target=all.find(x=>x.k===query.get('id')),chosen=query.get('perfil');
 $('perfil').value=Object.hasOwn(guides,chosen)&&(!target||target.r.includes(chosen))?chosen:(target?.r[0]||'S');
 if(query.get('dark')==='1')document.body.classList.add('dark');
 loadTopic(target?.k)
}catch{$('grupo').textContent='No se pudo cargar el índice. Vuelve a abrir el manual o consulta la guía de dos hojas.'}})();