import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {JSDOM, VirtualConsole} from 'jsdom';

// Interfaz aditiva de operación crítica: sin /api/ antes de sm:auth, datos reales después.
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => errors.push('jsdom: ' + error.message));
virtualConsole.on('error', (...args) => errors.push('console: ' + args.join(' ')));
const dom = new JSDOM(fs.readFileSync('index.html', 'utf8'), {
  url: 'https://qa.local/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole
}), w = dom.window;
w.structuredClone = structuredClone;
w.Response = Response;
w.Request = Request;
w.Headers = Headers;
w.crypto.randomUUID = crypto.randomUUID;
w.matchMedia = () => ({matches: false});
w.confirm = () => true;
w.alert = () => {};
w.console.error = (...args) => errors.push('console: ' + args.join(' '));
w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };

const collections = ['criticalControls','incidents','workPermits','contractors','findings','actions','plans','reports','recurrences'];
const emptyOps = () => collections.reduce((acc, key) => (acc[key] = [], acc), {});
const memory = {...emptyOps(), alerts: []};
const apiCalls = [];
const json = data => new Response(JSON.stringify(data), {status: 200, headers: {'Content-Type': 'application/json'}});
w.fetch = async (url, options = {}) => {
  const path = new URL(url, 'https://qa.local').pathname;
  const method = options.method || 'GET';
  apiCalls.push({path, method});
  if (path === '/api/ops') {
    if (method === 'POST') {
      const body = JSON.parse(options.body || '{}');
      const key = String(body.collection || '');
      const rows = memory[key] || (memory[key] = []);
      const record = {...(body.record || {}), id: (body.record && body.record.id) || 'row-' + rows.length};
      const index = rows.findIndex(row => row.id === record.id);
      if (index >= 0) rows[index] = record; else rows.push(record);
      return json(record);
    }
    return json(collections.reduce((acc, key) => (acc[key] = memory[key] || [], acc), {}));
  }
  // Las otras colecciones que consulta advanced-ui.js no forman parte de este contrato.
  return json(method === 'POST' ? {} : []);
};

for (const file of ['advanced-core.js','advanced-pdf.js','advanced-ui.js','safety-ops-core.js','safety-ops-ui.js']) {
  w.eval(fs.readFileSync(file, 'utf8'));
}
await new Promise(resolve => setTimeout(resolve, 150));
assert.deepEqual(apiCalls.filter(call => call.path.startsWith('/api/')), [], 'sin sesión no se debe consultar /api/');
assert.deepEqual(errors, [], 'la carga sin sesión no debe generar errores');

// La sesión se establece antes del evento, como en la aplicación real.
w.AUTH = {user: {id: 'qa-admin', name: 'Administrador QA', role: 'admin', permissions: {}}};
w.dispatchEvent(new w.Event('sm:auth'));
w.ACCOUNT_DIRECTORY=[];w.ACCOUNT_USERS=[];w.smStorageKey=k=>k;w.SM_SCOPE_ACCOUNT='';
w.eval(['formats.js','extended-formats.js','progress-core.js','supervisor.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n'));

const by = id => w.document.getElementById(id);
const until = async (condition, label) => {
  for (let i = 0; i < 400; i += 1) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw Error('timeout: ' + label + ' · ' + errors.join('; '));
};
const submit = form => form.dispatchEvent(new w.Event('submit', {bubbles: true, cancelable: true}));
const VIEWS = ['opsControls','opsIncidents','opsPermits','opsContractors','opsAlerts','opsDashboard'];
const today = w.SMSafetyOpsCore.today();
const nextWeek = new Date(Date.parse(today+'T00:00:00Z') + 7 * 86400000).toISOString().slice(0, 10);

await until(() => w.SMSafetyOpsUI?.state.loaded, 'carga de /api/ops');
assert(apiCalls.some(call => call.path === '/api/ops' && call.method === 'GET'), 'GET /api/ops tras autenticación');

