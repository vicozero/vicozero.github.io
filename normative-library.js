import {searchStandards,referenceSnapshot,officialSource} from './regulatory-core.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Iconografía local v48: mismo trazo, acento y proporciones que Centinela.
const resourceShapes={
 book:['M12 6C9 3.8 5.5 3 2.5 4.5v15C6 18 9 19 12 21c3-2 6-3 9.5-1.5v-15C18.5 3 15 3.8 12 6Z', 'M12 6v15M6 8l3 1M6 12l3 1m6-4 3-1m-3 5 3-1'],
 file:['M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z', 'M14 2v6h6M8 13h8m-8 4h8'],
 external:['M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6', 'M14 3h7v7m0-7L10 14'],
 search:['M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Z', 'm16 16 5 5'],
 calendar:['M4 5h16a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z', 'M7 2v6m10-6v6M2 10h20M7 14h.01M12 14h.01M17 14h.01M7 18h.01M12 18h.01'],
 users:['M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM2 21v-2a7 7 0 0 1 14 0v2Z', 'M16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 5 5v2'],
 edit:['M4 16 16.5 3.5a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1Z', 'm14 6 4 4'],
 refresh:['', 'M20 10a8 8 0 1 0-2 8M20 3v7h-7'],
 download:['', 'M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4'],
 check:['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z', 'm7.5 12 3 3 6-6'],
 sun:['M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z', 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'],
 moon:['M20.8 15A9.5 9.5 0 0 1 9 3.2 9.5 9.5 0 1 0 20.8 15Z', 'M16 3v5m-2.5-2.5h5'],
 close:['', 'm6 6 12 12M18 6 6 18'],
 plus:['', 'M12 5v14M5 12h14'],
 training:['M2 8 12 3l10 5-10 5Z', 'M6 10v7c2 3 10 3 12 0v-7m4-2v8'],
 clock:['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z', 'M12 6v6l4 2'],
 alert:['M10.3 3.8a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z', 'M12 9v4.5m0 3.5h.01'],
 permit:['M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z', 'M14 2v6h6M8 12h5m-5 5 2 2 6-6'],
};
const icon=name=>{
 const shape=Object.prototype.hasOwnProperty.call(resourceShapes,name)?resourceShapes[name]:resourceShapes.file;
 return `<svg class="resource-icon v48-icon" data-icon="${Object.prototype.hasOwnProperty.call(resourceShapes,name)?name:'file'}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${shape.map((d,i)=>d?`<path d="${d}"${!i&&/z$/i.test(d)?' fill="currentColor" fill-opacity=".13"':''}/>`:'').join('')}</svg>`;
};
export {icon as resourceIcon};

// Scoped native dialog shared by the two knowledge modules. Only the body scrolls.
export function resourceDialog(dom,{title,kicker,content,footer='',id='',readOnly=false}){
 const dialog=dom.createElement('dialog'),trigger=dom.activeElement;
 dialog.className='resource-dialog';if(id)dialog.id=id;
 dialog.setAttribute('aria-labelledby','resourceDialogTitle');
 dialog.innerHTML=`<form class="resource-dialog-form"><div class="dialog-top"><div><span class="eyebrow">${escape(kicker)}</span><h2 id="resourceDialogTitle">${escape(title)}</h2></div><button class="close" type="button" aria-label="Cerrar ventana">${icon('close')}</button></div><div class="editor-scroll">${content}<p class="resource-error" data-error role="status"></p></div><div class="editor-footer"><button class="secondary" type="button" data-resource-close>${readOnly?'Cerrar':'Cancelar'}</button>${footer}</div></form>`;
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
const pdfLink=(v,primary=false)=>safePdf(v)?`<a class="${primary?'primary':'secondary'} resource-button" href="${escape(safePdf(v))}" target="_blank" rel="noopener noreferrer">${icon('file')} Abrir PDF</a>`:'';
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
