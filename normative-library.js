import {searchStandards,referenceSnapshot,officialSource} from './regulatory-core.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(name)=>`<svg class="resource-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${({book:'<path d="M4 5h6a3 3 0 0 1 3 3v13a4 4 0 0 0-4-4H4zM20 5h-4a3 3 0 0 0-3 3m0 13a4 4 0 0 1 4-4h3V5"/>',file:'<path d="M7 3h7l5 5v13H7zM14 3v6h5M10 13h6m-6 4h6"/>',external:'<path d="M13 5h6v6m0-6-9 9M19 13v6H5V5h6"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m4 6h3"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/>',edit:'<path d="m15 4 5 5-11 11H4v-5zM12 7l5 5"/>',refresh:'<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',check:'<path d="m5 12 4 4L19 6"/>'})[name]||''}</svg>`;
export {icon as resourceIcon};

// Scoped native dialog shared by the two knowledge modules. Only the body scrolls.
export function resourceDialog(dom,{title,kicker,content,footer='',id='',readOnly=false}){
 const dialog=dom.createElement('dialog'),trigger=dom.activeElement;
 dialog.className='resource-dialog';if(id)dialog.id=id;
 dialog.setAttribute('aria-labelledby','resourceDialogTitle');
 dialog.innerHTML=`<form class="resource-dialog-form"><div class="dialog-top"><div><span class="eyebrow">${escape(kicker)}</span><h2 id="resourceDialogTitle">${escape(title)}</h2></div><button class="close" type="button" aria-label="Cerrar ventana">×</button></div><div class="editor-scroll">${content}<p class="resource-error" data-error role="status"></p></div><div class="editor-footer"><button class="secondary" type="button" data-resource-close>${readOnly?'Cerrar':'Cancelar'}</button>${footer}</div></form>`;
 dom.body.append(dialog);
 let busy=false,removed=false;
 const cleanup=()=>{if(removed)return;removed=true;dialog.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});};
 const close=()=>{if(dialog.open&&typeof dialog.close==='function')dialog.close();cleanup();};
 const dismiss=()=>{if(!busy)close();};
 dialog.querySelector('.close').onclick=dismiss;dialog.querySelector('[data-resource-close]').onclick=dismiss;
 dialog.addEventListener('close',cleanup,{once:true});
 dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
 const form=dialog.querySelector('form'),error=dialog.querySelector('[data-error]');
 const save=handler=>{form.onsubmit=async event=>{
  event.preventDefault();if(busy)return;
  busy=true;const buttons=[...form.querySelectorAll('button')],submit=form.querySelector('[type=submit]'),original=submit?.innerHTML;
  const states=buttons.map(b=>b.disabled);buttons.forEach(b=>b.disabled=true);if(submit)submit.textContent='Guardando…';error.textContent='';
  try{await handler(new dom.defaultView.FormData(form));}catch(err){error.textContent=err.message||String(err);error.scrollIntoView?.({block:'nearest'});}
  finally{busy=false;buttons.forEach((b,i)=>b.disabled=states[i]);if(submit)submit.innerHTML=original;}
 };};
 return {dialog,form,error,close,save};
}
const safePdf=v=>/^\/assets\/nom-pdfs\/[A-Za-z0-9.-]+\.pdf$/.test(v.localPdf||'')?v.localPdf:null;
const pdfLink=(v,primary=false)=>safePdf(v)?`<a class="${primary?'primary':'secondary'} resource-button" href="${escape(safePdf(v))}" target="_blank" rel="noopener noreferrer">${icon('file')} Abrir PDF <span aria-hidden="true">↗</span></a>`:'';
const sourceLink=v=>officialSource(v.sourceUrl)?`<a class="secondary resource-button" href="${escape(v.sourceUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')} Fuente oficial</a>`:'';
const verified=v=>(v.requirements||[]).filter(r=>r.verified!==false&&r.verifiedAt&&r.verifiedBy&&!/autom[aá]tic/i.test(r.verifiedBy)&&officialSource(r.sourceUrl)).length;
export function mountNomCatalog({catalog,root,document:dom=document,standalone=false}){
 const versions=catalog.standards,ids=standalone?{query:'nomSearch',list:'nomList',detail:'nomDetail'}:{query:'nomQuery',list:'nomResults',detail:'nomDetails'};
 const categories=[...new Set(versions.map(v=>v.category))];
 root.classList.add('resource-module');
 root.innerHTML=`<div class="resource-mast"><div class="resource-mast-icon">${icon('book')}</div><div><span class="eyebrow">NORMAS OFICIALES MEXICANAS · STPS</span><h2>Biblioteca normativa</h2><p>Encuentra la norma, revisa su ficha y abre el documento oficial.</p></div><div class="resource-mast-stat"><strong>${versions.length}</strong><span>referencias disponibles</span></div></div>
 <div class="resource-note"><span aria-hidden="true">ⓘ</span><p>Verifica vigencia, aplicabilidad y numerales con la fuente oficial. La selección temática y las copias del PDF no acreditan cumplimiento.</p></div>
 <div class="resource-toolbar"><label class="resource-search">Buscar norma<div class="resource-searchbox">${icon('search')}<input id="${ids.query}" type="search" placeholder="NOM, actividad, equipo o riesgo…" autocomplete="off"></div></label><label>Categoría<select id="nomCategory"><option value="">Todas las categorías</option>${categories.map(c=>`<option>${escape(c)}</option>`).join('')}</select></label><label>Estado<select id="nomState"><option value="">Todos los estados</option>${[...new Set(versions.map(v=>v.status))].map(s=>`<option>${escape(s)}</option>`).join('')}</select></label><button class="secondary resource-button" type="button" id="nomClear">${icon('refresh')} Limpiar filtros</button></div>
 <div class="resource-section-title"><div><h3>Catálogo de normas</h3><p id="nomCount" role="status"></p></div></div><div id="${ids.list}" class="resource-grid nom-grid"></div>`;
 const by=id=>dom.getElementById(id);
 let detailUi;
 const render=()=>{
  const state=by('nomState').value,results=searchStandards(versions,by(ids.query).value,by('nomCategory').value).filter(({version:v})=>!state||v.status===state);
  by('nomCount').textContent=`${results.length} de ${versions.length} referencias`;
  by(ids.list).innerHTML=results.length?results.map(({version:v})=>`<article class="resource-card"><div class="resource-card-top"><span class="resource-category">${escape(v.category)}</span><span class="resource-status">${escape(v.status)}</span></div><div class="resource-card-body"><span class="resource-code">${escape(v.identifier)}</span><h3>${escape(v.name)}</h3></div><div class="resource-card-meta">${icon('file')} ${safePdf(v)?'PDF disponible':'Consultar fuente oficial'} · ${escape(v.year||'Sin año')}</div><div class="resource-actions"><button type="button" class="primary resource-button" data-nom-detail="${escape(v.versionId)}"${standalone?` data-id="${escape(v.versionId)}"`:''}>${icon('book')} Ver ficha</button>${pdfLink(v)||sourceLink(v)}</div></article>`).join(''):`<div class="resource-empty">${icon('search')}<h3>No se encontraron normas</h3><p>Prueba otro término o limpia los filtros.</p><button type="button" class="secondary resource-button" data-nom-reset>Limpiar filtros</button></div>`;
 };
 const reset=()=>{by(ids.query).value='';by('nomCategory').value='';by('nomState').value='';render();by(ids.query).focus();};
 const showDetail=id=>{
  const v=versions.find(x=>x.versionId===id);if(!v)return;
  detailUi?.close();
  const data=[['Categoría',v.category],['Estado de referencia',v.status],['Publicación DOF',v.publicationDate||'Pendiente de cotejo'],['Inicio de vigencia',v.effectiveDate||'Pendiente de cotejo'],['Última consulta',v.lastSourceConsulted||'Pendiente'],['Revisión autorizada',v.verifiedAt||'Pendiente'],['Responsable de validación',v.verifiedBy||'Pendiente'],['Numerales verificados',verified(v)]];
  detailUi=resourceDialog(dom,{title:v.identifier,kicker:'FICHA NORMATIVA',id:ids.detail,readOnly:true,content:`<div class="resource-detail-intro"><span class="resource-status">${escape(v.status)}</span><h3>${escape(v.name)}</h3></div><dl class="resource-meta-grid">${data.map(([k,value])=>`<div><dt>${escape(k)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl><div class="resource-note"><span aria-hidden="true">ⓘ</span><p>El contenido oficial no se modifica. Revisa la vigencia y aplicabilidad; los datos del catálogo no sustituyen la publicación.</p></div>`,footer:sourceLink(v)+pdfLink(v,true)});
 };
 by(ids.query).oninput=render;by('nomCategory').onchange=render;by('nomState').onchange=render;by('nomClear').onclick=reset;
 root.addEventListener('click',event=>{const detail=event.target.closest('[data-nom-detail]');if(detail)showDetail(detail.dataset.nomDetail);if(event.target.closest('[data-nom-reset]'))reset();});
 render();return {render,close:()=>detailUi?.close()};
}

export async function installNormativeLibrary({catalog,document:dom=document}={}){
 if(dom.getElementById('normativeLibrary'))return;
 if(!catalog){const response=await fetch('./normative-catalog.json');if(!response.ok)throw Error('No se pudo cargar el catálogo normativo.');catalog=await response.json();}
 const versions=catalog.standards;
 const panel=dom.createElement('section');panel.id='normativeLibrary';panel.hidden=true;
 const main=dom.querySelector('main'),footer=main.querySelector('footer');if(footer)main.insertBefore(panel,footer);else main.append(panel);
 const library=mountNomCatalog({catalog,root:panel,document:dom});
 const button=dom.createElement('button');button.type='button';button.dataset.normativeView='library';button.textContent='NOM · Biblioteca normativa';dom.querySelector('#sidebar nav').append(button);
 function open(){dom.querySelectorAll('main > section').forEach(section=>section.hidden=true);panel.hidden=false;dom.body.dataset.view='normativeLibrary';dom.body.classList.remove('nav-open');dom.getElementById('menuToggle')?.setAttribute('aria-expanded','false');dom.getElementById('pageTitle').textContent='Biblioteca normativa';dom.getElementById('pageSubtitle').textContent='Referencias oficiales y versiones consultadas.';dom.getElementById('crumb').textContent='Normatividad';dom.querySelectorAll('#sidebar nav button').forEach(b=>b.classList.toggle('active',b===button));library.render();}
 button.onclick=open;
 dom.addEventListener('click',event=>{if(event.target.closest('button[data-view],button[data-training-suite-view]')){panel.hidden=true;library.close();}});
 new dom.defaultView.MutationObserver(()=>{if(dom.body.dataset.view!=='normativeLibrary'){panel.hidden=true;library.close();}}).observe(dom.body,{attributes:true,attributeFilter:['data-view']});
 // All existing supervisor formats share this editor. References are snapshots,
 // so future catalogue updates cannot silently alter historical records.
 const editor=dom.getElementById('editor');
 function mountSelector(){
  if(!editor.open)return;
  const record=globalThis.SM_ACTIVE;if(!record?.id)return;
  let host=editor.querySelector('#normativeSelector');if(host)host.remove();
  host=dom.createElement('div');host.id='normativeSelector';host.className='field-section';
  host.innerHTML=`<h3>Fundamento normativo</h3><p>Selecciona la versión consultada y documenta por qué se relaciona con el registro. Solo se ofrecen numerales previamente verificados.</p><label>Buscar NOM<input data-nom-search type="search" placeholder="NOM, actividad o riesgo"></label><label>Norma y versión<select data-nom-select></select></label><label>Numeral verificado<select data-nom-section><option value="">Referencia general a la norma</option></select></label><p data-nom-state></p><a data-nom-source target="_blank" rel="noopener noreferrer">Abrir fuente oficial ↗</a><label>Observaciones de aplicabilidad<textarea data-nom-note maxlength="2000"></textarea></label><label><input type="checkbox" data-nom-confirm> Revisé la fuente y confirmo la relación temática con este registro.</label><button type="button" class="secondary" data-nom-add>Agregar referencia</button><div data-nom-linked></div><p data-nom-error role="status"></p>`;
  editor.querySelector('.editor-scroll').append(host);
  const query=host.querySelector('[data-nom-search]'),select=host.querySelector('[data-nom-select]'),section=host.querySelector('[data-nom-section]');
  function selected(){return versions.find(v=>v.versionId===select.value);}
  function state(){const version=selected();section.innerHTML='<option value="">Referencia general a la norma</option>';const source=host.querySelector('[data-nom-source]');if(!version){host.querySelector('[data-nom-state]').textContent='No hay normas que coincidan con la búsqueda.';source.removeAttribute('href');return;}host.querySelector('[data-nom-state]').textContent=version.status+' · La referencia no acredita cumplimiento.';source.href=version.sourceUrl;section.innerHTML+=(version.requirements||[]).filter(r=>r.verified!==false&&r.verifiedAt&&r.verifiedBy&&!/autom[aá]tic/i.test(r.verifiedBy)&&officialSource(r.sourceUrl)).map(r=>`<option value="${escape(r.id)}">${escape(r.section)} · ${escape(r.title||r.text)}</option>`).join('');}
  function options(){select.innerHTML=searchStandards(versions,query.value).map(({version:v})=>`<option value="${escape(v.versionId)}">${escape(v.identifier)} · ${escape(v.status)}</option>`).join('');state();}
  function linked(){host.querySelector('[data-nom-linked]').innerHTML=(record.normativeReferences||[]).map((ref,i)=>`<div class="report-note"><strong>${escape(ref.identifier)}</strong> · ${escape(ref.section||'Referencia general')}<p>${escape(ref.status)} · Consulta: ${escape(ref.consultedAt)}</p><p>${escape(ref.applicabilityNote)}</p><button type="button" class="text" data-nom-remove="${i}">Retirar vínculo</button></div>`).join('');host.querySelectorAll('[data-nom-remove]').forEach(b=>b.onclick=()=>{record.normativeReferences.splice(Number(b.dataset.nomRemove),1);linked();host.dispatchEvent(new Event('input',{bubbles:true}));});}
  query.oninput=options;select.onchange=state;
  host.querySelector('[data-nom-add]').onclick=()=>{
   const error=host.querySelector('[data-nom-error]');try{
    if(record.status==='Finalizado')throw Error('Reabre el formato para modificar sus referencias.');
    if(!host.querySelector('[data-nom-confirm]').checked)throw Error('Confirma la revisión de la fuente.');
    const version=selected();if(!version)throw Error('Selecciona una norma.');
    const requirement=(version.requirements||[]).find(r=>r.id===section.value);
    const snapshot=referenceSnapshot(version,requirement,{consultedAt:new Date().toISOString().slice(0,10),applicabilityNote:host.querySelector('[data-nom-note]').value.trim()});
    if(!snapshot.applicabilityNote)throw Error('Documenta la relación con la actividad.');
    record.normativeReferences??=[];
    if(record.normativeReferences.some(r=>r.versionId===snapshot.versionId&&r.requirementId===snapshot.requirementId))throw Error('La referencia ya está vinculada.');
    record.normativeReferences.push(snapshot);linked();error.textContent='Referencia agregada. Guarda el formato para conservarla.';host.dispatchEvent(new Event('input',{bubbles:true}));
   }catch(e){error.textContent=e.message;}
  };
  options();linked();
  if(record.status==='Finalizado')host.querySelectorAll('input,select,textarea,button').forEach(el=>el.disabled=true);
 }
 new MutationObserver(mountSelector).observe(editor,{attributes:true,attributeFilter:['open']});
 return {open,catalog};
}