for (const view of VIEWS) {
  assert(by(view), 'falta la sección ' + view);
  assert(by(view).classList.contains('advanced-view'), view + ' debe ser advanced-view');
  assert(by(view + 'Body'), 'falta el cuerpo ' + view + 'Body');
}
for (const view of VIEWS) {
  w.document.querySelector(`[data-view="${view}"]`).click();
  assert.equal(by(view).hidden, false, 'debe abrir ' + view);
  assert.equal(w.document.querySelectorAll('.advanced-view:not([hidden])').length, 1, 'solo una vista visible');
  assert.deepEqual(errors, [], 'sin errores al abrir ' + view);
}

w.document.querySelector('[data-view="dashboard"]').click();
assert.equal(by('dashboard').hidden,false);
assert.equal(w.document.querySelectorAll('.advanced-view:not([hidden])').length,0);
w.document.querySelector('[data-view="advancedDashboard"]').click();
assert.equal(by('advancedDashboard').hidden,false);
w.navigate('opsDashboard');
assert.equal(by('opsDashboard').hidden,false);
assert.equal(by('advancedDashboard').hidden,true);
assert.deepEqual(errors,[]);

// Control crítico incumplido: alerta generada y verificación documentada.
w.document.querySelector('[data-view="opsControls"]').click();
const controlForm = by('opsControlsForm');
assert(controlForm, 'falta el formulario de controles');
assert.equal(by('ccCapturePanel').hidden,false);
assert.equal(by('ccHistoryPanel').hidden,true);
assert.equal(controlForm.closest('.report-card'),null,'el formulario no hereda el layout horizontal de report-card');
for(const view of VIEWS)assert(by(view).compareDocumentPosition(w.document.querySelector('main > footer')) & w.Node.DOCUMENT_POSITION_FOLLOWING,view+' aparece antes del pie de página');
controlForm.elements.area.value='Dato temporal de prueba';
by('ccHistoryTab').click();assert.equal(by('ccHistoryPanel').hidden,false);assert.equal(by('ccCapturePanel').hidden,true);
assert.equal(by('ccHistoryTab').getAttribute('aria-selected'),'true');
by('ccCaptureTab').click();assert.equal(by('ccCapturePanel').hidden,false);assert.equal(by('opsControlsForm'),controlForm,'los botones no deben regenerar la vista');assert.equal(controlForm.elements.area.value,'Dato temporal de prueba','cambiar de vista conserva captura');

