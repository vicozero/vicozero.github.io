/* OPERACIÓN CRÍTICA · Núcleo funcional aditivo de Seguridad Industrial.
 * No sustituye los 17 formatos históricos ni las reglas KPI 1 / KPI 2.
 * Expone globalThis.SMSafetyOpsCore. Sin DOM, sin RED, sin secretos.
 */
(function(global){
  'use strict';

  const DAY = 86400000;
  const pad = n => String(n).padStart(2, '0');
  const asList = v => Array.isArray(v) ? v : [];
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  const isoDate = v => { const d = v instanceof Date ? v : new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10); };
  const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const dueOf = a => String(a?.due || a?.dueDate || '').slice(0,10);
  const overdue = (a,ref) => !['Cerrado','Cancelado'].includes(a.status) && !!dueOf(a) && dueOf(a)<ref;
  const isCritical = f => /^critic[oa]$/.test(norm(f.risk || f.severity || ''));
  const addDays = (value, days) => isoDate(new Date(String(value || today()) + 'T12:00:00Z').getTime() + num(days) * DAY);
  const daysBetween = (from, to) => Math.round((new Date(String(to) + 'T12:00:00Z') - new Date(String(from) + 'T12:00:00Z')) / DAY);

  // Catálogos configurables. Se entregan como datos, no como código oculto.
  const CONTROL_CATEGORIES = [
    { id: 'loto', name: 'Bloqueo y etiquetado de energías (LOTO)', checks: ['Inventario de fuentes de energía', 'Aislamiento aplicado', 'Candado y tarjeta por aplicador', 'Verificación de energía cero', 'Autorización de retiro'] },
    { id: 'altura', name: 'Trabajos en altura', checks: ['Punto de anclaje certificado', 'Arnés y línea de vida', 'Protección contra caídas', 'Delimitación de área inferior'] },
    { id: 'confinado', name: 'Espacios confinados', checks: ['Permiso de espacio confinado', 'Medición de atmósfera', 'Ventilación y monitoreo', 'Vigía y rescate', 'Comunicación permanente'] },
    { id: 'moviles', name: 'Operación de equipos móviles', checks: ['Capacitación del operador', 'Inspección preuso', 'Cinturón y alarmas', 'Separación de peatones', 'Señalización de ruta'] },
    { id: 'persona-maquinaria', name: 'Interacción persona–maquinaria', checks: ['Barreras físicas', 'Distancia de seguridad', 'Contacto visual', 'Paro de emergencia accesible'] },
    { id: 'ventilacion', name: 'Ventilación en mina subterránea', checks: ['Caudal de ventilación', 'Control de gases', 'Mantenimiento de ductos', 'Registro de lecturas'] },
    { id: 'sostenimiento', name: 'Sostenimiento y estabilidad del terreno', checks: ['Inspección de frente', 'Sostenimiento instalado', 'Señales de movimiento', 'Control de taludes'] },
    { id: 'electrico', name: 'Instalaciones eléctricas', checks: ['Desenergización', 'Prueba de ausencia de tensión', 'Puesta a tierra', 'Distancias de seguridad', 'EPP dieléctrico'] },
    { id: 'izaje', name: 'Izaje de cargas', checks: ['Certificación del equipo', 'Capacidad de carga', 'Eslingas y grilletes', 'Zona de exclusión', 'Señalero designado'] },
    { id: 'caliente', name: 'Trabajo en caliente', checks: ['Permiso de trabajo en caliente', 'Retiro de combustibles', 'Extintores y guardia de fuego', 'Vigilancia posterior'] },
    { id: 'sustancias', name: 'Sustancias peligrosas', checks: ['Hoja de seguridad disponible', 'Etiquetado', 'EPP químico', 'Control de derrames', 'Almacenamiento segregado'] },
    { id: 'explosivos', name: 'Explosivos y voladuras', checks: ['Procedimiento autorizado', 'Personal certificado', 'Plan de voladura', 'Perímetro y evacuación', 'Revisión postvoladura'] },
    { id: 'mantenimiento', name: 'Mantenimiento de maquinaria', checks: ['Bloqueo antes de intervenir', 'Orden de trabajo', 'Repuestos certificados', 'Prueba operativa', 'Retiro de herramientas'] },
    { id: 'vehiculos-ligeros', name: 'Vehículos ligeros en operación minera', checks: ['Verificación preoperacional documentada', 'Conductor autorizado para el tipo de vehículo', 'Condición de frenos, dirección y neumáticos', 'Control de tránsito y comunicación en la ruta', 'Medios previstos para emergencia'] },
    { id: 'incendios', name: 'Prevención de incendios en instalaciones y mina', checks: ['Inspección del área y fuentes de ignición', 'Acceso libre a medios de emergencia', 'Medios contra incendio revisados', 'Vías de evacuación identificadas', 'Personal informado del procedimiento aplicable'] },
    { id: 'transportadores', name: 'Transportadores y mecanismos en movimiento', checks: ['Guardas y accesos revisados', 'Dispositivos de paro verificados por personal autorizado', 'Control de energías para intervención', 'Delimitación de áreas de atrapamiento', 'Registro de desviaciones y atención'] },
    { id: 'maquinaria-pesada', name: 'Operación de maquinaria pesada', checks: ['Inspección preoperacional documentada', 'Medios de comunicación y visibilidad revisados', 'Condición de sistemas de protección', 'Zona de interacción delimitada', 'Operador con autorización documentada'] },
    { id: 'protecciones', name: 'Sistemas de protección y dispositivos de seguridad', checks: ['Guardas instaladas', 'Interbloqueos operativos', 'Alarmas y sensores', 'Ensayo funcional', 'Registro de calibración'] }
  ];

  const INCIDENT_TYPES = [
    { id: 'incidente', name: 'Incidente' },
    { id: 'accidente', name: 'Accidente' },
    { id: 'casiAccidente', name: 'Casi accidente' },
    { id: 'altoPotencial', name: 'Condición de alto potencial' },
    { id: 'danoMaterial', name: 'Evento con daño material' },
    { id: 'ambiental', name: 'Evento ambiental' }
  ];
  const SEVERITY = ['Baja', 'Media', 'Alta', 'Critica'];
  const CONTROL_STATES = ['Borrador', 'En verificacion', 'Cumplido', 'No cumple', 'Cerrado'];
  const INCIDENT_STATES = ['Reportado', 'En investigacion', 'Con acciones', 'En verificacion', 'Cerrado'];
  const PERMIT_STATES = ['Borrador', 'En revision', 'Autorizado', 'Suspendido', 'Vencido', 'Cerrado'];
  const CONTRACTOR_STATES = ['En evaluacion', 'Activo', 'Suspendido', 'Inactivo'];
  const PRIORITIES = ['Critica', 'Alta', 'Media', 'Baja'];
  const EFFICACY_STATES = ['Ejecutada', 'Verificada', 'Eficaz', 'Reincidencia detectada'];

  // Campos que nunca se guardan en el registro principal del incidente.
  const SENSITIVE_FIELDS = ['diagnostico', 'diagnóstico', 'datosMedicos', 'datos_medicos', 'historiaClinica', 'nombrePaciente', 'curp', 'rfc', 'telefono', 'telefonoPersonal', 'direccion'];
  function splitSensitive(data) {
    const clean = { ...(data || {}) };
    const sensitive = {};
    for (const key of SENSITIVE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(clean, key)) {
        sensitive[key] = clean[key];
        delete clean[key];
      }
    }
    return {
      publicRecord: clean,
      sensitiveRef: Object.keys(sensitive).length ? { id: 'SENS-' + shortId(JSON.stringify(sensitive)), hasSensitiveData: true, keys: Object.keys(sensitive), restricted: true } : null,
      sensitive
    };
  }

  // Identificador determinista: el mismo contenido genera el mismo ID. Esto
  // permite que un reintento de captura apunte al mismo documento (dedupe) y
  // que una confirmación de reincidencia siga siendo reconocible al recargar.
  function shortId(seed) {
    let hash = 2166136261;
    for (const char of String(seed)) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
    return (hash >>> 0).toString(36).padStart(7, '0');
  }
  function folio(prefix, records, key) {
    key = key || 'folio';
    const used = new Set(asList(records).map(r => String(r && r[key] || '')).filter(Boolean));
    const base = 'SM-' + String(prefix || 'OPS').toUpperCase().replace(/[^A-Z0-9]+/g, '') + '-' + today().replace(/-/g, '');
    let n = 1, candidate;
    do { candidate = base + '-' + pad(n++); } while (used.has(candidate));
    return candidate;
  }
  function audit(action, actor, ref, before, after) {
    return { action, actor: actor || 'sistema', at: new Date().toISOString(), ref: ref || {}, before: before || null, after: after || null };
  }
  function validString(value, max) { return typeof value === 'string' && value.trim().length > 0 && value.length <= (max || 4000); }
  function checkRequired(data, fields) {
    const errors = [];
    for (const field of fields) if (!validString(data && data[field])) errors.push(field + ' es obligatorio');
    return errors;
  }

  /* ---------------- Controles críticos ---------------- */
  function categoryById(id) { return CONTROL_CATEGORIES.find(c => c.id === id) || null; }
  // No default pass. Percent means answered applicable checks only; pending is
  // not scored, and all-NA is not compliance.
  function controlAssessment(checks) {
    const rows=asList(checks),counts={total:rows.length,passed:0,failed:0,na:0,pending:0};
    for(const row of rows){const v=row&&row.result;if(v==='Cumple')counts.passed++;else if(v==='No cumple')counts.failed++;else if(v==='No aplica')counts.na++;else counts.pending++;}
    const applicable=counts.passed+counts.failed;
    return {...counts,applicable,coverage:counts.total?Math.round((counts.total-counts.pending)*100/counts.total):0,
      percent:applicable&&!counts.pending?Math.round(counts.passed*100/applicable):null,
      result:counts.failed?'No cumple':counts.pending||!applicable?'Sin evaluar':'Cumple'};
  }
  function createControl(data, records) {
    const errors=checkRequired(data,['categoryId','departmentId','supervisor','date']);
    const category=categoryById(data&&data.categoryId);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(data?.date||''))||!Number.isFinite(Date.parse(data.date+'T00:00:00Z'))||new Date(data.date+'T00:00:00Z').toISOString().slice(0,10)!==data.date)errors.push('Fecha de evaluación inválida.');
    if(!category)errors.push('La categoría no está en el catálogo.');
    if(!category||errors.length)return {ok:false,errors};
    const raw=asList(data.checklist),results=asList(data.checkResults);
    const checks=category.checks.map((label,i)=>{
      const r=raw[i]&&typeof raw[i]==='object'?raw[i]:{};
      return {index:i,label:String(label),result:String(r.result||results[i]||'Pendiente'),
        note:String(r.note||'').trim().slice(0,2000),evidenceRef:String(r.evidenceRef||'').trim().slice(0,400),
        photo:typeof r.photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(r.photo)?r.photo:'',
        action:String(r.action||data.correctiveAction||'').trim().slice(0,2000),responsible:String(r.responsible||data.responsible||'').trim().slice(0,200),
        due:String(r.due||data.due||'').slice(0,10)};
    });
    const assessment=controlAssessment(checks);
    if(assessment.pending)errors.push('Responde explícitamente todos los requisitos; no se puede registrar una evaluación incompleta.');
    if(!assessment.applicable)errors.push('No se puede declarar cumplimiento si todos los requisitos son No aplica.');
    if(raw.length&&raw.length!==category.checks.length)errors.push('La plantilla debe conservar todos sus requisitos.');
    if(checks.some(r=>r.result==='No aplica'&&!r.note))errors.push('Justifica cada requisito No aplica.');
    if(checks.some(r=>r.result==='No cumple'&&(!r.note||!r.action||!r.responsible||!/^\d{4}-\d{2}-\d{2}$/.test(r.due)||!Number.isFinite(Date.parse(r.due+'T00:00:00Z'))||new Date(r.due+'T00:00:00Z').toISOString().slice(0,10)!==r.due||r.due<String(data.date).slice(0,10))))errors.push('Cada incumplimiento requiere observación, acción, responsable y fecha compromiso válida.');
    if(checks.some(r=>r.photo.length>150000)||checks.reduce((n,r)=>n+r.photo.length,0)>360000)errors.push('Reduce el tamaño o número de fotografías (máximo 360 KB codificados en total).');
    if(errors.length)return {ok:false,errors};
    const failed=checks.filter(c=>c.result==='No cumple'),id='CC-'+shortId(JSON.stringify(data)+today());
    return {ok:true,record:{
      collection:'criticalControls',id,folio:folio('CC',records),categoryId:category.id,categoryName:category.name,checklist:checks,
      assessmentVersion:34,assessment,departmentId:String(data.departmentId),area:String(data.area||''),equipmentId:String(data.equipmentId||''),
      locationKind:String(data.locationKind||''),mineZone:String(data.mineZone||''),mineLevel:String(data.mineLevel||''),mineVein:String(data.mineVein||''),mineLabor:String(data.mineLabor||''),locationDetail:String(data.locationDetail||''),
      shift:String(data.shift||''),supervisor:String(data.supervisor),date:isoDate(data.date),result:assessment.result,failedCount:failed.length,
      deviation:String(data.deviation||failed.map(r=>r.note).join('; ')),correctiveAction:String(data.correctiveAction||failed.map(r=>r.action).join('; ')),
      responsible:String(data.responsible||failed[0]?.responsible||''),verification:String(data.verification||''),
      evidence:asList(data.evidence).map(e=>({name:String(e.name||''),ref:String(e.ref||''),type:String(e.type||'')})),
      status:assessment.failed?'No cumple':'Cumplido',humanEvaluationRequired:true,autoApprovalAllowed:false,
      createdBy:String(data.createdBy||''),ownerAccountId:String(data.ownerAccountId||data.createdBy||''),createdAt:new Date().toISOString(),
      audit:[audit('criticalControls.create',data.createdBy,{id})]
    }};
  }
  function escalateControl(record) {
    return {
      id: 'AL-' + shortId('control' + record.id),
      type: 'controlCriticoFallido',
      priority: /critica|critical/i.test(String(record.deviation)) ? 'Critica' : 'Alta',
      title: 'Control crítico incumplido · ' + record.categoryName,
      detail: [record.folio, record.departmentId, record.area, record.deviation].filter(Boolean).join(' · '),
      recipient: record.supervisor,
      read: false,
      createdAt: new Date().toISOString(),
      dedupeKey: 'control|' + record.id,
      ref: { collection: 'criticalControls', id: record.id },
      requiresHumanAction: true
    };
  }
  function verifyControl(record, verification) {
    if (!record || record.status !== 'No cumple') return { ok: false, errors: ['no hay incumplimiento que verificar'] };
    if (!validString(verification && verification.text)) return { ok: false, errors: ['la verificación debe estar documentada'] };
    return {
      ok: true,
      record: {
        ...record,
        status: 'Cerrado',
        verification: String(verification.text),
        verifiedBy: String(verification.verifiedBy || ''),
        verifiedAt: new Date().toISOString(),
        audit: [...asList(record.audit), audit('criticalControls.verify', verification.verifiedBy, { id: record.id }, record.status, 'Cerrado')]
      }
    };
  }

  /* ---------------- Incidentes y casi accidentes ---------------- */
  function createIncident(data, records) {
    const errors = checkRequired(data, ['type', 'date', 'departmentId', 'description']);
    if (!INCIDENT_TYPES.some(t => t.id === (data && data.type))) errors.push('type no está en el catálogo');
    if (data && data.severity && !SEVERITY.includes(data.severity)) errors.push('severidad inválida');
    if (errors.length) return { ok: false, errors };
    const split = splitSensitive(data);
    const id = 'IN-' + shortId(JSON.stringify(data) + today());
    const record = {
      collection: 'incidents',
      id,
      folio: folio('INC', records),
      eventType: data.type,
      datetime: String(data.datetime || data.date),
      date: isoDate(data.date),
      unit: String(data.unit || ''),
      departmentId: String(data.departmentId),
      area: String(data.area || ''),
      description: String(data.description),
      classification: String(data.classification || ''),
      severity: String(data.severity || 'Media'),
      consequences: String(data.consequences || ''),
      severityPotential: String(data.severityPotential || data.severity || 'Media'),
      immediateMeasures: String(data.immediateMeasures || ''),
      responsible: String(data.responsible || ''),
      evidence: asList(data.evidence).map(e => ({ name: String(e.name || ''), ref: String(e.ref || ''), type: String(e.type || '') })),
      investigation: { fiveWhys: [], causalTree: [], causes: [], status: 'Pendiente' },
      correctiveActions: [],
      efficacyVerification: { state: 'Ejecutada', verifiedBy: '', at: '' },
      status: 'Reportado',
      sensitiveRef: split.sensitiveRef,
      noAutomaticResponsibility: true,
      ownerAccountId: String(data.ownerAccountId || data.createdBy || ''),
      createdBy: String(data.createdBy || ''),
      createdAt: new Date().toISOString(),
      audit: [audit('incidents.create', data.createdBy, { id })]
    };
    return { ok: true, record, sensitive: split.sensitive };
  }
  function addFiveWhys(record, answers) {
    const list = asList(answers).map(a => String(a || '').trim()).filter(Boolean);
    if (list.length !== 5 || list.some(a => a.length < 4)) return { ok: false, errors: ['se requieren cinco respuestas de al menos 4 caracteres'] };
    return { ok: true, record: { ...record, investigation: { ...record.investigation, fiveWhys: list, status: 'En curso' }, status: record.status === 'Reportado' ? 'En investigacion' : record.status, audit: [...asList(record.audit), audit('incidents.fiveWhys', '', { id: record.id })] } };
  }
  function addCausalTree(record, nodes) {
    const list = asList(nodes).filter(n => n && validString(n.label)).map(n => ({ id: String(n.id || shortId(n.label)), parentId: String(n.parentId || ''), label: String(n.label), kind: String(n.kind || 'causa') }));
    if (!list.length) return { ok: false, errors: ['el árbol causal requiere al menos un nodo'] };
    return { ok: true, record: { ...record, investigation: { ...record.investigation, causalTree: list, status: 'En curso' }, audit: [...asList(record.audit), audit('incidents.causalTree', '', { id: record.id })] } };
  }
  function linkIncidentAction(record, action) {
    if (!record || !action || !validString(action.description)) return { ok: false, errors: ['acción inválida'] };
    const item = {
      id: String(action.id || 'ACT-' + shortId(action.description)),
      description: String(action.description),
      responsible: String(action.responsible || ''),
      dueDate: String(action.dueDate || ''),
      status: 'Pendiente',
      efficacy: 'Ejecutada'
    };
    return { ok: true, record: { ...record, correctiveActions: [...asList(record.correctiveActions), item], status: 'Con acciones', audit: [...asList(record.audit), audit('incidents.action', action.createdBy || '', { id: record.id })] } };
  }
  function verifyIncidentEfficacy(record, verification) {
    if (!record || !asList(record.correctiveActions).length) return { ok: false, errors: ['no hay acciones que verificar'] };
    if (!validString(verification && verification.text)) return { ok: false, errors: ['se requiere constancia de verificación'] };
    const state = /reincid/i.test(String(verification.text)) ? 'Reincidencia detectada' : 'Eficaz';
    return { ok: true, record: { ...record, efficacyVerification: { state, verifiedBy: String(verification.verifiedBy || ''), text: String(verification.text), at: new Date().toISOString() }, status: state === 'Eficaz' ? 'Cerrado' : 'En verificacion', audit: [...asList(record.audit), audit('incidents.efficacy', verification.verifiedBy, { id: record.id }, '', state)] } };
  }

  /* ---------------- AST y permisos de trabajo ---------------- */
  function createPermit(data, records) {
    const errors = checkRequired(data, ['activity', 'departmentId', 'location', 'responsible', 'validFrom', 'validUntil']);
    if (errors.length) return { ok: false, errors };
    if (new Date(data.validUntil) < new Date(data.validFrom)) errors.push('la vigencia es inversa');
    if (errors.length) return { ok: false, errors };
    const id = 'PT-' + shortId(JSON.stringify(data) + today());
    const record = {
      collection: 'workPermits',
      id,
      folio: folio('PT', records),
      activity: String(data.activity),
      departmentId: String(data.departmentId),
      location: String(data.location),
      responsible: String(data.responsible),
      crew: asList(data.crew).map(String),
      hazards: asList(data.hazards).map(h => ({ description: String(h.description || h || ''), risk: String(h.risk || 'Media'), controls: asList(h.controls).map(String) })),
      ppe: asList(data.ppe).map(String),
      tools: asList(data.tools).map(String),
      controls: asList(data.controls).map(String),
      validFrom: isoDate(data.validFrom),
      validUntil: isoDate(data.validUntil),
      observations: String(data.observations || ''),
      reviewStatements: asList(data.reviewStatements).map(s => ({ reviewer: String(s.reviewer || ''), role: String(s.role || ''), at: String(s.at || ''), kind: 'constancia de revisión — no firma electrónica' })),
      status: 'Borrador',
      authorization: null,
      suspension: null,
      autoApprovalAllowed: false,
      ownerAccountId: String(data.ownerAccountId || data.createdBy || ''),
      createdBy: String(data.createdBy || ''),
      createdAt: new Date().toISOString(),
      audit: [audit('workPermits.create', data.createdBy, { id })]
    };
    return { ok: true, record };
  }
  function submitPermit(record) {
    if (!record || record.status !== 'Borrador') return { ok: false, errors: ['solo un borrador puede enviarse a revisión'] };
    if (!asList(record.hazards).length || !asList(record.controls).length) return { ok: false, errors: ['faltan peligros o medidas de control'] };
    return { ok: true, record: { ...record, status: 'En revision', audit: [...asList(record.audit), audit('workPermits.submit', '', { id: record.id })] } };
  }
  function authorizePermit(record, approver, authorizers) {
    if (!record || record.status !== 'En revision') return { ok: false, errors: ['el permiso no está en revisión'] };
    const allowed = asList(authorizers).map(a => typeof a === 'string' ? a : a && (a.accountId || a.id));
    if (!approver || !allowed.includes(String(approver))) return { ok: false, errors: ['el autorizador no está designado como personal competente'] };
    if (!asList(record.reviewStatements).length) return { ok: false, errors: ['falta la constancia de revisión'] };
    return {
      ok: true,
      record: {
        ...record,
        status: 'Autorizado',
        authorization: { approver: String(approver), at: new Date().toISOString(), kind: 'constancia de revisión — no firma electrónica' },
        audit: [...asList(record.audit), audit('workPermits.authorize', approver, { id: record.id })]
      }
    };
  }
  function suspendPermit(record, reason) {
    if (!record || !validString(reason)) return { ok: false, errors: ['se requiere motivo de suspensión'] };
    if (['Cerrado', 'Vencido'].includes(record.status)) return { ok: false, errors: ['el permiso no puede suspenderse en ese estado'] };
    return { ok: true, record: { ...record, status: 'Suspendido', suspension: { reason: String(reason), at: new Date().toISOString() }, audit: [...asList(record.audit), audit('workPermits.suspend', '', { id: record.id })] } };
  }
  function closePermit(record) {
    if (!record || !['Autorizado', 'Suspendido', 'Vencido'].includes(record.status)) return { ok: false, errors: ['estado no cerrable'] };
    return { ok: true, record: { ...record, status: 'Cerrado', closedAt: new Date().toISOString(), audit: [...asList(record.audit), audit('workPermits.close', '', { id: record.id })] } };
  }
  function refreshPermitStates(records, refDate) {
    const reference = refDate || today();
    return asList(records).map(p => {
      if (p.status === 'Autorizado' && String(p.validUntil) < String(reference)) {
        return { ...p, status: 'Vencido', expiredAt: new Date().toISOString(), audit: [...asList(p.audit), audit('workPermits.expire', 'sistema', { id: p.id }, 'Autorizado', 'Vencido')] };
      }
      return p;
    });
  }
  function isPermitActive(record, refDate) {
    const reference = refDate || today();
    return !!record && record.status === 'Autorizado' && String(record.validFrom) <= String(reference) && String(record.validUntil) >= String(reference);
  }

  /* ---------------- Contratistas y capacitaciones ---------------- */
  function createContractor(data, records) {
    const errors = checkRequired(data, ['name', 'identifier', 'responsible', 'departmentId']);
    if (errors.length) return { ok: false, errors };
    const id = 'CT-' + shortId(String(data.identifier) + today());
    const expiry = doc => String(doc.validUntil || doc.expiry || '');
    const docs = asList(data.documents).map(d => ({ id: String(d.id || shortId(d.name)), name: String(d.name || ''), validUntil: expiry(d), status: expiry(d) && expiry(d) < today() ? 'Vencido' : 'Vigente' }));
    const trainings = asList(data.trainings).map(t => ({ id: String(t.id || shortId(t.name)), name: String(t.name || ''), validUntil: expiry(t), status: expiry(t) && expiry(t) < today() ? 'Vencido' : 'Vigente' }));
    const record = {
      collection: 'contractors',
      id,
      name: String(data.name),
      identifier: String(data.identifier),
      responsible: String(data.responsible),
      departmentId: String(data.departmentId),
      status: CONTRACTOR_STATES.includes(data.status) ? data.status : 'En evaluacion',
      authorizedPersonnel: asList(data.authorizedPersonnel).map(p => ({ id: String(p.id || ''), role: String(p.role || ''), active: p.active !== false })),
      requiredCompetencies: asList(data.requiredCompetencies).map(String),
      documents: docs,
      trainings,
      inductions: asList(data.inductions).map(i => ({ name: String(i.name || ''), date: String(i.date || ''), attendeeCount: num(i.attendeeCount) })),
      supervisionCount: num(data.supervisionCount),
      findingsCount: num(data.findingsCount),
      correctiveActions: asList(data.correctiveActions).map(String),
      minimizedPersonalData: true,
      ownerAccountId: String(data.ownerAccountId || data.createdBy || ''),
      createdBy: String(data.createdBy || ''),
      createdAt: new Date().toISOString(),
      audit: [audit('contractors.create', data.createdBy, { id })]
    };
    return { ok: true, record };
  }
  function contractorAlerts(contractors, refDate, windowDays) {
    const window = num(windowDays) || 30;
    const reference = String(refDate || today());
    const out = [];
    for (const c of asList(contractors)) {
      for (const kind of ['documents', 'trainings']) {
        for (const item of asList(c[kind])) {
          if (!item.validUntil) continue;
          const left = daysBetween(reference, item.validUntil);
          if (left > window) continue;
          const isTraining = kind === 'trainings';
          const alertType = isTraining
            ? (left < 0 ? 'capacitacionVencida' : 'capacitacionPorVencer')
            : (left < 0 ? 'documentoVencido' : 'documentoPorVencer');
          out.push({
            id: 'AL-' + shortId(c.id + kind + item.id + left),
            type: alertType,
            priority: left < 0 ? 'Alta' : 'Media',
            title: (left < 0 ? 'Vencido: ' : 'Por vencer: ') + item.name,
            detail: [c.name, kind, item.validUntil, left < 0 ? Math.abs(left) + ' días de retraso' : left + ' días restantes'].filter(Boolean).join(' · '),
            recipient: c.responsible,
            read: false,
            createdAt: new Date().toISOString(),
            dedupeKey: 'contractor|' + c.id + '|' + item.id + '|' + (left < 0 ? 'vencido' : 'por-vencer'),
            ref: { collection: 'contractors', id: c.id },
            requiresHumanAction: true
          });
        }
      }
    }
    return dedupeAlerts(out);
  }

  /* ---------------- Reincidencias y eficacia ---------------- */
  const RECURRENCE_WINDOW_DAYS = 90;
  const SIMILARITY_THRESHOLD = 0.6;
  function tokens(value) { const words = norm(value).split(' ').filter(w => w.length > 3); return new Set(words); }
  function similarity(a, b) {
    const x = tokens(a), y = tokens(b);
    if (!x.size || !y.size) return 0;
    let shared = 0;
    for (const word of x) if (y.has(word)) shared += 1;
    return shared / new Set([...x, ...y]).size;
  }
  function recurrenceKey(record) {
    return [norm(record.departmentId), norm(record.area), norm(record.equipmentId), norm(record.riskType || record.category || record.categoryId)].join('|');
  }
  function detectRecurrences(records, options) {
    const opts = options || {};
    const windowDays = num(opts.windowDays) || RECURRENCE_WINDOW_DAYS;
    const threshold = opts.threshold || SIMILARITY_THRESHOLD;
    const list = asList(records).filter(r => r && r.date);
    const suspects = [];
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i], b = list[j];
        if (recurrenceKey(a) !== recurrenceKey(b)) continue;
        const gap = Math.abs(daysBetween(a.date, b.date));
        if (gap > windowDays) continue;
        const score = similarity(a.description || a.deviation || '', b.description || b.deviation || '');
        if (score < threshold) continue;
        suspects.push({
          id: 'REC-' + shortId(a.id + b.id),
          earlier: { id: a.id, folio: a.folio || '', date: a.date },
          later: { id: b.id, folio: b.folio || '', date: b.date },
          departmentId: a.departmentId || '',
          area: a.area || '',
          equipmentId: a.equipmentId || '',
          similarity: Number(score.toFixed(2)),
          windowDays,
          status: 'Sospechosa',
          confirmedBy: '',
          confirmedAt: '',
          note: 'Coincidencia textual y temporal. Requiere confirmación humana; no constituye reincidencia confirmada.'
        });
      }
    }
    return suspects;
  }
  function confirmRecurrence(suspect, confirmer, accepted) {
    if (!suspect || suspect.status !== 'Sospechosa') return { ok: false, errors: ['solo se puede confirmar una sospecha'] };
    if (!validString(confirmer)) return { ok: false, errors: ['se requiere usuario que confirme'] };
    return { ok: true, suspect: { ...suspect, status: accepted === false ? 'Descartada' : 'Confirmada', confirmedBy: String(confirmer), confirmedAt: new Date().toISOString() } };
  }
  function efficacyState(action, verification) {
    if (!action) return 'Ejecutada';
    if (verification && /reincid/i.test(String(verification.text || ''))) return 'Reincidencia detectada';
    if (verification && verification.verifiedBy) return verification.effective === false ? 'Verificada' : 'Eficaz';
    return action.status === 'Cerrado' ? 'Ejecutada' : 'Pendiente';
  }

  /* ---------------- Adaptador de mantenimiento (desacoplado) ---------------- */
  function createMaintenanceAdapter(config) {
    const cfg = config || {};
    const mode = cfg.enabled === true && validString(cfg.endpoint) && validString(cfg.tokenEnvName) ? 'activo' : 'preparado';
    return {
      name: cfg.name || 'Sierra Madre GMAO',
      mode,
      contract: { requiredFields: ['folio', 'equipmentId', 'departmentId', 'description', 'priority'], optionalFields: ['workOrder', 'evidences', 'correctionDate', 'safetyVerification'] },
      prepareHandoff(finding) {
        const errors = checkRequired(finding, ['folio', 'equipmentId', 'departmentId', 'description']);
        if (errors.length) return { ok: false, errors };
        return {
          ok: true,
          handoff: {
            id: 'HO-' + shortId(finding.folio),
            folio: String(finding.folio),
            equipmentId: String(finding.equipmentId),
            departmentId: String(finding.departmentId),
            description: String(finding.description),
            priority: String(finding.priority || 'Media'),
            workOrder: String(finding.workOrder || ''),
            status: 'Preparado',
            evidences: asList(finding.evidence).map(e => ({ name: String(e.name || ''), ref: String(e.ref || '') })),
            correctionDate: String(finding.correctionDate || ''),
            safetyVerification: String(finding.safetyVerification || ''),
            transmitted: false
          }
        };
      },
      statusOf(handoff) { return handoff && handoff.status ? handoff.status : 'Preparado'; },
      transmit() { return { ok: false, error: mode === 'preparado' ? 'Integración no activa: faltan interfaz y credenciales autorizadas. No se simula sincronización.' : 'El adaptador activo debe implementarse con el proveedor autorizado.' }; }
    };
  }

  /* ---------------- Alertas internas ---------------- */
  function dedupeAlerts(list) {
    const seen = new Set();
    return asList(list).filter(a => {
      const key = String(a.dedupeKey || a.id || JSON.stringify(a));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function buildAlerts(data, refDate) {
    const reference = String(refDate || today());
    const d = data || {};
    const findings = asList(d.findings), actions = asList(d.actions), plans = asList(d.plans || d.program), reports = asList(d.reports);
    const out = [];
    for (const control of asList(d.criticalControls)) {
      if (control.status === 'No cumple') out.push(escalateControl(control));
    }
    for (const permit of refreshPermitStates(d.workPermits, reference)) {
      if (permit.status === 'Vencido') out.push({
        id: 'AL-' + shortId('permit' + permit.id), type: 'permisoVencido', priority: 'Alta',
        title: 'Permiso de trabajo vencido · ' + permit.folio,
        detail: [permit.activity, permit.departmentId, permit.validUntil].filter(Boolean).join(' · '),
        recipient: permit.responsible, read: false, createdAt: new Date().toISOString(),
        dedupeKey: 'permit|' + permit.id + '|vencido', ref: { collection: 'workPermits', id: permit.id }, requiresHumanAction: true
      });
    }
    for (const finding of findings) {
      if (['Cerrado','Cancelado'].includes(finding.status) || !isCritical(finding)) continue;
      out.push({
        id: 'AL-' + shortId('finding' + (finding.id || finding.folio)), type: 'hallazgoCritico', priority: 'Critica',
        title: 'Hallazgo crítico abierto · ' + (finding.folio || finding.id || ''),
        detail: [finding.description || finding.title, finding.departmentId, finding.responsible || finding.owner].filter(Boolean).join(' · '),
        recipient: finding.responsible || finding.owner || '', read: false, createdAt: new Date().toISOString(),
        dedupeKey: 'finding|' + (finding.id || finding.folio) + '|critico', ref: { collection: 'findings', id: finding.id || '' }, requiresHumanAction: true
      });
    }
    out.push(...contractorAlerts(d.contractors, reference, d.alertWindowDays));
    for (const action of actions) {
      if (['Cerrado','Cancelado'].includes(action.status)) continue;
      const key = action.id || action.folio || action.description;
      if (action.status === 'Por verificar') {
        out.push({
          id: 'AL-' + shortId('verify' + key), type: 'solicitudVerificacion', priority: 'Alta',
          title: 'Acción pendiente de verificación · ' + (action.folio || key),
          detail: [action.description, action.responsible].filter(Boolean).join(' · '),
          recipient: action.verifiedBy || action.responsible || '', read: false, createdAt: new Date().toISOString(),
          dedupeKey: 'action|' + key + '|verificacion', ref: { collection: 'actions', id: action.id || '' }, requiresHumanAction: true
        });
        continue;
      }
      if (overdue(action,reference)) out.push({
        id: 'AL-' + shortId('action' + key), type: 'accionVencida', priority: num(action.priority) >= 3 ? 'Alta' : 'Media',
        title: 'Acción vencida · ' + (action.folio || key),
        detail: [action.description, action.responsible || action.owner, dueOf(action)].filter(Boolean).join(' · '),
        recipient: action.responsible || action.owner || '', read: false, createdAt: new Date().toISOString(),
        dedupeKey: 'action|' + key + '|vencida', ref: { collection: 'actions', id: action.id || '' }, requiresHumanAction: true
      });
      else out.push({
        id: 'AL-' + shortId('assign' + key), type: 'accionAsignada', priority: 'Media',
        title: 'Acción asignada · ' + (action.folio || key),
        detail: [action.description, action.responsible].filter(Boolean).join(' · '),
        recipient: action.responsible || action.owner || '', read: false, createdAt: new Date().toISOString(),
        dedupeKey: 'action|' + key + '|asignada', ref: { collection: 'actions', id: action.id || '' }, requiresHumanAction: true
      });
    }
    for (const plan of plans) {
      if (!plan.date || String(plan.date) >= reference) continue;
      const done = reports.some(report => report.status === 'Finalizado' && (report.date === plan.date || (report.planId && report.planId === plan.id)));
      if (done) continue;
      out.push({
        id: 'AL-' + shortId('plan' + (plan.id || plan.date)), type: 'supervisionAtrasada', priority: 'Alta',
        title: 'Supervisión atrasada · ' + (plan.date || ''),
        detail: [plan.departmentId, plan.supervisor || plan.person, plan.date].filter(Boolean).join(' · '),
        recipient: plan.supervisor || plan.person || '', read: false, createdAt: new Date().toISOString(),
        dedupeKey: 'plan|' + (plan.id || plan.date) + '|atrasada', ref: { collection: 'plans', id: plan.id || '' }, requiresHumanAction: true
      });
    }
    for (const suspect of asList(d.recurrences || detectRecurrences(d.findings))) {
      if (suspect.status === 'Sospechosa') out.push({
        id: 'AL-' + shortId('rec' + suspect.id), type: 'reincidencia', priority: 'Media',
        title: 'Posible reincidencia · requiere confirmación',
        detail: [suspect.earlier && suspect.earlier.folio, suspect.later && suspect.later.folio, suspect.similarity].filter(Boolean).join(' · '),
        recipient: d.responsible || '', read: false, createdAt: new Date().toISOString(),
        dedupeKey: 'recurrence|' + suspect.id, ref: { collection: 'recurrences', id: suspect.id }, requiresHumanAction: true
      });
    }
    return dedupeAlerts(out).sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
  }

  /* ---------------- Indicadores y gráficos aditivos ---------------- */
  const KPI_FORMULAS_OPS = {
    supervisionesProgramadas: 'suma de metas del programa mensual; 1 por plan individual sin metas',
    supervisionesEjecutadas: 'formatos con status Finalizado en el periodo',
    cumplimientoSupervisiones: 'supervisionesEjecutadas / supervisionesProgramadas × 100, máximo 100%; 0 si denominador 0',
    supervisionesAtrasadas: 'planes con fecha menor a la referencia sin formato finalizado vinculado',
    hallazgosAbiertos: 'hallazgos con status distinto de Cerrado',
    hallazgosCriticos: 'hallazgos abiertos con riesgo Crítico',
    accionesVencidas: 'acciones abiertas con fecha compromiso (due o dueDate) menor a la referencia',
    accionesVerificadas: 'acciones con verificación documentada',
    controlesCriticosFallidos: 'controles con status No cumple',
    casiAccidentes: 'incidentes de tipo casiAccidente',
    incidentesRegistrados: 'total de incidentes',
    reincidenciasSospechosas: 'pares detectados con estado Sospechosa',
    reincidenciasConfirmadas: 'pares con estado Confirmada',
    eficaciaPendiente: 'acciones cerradas sin verificación de eficacia'
  };
  // Los pendientes de meses anteriores se conservan hasta su cierre.
  function filterPeriod(data,period){
    const d=data||{};if(!/^\d{4}-\d{2}$/.test(String(period)))return d;
    const month=r=>String(r.period||r.month||r.date||r.createdAt||r.start||r.due||r.dueDate||'').slice(0,7);
    const open=r=>!['Cerrado','Cancelado'].includes(r.status);
    const active=r=>month(r)===period||(open(r)&&month(r)&&month(r)<period);
    return {...d,reports:asList(d.reports).filter(r=>month(r)===period),plans:asList(d.plans||d.program).filter(r=>month(r)===period),actions:asList(d.actions).filter(active),findings:asList(d.findings).filter(active),criticalControls:asList(d.criticalControls).filter(active),incidents:asList(d.incidents).filter(r=>month(r)===period)};
  }
  function computeOpsKpis(data, refDate) {
    const d = data || {};
    const reference = String(refDate || today());
    const findings = asList(d.findings), actions = asList(d.actions), controls = asList(d.criticalControls), incidents = asList(d.incidents), plans = asList(d.plans || d.program);
    const reports = asList(d.reports);
    const executed = reports.filter(r => r.status === 'Finalizado').length;
    const scheduled = plans.reduce((sum,p)=>sum+(p.targets&&typeof p.targets==='object'?Object.values(p.targets).reduce((a,v)=>a+num(v),0):1),0);
    const openFindings = findings.filter(f => !['Cerrado','Cancelado'].includes(f.status));
    const closedActions = actions.filter(a => a.status === 'Cerrado');
    const recurrences = asList(d.recurrences || detectRecurrences([...findings, ...incidents.map(i => ({ ...i, description: i.description, equipmentId: i.area }))]));
    return {
      supervisionesProgramadas: scheduled,
      supervisionesEjecutadas: executed,
      cumplimientoSupervisiones: scheduled ? Math.min(100,Math.round(executed / scheduled * 100)) : 0,
      supervisionesAtrasadas: plans.filter(p => p.date && String(p.date) < reference && !reports.some(r => r.status === 'Finalizado' && r.date === p.date)).length,
      hallazgosAbiertos: openFindings.length,
      hallazgosCriticos: openFindings.filter(isCritical).length,
      accionesVencidas: actions.filter(a => overdue(a,reference)).length,
      accionesVerificadas: actions.filter(a => a.verifiedBy || a.verification || a.verifiedDate).length,
      controlesCriticosFallidos: controls.filter(c => c.status === 'No cumple').length,
      casiAccidentes: incidents.filter(i => i.eventType === 'casiAccidente' || i.type === 'casiAccidente').length,
      incidentesRegistrados: incidents.length,
      reincidenciasSospechosas: recurrences.filter(r => r.status === 'Sospechosa').length,
      reincidenciasConfirmadas: recurrences.filter(r => r.status === 'Confirmada').length,
      eficaciaPendiente: closedActions.filter(a => !a.efficacy || a.efficacy === 'Ejecutada').length,
      formulas: KPI_FORMULAS_OPS,
      calculatedAt: new Date().toISOString(),
      source: 'datos reales entregados por el llamador; sin valores simulados'
    };
  }
  function groupCount(list, keyFn) {
    const out = {};
    for (const item of asList(list)) { const key = String(keyFn(item) || 'Sin dato'); out[key] = (out[key] || 0) + 1; }
    return out;
  }
  function groupPeople(rows){const out=new Map();for(const r of asList(rows)){const label=String(r.supervisor||'Sin dato').trim(),key=norm(label).replace(/\s+/g,'');const prior=out.get(key)||{label,value:0};prior.value++;if(label.length>prior.label.length)prior.label=label;out.set(key,prior)}return Object.fromEntries([...out.values()].map(r=>[r.label,r.value]))}
  function opsChartData(data, refDate) {
    const d = data || {};
    const findings = asList(d.findings), actions = asList(d.actions), controls = asList(d.criticalControls), incidents = asList(d.incidents), plans = asList(d.plans || d.program);
    const kpis = computeOpsKpis(d, refDate);
    const recurrences = asList(d.recurrences || detectRecurrences(findings));
    return {
      cumplimientoPorDepartamento: groupCount(plans, p => p.departmentId),
      comparativoMensual: groupCount(asList(d.reports), r => String(r.date || '').slice(0, 7)),
      riesgosPorClasificacion: groupCount(findings, f => f.risk || f.severity),
      accionesPorEstado: groupCount(actions, a => a.status),
      tendenciaHallazgos: groupCount(findings, f => String(f.date || f.createdAt || '').slice(0, 7)),
      hallazgosRecurrentes: recurrences.map(r => ({ id: r.id, departmentId: r.departmentId, similarity: r.similarity, status: r.status })),
      controlesCriticos: groupCount(controls, c => c.categoryName || c.categoryId),
      cumplimientoPorSupervisor: groupPeople(asList(d.reports)),
      resumen: { kpis: kpis.cumplimientoSupervisiones, hallazgos: findings.length, incidentes: incidents.length }
    };
  }

  /* ---------------- Exportación tabular reutilizable ---------------- */
  function excelXml(sheets) {
    const esc = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const cell = (value, type) => `<Cell><Data ss:Type="${type || 'String'}">${esc(value)}</Data></Cell>`;
    const xml = asList(sheets).map(sheet => {
      const columns = asList(sheet.columns), rows = asList(sheet.rows);
      return `<Worksheet ss:Name="${esc(sheet.name || 'Datos')}"><Table>${columns.map(c => cell(c)).join('')}${rows.map(row => `<Row>${columns.map(c => { const v = row[c.key]; return cell(v, c.type || (typeof v === 'number' ? 'Number' : 'String')); }).join('')}</Row>`).join('')}</Table></Worksheet>`;
    }).join('');
    return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${xml}</Workbook>`;
  }
  function opsSheets(data) {
    const d = data || {};
    return [
      { name: 'Controles criticos', columns: ['folio', 'categoryName', 'departmentId', 'result', 'status', 'deviation'], rows: asList(d.criticalControls) },
      { name: 'Incidentes', columns: ['folio', 'eventType', 'date', 'departmentId', 'severity', 'status'], rows: asList(d.incidents) },
      { name: 'Permisos', columns: ['folio', 'activity', 'departmentId', 'validUntil', 'status'], rows: asList(d.workPermits) },
      { name: 'Contratistas', columns: ['name', 'identifier', 'departmentId', 'status'], rows: asList(d.contractors) },
      { name: 'Alertas', columns: ['type', 'priority', 'title', 'recipient', 'read'], rows: buildAlerts(d) }
    ];
  }

  const API = {
    DAY, CONTROL_CATEGORIES, INCIDENT_TYPES, SEVERITY, CONTROL_STATES, INCIDENT_STATES, PERMIT_STATES, CONTRACTOR_STATES, PRIORITIES, EFFICACY_STATES, KPI_FORMULAS_OPS,
    norm, isoDate, today, addDays, daysBetween, folio, audit, splitSensitive,
    categoryById, controlAssessment, createControl, escalateControl, verifyControl,
    createIncident, addFiveWhys, addCausalTree, linkIncidentAction, verifyIncidentEfficacy,
    createPermit, submitPermit, authorizePermit, suspendPermit, closePermit, refreshPermitStates, isPermitActive,
    createContractor, contractorAlerts,
    detectRecurrences, confirmRecurrence, recurrenceKey, similarity, efficacyState,
    createMaintenanceAdapter, buildAlerts, dedupeAlerts,
    filterPeriod, computeOpsKpis, opsChartData, excelXml, opsSheets
  };
  global.SMSafetyOpsCore = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
