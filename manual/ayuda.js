(() => {
'use strict';
if(document.getElementById('smGuide'))return;
const get=s=>document.querySelector(s), by=id=>document.getElementById(id);
const modal=document.createElement('dialog'), tour=document.createElement('dialog');
modal.id='smGuide';tour.id='smSteps';modal.setAttribute('aria-label','Manual visual de Centinela');tour.setAttribute('aria-label','Recorrido de solo lectura');
modal.innerHTML='<iframe title="Manual de uso por perfil"></iframe><button class="smExit" type="button" aria-label="Cerrar manual">×</button>';
tour.innerHTML='<div id="smFocus"></div><div id="smPanel"><strong id="smCounter"></strong><div id="smText" aria-live="polite"></div><div id="smButtons"><button type="button">Anterior</button><button type="button">Siguiente</button><button type="button">Repetir</button><button type="button">Finalizar</button></div></div>';
document.body.append(modal,tour);
const frame=modal.querySelector('iframe'),panel=by('smPanel'),ring=by('smFocus'),buttons=tour.querySelectorAll('button');
const windows={chooser:'newReport',editor:'common',actionEditor:'addAction',personEditor:'addPerson',userEditor:'addUser',noticeEditor:'composeNotice',departmentEditor:'addDepartment',assignEditor:'assign',v22Prefs:'v22PrefsButton',v22Search:'v22SearchButton',v23Quick:'v23QuickButton',v25Report:'v25ReportOpen',v26Center:'v26CenterOpen',v27ShiftDialog:'shift',v28Presentation:'presentation'};
function context(){
 const open=[...document.querySelectorAll('dialog[open]')].filter(d=>d!==modal&&d!==tour).pop();
 if(open){
  if(open.id==='editor'&&window.SM_ACTIVE?.type)return 'fmt-'+window.SM_ACTIVE.type;
  if(open.matches('.session-dialog'))return 'sessions';
  const tab=open.querySelector('[aria-selected=true]');
  if(tab?.dataset.fieldTab)return 'field'+tab.dataset.fieldTab;
  if(tab?.dataset.v40Tab)return 'v40'+tab.dataset.v40Tab;
  if(windows[open.id])return windows[open.id]
 }
 if(by('nomPublicCatalog'))return 'normativeLibrary';
 if(by('appRoot')?.hidden)return 'login';
 return document.body.dataset.view||'dashboard'
}
let last,steps=[],index=0,origin,topic;
function launch(id){
 last=document.activeElement;
 const role=window.AUTH?.user?.role==='admin'?'A':'S';
 const params=new URLSearchParams({perfil:role,id:id||'',dark:document.documentElement.dataset.theme==='dark'?'1':'0'});
 frame.src='/manual/manual.html?'+params;modal.showModal()
}
modal.querySelector('button').onclick=()=>modal.close();
modal.addEventListener('close',()=>{if(!modal.open){frame.removeAttribute('src');last?.focus?.({preventScroll:true})}});
function add(parent,text,ctx=false,first=false){
 if(!parent||parent.querySelector(':scope > .smHelp'))return;
 const btn=document.createElement('button');btn.type='button';btn.className='smHelp';btn.textContent=text;
 btn.onclick=e=>{e.stopPropagation();launch(ctx?context():null)};
 if(first)parent.prepend(btn);else parent.append(btn)
}
add(get('.access-top'),'Manual de uso',true);
add(get('#sidebar'),'Manual de uso',false,true);
add(get('.resource-public-header .header-tools'),'Ayuda de esta pantalla',true);
const shell=get('#appRoot .shell'),header=shell?.querySelector('header');
if(header){const line=document.createElement('div');line.id='smLine';header.after(line);add(line,'? Ayuda de esta pantalla',true)}
function helpDialog(d){
 if(!d.open||d===modal||d===tour)return;
 const top=d.querySelector('.dialog-top')||d.querySelector('h2')?.parentElement;
 if(top&&top!==d&&top.tagName!=='FORM')add(top,'? Ayuda',true);else if(windows[d.id])add(d,'? Ayuda',true,true);
}
new MutationObserver(changes=>{for(const c of changes){if(c.target.tagName==='DIALOG')helpDialog(c.target);
 for(const n of c.addedNodes)if(n.nodeType===1&&n.matches('dialog[open]'))helpDialog(n)}}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
const visible=e=>{if(!e||e.closest('[hidden]')||e.closest('dialog:not([open])'))return false;
 const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'};
const tips={
 newReport:'Abre la lista de plantillas. Elige el formato según la actividad.',period:'Selecciona el mes del registro.',supervisorFilter:'Acota por nombre o limpia este filtro para revisar el alcance completo.',v45Department:'Elige el departamento del corte.',v26CenterOpen:'Compara grupos y consulta los folios originales.',v25ReportOpen:'Elige semana o mes antes de exportar.',commonFields:'Revisa fecha, turno, supervisor, departamento y lugar.',specificFields:'Completa los campos de esta plantilla y todas las filas que agregaste.',saveDraft:'Guarda el borrador para retomarlo con Continuar.',finish:'Valida los datos y cambia el estado a Finalizado.',formPdf:'Revisa el documento del folio abierto.',saveAction:'Guarda los cambios en la bitácora de la acción.',v22PrefsButton:'En Vista puedes aumentar el texto al 125 %.',v22SearchButton:'Busca por nombre o folio.',v23QuickButton:'Marca favoritos para encontrarlos durante el turno.',menuToggle:'Abre o cierra el menú de navegación.',forgot:'Solicita la recuperación por correo cuando esté disponible.',v28Download:'Descarga la presentación revisada.',v40Period:'Cambia el mes del análisis.',savePerson:'Confirma responsable, nivel, periodo y metas antes de guardar.'
};
function position(){
 if(!tour.open)return;
 const el=steps[index],r=el?.getBoundingClientRect();
 if(!r||!visible(el)){ring.hidden=true;panel.style.top='12px';return}
 const limit=innerHeight-panel.offsetHeight-35;
 const top=Math.max(5,Math.min(innerHeight-10,r.top)),height=Math.max(4,Math.min(r.bottom-top,limit,innerHeight-top-6));
 ring.hidden=false;
 Object.assign(ring.style,{left:Math.max(4,r.left-4)+'px',top:top-3+'px',width:Math.min(innerWidth-9,r.width+8)+'px',height:height+6+'px'});
 panel.style.top=(top+height+panel.offsetHeight+23<innerHeight?top+height+14:Math.max(6,top-panel.offsetHeight-13))+'px'
}
function paint(){
 let e=steps[index];buttons[0].disabled=index===0;buttons[1].disabled=index+1>=steps.length;
 by('smCounter').textContent=steps.length?'Paso '+(index+1)+' de '+steps.length+' · Solo lectura':'Abre el tema en el portal';
 if(e){
  const name=e.getAttribute('aria-label')||e.labels?.[0]?.firstChild?.textContent||e.placeholder||e.querySelector('h2,h3,legend,th')?.textContent||(e.tagName==='BUTTON'?e.textContent:'')||topic.t;
  by('smText').textContent=name.trim().slice(0,65)+' · '+(tips[e.id]||topic.a[Math.min(2,Math.floor(index*3/steps.length))]);
  e.scrollIntoView({block:e.offsetHeight>innerHeight/2?'start':'center',inline:'nearest',behavior:'instant'})
 }else by('smText').textContent='Entra en «'+topic.t+'» con una cuenta autorizada y pulsa Ayuda en esa pantalla. Este recorrido no abre registros ni cambia tus permisos.';
 position();requestAnimationFrame(position)
}
buttons[0].onclick=()=>{if(index>0){index--;paint()}};
buttons[1].onclick=()=>{if(index+1<steps.length){index++;paint()}};
buttons[2].onclick=()=>{index=0;paint()};buttons[3].onclick=()=>tour.close();
tour.addEventListener('close',()=>{steps=[];window.scrollTo({top:origin,behavior:'instant'});last?.focus?.({preventScroll:true})});
addEventListener('resize',position);document.addEventListener('scroll',position,true);
let catalog;
addEventListener('message',async e=>{
 if(!modal.open||e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.source!=='centinela-manual')return;
 if(e.data.action==='close'){modal.close();return}
 if(e.data.action!=='tour')return;
 try{catalog??=await (await fetch('/manual/temas.json')).json()}catch{return}
 topic=catalog.find(x=>x.k===e.data.id);if(!topic||!modal.open)return;
 const opened=get('dialog[open]:not(#smGuide):not(#smSteps)');
 const candidates=topic.s.split(',').map(s=>[...document.querySelectorAll(s)].find(n=>visible(n)&&(!opened||opened.contains(n)))).filter(Boolean);
 steps=[...new Set(candidates)];
 if(opened&&topic.k.startsWith('fmt-')&&opened.id==='editor'&&context()!==topic.k)steps=[];
 if(!opened&&topic.k!==context()&&!['v22PrefsButton','v22SearchButton','v23QuickButton','mobile','v26CenterOpen','v25ReportOpen','newReport','assign','addPerson','addUser','addDepartment','addAction','shift','composeNotice','sessions'].includes(topic.k)&&!topic.k.startsWith('field')&&!topic.k.startsWith('v40'))steps=[];
 index=0;origin=scrollY;modal.close();tour.showModal();paint()
});
})();