assert(controlForm.classList.contains('v47-capture'));
by('opsControlsGoHistory').click();assert.equal(by('ccHistoryPanel').hidden,false);
by('ccHistoryTab').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
assert.equal(by('ccCapturePanel').hidden,false);assert.equal(controlForm.elements.area.value,'Dato temporal de prueba');
w.confirm=()=>false;by('opsControlsResetCapture').click();assert.equal(controlForm.elements.area.value,'Dato temporal de prueba');
w.confirm=()=>true;by('opsControlsResetCapture').click();assert.equal(controlForm.elements.area.value,'');
assert.equal(controlForm.elements.categoryId.options.length, 18, '18 categorías de control');
controlForm.elements.categoryId.value = 'loto';
controlForm.elements.categoryId.dispatchEvent(new w.Event('change', {bubbles: true}));
assert.equal(by('opsControlChecklist').querySelectorAll('select').length, 5);
controlForm.elements.departmentId.value = 'seguridad';
controlForm.elements.area.value = 'Taller';
controlForm.elements.supervisor.value = 'Supervisor QA';
controlForm.elements.date.value = today;
assert([...by('opsControlChecklist').querySelectorAll('select')].every(x=>x.value===''), 'Sin respuestas iniciales');
submit(controlForm);
assert.equal(memory.criticalControls.length,0);
for(const el of by('opsControlChecklist').querySelectorAll('select'))el.value='Cumple';
controlForm.elements['note-0'].value='Sin guarda en la prensa';
controlForm.elements['action-0'].value='Instalar guarda y verificar';
controlForm.elements['owner-0'].value='Responsable QA';
controlForm.elements['due-0'].value=today;
controlForm.elements.deviation.value = 'Sin guarda en la prensa';
controlForm.elements.responsible.value = 'Responsable QA';
controlForm.elements.correctiveAction.value = 'Instalar guarda y verificar';
const outcomeSelect=by('opsControlChecklist').querySelector('select[name="check-0"]');
outcomeSelect.value='No cumple';outcomeSelect.dispatchEvent(new w.Event('change',{bubbles:true}));
assert.equal(outcomeSelect.closest('fieldset').dataset.controlResult,'fail');
assert.equal(controlForm.querySelector('[data-nc="0"]').hidden,false);
assert.equal(controlForm.elements['note-0'].required,true);
assert.equal(by('opsControlProgress').value,5);
assert.equal(by('opsControlProgress').max,5);
submit(controlForm);
await until(() => w.SMSafetyOpsUI.state.data.criticalControls.length === 1 && memory.criticalControls.length === 1, 'creación de control');
assert.equal(memory.criticalControls[0].status, 'No cumple');
assert.equal(by('ccHistoryPanel').hidden,false,'tras guardar aparece historial');
assert.equal(by('ccCapturePanel').hidden,true);
assert(memory.criticalControls[0].failedCount >= 1);
checkV47History('opsControls','Taller','No cumple');
await until(() => w.SMSafetyOpsUI.state.alerts.some(alert => alert.type === 'controlCriticoFallido'), 'alerta de control');
assert(by('opsControlsBody').textContent.includes('Control crítico incumplido'), 'la alerta del control debe mostrarse');
assert(by('opsControlsBody').textContent.includes('verificación documentada'));
w.SMSafetyOpsUI.navigate('opsAlerts');
const readButton=by('opsAlertsBody').querySelector('[data-alert-read]');assert(readButton);
readButton.click();await until(()=>memory.alerts.length===1,'marcar alerta leída');
assert(memory.alerts[0].read);
w.SMSafetyOpsUI.navigate('opsControls');
const verifyButton = by('opsControlsBody').querySelector('[data-verify-control]');
assert(verifyButton, 'debe haber action de verificación documentada');
const verifyText = Array.from(by('opsControlsBody').querySelectorAll('[data-verify-text]'))
  .find(el => el.dataset.verifyText === verifyButton.dataset.verifyControl);
verifyText.value = 'Guarda instalada y verificada por QA';
verifyButton.click();
await until(() => w.SMSafetyOpsUI.state.data.criticalControls[0]?.status === 'Cerrado' && memory.criticalControls[0].status === 'Cerrado', 'verificación de control');

// Incidente: registro sin datos sensibles en el principal y 5 whys.
w.document.querySelector('[data-view="opsIncidents"]').click();
const incidentForm = by('opsIncidentsForm');
assert(incidentForm, 'falta el formulario de incidentes');
function checkWorkbench(view,form,field){
  assert(form.classList.contains('v42-capture'));
  assert.equal(form.hidden,false);
  const history=by(view+'HistoryPanel'),captureTab=by(view+'CaptureTab'),historyTab=by(view+'HistoryTab');
  assert.equal(history.hidden,true);
  field.value='Temporal QA';
  historyTab.click();assert.equal(history.hidden,false);assert.equal(form.hidden,true);assert.equal(historyTab.getAttribute('aria-selected'),'true');
  historyTab.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
  assert.equal(form.hidden,false);assert.equal(history.hidden,true);assert.equal(captureTab.getAttribute('aria-selected'),'true');
  assert.equal(field.value,'Temporal QA');assert.equal(by(form.id),form);
  field.value='';
}
checkWorkbench('opsIncidents',incidentForm,incidentForm.elements.area);
assert(incidentForm.classList.contains('v46-incident-capture'));
assert.equal(incidentForm.querySelectorAll('.v46-block').length,2);
assert.equal(incidentForm.querySelector('.v46-sensitive').open,false,'datos sensibles plegados por defecto');
assert.equal(by('opsIncidentsBody').querySelectorAll('.v46-metrics article').length,4);
incidentForm.elements.area.value='Temporal sin guardar';by('opsIncidentHistory').click();
assert.equal(by('opsIncidentsHistoryPanel').hidden,false);by('opsIncidentsCaptureTab').click();assert.equal(incidentForm.elements.area.value,'Temporal sin guardar');
w.confirm=()=>false;by('opsIncidentReset').click();assert.equal(incidentForm.elements.area.value,'Temporal sin guardar');
w.confirm=()=>true;by('opsIncidentReset').click();assert.equal(incidentForm.elements.area.value,'');

