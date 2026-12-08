/* OPERACIÓN CRÍTICA · Interfaz aditiva de Seguridad Industrial.
 * No sustituye los 17 formatos históricos, las reglas KPI 1 / KPI 2 ni la
 * navegación de supervisor.js. Solo agrega seis vistas y un grupo de menú.
 * Todos los registros mostrados provienen de GET /api/ops; sin datos simulados.
 */
(function(global){
  'use strict';
  const C = global.SMSafetyOpsCore;
  if (!C) { console.warn('Núcleo de operación crítica no disponible.'); return; }
  if (global.SMSafetyOpsUI) return; // evita doble carga (index.html y loadAppScripts)

  const doc = global.document;
  const by = id => doc.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const list = value => Array.isArray(value) ? value : [];
  const num = value => { const n = Number(value); return Number.isFinite(n) ? n : 0; };
  const today = () => typeof C.today === 'function' ? C.today() : new Date().toISOString().slice(0, 10);
  const actor = () => String(global.AUTH?.user?.name || global.AUTH?.user?.id || '');
  const actorId = () => String(global.AUTH?.user?.id || '');
  // La API exige autorización explícita para las mutaciones de operación crítica.
  const canOperate = () => {
    const user = global.AUTH?.user;
    return !!user && user.active !== false && (user.role === 'admin' || user.permissions?.ops_critical === true);
  };
  const csv = value => String(value || '').split(',').map(part => part.trim()).filter(Boolean);
  const formValue = (form, name) => { const el = form.elements[name]; return el ? String(el.value || '').trim() : ''; };
  const evidenceFrom = value => value ? [{ name: value, ref: value, type: 'documento' }] : [];

  const COLLECTIONS = ['criticalControls','incidents','workPermits','contractors','findings','actions','plans','reports','recurrences'];
  const emptyData = () => COLLECTIONS.reduce((acc, key) => (acc[key] = [], acc), {});

  const VIEWS = {
    opsControls:    ['Controles críticos', 'Checklist por categoría, evidencias y verificación documentada.', '◈'],
    opsIncidents:   ['Incidentes y casi accidentes', 'Investigación, árbol causal, acciones y eficacia verificada.', '◉'],
    opsPermits:     ['Permisos de trabajo', 'Autorización por personal competente designado; sin firma electrónica.', '▣'],
    opsContractors: ['Contratistas', 'Documentos, capacitaciones y vigencias bajo control.', '♙'],
    opsAlerts:      ['Alertas de operación', 'Prioridad, destinatario y estado de lectura de alertas reales.', '♧'],
    opsDashboard:   ['Tablero de operación crítica', '14 indicadores y 8 gráficos construidos con datos del servicio.', '▦']
  };
  const OPS_VIEWS = Object.keys(VIEWS);
  const HISTORICAL_VIEWS = ['dashboard','reports','program','actions','progress','team','users','notices','departments'];
  const KPI_KEYS = ['supervisionesProgramadas','supervisionesEjecutadas','cumplimientoSupervisiones','supervisionesAtrasadas','hallazgosAbiertos','hallazgosCriticos','accionesVencidas','accionesVerificadas','controlesCriticosFallidos','casiAccidentes','incidentesRegistrados','reincidenciasSospechosas','reincidenciasConfirmadas','eficaciaPendiente'];
  const KPI_LABELS = {
    supervisionesProgramadas: 'Supervisiones programadas', supervisionesEjecutadas: 'Supervisiones ejecutadas',
    cumplimientoSupervisiones: 'Cumplimiento de supervisiones', supervisionesAtrasadas: 'Supervisiones atrasadas',
    hallazgosAbiertos: 'Hallazgos abiertos', hallazgosCriticos: 'Hallazgos críticos',
    accionesVencidas: 'Acciones vencidas', accionesVerificadas: 'Acciones verificadas',
    controlesCriticosFallidos: 'Controles críticos fallidos', casiAccidentes: 'Casi accidentes',
    incidentesRegistrados: 'Incidentes registrados', reincidenciasSospechosas: 'Reincidencias sospechosas',
    reincidenciasConfirmadas: 'Reincidencias confirmadas', eficaciaPendiente: 'Eficacia pendiente'
  };
  const CHART_KEYS = ['cumplimientoPorDepartamento','comparativoMensual','riesgosPorClasificacion','accionesPorEstado','tendenciaHallazgos','hallazgosRecurrentes','controlesCriticos','cumplimientoPorSupervisor'];
  const CHART_LABELS = {
    cumplimientoPorDepartamento: 'Programación por departamento', comparativoMensual: 'Comparativo mensual',
    riesgosPorClasificacion: 'Hallazgos por clasificación', accionesPorEstado: 'Acciones por estado',
    tendenciaHallazgos: 'Tendencia de hallazgos', hallazgosRecurrentes: 'Hallazgos recurrentes (sospechas)',
    controlesCriticos: 'Controles críticos por categoría', cumplimientoPorSupervisor: 'Formatos por supervisor'
  };

  const state = {
    view: 'opsDashboard',
    data: emptyData(),
    loaded: false,
    accountId: '',
    unavailableCollections: [],
    hasData: false,
    messages: {},
    controlPanel: 'capture',
    workbenchPanels: {},
    v47Filters: {},
    v47Open: {},
    incidentOpen: '',
    incidentFilters: {query:'',severity:'',status:''},
    authorizers: [],
    alertReads: {},
    alerts: []
  };

  /* ---------------- Navegación local (independiente de globalThis.navigate) ---------------- */
  function ensureShell() {
    const nav = doc.querySelector('#sidebar nav');
    const main = doc.querySelector('main');
    if (!nav || !main) return false;
    if (!by('opsControls')) {
      const group = doc.createElement('div');
      group.className = 'nav-group';
      group.textContent = 'OPERACIÓN CRÍTICA';
      nav.append(group);
      for (const view of OPS_VIEWS) {
        const button = doc.createElement('button');
        button.type = 'button';
        button.dataset.view = view;
        button.innerHTML = `${VIEWS[view][2]} <span>${esc(VIEWS[view][0])}</span>`;
        nav.append(button);
      }
    }
    for (const view of OPS_VIEWS) {
      if (by(view)) continue;
      const section = doc.createElement('section');
      section.id = view;
      section.className = 'advanced-view';
      section.hidden = true;
      section.innerHTML = `<div class="advanced-head"><span class="eyebrow">SIERRA MADRE · OPERACIÓN CRÍTICA</span><h2>${esc(VIEWS[view][0])}</h2><p>${esc(VIEWS[view][1])}</p></div><div id="${view}Body"></div>`;
      // Keep this workflow before the global footer, rather than below it.
      if(main.querySelector(':scope > footer'))main.insertBefore(section,main.querySelector(':scope > footer'));
      else main.append(section);
    }
    return true;
  }

  function openView(view) {
    const target = String(view || '');
    if (!Object.prototype.hasOwnProperty.call(VIEWS, target)) {
      doc.querySelectorAll('.advanced-view').forEach(section => { section.hidden = true; });
      if (typeof global.navigate === 'function' && global.navigate !== openView) return global.navigate(target);
      return undefined;
    }
    state.view = target;
    doc.querySelectorAll('.advanced-view').forEach(section => { section.hidden = true; });
    HISTORICAL_VIEWS.forEach(id => { const el = by(id); if (el) el.hidden = true; });
    const section = by(target);
    if (section) section.hidden = false;
    doc.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === target));
    if (by('pageTitle')) by('pageTitle').textContent = VIEWS[target][0];
    if (by('pageSubtitle')) by('pageSubtitle').textContent = VIEWS[target][1];
    if (by('crumb')) by('crumb').textContent = VIEWS[target][0];
    doc.body.dataset.view = target;
    doc.body.classList.remove('nav-open');by('menuToggle')?.setAttribute('aria-expanded','false');
    render(target);
  }

  /* ---------------- Contrato de datos ---------------- */
  async function fetchOps() {
    if (!global.AUTH?.user) return emptyData();
    try {
      const response = await fetch('/api/ops');
      if (!response || !response.ok) return {unavailableCollections: COLLECTIONS};
      const payload = await response.json().catch(() => null);
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {unavailableCollections: COLLECTIONS};
      return payload;
    } catch (_error) {
      return {unavailableCollections: COLLECTIONS};
    }
  }

  async function saveRecord(collection, record) {
    if (!global.AUTH?.user) throw Error('Se requiere sesión para guardar.');
    if (collection !== 'alerts' && !canOperate()) throw Error('Se requiere permiso explícito de operación crítica.');
    const response = await fetch('/api/ops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ collection, record })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response || !response.ok) throw Error((payload && payload.error) || 'No se pudo guardar en /api/ops.');
    return payload && payload.id ? payload : record;
  }

  function upsert(collection, record) {
    if (!record) return;
    const rows = state.data[collection];
    if (Array.isArray(rows)) {
      const index = rows.findIndex(row => row && row.id === record.id);
      if (index >= 0) rows[index] = record; else rows.push(record);
    }
    refreshDerived();
    global.dispatchEvent(new Event('sm:field-source'));
  }

  function refreshDerived() {
    state.data.workPermits = C.refreshPermitStates(state.data.workPermits);
    state.data.recurrences = list(state.data.recurrences);
    state.alerts = C.buildAlerts(state.data).map(alert => ({
      ...alert,
      read: !!state.alertReads[String(alert.dedupeKey || alert.id)]
    }));
    state.hasData = COLLECTIONS.some(key => list(state.data[key]).length > 0) || state.alerts.length > 0;
  }

  async function load() {
    if (!global.AUTH?.user) { state.loaded = false; return state.data; }
    const accountId=actorId(); const payload = await fetchOps();
    if(!accountId||actorId()!==accountId)return emptyData();
    if(state.accountId!==accountId){state.incidentOpen='';state.incidentFilters=incidentFilters();state.v47Filters={};state.v47Open={};}
    state.accountId=accountId;
    state.data = emptyData();
    state.unavailableCollections = list(payload.unavailableCollections);
    COLLECTIONS.forEach(key => { state.data[key] = list(payload[key]); });
    // El estado de lectura es metadato local persistido por el contrato, no un registro inventado.
    list(payload.alerts).forEach(row => {
      if (row && (row.dedupeKey || row.id)) state.alertReads[String(row.dedupeKey || row.id)] = row.read !== false;
    });
    state.loaded = true;
    refreshDerived();
    global.dispatchEvent(new Event('sm:field-source'));
    render();
    return state.data;
  }

  function setStatus(view, id, message) {
    state.messages[view] = String(message || '');
    const el = by(id);
    if (el) {el.textContent = state.messages[view];if(['opsControls','opsIncidents','opsPermits','opsContractors'].includes(view)&&!by(view)?.hidden)el.scrollIntoView?.({block:'nearest',behavior:'smooth'});}
  }
  function statusOf(view) { return esc(state.messages[view] || ''); }
  function emptyState(scope) {
    return `<p class="report-card ops-empty" role="status">sin datos · ${esc(scope)} El servicio /api/ops no devolvió registros y no se generan datos simulados.</p>`;
  }
  function lightFor(status) {
    const value = String(status || '');
    if (/no cumple|vencido|suspendido|critica|crítico|rojo/i.test(value)) return 'Rojo';
    if (/verific|cerrado|cumplido|autorizado|activo|eficaz/i.test(value)) return 'Verde';
    if (/revision|revisión|investig|evaluacion|evaluación|pendiente/i.test(value)) return 'Amarillo';
    return 'Gris';
  }

  /* ---------------- Controles críticos ---------------- */
  function checklistMarkup(category) {
    const checks = list(category && category.checks);
    if (!checks.length) return '<p class="muted">La categoría no define puntos de verificación.</p>';
    return checks.map((item,index)=>{
      const label=typeof item==='string'?item:String(item.label||item.name||'Control '+(index+1));
      return `<fieldset class="v40-control-check" data-control-result="pending"><legend><span class="cc-check-number">${String(index+1).padStart(2,"0")}</span> ${esc(label)}</legend>
        <div class="v40-check-grid"><label>Resultado explícito *<select name="check-${index}" required aria-label="Resultado: ${esc(label)}"><option value="">Sin evaluar</option><option>Cumple</option><option>No cumple</option><option>No aplica</option></select></label>
        <label class="cc-observation">Observación / justificación<input name="note-${index}" maxlength="2000" placeholder="Obligatoria para NC y NA"></label>
        <label>Referencia de evidencia<input name="evidence-${index}" maxlength="400" placeholder="Folio, archivo o documento"></label>
        <label class="cc-photo">Foto (opcional)<input name="photo-${index}" type="file" accept="image/jpeg,image/png,image/webp,image/heic"></label></div>
        <div class="v40-check-grid v40-nc" data-nc="${index}" hidden><label>Acción correctiva<input name="action-${index}" maxlength="2000"></label><label>Responsable<input name="owner-${index}" maxlength="200"></label><label>Fecha compromiso<input name="due-${index}" type="date"></label></div></fieldset>`;
    }).join('');
  }
  async function controlPhoto(file){
    if(!file)return '';
    if(file.size>20*1024*1024)throw Error('Selecciona una fotografía menor a 20 MB.');
    const data=await new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{
      try{const canvas=doc.createElement('canvas'),scale=Math.min(1,700/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);let image=canvas.toDataURL('image/jpeg',.65);if(image.length>150000){canvas.width=Math.max(1,Math.round(canvas.width*.65));canvas.height=Math.max(1,Math.round(canvas.height*.65));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);image=canvas.toDataURL('image/jpeg',.55)}if(image.length>150000)throw Error('La fotografía aún es demasiado grande.');resolve(image)}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}
    };img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('No se pudo leer esta fotografía. Usa JPG o PNG.'))};img.src=url});
    return data;
  }
  function controlPreview(form){
    const checks=[...form.querySelectorAll('select[name^="check-"]')].map((el,i)=>{
      const panel=form.querySelector('[data-nc="'+i+'"]'),nc=el.value==='No cumple',na=el.value==='No aplica';
      if(panel){panel.hidden=!nc;panel.querySelectorAll('input').forEach(input=>input.required=nc);}
      if(form.elements['note-'+i])form.elements['note-'+i].required=nc||na;
      const card=el.closest('.v40-control-check');if(card)card.dataset.controlResult=nc?'fail':na?'na':el.value==='Cumple'?'pass':'pending';
      return {result:el.value};
    });
    const result=C.controlAssessment(checks),summary=by('opsControlAssessment'),progress=by('opsControlProgress');
    if(summary)summary.textContent='Respondidos '+(result.total-result.pending)+' de '+result.total+' · '+(result.pending?'Evaluación incompleta':result.percent===null?'Sin requisitos aplicables':'Cumplimiento '+result.percent+'%')+' · '+result.failed+' incumplimiento(s)';
    if(progress){progress.max=result.total||1;progress.value=result.total-result.pending;}
    if(form.elements.result)form.elements.result.value=result.result;
  }

  function controlsMarkup(writable) {
    const categories = list(C.CONTROL_CATEGORIES),rows=list(state.data.criticalControls),unknown=state.unavailableCollections.includes('criticalControls');
    const total=unknown?'—':rows.length,failed=unknown?'—':rows.filter(r=>r.status==='No cumple').length,closed=unknown?'—':rows.filter(r=>r.status==='Cerrado').length;
    const panel=writable&&state.controlPanel!=='history'?'capture':'history';
    return `<div class="cc-workbench">
      <div class="cc-overview" aria-label="Resumen del alcance autorizado">
        <article class="cc-kpi"><span>Controles registrados</span><strong>${total}</strong><small>Consulta autorizada</small></article>
        <article class="cc-kpi cc-kpi-danger"><span>Incumplimientos abiertos</span><strong>${failed}</strong><small>Requieren verificación</small></article>
        <article class="cc-kpi cc-kpi-success"><span>Controles cerrados</span><strong>${closed}</strong><small>Con cierre registrado</small></article>
      </div>
      ${writable?`<div class="cc-tabs" role="tablist" aria-label="Controles críticos">
        <button type="button" id="ccCaptureTab" role="tab" aria-controls="ccCapturePanel" aria-selected="${panel==='capture'}" data-cc-panel="capture">＋ Nueva evaluación</button>
        <button type="button" id="ccHistoryTab" role="tab" aria-controls="ccHistoryPanel" aria-selected="${panel==='history'}" data-cc-panel="history">Historial de controles <span class="cc-counter">${total}</span></button>
      </div>`:''}
      <p id="opsControlState" class="cc-status" role="status">${statusOf('opsControls')}</p>
      ${writable?`<section id="ccCapturePanel" role="tabpanel" aria-labelledby="ccCaptureTab" ${panel==='capture'?'':'hidden'}>
      <form id="opsControlsForm" class="cc-form">
        <div class="cc-section">
          <div class="cc-section-title"><span class="cc-step">01</span><div><h3>Datos de la evaluación</h3><p>Selecciona la categoría y documenta dónde y cuándo se verifica.</p></div></div>
          <div class="cc-form-grid">
            <label class="cc-category">Categoría *<select name="categoryId" id="opsControlCategory" required>${categories.map(cat => `<option value="${esc(cat.id)}">${esc(cat.name)}</option>`).join('')}</select></label>
            <label>Departamento *<input name="departmentId" required list="opsControlDepartments" placeholder="Seleccionar o escribir"></label>
            <label>Área<input name="area" placeholder="Área de trabajo"></label>
            <label>Equipo<input name="equipmentId" placeholder="Identificador del equipo"></label>
            <label>Supervisor *<input name="supervisor" required value="${esc(actor())}"></label>
            <label>Fecha *<input name="date" type="date" required value="${esc(today())}"></label>
            <label>Turno<select name="shift"><option value="">Sin registrar</option><option>Día</option><option>Noche</option></select></label>
            <label>Resultado calculado<input name="result" value="Sin evaluar" readonly></label>
          </div>
          <datalist id="opsControlDepartments">${list(global.SM_DEPARTMENTS).map(dep => `<option value="${esc(dep.id)}">${esc(dep.name || '')}</option>`).join('')}</datalist>
          <details class="cc-expand"><summary>Ubicación minera y datos adicionales <span>Opcional</span></summary><div class="cc-form-grid">
            <label>Tipo de ubicación<select name="locationKind"><option value="">Sin clasificar</option><option>Superficie</option><option>Subterránea</option></select></label>
            <label>Zona<input name="mineZone" maxlength="100"></label><label>Nivel<input name="mineLevel" maxlength="100"></label><label>Veta<input name="mineVein" maxlength="100"></label><label>Labor / instalación<input name="mineLabor" maxlength="150"></label><label>Ubicación específica<input name="locationDetail" maxlength="240"></label>
          </div></details>
        </div>
        <div class="cc-section cc-checklist-section">
          <div class="cc-section-title"><span class="cc-step">02</span><div><h3>Lista de verificación</h3><p>Responde cada requisito explícitamente. NC y NA requieren justificación.</p></div></div>
          <div class="cc-assessment"><p id="opsControlAssessment" role="status">Sin evaluar · responde cada requisito.</p><progress id="opsControlProgress" max="1" value="0" aria-label="Avance de respuestas"></progress></div>
          <p class="cc-note">La evaluación no sustituye procedimientos ni autoriza trabajos. Las fotografías son opcionales y se comprimen (360 KB totales por evaluación).</p>
          <div id="opsControlChecklist">${checklistMarkup(categories[0])}</div>
        </div>
        <details class="cc-section cc-expand cc-general"><summary><span class="cc-step">03</span> Observaciones y evidencia general <span>Opcional</span></summary>
          <div class="cc-form-grid"><label class="cc-full">Evidencia (nombre o referencia)<input name="evidence" placeholder="Ej. Fotografía / acta"></label>
            <label class="cc-wide">Desviación<textarea name="deviation" rows="2"></textarea></label>
            <label>Responsable<input name="responsible"></label>
            <label class="cc-full">Acción correctiva<textarea name="correctiveAction" rows="2"></textarea></label></div>
        </details>
        <div class="cc-actionbar"><div><strong>Registrar evaluación</strong><small>Comprueba los requisitos antes de guardar.</small></div><button type="submit" class="primary" id="opsControlSave">✓ Registrar control</button></div>
      </form></section>`:''}
      <section id="ccHistoryPanel" class="cc-section cc-history" ${writable?'role="tabpanel" aria-labelledby="ccHistoryTab"':''} ${panel==='history'?'':'hidden'}>
        <div class="cc-section-title"><span class="cc-step">H</span><div><h3>Controles registrados</h3><p>Consulta evidencias, compromisos y verificaciones documentadas.</p></div></div>
        <div id="opsControlsList">${controlsListMarkup()}</div>
      </section>
    </div>`;
  }

  function controlsListMarkup() {
    const rows = list(state.data.criticalControls);
    if (!rows.length) return '<div class="cc-empty"><span aria-hidden="true">▤</span><strong>'+ (state.unavailableCollections.includes('criticalControls')?'No se pudo consultar el historial.':'No hay controles registrados.') +'</strong><p>'+ (state.unavailableCollections.includes('criticalControls')?'Actualiza la consulta antes de interpretar el resultado.':'Las evaluaciones guardadas aparecerán aquí.') +'</p></div>';
    return rows.map(control => {
      const failed = control.status === 'No cumple';
      const alert = failed ? C.escalateControl(control) : null;
      return `<article class="cc-record ops-record ${failed ? 'risk-critical' : ''}">
        <h4>${esc(control.folio || control.id)} · ${esc(control.categoryName || '')}</h4>
        <p>${esc(control.departmentId || '')} · ${esc(control.area || '')} · ${esc(control.date || '')} · Supervisor: ${esc(control.supervisor || '')}</p>
        <p><strong>Estado:</strong> <span class="light-${esc(lightFor(control.status))}">${esc(control.status || '')}</span> · <strong>Resultado:</strong> ${esc(control.result || '')} · Incumplimientos: ${esc(control.failedCount || 0)}</p>
        ${control.assessmentVersion===34?`<p>Evaluación: ${esc(control.assessment?.percent??'—')} % · ${esc(control.assessment?.applicable??'—')} aplicables · ${esc(control.assessment?.na??'—')} NA</p><p>${esc([control.locationKind,control.mineZone,control.mineLevel,control.mineVein,control.mineLabor,control.locationDetail].filter(Boolean).join(' · '))}</p><details class="v40-control-detail"><summary>Ver requisitos y evidencias</summary>${list(control.checklist).map((r,i)=>`<article><strong>${esc(r.label)} · ${esc(r.result)}</strong><p>${esc(r.note)} · ${esc(r.evidenceRef)}</p>${typeof r.photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(r.photo)&&r.photo.length<=150000?`<img src="${esc(r.photo)}" alt="Evidencia del requisito ${i+1}" loading="lazy">`:''}${r.result==='No cumple'?`<p>${esc(r.action)} · ${esc(r.responsible)} · ${esc(r.due)}</p>${(global.AUTH.user.role==='admin'||(global.AUTH.user.permissions?.actions&&global.AUTH.user.permissions?.edit_actions))?`<button type="button" data-control-commit="${esc(control.id)}" data-control-index="${i}">Abrir compromiso vinculado</button>`:''}`:''}</article>`).join('')}</details>`:'<p class="muted">Evaluación histórica: no se recalifica con v34.</p>'}
        ${alert ? `<div class="ops-alert-box risk-critical" role="alert"><b>${esc(alert.title)}</b><p>${esc(alert.detail)}</p><p>Prioridad ${esc(alert.priority)} · Destinatario ${esc(alert.recipient)}</p><p>Se requiere verificación documentada antes del cierre.</p></div>` : ''}
        ${failed ? `<div class="ops-verify"><label>Verificación documentada *<input type="text" data-verify-text="${esc(control.id)}" placeholder="Qué se verificó y quién lo constata"></label><button type="button" class="primary" data-verify-control="${esc(control.id)}">Verificar y cerrar</button></div>` : ''}
        ${control.verification ? `<p><strong>Verificación:</strong> ${esc(control.verification)} · ${esc(control.verifiedBy || '')}</p>` : ''}
      </article>`;
    }).join('');
  }

  function bindControls(body) {
    const form = by('opsControlsForm');
    if (!form) return;
    const switchPanel = panel=>{
      if(!['capture','history'].includes(panel)||!canOperate())return;
      state.controlPanel=panel;
      by('ccCapturePanel').hidden=panel!=='capture';by('ccHistoryPanel').hidden=panel!=='history';
      body.querySelectorAll('[data-cc-panel]').forEach(button=>{const selected=button.dataset.ccPanel===panel;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
    };
    body.querySelectorAll('[data-cc-panel]').forEach(button=>{button.tabIndex=button.getAttribute('aria-selected')==='true'?0:-1;button.addEventListener('click',()=>switchPanel(button.dataset.ccPanel));button.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const next=event.key==='Home'?'capture':event.key==='End'?'history':button.dataset.ccPanel==='capture'?'history':'capture';switchPanel(next);by(next==='capture'?'ccCaptureTab':'ccHistoryTab')?.focus();});});
    const categorySelect = by('opsControlCategory');
    categorySelect?.addEventListener('change', () => {
      const box=by('opsControlChecklist');if(box)box.innerHTML=checklistMarkup(C.categoryById(formValue(form,'categoryId')));controlPreview(form);
    });
    form.addEventListener('change',e=>{if(e.target.name?.startsWith('check-'))controlPreview(form)});
    controlPreview(form);
    let busy=false;
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(busy||!canOperate())return;
      const acct=actorId(),categoryId=formValue(form,'categoryId'),category=C.categoryById(categoryId),checks=list(category?.checks).map((label,index)=>({
        label,result:formValue(form,'check-'+index)||'Pendiente',note:formValue(form,'note-'+index),evidenceRef:formValue(form,'evidence-'+index),
        action:formValue(form,'action-'+index),responsible:formValue(form,'owner-'+index),due:formValue(form,'due-'+index)
      }));
      const data={categoryId,checklist:checks,departmentId:formValue(form,'departmentId'),area:formValue(form,'area'),equipmentId:formValue(form,'equipmentId'),
        supervisor:formValue(form,'supervisor'),date:formValue(form,'date'),shift:formValue(form,'shift'),locationKind:formValue(form,'locationKind'),
        mineZone:formValue(form,'mineZone'),mineLevel:formValue(form,'mineLevel'),mineVein:formValue(form,'mineVein'),mineLabor:formValue(form,'mineLabor'),locationDetail:formValue(form,'locationDetail'),
        evidence:evidenceFrom(formValue(form,'evidence')),deviation:formValue(form,'deviation'),responsible:formValue(form,'responsible'),correctiveAction:formValue(form,'correctiveAction'),
        createdBy:actor(),ownerAccountId:acct};
      const preview=C.createControl(data,state.data.criticalControls);
      if(!preview.ok){setStatus('opsControls','opsControlState',preview.errors.join('; '));return;}
      busy=true;const submit=by('opsControlSave');submit.disabled=true;
      try{
        const files=checks.map((_,i)=>form.elements['photo-'+i]?.files?.[0]);for(let i=0;i<checks.length;i++)checks[i].photo=await controlPhoto(files[i]);
        if(actorId()!==acct||!canOperate()||!form.isConnected)return;
        const outcome=C.createControl(data,state.data.criticalControls);if(!outcome.ok)throw Error(outcome.errors.join('; '));
        const saved=await saveRecord('criticalControls',outcome.record);
        if(actorId()!==acct)return;upsert('criticalControls',saved);
        state.controlPanel='history';state.v47Open.opsControls=saved.id;delete state.v47Filters.opsControls;setStatus('opsControls','opsControlState',saved.status==='No cumple'?`Control ${saved.folio} registrado. Alerta generada: requiere verificación documentada.`:`Control ${saved.folio} registrado.`);render();
      }catch(error){setStatus('opsControls','opsControlState',error.message)}finally{busy=false;submit.disabled=false}
    });
    body.querySelectorAll('[data-control-commit]').forEach(button=>button.addEventListener('click',()=>{
      const u=global.AUTH?.user,control=list(state.data.criticalControls).find(r=>r.id===button.dataset.controlCommit),i=Number(button.dataset.controlIndex),row=control?.checklist?.[i];
      if(!u||!control||row?.result!=='No cumple'||!(u.role==='admin'||u.permissions?.actions&&u.permissions?.edit_actions)||typeof global.openWorkspaceAction!=='function')return;
      const ws=global.SMFieldWorkspace?.();if(!ws||ws.actionsState!=='ready'){setStatus('opsControls','opsControlState','Espera la consulta de acciones para evitar duplicados.');return}
      if(u.role!=='admin'&&C.norm(row.responsible)!==C.norm(u.name)){setStatus('opsControls','opsControlState','Solicita al administrador que asigne esta acción al responsable indicado.');return}
      const id='cc-'+control.id+'-'+i,existing=ws.actions.find(a=>a.id===id);
      if(existing){global.openWorkspaceAction(id);return}
      global.openWorkspaceAction(null,{id,sourceRecordId:control.id,sourceCheckIndex:i,description:row.action,owner:row.responsible,unit:control.area||control.departmentId,departmentId:control.departmentId,source:'Controles críticos',start:control.date,due:row.due,priority:'Alta'});
    }));
    body.querySelectorAll('[data-verify-control]').forEach(button => button.addEventListener('click', async () => {
      const id = button.dataset.verifyControl;
      const control = list(state.data.criticalControls).find(row => row && row.id === id);
      if (!control) return;
      if (!global.confirm('¿Cerrar el control después de documentar la verificación?')) return;
      const textInput = Array.from(body.querySelectorAll('[data-verify-text]')).find(el => el.dataset.verifyText === id);
      const outcome = C.verifyControl(control, { text: textInput ? textInput.value : '', verifiedBy: actor() });
      if (!outcome.ok) { setStatus('opsControls', 'opsControlState', outcome.errors.join('; ')); return; }
      try {
        const saved = await saveRecord('criticalControls', outcome.record);
        upsert('criticalControls', saved);
        setStatus('opsControls', 'opsControlState', `Control ${saved.folio} verificado y cerrado.`);
        render();
      } catch (error) { setStatus('opsControls', 'opsControlState', error.message); }
    }));
  }

  /* ---------------- Incidentes · v46: captura e investigación a ancho completo ---------------- */
  const incidentNormalize = value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const incidentType = id=>list(C.INCIDENT_TYPES).find(t=>t.id===id)?.name||id||'Sin tipo';
  const incidentDepartment = id=>list(global.SM_DEPARTMENTS).find(d=>d.id===id)?.name||id||'Sin departamento';
  const incidentClosed = row=>['cerrado','cancelado'].includes(incidentNormalize(row.status));
  const incidentFilters = ()=>({query:'',severity:'',status:''});
  const incidentBadge = (text,tone)=>'<span class="v46-badge" data-tone="'+tone+'">'+esc(text)+'</span>';
  const incidentSeverity = value=>({critica:'red',alta:'red',media:'amber',baja:'green'})[incidentNormalize(value)]||'neutral';
  function incidentMetrics(){
    const unavailable=state.unavailableCollections.includes('incidents'),rows=unavailable?[]:list(state.data.incidents);
    const metrics=[['Registros consultados',rows.length,'Todos los incidentes','neutral'],['Casi accidentes',rows.filter(r=>(r.eventType||r.type)==='casiAccidente').length,'Prevención y seguimiento','blue'],['Abiertos',rows.filter(r=>!incidentClosed(r)).length,'Requieren seguimiento','amber'],['Cerrados',rows.filter(r=>incidentNormalize(r.status)==='cerrado').length,'Estado registrado','green']];
    return '<div class="v46-metrics" aria-label="Resumen de incidentes">'+metrics.map(([title,n,note,tone])=>'<article data-tone="'+tone+'"><span>'+esc(title)+'</span><strong>'+(unavailable?'—':n)+'</strong><small>'+esc(unavailable?'Consulta no disponible':note)+'</small></article>').join('')+'</div>';
  }
  function incidentsMarkup() {
    const types = list(C.INCIDENT_TYPES),severities = list(C.SEVERITY);
    return incidentMetrics()+`<div class="advanced-grid v46-incident-workbench">
      <form id="opsIncidentsForm" class="advanced-panel v46-incident-capture">
        <div class="v46-title"><div><span class="v46-eyebrow">CAPTURA DE SEGURIDAD</span><h3>Registrar incidente o casi accidente</h3><p>Completa la información del evento. Los campos marcados con * son obligatorios.</p></div><span class="v46-title-tag">Nuevo registro</span></div>
        <section class="v46-block" aria-labelledby="v46EventTitle">
          <div class="v46-block-heading"><span class="v46-step">01</span><div><h4 id="v46EventTitle">Datos del evento</h4><p>Tipo, gravedad, tiempo y ubicación.</p></div></div>
          <div class="advanced-form-grid v46-form-grid">
            <label>Tipo *<select name="type" required>${types.map(type => `<option value="${esc(type.id)}">${esc(type.name)}</option>`).join('')}</select></label>
            <label>Severidad<select name="severity">${severities.map(sev => `<option>${esc(sev)}</option>`).join('')}</select></label>
            <label>Fecha *<input name="date" type="date" required value="${esc(today())}"></label>
            <label>Departamento *<input name="departmentId" required list="opsIncidentDepartments" placeholder="Selecciona o escribe"></label>
            <label>Área<input name="area" placeholder="Ej. taller, interior mina"></label>
            <label>Clasificación<input name="classification" placeholder="Clasificación del evento"></label>
            <label>Responsable<input name="responsible" placeholder="Nombre del responsable"></label>
            <label>Evidencia (nombre o referencia)<input name="evidence" placeholder="Folio, fotografía o documento"></label>
          </div>
          <datalist id="opsIncidentDepartments">${list(global.SM_DEPARTMENTS).map(dep => `<option value="${esc(dep.id)}">${esc(dep.name || '')}</option>`).join('')}</datalist>
        </section>
        <section class="v46-block" aria-labelledby="v46NarrativeTitle">
          <div class="v46-block-heading"><span class="v46-step">02</span><div><h4 id="v46NarrativeTitle">Descripción y respuesta inmediata</h4><p>Documenta los hechos, las consecuencias y las medidas tomadas.</p></div></div>
          <div class="v46-narrative">
            <label class="v46-wide">Descripción *<textarea name="description" rows="4" required placeholder="¿Qué ocurrió, dónde y en qué circunstancias?"></textarea></label>
            <label>Consecuencias<textarea name="consequences" rows="3" placeholder="Consecuencias observadas"></textarea></label>
            <label>Medidas inmediatas<textarea name="immediateMeasures" rows="3" placeholder="Acciones tomadas en el momento"></textarea></label>
          </div>
        </section>
        <details class="v46-sensitive">
          <summary><span class="v46-step">03</span><span><strong>Información sensible</strong><small>Opcional · datos separados del registro principal</small></span><span class="v46-chevron" aria-hidden="true">⌄</span></summary>
          <div class="v46-sensitive-body">
            <p class="v46-notice"><b>Advertencia:</b> los datos médicos y personales <b>no se almacenan en el registro principal</b> del incidente. Solo se conserva una referencia restringida.</p>
            <div class="v46-narrative"><label>Diagnóstico (no se guarda en el registro)<input name="diagnostico" autocomplete="off"></label><label>Nombre del paciente (no se guarda en el registro)<input name="nombrePaciente" autocomplete="off"></label></div>
          </div>
        </details>
        <div class="v46-form-footer"><small>Después del registro podrás investigar, vincular acciones y verificar la eficacia.</small><div class="v46-buttons"><button type="reset" class="secondary" id="opsIncidentReset">Limpiar captura</button><button type="button" class="secondary" id="opsIncidentHistory">Ver historial</button><button type="submit" class="primary" id="opsIncidentSave">＋ Registrar incidente</button></div></div>
        <p id="opsIncidentState" class="muted" role="status">${statusOf('opsIncidents')}</p>
      </form>
      <div class="advanced-panel v46-history-panel"><div class="v46-title"><div><span class="v46-eyebrow">SEGUIMIENTO E INVESTIGACIÓN</span><h3>Incidentes registrados</h3><p>Abre una ficha para consultar el evento e investigar sus causas.</p></div></div><div id="opsIncidentsList">${incidentsListMarkup()}</div></div>
    </div>`;
  }

  function incidentsListMarkup() {
    if(state.unavailableCollections.includes('incidents'))return '<p class="v46-empty" role="status">No se pudo consultar el historial de incidentes. No se interpreta como ausencia de registros.</p>';
    const rows = [...list(state.data.incidents)].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.folio||'').localeCompare(String(a.folio||'')));
    if (!rows.length) return '<div class="v46-empty"><strong>No hay incidentes registrados.</strong><p>Cuando se registre un evento, aparecerá aquí para su seguimiento e investigación.</p></div>';
    return rows.map(incident => {
      const whys = list(incident.investigation?.fiveWhys),tree=list(incident.investigation?.causalTree),actions=list(incident.correctiveActions);
      const tone=incidentClosed(incident)?'green':incidentSeverity(incident.severity);
      return `<details class="v46-incident-record" data-v46-incident="${esc(incident.id)}" ${state.incidentOpen===incident.id?'open':''}>
        <summary class="v46-record-summary"><span class="v46-record-icon" data-tone="${tone}" aria-hidden="true">!</span><span class="v46-record-title"><strong>${esc(incident.folio || incident.id)} · ${esc(incidentType(incident.eventType || incident.type))}</strong><small>${esc(incident.date || 'Sin fecha')} · ${esc(incidentDepartment(incident.departmentId))}${incident.area?' · '+esc(incident.area):''}</small></span><span class="v46-record-badges">${incidentBadge(incident.severity||'Sin severidad',incidentSeverity(incident.severity))}${incidentBadge(incident.status||'Sin estado',incidentClosed(incident)?'green':'blue')}</span><span class="v46-record-open">Ver ficha <span aria-hidden="true">⌄</span></span></summary>
        <div class="v46-record-body">
          <div class="v46-record-facts"><div><span>Descripción</span><p>${esc(incident.description || 'Sin descripción')}</p></div><div><span>Responsable</span><p>${esc(incident.responsible || 'Sin responsable registrado')}</p></div><div><span>Consecuencias</span><p>${esc(incident.consequences || 'Sin información registrada')}</p></div><div><span>Medidas inmediatas</span><p>${esc(incident.immediateMeasures || 'Sin información registrada')}</p></div>${incident.classification?'<div><span>Clasificación</span><p>'+esc(incident.classification)+'</p></div>':''}${list(incident.evidence).length?'<div><span>Evidencia</span><p>'+list(incident.evidence).map(e=>esc(e.name||e.ref||'Referencia')).join(' · ')+'</p></div>':''}</div>
          ${incident.sensitiveRef ? '<p class="v46-notice">Datos sensibles: referencia restringida '+esc(incident.sensitiveRef.id)+' (no se almacenan en este registro).</p>' : ''}
          <div class="v46-investigation-grid">
          <div class="ops-investigation v46-investigation v46-wide" data-incident-whys="${esc(incident.id)}">
            <div class="v46-block-heading"><span class="v46-step">1</span><div><h4>Investigación · 5 porqués</h4><p>${whys.length?whys.length+' respuestas documentadas':'Completa los cinco porqués para analizar la causa.'}</p></div></div>
            ${whys.length ? `<ol class="v46-saved-list">${whys.map(why => `<li>${esc(why)}</li>`).join('')}</ol>` : ''}
            <div class="v46-whys-grid">${[0,1,2,3,4].map(index => `<label>Por qué ${index + 1}<input type="text" data-why="${index}" value="${esc(whys[index]||'')}" placeholder="Escribe la causa"></label>`).join('')}</div>
            <button type="button" class="secondary v46-investigation-button" data-incident-whys-save="${esc(incident.id)}">Guardar 5 porqués</button>
          </div>
          <div class="ops-investigation v46-investigation" data-incident-tree="${esc(incident.id)}">
            <div class="v46-block-heading"><span class="v46-step">2</span><div><h4>Árbol causal</h4><p>${tree.length} nodo(s) documentado(s)</p></div></div>
            ${tree.length ? `<ul class="v46-saved-list">${tree.map(node => `<li>${esc(node.label)}${node.parentId?' · '+esc(tree.find(p=>p.id===node.parentId)?.label||node.parentId):''}</li>`).join('')}</ul>` : ''}
            <label>Nodo causal<input type="text" data-tree-label placeholder="Describe la causa"></label>
            <label>Nodo padre (opcional)<select data-tree-parent><option value="">Sin nodo padre</option>${tree.map(node=>`<option value="${esc(node.id)}">${esc(node.label)}</option>`).join('')}</select></label>
            <button type="button" class="secondary v46-investigation-button" data-incident-tree-save="${esc(incident.id)}">＋ Agregar nodo</button>
          </div>
          <div class="ops-investigation v46-investigation" data-incident-action="${esc(incident.id)}">
            <div class="v46-block-heading"><span class="v46-step">3</span><div><h4>Acciones correctivas</h4><p>${actions.length} acción(es) vinculada(s)</p></div></div>
            ${actions.length ? `<ul class="v46-saved-list">${actions.map(action => `<li>${esc(action.description)} · ${esc(action.status || '')}${action.responsible?' · '+esc(action.responsible):''}${action.dueDate?' · '+esc(action.dueDate):''}</li>`).join('')}</ul>` : ''}
            <label>Descripción<input type="text" data-action-description placeholder="Acción a realizar"></label>
            <label>Responsable<input type="text" data-action-responsible placeholder="Nombre del responsable"></label>
            <label>Compromiso<input type="date" data-action-due></label>
            <button type="button" class="secondary v46-investigation-button" data-incident-action-save="${esc(incident.id)}">＋ Vincular acción</button>
          </div>
          <div class="ops-investigation v46-investigation v46-wide">
            <div class="v46-block-heading"><span class="v46-step">4</span><div><h4>Verificación de eficacia</h4><p>Estado: ${esc(incident.efficacyVerification?.state || 'Ejecutada')}</p></div></div>
            ${incident.efficacyVerification?.text?'<p class="v46-notice">'+esc(incident.efficacyVerification.text)+'</p>':''}
            <label>Constancia de verificación<input type="text" data-efficacy-text placeholder="Documenta el resultado de la verificación"></label>
            <button type="button" class="primary v46-investigation-button" data-incident-efficacy="${esc(incident.id)}">✓ Verificar y cerrar</button>
          </div>
          </div>
        </div>
      </details>`;
    }).join('');
  }

  // Los filtros son solamente de consulta y están disponibles también en modo lectura.
  function bindIncidentHistory(body){
    const listEl=by('opsIncidentsList');if(!listEl)return;
    const cards=[...listEl.querySelectorAll('[data-v46-incident]')];
    if(!cards.length)return;
    const filters=state.incidentFilters,toolbar=doc.createElement('div');
    toolbar.className='v46-history-toolbar';
    toolbar.innerHTML='<label>Buscar incidente<input type="search" id="v46IncidentQuery" placeholder="Folio, descripción, área o responsable"></label><label>Severidad<select id="v46IncidentSeverity"><option value="">Todas</option>'+list(C.SEVERITY).map(s=>'<option>'+esc(s)+'</option>').join('')+'</select></label><label>Estado<select id="v46IncidentStatus"><option value="">Todos</option>'+[...new Set(list(state.data.incidents).map(r=>r.status).filter(Boolean))].sort().map(s=>'<option>'+esc(s)+'</option>').join('')+'</select></label><button type="button" class="secondary" id="v46IncidentClear">Limpiar filtros</button>';
    const count=doc.createElement('p');count.className='v46-history-count';count.setAttribute('role','status');
    listEl.before(toolbar,count);
    const q=toolbar.querySelector('#v46IncidentQuery'),sev=toolbar.querySelector('#v46IncidentSeverity'),status=toolbar.querySelector('#v46IncidentStatus');
    q.value=filters.query;sev.value=filters.severity;status.value=filters.status;
    function apply(){
      Object.assign(filters,{query:q.value,severity:sev.value,status:status.value});
      const search=incidentNormalize(q.value);let visible=0;
      for(const card of cards){
        const row=list(state.data.incidents).find(r=>String(r.id)===card.dataset.v46Incident);
        const hay=incidentNormalize([row?.folio,row?.description,row?.area,row?.responsible,incidentDepartment(row?.departmentId),incidentType(row?.eventType||row?.type)].join(' '));
        card.hidden=!row||(!!search&&!hay.includes(search))||(!!sev.value&&row.severity!==sev.value)||(!!status.value&&row.status!==status.value);
        if(!card.hidden)visible++;
      }
      count.textContent=visible+' de '+cards.length+' registros'+(visible?'':' · Sin coincidencias con estos filtros');
    }
    q.addEventListener('input',apply);sev.addEventListener('change',apply);status.addEventListener('change',apply);
    toolbar.querySelector('#v46IncidentClear').addEventListener('click',()=>{q.value=sev.value=status.value='';apply();q.focus()});
    cards.forEach(card=>card.addEventListener('toggle',()=>{if(!card.isConnected)return;if(card.open)state.incidentOpen=card.dataset.v46Incident;else if(state.incidentOpen===card.dataset.v46Incident)state.incidentOpen=''}));
    apply();
  }

  function bindIncidents(body) {
    const form = by('opsIncidentsForm');
    if (!form) return;
    const save=by('opsIncidentSave');
    form.addEventListener('reset',event=>{if(!global.confirm('¿Limpiar los campos de esta captura sin guardar?'))event.preventDefault()});
    by('opsIncidentHistory')?.addEventListener('click',()=>by('opsIncidentsHistoryTab')?.click());
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if(save.disabled||!canOperate()||state.accountId!==actorId())return;
      const data = {
        type: formValue(form, 'type'), date: formValue(form, 'date'),
        departmentId: formValue(form, 'departmentId'), area: formValue(form, 'area'),
        description: formValue(form, 'description'), classification: formValue(form, 'classification'),
        severity: formValue(form, 'severity'), consequences: formValue(form, 'consequences'),
        immediateMeasures: formValue(form, 'immediateMeasures'), responsible: formValue(form, 'responsible'),
        evidence: evidenceFrom(formValue(form, 'evidence')),
        diagnostico: formValue(form, 'diagnostico'), nombrePaciente: formValue(form, 'nombrePaciente'),
        createdBy: actor(), ownerAccountId: actorId()
      };
      const outcome = C.createIncident(data, state.data.incidents);
      if (!outcome.ok) { setStatus('opsIncidents', 'opsIncidentState', outcome.errors.join('; ')); return; }
      const account=actorId();save.disabled=true;save.textContent='Guardando…';
      try {
        const saved = await saveRecord('incidents', outcome.record);
        if(actorId()!==account||state.accountId!==account)return;
        upsert('incidents', saved);
        state.incidentOpen=saved.id;state.incidentFilters=incidentFilters();
        const sensitiveNote = outcome.sensitiveRef ? ` Referencia sensible restringida ${outcome.sensitiveRef.id}.` : '';
        setStatus('opsIncidents', 'opsIncidentState', `Incidente ${saved.folio} registrado sin datos médicos/personales en el registro principal.${sensitiveNote}`);
        state.workbenchPanels.opsIncidents = 'history';
        render();
      } catch (error) { if(actorId()===account)setStatus('opsIncidents', 'opsIncidentState', error.message); }
      finally{if(save.isConnected){save.disabled=false;save.textContent='＋ Registrar incidente'}}
    });

    const incidentById = id => list(state.data.incidents).find(row => row && row.id === id);
    const applyIncident = async (id, outcome, message, button) => {
      if(button?.disabled||!canOperate()||state.accountId!==actorId())return;
      if (!outcome.ok) { setStatus('opsIncidents', 'opsIncidentState', outcome.errors.join('; ')); return; }
      const account=actorId();if(button)button.disabled=true;
      try {
        const saved = await saveRecord('incidents', outcome.record);
        if(actorId()!==account||state.accountId!==account)return;
        upsert('incidents', saved);
        state.incidentOpen=id;
        setStatus('opsIncidents', 'opsIncidentState', message(saved));
        render();
      } catch (error) { if(actorId()===account)setStatus('opsIncidents', 'opsIncidentState', error.message); }
      finally{if(button?.isConnected)button.disabled=false}
    };

    body.querySelectorAll('[data-incident-whys-save]').forEach(button => button.addEventListener('click', () => {
      const incident = incidentById(button.dataset.incidentWhysSave);
      if (!incident) return;
      const box = Array.from(body.querySelectorAll('[data-incident-whys]')).find(el => el.dataset.incidentWhys === incident.id);
      const answers = box ? Array.from(box.querySelectorAll('[data-why]')).sort((a, b) => Number(a.dataset.why) - Number(b.dataset.why)).map(input => input.value) : [];
      applyIncident(incident.id, C.addFiveWhys(incident, answers), saved => `5 porqués registrados en ${saved.folio}.`, button);
    }));
    body.querySelectorAll('[data-incident-tree-save]').forEach(button => button.addEventListener('click', () => {
      const incident = incidentById(button.dataset.incidentTreeSave);
      if (!incident) return;
      const box = Array.from(body.querySelectorAll('[data-incident-tree]')).find(el => el.dataset.incidentTree === incident.id);
      const label = box?.querySelector('[data-tree-label]')?.value || '';
      const parentId = box?.querySelector('[data-tree-parent]')?.value || '';
      applyIncident(incident.id, !label.trim()?{ok:false,errors:['Escribe la causa antes de agregar un nodo.']}:C.addCausalTree(incident, [...list(incident.investigation?.causalTree),{id:global.crypto?.randomUUID?.()||undefined,label,parentId,kind:'causa'}]), saved => `Árbol causal actualizado en ${saved.folio}.`,button);
    }));
    body.querySelectorAll('[data-incident-action-save]').forEach(button => button.addEventListener('click', () => {
      const incident = incidentById(button.dataset.incidentActionSave);
      if (!incident) return;
      const box = Array.from(body.querySelectorAll('[data-incident-action]')).find(el => el.dataset.incidentAction === incident.id);
      const action = {
        description: box?.querySelector('[data-action-description]')?.value || '',
        responsible: box?.querySelector('[data-action-responsible]')?.value || '',
        dueDate: box?.querySelector('[data-action-due]')?.value || '',
        createdBy: actor()
      };
      applyIncident(incident.id, C.linkIncidentAction(incident, action), saved => `Acción vinculada a ${saved.folio}.`,button);
    }));
    body.querySelectorAll('[data-incident-efficacy]').forEach(button => button.addEventListener('click', () => {
      const incident = incidentById(button.dataset.incidentEfficacy);
      if (!incident) return;
      if (!global.confirm('¿Cerrar el incidente después de verificar la eficacia de las acciones?')) return;
      const text = button.parentElement?.querySelector('[data-efficacy-text]')?.value || '';
      applyIncident(incident.id, C.verifyIncidentEfficacy(incident, { text, verifiedBy: actor() }), saved => `Eficacia verificada en ${saved.folio}: ${saved.efficacyVerification.state}.`,button);
    }));
  }

  /* ---------------- Permisos de trabajo ---------------- */
  function permitDisplay(permit) {
    if (C.isPermitActive(permit)) return { label: 'VIGENTE', light: 'Verde' };
    if (permit.status === 'Suspendido') return { label: 'SUSPENDIDO · NO VIGENTE', light: 'Rojo' };
    if (permit.status === 'Vencido') return { label: 'VENCIDO · NO VIGENTE', light: 'Rojo' };
    if (permit.status === 'Autorizado') return { label: 'AUTORIZADO FUERA DE VIGENCIA · NO VIGENTE', light: 'Rojo' };
    return { label: String(permit.status || 'Borrador'), light: lightFor(permit.status) };
  }

  function permitsMarkup() {
    const departments = list(global.SM_DEPARTMENTS);
    return `<div class="advanced-panel report-card v47-authorizer-config">
      <h3>Personal competente designado</h3>
      <label>Ids de cuenta autorizados (separados por coma)<input id="opsAuthorizers" value="${esc(state.authorizers.join(', '))}" placeholder="Vacío = nadie puede autorizar"></label>
      <p class="muted">Identificadores de las cuentas competentes designadas en esta sesión. Si la lista está vacía, no se puede autorizar.</p>
    </div>
    <div class="advanced-grid">
      <form id="opsPermitForm" class="advanced-panel report-card">
        <h3>Nuevo permiso de trabajo</h3>
        <div class="advanced-form-grid">
          <label>Actividad *<input name="activity" required></label>
          <label>Departamento *<input name="departmentId" required list="opsPermitDepartments"></label>
          <label>Ubicación *<input name="location" required></label>
          <label>Responsable *<input name="responsible" required></label>
          <label>Cuadrilla (nombres separados por coma)<input name="crew"></label>
          <label>Peligros (separados por coma)<input name="hazards"></label>
          <label>Medidas de control (separadas por coma)<input name="controls"></label>
          <label>EPP (separado por coma)<input name="ppe"></label>
          <label>Vigencia desde *<input name="validFrom" type="date" required value="${esc(today())}"></label>
          <label>Vigencia hasta *<input name="validUntil" type="date" required value="${esc(today())}"></label>
          <label>Revisado por<input name="reviewer"></label>
          <label>Rol de quien revisa<input name="reviewRole"></label>
        </div>
        <datalist id="opsPermitDepartments">${departments.map(dep => `<option value="${esc(dep.id)}">${esc(dep.name || '')}</option>`).join('')}</datalist>
        <label>Observaciones<textarea name="observations" rows="2"></textarea></label>
        <p class="muted"><b>constancia de revisión — no firma electrónica.</b> La autorización requiere personal competente designado y constancia de revisión documentada.</p>
        <div class="advanced-actions"><button type="submit" class="primary" id="opsPermitSave">Registrar permiso</button></div>
        <p id="opsPermitState" class="muted" role="status">${statusOf('opsPermits')}</p>
      </form>
      <div class="advanced-panel report-card"><h3>Permisos registrados</h3><div id="opsPermitsList">${permitsListMarkup()}</div></div>
    </div>`;
  }

  function permitsListMarkup() {
    const rows = list(state.data.workPermits);
    if (!rows.length) return '<p class="muted">sin datos · No hay permisos registrados.</p>';
    return rows.map(permit => {
      const display = permitDisplay(permit);
      return `<article class="report-card ops-record" data-permit-row="${esc(permit.id)}">
        <h4>${esc(permit.folio || permit.id)} · ${esc(permit.activity || '')}</h4>
        <p>${esc(permit.departmentId || '')} · ${esc(permit.location || '')} · Responsable: ${esc(permit.responsible || '')}</p>
        <p>Vigencia: ${esc(permit.validFrom || '')} a ${esc(permit.validUntil || '')}</p>
        <p><strong>Estado:</strong> <span class="light-${esc(display.light)}">${esc(display.label)}</span></p>
        ${permit.authorization ? `<p class="muted">Autorizado por ${esc(permit.authorization.approver)} · constancia de revisión — no firma electrónica.</p>` : ''}
        ${permit.suspension ? `<p class="muted">Suspendido: ${esc(permit.suspension.reason || '')}</p>` : ''}
        <div class="ops-permit-actions">
          <button type="button" class="secondary" data-permit-submit="${esc(permit.id)}">Enviar a revisión</button>
          <label>Id del autorizador<input type="text" data-permit-authorizer placeholder="Id de cuenta designada"></label>
          <button type="button" class="primary" data-permit-authorize="${esc(permit.id)}">Autorizar</button>
          <label>Motivo de suspensión<input type="text" data-permit-reason placeholder="Motivo"></label>
          <button type="button" class="secondary" data-permit-suspend="${esc(permit.id)}">Suspender</button>
          <button type="button" class="secondary" data-permit-close="${esc(permit.id)}">Cerrar</button>
        </div>
      </article>`;
    }).join('');
  }

  function bindPermits(body) {
    const config = by('opsAuthorizers');
    config?.addEventListener('input', () => { state.authorizers = csv(config.value); });
    config?.addEventListener('change', () => { state.authorizers = csv(config.value); });

    const form = by('opsPermitForm');
    form?.addEventListener('submit', async event => {
      event.preventDefault();
      const reviewer = formValue(form, 'reviewer');
      const data = {
        activity: formValue(form, 'activity'), departmentId: formValue(form, 'departmentId'),
        location: formValue(form, 'location'), responsible: formValue(form, 'responsible'),
        crew: csv(formValue(form, 'crew')),
        hazards: csv(formValue(form, 'hazards')).map(description => ({ description, risk: 'Media' })),
        controls: csv(formValue(form, 'controls')), ppe: csv(formValue(form, 'ppe')),
        validFrom: formValue(form, 'validFrom'), validUntil: formValue(form, 'validUntil'),
        observations: formValue(form, 'observations'),
        reviewStatements: reviewer ? [{ reviewer, role: formValue(form, 'reviewRole'), at: today() }] : [],
        createdBy: actor(), ownerAccountId: actorId()
      };
      const outcome = C.createPermit(data, state.data.workPermits);
      if (!outcome.ok) { setStatus('opsPermits', 'opsPermitState', outcome.errors.join('; ')); return; }
      try {
        const saved = await saveRecord('workPermits', outcome.record);
        upsert('workPermits', saved);
        setStatus('opsPermits', 'opsPermitState', `Permiso ${saved.folio} registrado como borrador. constancia de revisión — no firma electrónica.`);
        state.workbenchPanels.opsPermits = 'history';state.v47Open.opsPermits=saved.id;delete state.v47Filters.opsPermits;
        render();
      } catch (error) { setStatus('opsPermits', 'opsPermitState', error.message); }
    });

    const permitById = id => list(state.data.workPermits).find(row => row && row.id === id);
    const applyPermit = async (id, outcome, message) => {
      if (!outcome.ok) { setStatus('opsPermits', 'opsPermitState', outcome.errors.join('; ')); return outcome; }
      try {
        const saved = await saveRecord('workPermits', outcome.record);
        upsert('workPermits', saved);
        state.v47Open.opsPermits=saved.id;
        setStatus('opsPermits', 'opsPermitState', message(saved));
        render();
      } catch (error) { setStatus('opsPermits', 'opsPermitState', error.message); }
      return outcome;
    };

    body.querySelectorAll('[data-permit-submit]').forEach(button => button.addEventListener('click', () => {
      const permit = permitById(button.dataset.permitSubmit);
      if (permit) applyPermit(permit.id, C.submitPermit(permit), saved => `Permiso ${saved.folio} enviado a revisión.`);
    }));
    body.querySelectorAll('[data-permit-authorize]').forEach(button => button.addEventListener('click', () => {
      const permit = permitById(button.dataset.permitAuthorize);
      if (!permit) return;
      const row = Array.from(body.querySelectorAll('[data-permit-row]')).find(el => el.dataset.permitRow === permit.id);
      const approver = row?.querySelector('[data-permit-authorizer]')?.value || '';
      applyPermit(permit.id, C.authorizePermit(permit, approver, state.authorizers), saved => `Permiso ${saved.folio} autorizado por ${saved.authorization.approver}. constancia de revisión — no firma electrónica.`);
    }));
    body.querySelectorAll('[data-permit-suspend]').forEach(button => button.addEventListener('click', () => {
      const permit = permitById(button.dataset.permitSuspend);
      if (!permit) return;
      const row = Array.from(body.querySelectorAll('[data-permit-row]')).find(el => el.dataset.permitRow === permit.id);
      const reason = row?.querySelector('[data-permit-reason]')?.value || '';
      applyPermit(permit.id, C.suspendPermit(permit, reason), saved => `Permiso ${saved.folio} suspendido: ya no se muestra como vigente.`);
    }));
    body.querySelectorAll('[data-permit-close]').forEach(button => button.addEventListener('click', () => {
      const permit = permitById(button.dataset.permitClose);
      if (!permit || !global.confirm('¿Cerrar el permiso de trabajo?')) return;
      applyPermit(permit.id, C.closePermit(permit), saved => `Permiso ${saved.folio} cerrado.`);
    }));
  }

  /* ---------------- Contratistas ---------------- */
  function contractorsMarkup() {
    const alertRows = C.contractorAlerts(state.data.contractors);
    const statuses = list(C.CONTRACTOR_STATES);
    return `<div class="advanced-grid">
      <form id="opsContractorForm" class="advanced-panel report-card">
        <h3>Registrar contratista</h3>
        <div class="advanced-form-grid">
          <label>Nombre *<input name="name" required></label>
          <label>Identificador *<input name="identifier" required></label>
          <label>Responsable *<input name="responsible" required></label>
          <label>Departamento *<input name="departmentId" required></label>
          <label>Estado<select name="status">${statuses.map(status => `<option>${esc(status)}</option>`).join('')}</select></label>
          <label>Personal autorizado (id:rol, separado por coma)<input name="authorizedPersonnel" placeholder="CT-1:Supervisor"></label>
          <label>Competencias requeridas (separadas por coma)<input name="requiredCompetencies"></label>
          <label>Documentos (nombre|vigencia, separados por coma)<input name="documents" placeholder="Seguro|2027-01-31"></label>
          <label>Capacitaciones (nombre|vigencia, separadas por coma)<input name="trainings" placeholder="Inducción|2027-01-31"></label>
        </div>
        <div class="advanced-actions"><button type="submit" class="primary" id="opsContractorSave">Registrar contratista</button></div>
        <p id="opsContractorState" class="muted" role="status">${statusOf('opsContractors')}</p>
      </form>
      <div class="advanced-panel report-card">
        <h3>Contratistas registrados</h3>
        <div id="opsContractorsList">${contractorsListMarkup()}</div>
        <h4>Alertas de documentos y capacitaciones</h4>
        <div id="opsContractorAlerts">${alertRows.length ? `<ul class="advanced-alerts">${alertRows.map(alert => `<li><b>${esc(alert.title)}</b> ${esc(alert.detail)} · ${esc(alert.priority)}</li>`).join('')}</ul>` : '<p class="muted">sin datos · No hay vigencias próximas o vencidas.</p>'}</div>
      </div>
    </div>`;
  }

  function contractorsListMarkup() {
    const rows = list(state.data.contractors);
    if (!rows.length) return '<p class="muted">sin datos · No hay contratistas registrados.</p>';
    return rows.map(contractor => `<article class="report-card ops-record">
      <h4>${esc(contractor.name || '')} · ${esc(contractor.identifier || '')}</h4>
      <p>${esc(contractor.departmentId || '')} · Responsable: ${esc(contractor.responsible || '')} · Estado: <span class="light-${esc(lightFor(contractor.status))}">${esc(contractor.status || '')}</span></p>
      <p>Datos personales minimizados: ${contractor.minimizedPersonalData ? 'sí' : 'no'}</p>
      ${['documents','trainings'].map(kind => list(contractor[kind]).length ? `<p><b>${kind === 'documents' ? 'Documentos' : 'Capacitaciones'}:</b> ${list(contractor[kind]).map(item => `${esc(item.name)} (${esc(item.validUntil || 'sin vigencia')}) · ${esc(item.status || '')}`).join(' · ')}</p>` : '').join('')}
    </article>`).join('');
  }

  function bindContractors(body) {
    const form = by('opsContractorForm');
    if (!form) return;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const parseDated = value => csv(value).map(item => {
        const [name, validUntil] = item.split('|').map(part => part.trim());
        return { name, validUntil: validUntil || '' };
      });
      const data = {
        name: formValue(form, 'name'), identifier: formValue(form, 'identifier'),
        responsible: formValue(form, 'responsible'), departmentId: formValue(form, 'departmentId'),
        status: formValue(form, 'status'),
        authorizedPersonnel: csv(formValue(form, 'authorizedPersonnel')).map(item => {
          const [id, role] = item.split(':').map(part => part.trim());
          return { id, role: role || '' };
        }),
        requiredCompetencies: csv(formValue(form, 'requiredCompetencies')),
        documents: parseDated(formValue(form, 'documents')),
        trainings: parseDated(formValue(form, 'trainings')),
        createdBy: actor(), ownerAccountId: actorId()
      };
      const outcome = C.createContractor(data, state.data.contractors);
      if (!outcome.ok) { setStatus('opsContractors', 'opsContractorState', outcome.errors.join('; ')); return; }
      try {
        const saved = await saveRecord('contractors', outcome.record);
        upsert('contractors', saved);
        setStatus('opsContractors', 'opsContractorState', `Contratista ${saved.name} registrado.`);
        state.workbenchPanels.opsContractors = 'history';state.v47Open.opsContractors=saved.id;delete state.v47Filters.opsContractors;
        render();
      } catch (error) { setStatus('opsContractors', 'opsContractorState', error.message); }
    });
  }

  /* ---------------- Alertas ---------------- */
  function alertsMarkup() {
    if (!state.alerts.length) return '<p class="muted">sin datos · No hay alertas derivadas de registros reales.</p>';
    return `<div class="advanced-table-wrap"><table><thead><tr><th>Prioridad</th><th>Alerta</th><th>Destinatario</th><th>Lectura</th><th>Acción</th></tr></thead><tbody>${state.alerts.map(alert => `<tr>
      <td><span class="light-${esc(lightFor(alert.priority))}">${esc(alert.priority || '')}</span></td>
      <td><b>${esc(alert.title || '')}</b><br><small>${esc(alert.detail || '')}</small></td>
      <td>${esc(alert.recipient || '')}</td>
      <td>${alert.read ? 'Leída' : 'No leída'}</td>
      <td><button type="button" class="link-button" data-alert-read="${esc(alert.id)}">${alert.read ? 'Leída' : 'marcar leído'}</button></td>
    </tr>`).join('')}</tbody></table></div>`;
  }

  function bindAlerts(body) {
    body.querySelectorAll('[data-alert-read]').forEach(button => button.addEventListener('click', async () => {
      const alert = state.alerts.find(row => row && row.id === button.dataset.alertRead);
      if (!alert || alert.read) return;
      const key = String(alert.dedupeKey || alert.id);
      state.alertReads[key] = true; // mutación local inmediata
      alert.read = true;
      render();
      try {
        await saveRecord('alerts', { id: alert.id, dedupeKey: key, read: true, markedAt: new Date().toISOString(), markedBy: actor() });
      } catch (_error) {
        setStatus('opsAlerts', 'opsAlertState', 'Lectura registrada localmente; no se pudo persistir en /api/ops.');
      }
    }));
  }

  /* ---------------- Tablero ---------------- */
  function barsMarkup(name, rows) {
    const max = Math.max(1, ...rows.map(row => num(row.value)));
    const items = rows.length
      ? rows.map(row => `<div class="advanced-bar" role="listitem"><span>${esc(row.label)}</span><i style="width:${Math.max(2, num(row.value) / max * 100)}%" aria-hidden="true"></i><b>${esc(row.value)}</b></div>`).join('')
      : '<div class="advanced-bar" role="listitem"><span class="muted">sin datos · Sin valores para este indicador.</span><b>0</b></div>';
    return `<div class="advanced-bars" role="list" aria-label="${esc(name)}">${items}</div>`;
  }

  function chartRows(key, raw) {
    if (Array.isArray(raw)) {
      return raw.map(item => ({
        label: `${item.status === 'Sospechosa' ? 'Sospechosa — requiere confirmación humana' : String(item.status || 'Sospechosa')} · ${item.departmentId || ''}`,
        value: item.similarity ?? 1
      }));
    }
    return Object.entries(raw && typeof raw === 'object' ? raw : {}).map(([label, value]) => ({ label, value }));
  }

  function recurrenceSuspects() {
    const stored = list(state.data.recurrences).filter(row => row && row.id);
    const decided = new Set(stored.map(row => String(row.id)));
    const explicit = stored.filter(row => row.status === 'Sospechosa');
    const findings = list(state.data.findings);
    const incidents = list(state.data.incidents).map(incident => ({ ...incident, equipmentId: incident.equipmentId || incident.area || '' }));
    const detected = C.detectRecurrences([...findings, ...incidents]).filter(row => !decided.has(String(row.id)));
    return [...explicit, ...detected];
  }

  function dashboardMarkup() {
    const period = by('period')?.value || C.today().slice(0,7);
    const filtered = C.filterPeriod(state.data,period);
    const kpis = C.computeOpsKpis(filtered) || {};
    const charts = C.opsChartData(filtered) || {};
    charts.comparativoMensual=C.opsChartData(state.data).comparativoMensual;
    charts.tendenciaHallazgos=C.opsChartData(state.data).tendenciaHallazgos;
    const cards = KPI_KEYS.map(key => {
      const label = KPI_LABELS[key] || key;
      const formula = (kpis.formulas && kpis.formulas[key]) || (C.KPI_FORMULAS_OPS && C.KPI_FORMULAS_OPS[key]) || '';
      const value = state.unavailableCollections.length ? '—' : (kpis[key] ?? 0);
      return `<article class="advanced-kpi" tabindex="0" title="${esc(formula)}" aria-label="${esc(label)}: ${esc(value)}. Fórmula: ${esc(formula)}"><small>${esc(label)} <span aria-hidden="true" title="${esc(formula)}">ⓘ</span></small><strong>${esc(value)}</strong></article>`;
    }).join('');
    const chartCards = CHART_KEYS.map(key => `<div class="advanced-panel"><h3>${esc(CHART_LABELS[key] || key)}</h3>${barsMarkup(CHART_LABELS[key] || key, chartRows(key, charts[key]))}</div>`).join('');
    const suspects = recurrenceSuspects();
    const suspectsHtml = suspects.length ? suspects.map(suspect => `<article class="report-card ops-recurrence">
      <p><b>Sospechosa — requiere confirmación humana</b> · Similitud ${esc(suspect.similarity)} · ${esc(suspect.earlier?.folio || '')} / ${esc(suspect.later?.folio || '')}</p>
      <p class="muted">${esc(suspect.note || 'Coincidencia textual y temporal; no constituye reincidencia confirmada.')}</p>
      <div class="advanced-actions"><button type="button" class="primary" data-rec-confirm="${esc(suspect.id)}">Confirmar</button><button type="button" class="secondary" data-rec-dismiss="${esc(suspect.id)}">Descartar</button></div>
    </article>`).join('') : '<p class="muted">sin datos · No hay pares sospechosos.</p>';
    return `<section class="advanced-panel"><h3>Indicadores de operación crítica · ${esc(period)}</h3><p class="muted">Pendientes anteriores incluidos; tendencias y reincidencias históricas.</p><div class="advanced-kpis">${cards}</div><p class="muted">Cada indicador muestra su fórmula en el tooltip. Fuente: ${esc(kpis.source || 'datos entregados por /api/ops')}</p></section>
      <div class="advanced-grid">${chartCards}</div>
      <section class="advanced-panel"><h3>Reincidencias sospechosas</h3>${suspectsHtml}<p id="opsDashboardState" class="muted" role="status">${statusOf('opsDashboard')}</p></section>`;
  }

  function bindDashboard(body) {
    const apply = async (id, accepted) => {
      const suspect = recurrenceSuspects().find(row => row && row.id === id) || list(state.data.recurrences).find(row => row && row.id === id);
      if (!suspect) return;
      if (!global.confirm(accepted ? '¿Confirmar esta reincidencia? La decisión es humana.' : '¿Descartar esta sospecha de reincidencia?')) return;
      const outcome = C.confirmRecurrence(suspect, actor(), accepted);
      if (!outcome.ok) { setStatus('opsDashboard', 'opsDashboardState', outcome.errors.join('; ')); return; }
      try {
        const saved = await saveRecord('recurrences', outcome.suspect);
        upsert('recurrences', saved);
        setStatus('opsDashboard', 'opsDashboardState', `Sospecha ${saved.id}: ${saved.status}.`);
        render();
      } catch (error) { setStatus('opsDashboard', 'opsDashboardState', error.message); }
    };
    body.querySelectorAll('[data-rec-confirm]').forEach(button => button.addEventListener('click', () => apply(button.dataset.recConfirm, true)));
    body.querySelectorAll('[data-rec-dismiss]').forEach(button => button.addEventListener('click', () => apply(button.dataset.recDismiss, false)));
  }

  // Local tabs keep the existing form DOM and listeners alive while consulting history.
  function layoutOpsWorkbench(body, view, writable) {
    const layouts = {
      opsIncidents: ['opsIncidentsForm','opsIncidentsList','opsIncidentState','Registrar incidente','Incidentes registrados'],
      opsPermits: ['opsPermitForm','opsPermitsList','opsPermitState','Nuevo permiso','Permisos registrados'],
      opsContractors: ['opsContractorForm','opsContractorsList','opsContractorState','Registrar contratista','Contratistas registrados']
    };
    if (!layouts[view]) return;
    const [formId,listId,statusId,captureLabel,historyLabel] = layouts[view];
    const form = by(formId), history = by(listId)?.closest('.advanced-panel');
    const grid = history?.parentElement;
    if (!grid) return;
    grid.classList.add('v42-workbench');
    history.classList.remove('report-card');
    history.classList.add('v42-history');
    history.id = view+'HistoryPanel';
    const status = by(statusId);
    if (status) { status.classList.add('v42-status'); grid.before(status); }
    if (view === 'opsPermits' && writable) {
      const config = by('opsAuthorizers')?.closest('.advanced-panel');
      if (config) {
        const detail = doc.createElement('details');
        detail.className = 'v42-config';
        const summary = doc.createElement('summary');
        summary.textContent = 'Personal competente designado';
        detail.append(summary);
        config.before(detail);
        config.querySelector('h3')?.remove();
        config.classList.remove('report-card','advanced-panel');
        detail.append(config);
      }
    }
    if (!writable || !form) return;
    form.classList.remove('report-card');
    form.classList.add('v42-capture');
    const tabs = doc.createElement('div');
    tabs.className = 'v42-tabs';
    tabs.setAttribute('role','tablist');
    tabs.setAttribute('aria-label','Captura e historial');
    const panels = [form,history], keys = ['capture','history'];
    const buttons = [captureLabel,historyLabel].map((label,i) => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.id = view+(i===0?'CaptureTab':'HistoryTab');
      button.setAttribute('role','tab');
      button.setAttribute('aria-controls',panels[i].id);
      button.textContent = label;
      panels[i].setAttribute('role','tabpanel');
      panels[i].setAttribute('aria-labelledby',button.id);
      tabs.append(button);
      return button;
    });
    const select = key => {
      state.workbenchPanels[view] = key;
      buttons.forEach((button,i) => {
        const selected = keys[i]===key;
        button.setAttribute('aria-selected',String(selected));
        button.tabIndex = selected?0:-1;
        panels[i].hidden = !selected;
      });
    };
    buttons.forEach((button,i) => {
      button.addEventListener('click',()=>select(keys[i]));
      button.addEventListener('keydown',event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        const next=event.key==='Home'?0:event.key==='End'?1:1-i;
        select(keys[next]);buttons[next].focus();
      });
    });
    grid.before(tabs);
    select(state.workbenchPanels[view] || 'capture');
  }

  /* ---------------- v47 · mesas de trabajo de operación crítica ---------------- */
  const v47Views = {
    opsPermits: {collection:'workPermits',form:'opsPermitForm',list:'opsPermitsList',capture:'Nuevo permiso de trabajo',history:'Permisos registrados',description:'Identifica el trabajo, sus riesgos y la vigencia. El registro inicia como borrador.',historyHint:'Consulta cada ficha, revisa su vigencia y realiza las transiciones permitidas.',icon:'▣',status:r=>permitDisplay(r).label,tone:r=>permitDisplay(r).light,title:r=>[r.folio||r.id,r.activity].filter(Boolean).join(' · '),meta:r=>[r.departmentId,r.location,r.responsible,r.validUntil].filter(Boolean).join(' · ')},
    opsContractors: {collection:'contractors',form:'opsContractorForm',list:'opsContractorsList',capture:'Registrar contratista',history:'Contratistas registrados',description:'Organiza la identificación, el personal, las competencias y los documentos.',historyHint:'Consulta documentos, capacitaciones y vigencias de cada empresa.',icon:'♙',status:r=>r.status||'Sin estado',tone:r=>lightFor(r.status),title:r=>[r.name,r.identifier].filter(Boolean).join(' · '),meta:r=>[r.departmentId,r.responsible].filter(Boolean).join(' · ')},
    opsControls: {collection:'criticalControls',form:'opsControlsForm',list:'opsControlsList',capture:'Nueva evaluación de control crítico',history:'Controles registrados',description:'Completa cada requisito y documenta las desviaciones antes de guardar.',historyHint:'Consulta cada evaluación, sus evidencias y acciones de verificación.',icon:'◈',status:r=>r.status||'Sin estado',tone:r=>lightFor(r.status),title:r=>[r.folio||r.id,r.categoryName].filter(Boolean).join(' · '),meta:r=>[r.departmentId,r.area,r.supervisor,r.date].filter(Boolean).join(' · ')}
  };
  const v47Tone = light=>({Verde:'green',Rojo:'red',Amarillo:'amber',Gris:'neutral'}[light]||'neutral');
  const v47Title = (title,hint,tag='CAPTURA DE SEGURIDAD')=>'<div class="v47-title"><div><span>'+esc(tag)+'</span><h3>'+esc(title)+'</h3><p>'+esc(hint)+'</p></div></div>';
  const v47Heading = (n,title,hint)=>'<div class="v47-heading"><span>'+esc(n)+'</span><div><h4>'+esc(title)+'</h4><p>'+esc(hint)+'</p></div></div>';
  function v47Metrics(view,rows,unavailable) {
    const metrics = view==='opsPermits' ? [
      ['Permisos registrados',rows.length,'Alcance autorizado','blue'],
      ['Vigentes',rows.filter(r=>C.isPermitActive(r)).length,'Autorizados dentro de vigencia','green'],
      ['Borradores / revisión',rows.filter(r=>['Borrador','En revision'].includes(r.status)).length,'Sin autorización vigente','amber'],
      ['Suspendidos / fuera de vigencia',rows.filter(r=>['Suspendido','Vencido'].includes(r.status)||r.status==='Autorizado'&&!C.isPermitActive(r)).length,'No vigentes','red']
    ] : [
      ['Contratistas registrados',rows.length,'Alcance autorizado','blue'],
      ['Estado activo',rows.filter(r=>r.status==='Activo').length,'Estado registrado; no certifica vigencias','green'],
      ['En evaluación',rows.filter(r=>r.status==='En evaluacion').length,'Pendientes de evaluación','amber'],
      ['Alertas de vigencia',C.contractorAlerts(rows).length,'Documentos y capacitaciones','red']
    ];
    return '<div class="v47-metrics" aria-label="Resumen del alcance autorizado">'+metrics.map(([title,value,hint,tone])=>'<article data-tone="'+tone+'"><span>'+esc(title)+'</span><strong>'+(unavailable?'—':value)+'</strong><small>'+esc(unavailable?'Consulta no disponible':hint)+'</small></article>').join('')+'</div>';
  }
  function v47Group(form,groups) {
    const original=form.querySelector('.advanced-form-grid');
    if(!original)return;
    const fields=Array.from(original.querySelectorAll('label'));
    for (const [n,title,hint,names] of groups) {
      const section=doc.createElement('section');
      section.className='v47-block';
      section.innerHTML=v47Heading(n,title,hint)+'<div class="v47-fields"></div>';
      const grid=section.lastElementChild;
      for(const name of names){
        const label=fields.find(el=>el.querySelector('[name]')?.name===name);
        if(!label)continue;
        if(['crew','hazards','controls','ppe','authorizedPersonnel','requiredCompetencies','documents','trainings'].includes(name)){
          const old=label.querySelector('input');
          if(old){const area=doc.createElement('textarea');area.name=old.name;area.rows=2;area.placeholder=old.placeholder;area.value=old.value;area.defaultValue=old.defaultValue;area.required=old.required;old.replaceWith(area);}
          label.classList.add('v47-half');
        }
        grid.append(label);
      }
      original.before(section);
    }
    // A future unknown field must not disappear.
    if(!original.children.length)original.remove();
  }
  function v47FocusHistory(view){by(view==='opsControls'?'ccHistoryTab':view+'HistoryTab')?.click();}
  function modernizeOpsWorkbench(body,view,writable) {
    const cfg=v47Views[view];if(!cfg)return;
    const rows=list(state.data[cfg.collection]),unavailable=state.unavailableCollections.includes(cfg.collection);
    const form=by(cfg.form),items=by(cfg.list);if(!items)return;
    const history=items.closest(view==='opsControls'?'.cc-history':'.v42-history');
    if(!history)return;
    history.classList.add('v47-history');
    if(view!=='opsControls'){
      body.insertAdjacentHTML('afterbegin',v47Metrics(view,rows,unavailable));
      if(unavailable)body.insertAdjacentHTML('afterbegin','<p class="cc-status cc-status-warning" role="alert">Consulta incompleta. No se interpreta como ausencia de registros.</p>');
      history.querySelector('h3')?.remove();
      if(!writable&&view==='opsPermits')body.querySelector('.v47-authorizer-config')?.remove();
    }else history.querySelector('.cc-section-title')?.remove();
    history.insertAdjacentHTML('afterbegin',v47Title(cfg.history,cfg.historyHint,'HISTORIAL Y SEGUIMIENTO'));
    if(form&&writable){
      form.classList.add('v47-capture');
      if(view!=='opsControls'){
        form.querySelector('h3')?.remove();
        v47Group(form,view==='opsPermits'?[
          ['01','Datos del trabajo','Actividad, departamento, ubicación y responsable.', ['activity','departmentId','location','responsible','crew']],
          ['02','Riesgos y medidas preventivas','Separa los elementos por comas. Documenta peligros, controles y EPP.', ['hazards','controls','ppe']],
          ['03','Vigencia y revisión','La revisión documentada no sustituye la autorización competente.', ['validFrom','validUntil','reviewer','reviewRole']]
        ]:[
          ['01','Identificación de la empresa','Nombre, identificador, responsable y departamento.', ['name','identifier','responsible','departmentId','status']],
          ['02','Personal y competencias','Usa identificadores de personal y roles, sin datos sensibles innecesarios.', ['authorizedPersonnel','requiredCompetencies']],
          ['03','Documentos y capacitaciones','Formato nombre|AAAA-MM-DD; separa los registros por comas.', ['documents','trainings']]
        ]);
        const observations=form.querySelector('textarea[name="observations"]')?.closest('label');
        if(observations){const section=doc.createElement('section');section.className='v47-block';section.innerHTML=v47Heading('04','Observaciones','Información adicional para la revisión.');observations.before(section);section.append(observations);}
        form.querySelector(':scope > p.muted')?.classList.add('v47-notice');
      }
      form.insertAdjacentHTML('afterbegin',v47Title(cfg.capture,cfg.description));
      const footer=form.querySelector(view==='opsControls'?'.cc-actionbar':'.advanced-actions');
      if(footer){
        footer.classList.add('v47-footer');
        const save=footer.querySelector('button[type="submit"]');
        const actions=doc.createElement('div');actions.className='v47-buttons';
        const clear=doc.createElement('button');clear.type='button';clear.className='secondary';clear.id=view+'ResetCapture';clear.textContent='Limpiar captura';
        clear.addEventListener('click',()=>{
          if(!canOperate()||save?.disabled||!global.confirm('¿Limpiar los datos sin guardar de esta captura?'))return;
          form.reset();
          if(view==='opsControls'){
            by('opsControlChecklist').innerHTML=checklistMarkup(C.categoryById(formValue(form,'categoryId')));
            controlPreview(form);
          }
        });
        const hist=doc.createElement('button');hist.type='button';hist.className='secondary';hist.id=view+'GoHistory';hist.textContent='Ver historial';hist.addEventListener('click',()=>v47FocusHistory(view));
        actions.append(clear,hist);if(save)actions.append(save);footer.append(actions);
      }
    }
    if(view==='opsContractors'&&unavailable)by('opsContractorAlerts').textContent='Consulta de vigencias no disponible.';
    if(unavailable)items.innerHTML='<div class="v47-empty" role="status">Consulta no disponible. Actualiza antes de interpretar el historial.</div>';
    else if(!rows.length)items.innerHTML='<div class="v47-empty"><strong>Sin registros en el alcance consultado</strong><p>Los registros guardados aparecerán aquí.</p></div>';
    const cards=[];
    if(!unavailable)Array.from(items.querySelectorAll(':scope > .ops-record')).forEach((record,index)=>{
      const row=rows[index];if(!row)return;
      const detail=doc.createElement('details');detail.className='v47-record';detail.dataset.v47Id=String(row.id||'');detail.open=state.v47Open[view]===row.id;
      const status=cfg.status(row);
      detail.innerHTML='<summary class="v47-record-summary"><span class="v47-record-icon" aria-hidden="true" data-tone="'+v47Tone(cfg.tone(row))+'">'+esc(cfg.icon)+'</span><span class="v47-record-title"><strong>'+esc(cfg.title(row)||'Registro')+'</strong><small>'+esc(cfg.meta(row))+'</small></span><span class="v47-badge" data-tone="'+v47Tone(cfg.tone(row))+'">'+esc(status)+'</span><span class="v47-open">Ver ficha ⌄</span></summary>';
      record.before(detail);detail.append(record);
      detail.addEventListener('toggle',()=>{if(!detail.isConnected)return;if(detail.open)state.v47Open[view]=row.id;else if(state.v47Open[view]===row.id)delete state.v47Open[view];});
      cards.push({detail,status,search:[cfg.title(row),cfg.meta(row),status,record.textContent].join(' ')});
    });
    const filters=state.v47Filters[view]|| (state.v47Filters[view]={query:'',status:''});
    const toolbar=doc.createElement('div');toolbar.className='v47-history-toolbar';
    const statuses=[...new Set(cards.map(c=>c.status))].sort((a,b)=>a.localeCompare(b,'es'));
    toolbar.innerHTML='<label>Buscar registro<input type="search" placeholder="Folio, nombre, área o responsable" aria-label="Buscar registro"></label><label>Estado<select aria-label="Filtrar por estado"><option value="">Todos los estados</option>'+statuses.map(s=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join('')+'</select></label><button type="button" class="secondary">Limpiar filtros</button>';
    const query=toolbar.querySelector('input'),status=toolbar.querySelector('select'),clear=toolbar.querySelector('button');
    query.value=filters.query;status.value=statuses.includes(filters.status)?filters.status:'';
    const count=doc.createElement('p');count.className='v47-count';count.setAttribute('role','status');
    const noMatch=doc.createElement('p');noMatch.className='v47-empty';noMatch.textContent='No hay registros que coincidan con los filtros.';
    items.before(toolbar,count);items.after(noMatch);
    const update=()=>{
      filters.query=query.value;filters.status=status.value;
      const key=incidentNormalize(filters.query);let visible=0;
      for(const card of cards){card.detail.hidden=(!incidentNormalize(card.search).includes(key)||!!filters.status&&card.status!==filters.status);if(!card.detail.hidden)visible++;}
      count.textContent=unavailable?'Consulta no disponible':visible+' de '+cards.length+' registros';
      noMatch.hidden=!cards.length||visible>0;
    };
    query.addEventListener('input',update);status.addEventListener('change',update);
    clear.addEventListener('click',()=>{query.value='';status.value='';update();query.focus();});update();
  }

  /* ---------------- Render ---------------- */
  function render(view) {
    const target = view || state.view || 'opsDashboard';
    state.view = target;
    const body = by(target + 'Body');
    if (!body) return;
    if (!state.loaded) {
      body.innerHTML = '<p class="report-card" role="status">Cargando datos de operación crítica…</p>';
      return;
    }
    const writable = canOperate();
    const note = state.unavailableCollections.length ? '<p class="report-card ops-empty" role="alert">Consulta incompleta: algunas colecciones no están disponibles. No interprete estos datos como ausencia de registros.</p>' : (state.hasData ? '' : emptyState('No hay registros disponibles.'));
    switch (target) {
      case 'opsControls': body.innerHTML = (state.unavailableCollections.includes('criticalControls')?'<p class="cc-status cc-status-warning" role="alert">Consulta de controles incompleta. No se interpreta como ausencia de registros.</p>':'') + controlsMarkup(writable); if (writable) bindControls(body); break;
      case 'opsIncidents': body.innerHTML = incidentsMarkup(); if (writable) bindIncidents(body); break;
      case 'opsPermits': body.innerHTML = permitsMarkup(); if (writable) bindPermits(body); break;
      case 'opsContractors': body.innerHTML = contractorsMarkup(); if (writable) bindContractors(body); break;
      case 'opsAlerts': body.innerHTML = note + `<div class="advanced-panel report-card"><h3>Alertas derivadas de registros</h3>${alertsMarkup()}<p id="opsAlertState" class="muted" role="status">${statusOf('opsAlerts')}</p></div>`; bindAlerts(body); break;
      case 'opsDashboard': body.innerHTML = note + dashboardMarkup(); if (writable) bindDashboard(body); break;
      default: break;
    }
    if (!writable) {
      // Retirar superficies de escritura sin ocultar los registros ni sus alertas.
      body.querySelectorAll('form, .ops-verify').forEach(el => el.remove());
      body.querySelectorAll('input, select, textarea').forEach(el => (el.closest('label') || el).remove());
      body.querySelectorAll('button:not([data-alert-read])').forEach(el => el.remove());
      body.insertAdjacentHTML('afterbegin', '<p class="report-card" role="status">Modo de solo consulta: no tienes permiso de operación crítica para registrar, editar, autorizar ni cerrar.</p>');
    }
    layoutOpsWorkbench(body,target,writable);
    if(target==='opsIncidents')bindIncidentHistory(body);
    modernizeOpsWorkbench(body,target,writable);
  }

  /* ---------------- Arranque con puerta de autenticación ---------------- */
  function start() {
    if (!ensureShell()) return;
    doc.addEventListener('click', event => {
      const button = event.target?.closest?.('button[data-view^="ops"]');
      if (button && String(button.dataset.view || '').startsWith('ops')) openView(button.dataset.view);
    });
    if (global.AUTH?.user) { load(); return; }
    // La portada pública no debe consultar /api/ sin sesión (GitHub Pages devuelve 404).
    let waited = 0;
    const wait = global.setInterval(() => {
      if (global.AUTH?.user || ++waited > 200) {
        global.clearInterval(wait);
        if (global.AUTH?.user) load();
      }
    }, 300);
    global.addEventListener('sm:auth', () => { global.clearInterval(wait); load(); }, { once: true });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start, { once: true }); else start();

    // v31: update only an existing contractor item's documented date, with audit.
  async function updateContractorValidity(id,kind,index,validUntil,reference,revision){
    const u=global.AUTH?.user;
    if(!canOperate()||state.accountId!==u?.id)throw Error('Permiso explícito de operación crítica requerido.');
    if(!['trainings','documents','authorizedPersonnel'].includes(kind)||!Number.isInteger(index)||index<0)throw Error('Elemento no válido.');
    if(!global.SMFieldCore?.day(validUntil)||!String(reference||'').trim()||String(reference).length>400)throw Error('Indica una fecha válida y la referencia del documento revisado.');
    const row=state.data.contractors.find(r=>r.id===id),item=row?.[kind]?.[index];
    if(!row||!item||(u.role!=='admin'&&row.ownerAccountId!==u.id&&row.assignedAccountId!==u.id))throw Error('Registro fuera del alcance de edición.');
    if((row.revision||0)!==(revision||0))throw Error('El registro cambió. Actualiza antes de modificar.');
    const entries=row[kind].map((r,i)=>i===index?{...r,validUntil,...(kind!=='authorizedPersonnel'?{status:validUntil<today()?'Vencido':'Vigente'}:{}),validityReview:{previousValidUntil:String(r.validUntil||''),reference:String(reference).trim(),reviewedBy:u.id,reviewedAt:new Date().toISOString()}}:r);
    const saved=await saveRecord('contractors',{...row,[kind]:entries,revision:row.revision||0});
    if(global.AUTH?.user?.id===u.id&&state.accountId===u.id){upsert('contractors',saved);render();}
    return saved;
  }
  global.SMSafetyOpsUI = { state, load, render, navigate: openView, openView, updateContractorValidity };
})(globalThis);