assert.equal(incidentForm.elements.type.options.length, 6, '6 tipos de incidente');
incidentForm.elements.type.value = 'casiAccidente';
incidentForm.elements.date.value = today;
incidentForm.elements.departmentId.value = 'operaciones';
incidentForm.elements.area.value = 'Patío';
incidentForm.elements.description.value = 'Casi accidente con montacargas en pasillo';
incidentForm.elements.severity.value = 'Alta';
incidentForm.elements.diagnostico.value = 'Diagnóstico médico privado';
submit(incidentForm);
await until(() => w.SMSafetyOpsUI.state.data.incidents.length === 1 && memory.incidents.length === 1, 'creación de incidente');
assert.equal(by('opsIncidentsHistoryPanel').hidden,false);
assert.equal('diagnostico' in memory.incidents[0], false, 'datos médicos no deben estar en el registro principal');
assert(memory.incidents[0].sensitiveRef?.hasSensitiveData === true);
const recordCard=by('opsIncidentsList').querySelector('.v46-incident-record');
assert(recordCard.open,'la ficha recién registrada se abre');
const search=by('v46IncidentQuery');search.value='sin coincidencia';search.dispatchEvent(new w.Event('input',{bubbles:true}));assert(recordCard.hidden);
search.value='montacargas';search.dispatchEvent(new w.Event('input',{bubbles:true}));assert(!recordCard.hidden);
by('v46IncidentSeverity').value='Baja';by('v46IncidentSeverity').dispatchEvent(new w.Event('change',{bubbles:true}));assert(recordCard.hidden);by('v46IncidentClear').click();assert(!recordCard.hidden);

const whysBox = by('opsIncidentsList').querySelector('[data-incident-whys]');
assert(whysBox, 'falta el formulario de 5 whys');
const answers = ['Falta de señalización', 'Velocidad excesiva', 'Sin capacitación', 'Supervisión insuficiente', 'Procedimiento obsoleto'];
Array.from(whysBox.querySelectorAll('[data-why]')).forEach((input, index) => { input.value = answers[index]; });
whysBox.querySelector('[data-incident-whys-save]').click();
await until(() => w.SMSafetyOpsUI.state.data.incidents[0]?.investigation?.fiveWhys?.length === 5 && memory.incidents[0].investigation?.fiveWhys?.length === 5, '5 whys');
assert.equal(memory.incidents[0].investigation.fiveWhys.length, 5);
by('opsIncidentsList').querySelector('[data-tree-label]').value='Causa de prueba';
by('opsIncidentsList').querySelector('[data-incident-tree-save]').click();
await until(()=>memory.incidents[0].investigation.causalTree?.length===1&&w.SMSafetyOpsUI.state.data.incidents[0].investigation.causalTree?.length===1,'árbol causal');
const firstNode=memory.incidents[0].investigation.causalTree[0];
by('opsIncidentsList').querySelector('[data-tree-label]').value='Causa secundaria QA';
by('opsIncidentsList').querySelector('[data-tree-parent]').value=firstNode.id;
by('opsIncidentsList').querySelector('[data-incident-tree-save]').click();
await until(()=>memory.incidents[0].investigation.causalTree?.length===2&&w.SMSafetyOpsUI.state.data.incidents[0].investigation.causalTree?.length===2,'agregar nodo sin sustituir el anterior');
assert.equal(memory.incidents[0].investigation.causalTree[0].id,firstNode.id);
assert.equal(memory.incidents[0].investigation.causalTree[1].parentId,firstNode.id);

by('opsIncidentsList').querySelector('[data-action-description]').value='Acción QA';
by('opsIncidentsList').querySelector('[data-action-responsible]').value='Responsable QA';
by('opsIncidentsList').querySelector('[data-action-due]').value=nextWeek;
by('opsIncidentsList').querySelector('[data-incident-action-save]').click();
await until(()=>memory.incidents[0].correctiveActions?.length===1&&w.SMSafetyOpsUI.state.data.incidents[0].correctiveActions?.length===1,'vincular acción');
by('opsIncidentsList').querySelector('[data-efficacy-text]').value='Medidas efectivas verificadas en QA';
by('opsIncidentsList').querySelector('[data-incident-efficacy]').click();
await until(()=>memory.incidents[0].status==='Cerrado'&&w.SMSafetyOpsUI.state.data.incidents[0].status==='Cerrado','verificación de eficacia');

// Permiso: sin autorizadores configurados nadie puede autorizar.
w.document.querySelector('[data-view="opsPermits"]').click();
assert.deepEqual(Array.from(w.SMSafetyOpsUI.state.authorizers), [], 'la lista de autorizadores inicia vacía');
const permitForm = by('opsPermitForm');
assert(permitForm, 'falta el formulario de permisos');
function checkV47Capture(view,form,field){
  assert(form.classList.contains('v47-capture'));
  assert(form.querySelectorAll('.v47-block').length>=3);
  assert.equal(by(view+'Body').querySelectorAll('.v47-metrics article').length,4);
  field.value='Temporal QA';by(view+'GoHistory').click();
  assert.equal(by(view+'HistoryPanel').hidden,false);by(view+'CaptureTab').click();assert.equal(field.value,'Temporal QA');
  w.confirm=()=>false;by(view+'ResetCapture').click();assert.equal(field.value,'Temporal QA');
  w.confirm=()=>true;by(view+'ResetCapture').click();assert.equal(field.value,'');
}
function checkV47History(view,searchText,recordStatus){
  const body=by(view+'Body'),card=body.querySelector('.v47-record'),bar=body.querySelector('.v47-history-toolbar');
  assert(card?.open,'ficha guardada abierta');
  const q=bar.querySelector('input'),select=bar.querySelector('select'),clear=bar.querySelector('button');
  const priorWrites=apiCalls.filter(call=>call.method==='POST').length;
  q.value='sin coincidencia QA 999';q.dispatchEvent(new w.Event('input',{bubbles:true}));assert(card.hidden);
  q.value=searchText;q.dispatchEvent(new w.Event('input',{bubbles:true}));assert(!card.hidden);
  select.value=recordStatus;select.dispatchEvent(new w.Event('change',{bubbles:true}));assert(!card.hidden);
  clear.click();assert.equal(q.value,'');assert.equal(select.value,'');assert(!card.hidden);
  assert.equal(apiCalls.filter(call=>call.method==='POST').length,priorWrites,'filtros sin escritura');
}
checkWorkbench('opsPermits',permitForm,permitForm.elements.activity);
checkV47Capture('opsPermits',permitForm,permitForm.elements.activity);
assert.equal(permitForm.elements.hazards.tagName,'TEXTAREA');

assert(by('opsAuthorizers').closest('details'));
permitForm.elements.activity.value = 'Trabajo en caliente';
permitForm.elements.departmentId.value = 'mantenimiento';
permitForm.elements.location.value = 'Planta de beneficio';
permitForm.elements.responsible.value = 'Responsable PT';
permitForm.elements.hazards.value = 'Material inflamable';
permitForm.elements.controls.value = 'Retiro de combustibles,Extintor y guardia de fuego';
permitForm.elements.ppe.value = 'Guantes,Casco';
permitForm.elements.validFrom.value = today;
permitForm.elements.validUntil.value = nextWeek;
permitForm.elements.reviewer.value = 'Revisor QA';
submit(permitForm);
await until(() => w.SMSafetyOpsUI.state.data.workPermits.length === 1 && memory.workPermits.length === 1, 'creación de permiso');
assert.equal(by('opsPermitsHistoryPanel').hidden,false);
assert(by('opsPermitsBody').textContent.includes('constancia de revisión — no firma electrónica'));
checkV47History('opsPermits','Trabajo en caliente','Borrador');
by('opsPermitsList').querySelector('[data-permit-submit]').click();
await until(() => w.SMSafetyOpsUI.state.data.workPermits[0]?.status === 'En revision' && memory.workPermits[0].status === 'En revision', 'envío a revisión');
let row = by('opsPermitsList').querySelector('[data-permit-row]');
row.querySelector('[data-permit-authorizer]').value = 'persona-no-designada';
row.querySelector('[data-permit-authorize]').click();
await until(() => by('opsPermitState').textContent.includes('no está designado'), 'rechazo de autorizador');
assert.equal(memory.workPermits[0].status, 'En revision');
assert.equal(memory.workPermits[0].authorization, null);
// Configuración explícita: solo entonces la autorización es posible.
const authorizersInput = by('opsAuthorizers');
authorizersInput.value = 'aut-1';
authorizersInput.dispatchEvent(new w.Event('input', {bubbles: true}));
assert.deepEqual(Array.from(w.SMSafetyOpsUI.state.authorizers), ['aut-1']);
row = by('opsPermitsList').querySelector('[data-permit-row]');
row.querySelector('[data-permit-authorizer]').value = 'aut-1';
row.querySelector('[data-permit-authorize]').click();
await until(() => w.SMSafetyOpsUI.state.data.workPermits[0]?.status === 'Autorizado' && memory.workPermits[0].status === 'Autorizado', 'autorización configurada');
assert.equal(by('opsPermitsList').querySelector('.v47-badge').textContent,'VIGENTE','permiso autorizado dentro de su vigencia');
assert.equal(by('opsPermitsBody').querySelectorAll('.v47-metrics strong')[1].textContent,'1');
row=by('opsPermitsList').querySelector('[data-permit-row]');row.querySelector('[data-permit-reason]').value='Suspensión QA';
row.querySelector('[data-permit-suspend]').click();await until(()=>memory.workPermits[0].status==='Suspendido'&&w.SMSafetyOpsUI.state.data.workPermits[0].status==='Suspendido','suspender permiso');
by('opsPermitsList').querySelector('[data-permit-close]').click();await until(()=>memory.workPermits[0].status==='Cerrado'&&w.SMSafetyOpsUI.state.data.workPermits[0].status==='Cerrado','cerrar permiso');

w.document.querySelector('[data-view="opsContractors"]').click();
const contractorForm=by('opsContractorForm');checkWorkbench('opsContractors',contractorForm,contractorForm.elements.name);
checkV47Capture('opsContractors',contractorForm,contractorForm.elements.name);
assert.equal(contractorForm.elements.documents.tagName,'TEXTAREA');
for(const [key,value] of Object.entries({name:'Contratista QA',identifier:'CT-QA',responsible:'Responsable QA',departmentId:'mina'}))contractorForm.elements[key].value=value;
by('opsContractorSave').click();await until(()=>memory.contractors.length===1&&w.SMSafetyOpsUI.state.data.contractors.length===1,'registrar contratista');
assert.equal(by('opsContractorsHistoryPanel').hidden,false);
checkV47History('opsContractors','Contratista QA','En evaluacion');
// v31: only update an existing dated item, not its authorization or other fields.
w.eval(fs.readFileSync('field-core.js','utf8'));
memory.contractors=[{id:'qa-contractor',name:'QA',departmentId:'mina',ownerAccountId:'qa-admin',revision:3,documents:[{id:'doc',name:'Documento QA',validUntil:today}],authorizedPersonnel:[{id:'person',role:'Operador',active:true}]}];
await w.SMSafetyOpsUI.load();
await assert.rejects(w.SMSafetyOpsUI.updateContractorValidity('qa-contractor','documents',0,nextWeek,'QA ref',2),/cambió/);
await assert.rejects(w.SMSafetyOpsUI.updateContractorValidity('qa-contractor','documents',0,nextWeek,'',3),/referencia/);
await w.SMSafetyOpsUI.updateContractorValidity('qa-contractor','documents',0,nextWeek,'QA ref',3);
assert.equal(memory.contractors[0].documents[0].validUntil,nextWeek);
assert.equal(memory.contractors[0].documents[0].validityReview.previousValidUntil,today);
assert.equal(memory.contractors[0].authorizedPersonnel[0].active,true);
w.document.querySelector('[data-view="opsDashboard"]').click();
assert.equal(by('opsDashboardBody').querySelectorAll('.advanced-kpi').length, 14, '14 KPIs en el tablero');
assert.equal(by('opsDashboardBody').querySelectorAll('[role="list"]').length, 8, '8 gráficos accesibles');
// El rol de consulta conserva registros, indicadores y lectura de alertas,
// pero no puede iniciar ni enviar mutaciones, incluso desde un formulario anterior.
w.SMSafetyOpsUI.navigate('opsControls');
const staleForm = controlForm; // formulario válido que ya produjo una captura como admin
const writesBefore = apiCalls.filter(call => call.method === 'POST').length;
for (const permissions of [{ops_critical:false}, {}]) {
  w.AUTH.user = {id:'qa-reader',name:'Operador QA',role:'operator',active:true,permissions};
  for (const view of VIEWS) {
    w.SMSafetyOpsUI.navigate(view);
    const body = by(view + 'Body');
    assert(body.textContent.includes('Modo de solo consulta'), view + ' anuncia modo de consulta');
    const controls=[...body.querySelectorAll('form,input,select,textarea,button:not([data-alert-read])')];
    assert.equal(controls.filter(el=>!el.closest('.v46-history-toolbar,.v47-history-toolbar')).length,0,view+' sin controles de escritura');
    if(['opsControls','opsPermits','opsContractors'].includes(view)){assert.equal(controls.length,3,'solo controles locales de consulta v47');body.querySelector('.v47-history-toolbar button').click();assert(body.querySelector('.v47-record'));}
    if(view==='opsIncidents'){assert.equal(controls.length,4,'solo controles locales de consulta');by('v46IncidentClear').click();assert(body.querySelector('.v46-incident-record'));}
  }
  assert.equal(by('opsDashboardBody').querySelectorAll('.advanced-kpi').length, 14);
  assert.equal(by('opsDashboardBody').querySelectorAll('[role="list"]').length, 8);
  w.SMSafetyOpsUI.navigate('opsControls');
  assert(by('opsControlsList').textContent.includes('Cerrado'), 'la consulta conserva los registros');
}
submit(staleForm);
await new Promise(resolve => setTimeout(resolve, 50));
assert.equal(apiCalls.filter(call => call.method === 'POST').length, writesBefore, 'un formulario anterior tampoco puede enviar mutaciones');
w.AUTH.user = {id:'qa-writer',name:'Operador QA',role:'operator',active:true,permissions:{ops_critical:true}};
w.SMSafetyOpsUI.navigate('opsControls');
assert(by('opsControlsForm'), 'el permiso explícito conserva la captura');
w.AUTH.user.active = false;
w.SMSafetyOpsUI.navigate('opsControls');
assert.equal(by('opsControlsForm'), null, 'una cuenta inactiva no puede capturar');
// Un fallo de consulta no se disfraza de cero registros.
w.SMSafetyOpsUI.state.unavailableCollections=['workPermits','contractors','criticalControls'];
for(const view of ['opsPermits','opsContractors','opsControls']){
  w.SMSafetyOpsUI.navigate(view);
  const body=by(view+'Body');
  assert(body.textContent.includes('Consulta no disponible'));
  assert.equal(body.querySelector('.v47-record'),null);
  assert([...body.querySelectorAll('.v47-metrics strong,.cc-kpi strong')].every(el=>el.textContent==='—'));
}
assert.deepEqual(errors, [], 'sin errores de consola ni jsdom');
dom.window.close();
console.log('UI de operación crítica: 6 vistas, control con alerta y verificación, incidente con 5 whys, permiso sin autorizadores por defecto y tablero con 14 KPIs: OK');
