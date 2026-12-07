import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import C from './safety-ops-core.js';

const ref = '2026-11-23';
const ok = r => { assert.equal(r.ok, true, JSON.stringify(r.errors || r.error)); return r.record || r.suspect; };
const base = { createdBy: 'qa-admin', ownerAccountId: 'qa-admin', departmentId: 'mantenimiento', area: 'Planta', equipmentId: 'EQ-01', date: '2026-11-20' };

/* --- Catálogos y normalización --- */
assert.equal(C.CONTROL_CATEGORIES.length, 18);
assert.deepEqual(C.CONTROL_CATEGORIES.map(c => c.id), ['loto', 'altura', 'confinado', 'moviles', 'persona-maquinaria', 'ventilacion', 'sostenimiento', 'electrico', 'izaje', 'caliente', 'sustancias', 'explosivos', 'mantenimiento', 'vehiculos-ligeros', 'incendios', 'transportadores', 'maquinaria-pesada', 'protecciones']);
assert.equal(C.norm('Candadeo y Tarjeteo'), 'candadeo y tarjeteo');
assert.equal(C.daysBetween('2026-11-20', '2026-11-23'), 3);
assert.equal(C.addDays('2026-11-23', 30), '2026-12-23');

/* --- Escenario C: control crítico fallido, alerta, acción y verificación --- */
const control = ok(C.createControl({ ...base, categoryId: 'loto', supervisor: 'qa-sup', checklist: ['No cumple','Cumple','Cumple','Cumple','Cumple'].map(result=>({result,note:'Verificación de energía cero',action:'Aplicar LOTO y verificar',responsible:'qa-maint',due:'2026-11-25'})) }, []));
assert.equal(control.status, 'No cumple');
assert.equal(control.failedCount, 1);
assert.equal(control.humanEvaluationRequired, true);
assert.equal(control.autoApprovalAllowed, false);
assert.equal(control.assessment.percent,80);
assert.equal(C.createControl({...base,categoryId:'loto',supervisor:'qa-sup',result:'Cumple'},[]).ok,false);
assert.equal(C.createControl({...base,categoryId:'loto',supervisor:'qa-sup',checkResults:Array(5).fill('No aplica')},[]).ok,false);
assert.equal(C.createControl({...base,categoryId:'loto',supervisor:'qa-sup',checkResults:['No cumple','Cumple','Cumple','Cumple','Cumple']},[]).ok,false);
assert.equal(C.controlAssessment([{result:'Cumple'},{result:'Pendiente'}]).percent,null);
const alert = C.escalateControl(control);
assert.equal(alert.type, 'controlCriticoFallido');
assert.equal(alert.priority, 'Alta');
assert.equal(alert.requiresHumanAction, true);
const closedControl = ok(C.verifyControl(control, { text: 'Se verificó energía cero con supervisor', verifiedBy: 'qa-hse' }));
assert.equal(closedControl.status, 'Cerrado');
assert.equal(C.verifyControl(control, {}).ok, false);

/* --- Escenario D: incidente, investigación, acciones, eficacia y datos sensibles --- */
const incidentResult = C.createIncident({ ...base, type: 'casiAccidente', description: 'Casi atrapamiento en banda transportadora', severity: 'Alta', classification: 'Atrapamiento', immediateMeasures: 'Paro de banda', diagnostico: 'fractura confirmada', curp: 'ABCD123456', responsible: 'qa-hse' }, []);
const incident = ok(incidentResult);
assert.equal(incident.status, 'Reportado');
assert.equal(incident.noAutomaticResponsibility, true);
assert.equal(JSON.stringify(incident).includes('fractura confirmada'), false, 'el diagnóstico médico no debe estar en el registro principal');
assert.equal(JSON.stringify(incident).includes('ABCD123456'), false, 'el CURP no debe estar en el registro principal');
assert.equal(incidentResult.sensitive.diagnostico, 'fractura confirmada');
assert.equal(incident.sensitiveRef.restricted, true);
const withWhys = ok(C.addFiveWhys(incident, ['sin guarda', 'no se inspeccionó', 'sin checklist', 'sin capacitación', 'sin supervisión']));
assert.equal(withWhys.status, 'En investigacion');
assert.equal(C.addFiveWhys(incident, ['a', 'b']).ok, false);
const withTree = ok(C.addCausalTree(withWhys, [{ id: 'c1', label: 'Guarda retirada', kind: 'causa' }, { id: 'c2', parentId: 'c1', label: 'Acceso a banda en movimiento', kind: 'efecto' }]));
assert.equal(withTree.investigation.causalTree.length, 2);
const withAction = ok(C.linkIncidentAction(withTree, { description: 'Reinstalar guarda y verificar interbloqueo', responsible: 'qa-maint', dueDate: '2026-11-25' }));
assert.equal(withAction.status, 'Con acciones');
const effective = ok(C.verifyIncidentEfficacy(withAction, { text: 'Eficacia verificada en campo', verifiedBy: 'qa-hse' }));
assert.equal(effective.status, 'Cerrado');
assert.equal(effective.efficacyVerification.state, 'Eficaz');
const recurring = ok(C.verifyIncidentEfficacy(withAction, { text: 'Se detectó reincidencia', verifiedBy: 'qa-hse' }));
assert.equal(recurring.efficacyVerification.state, 'Reincidencia detectada');

/* --- Permisos de trabajo: estados, autoridad competente, vencimiento --- */
const permit = ok(C.createPermit({ ...base, activity: 'Trabajo en caliente', location: 'Taller Norte', responsible: 'qa-sup', validFrom: '2026-11-20', validUntil: '2026-11-30', hazards: [{ description: 'Superficie caliente', risk: 'Alta', controls: ['Aislamiento'] }], controls: ['Extintor', 'Guardia de fuego'], reviewStatements: [{ reviewer: 'qa-reviewer', role: 'Supervisor', at: '2026-11-20' }] }, []));
assert.equal(permit.status, 'Borrador');
assert.equal(permit.authorization, null);
assert.equal(Object.keys(permit).some(k => /firma|signature|signed/i.test(k)), false, 'no debe existir campo de firma simulada');
const reviewed = ok(C.submitPermit(permit));
assert.equal(reviewed.status, 'En revision');
assert.equal(C.authorizePermit(reviewed, 'intruso', ['qa-authorizer']).ok, false, 'un autorizador no designado no puede autorizar');
const authorized = ok(C.authorizePermit(reviewed, 'qa-authorizer', ['qa-authorizer']));
assert.equal(authorized.status, 'Autorizado');
assert.match(authorized.authorization.kind, /constancia de revisión/);
assert.equal(C.isPermitActive(authorized, ref), true);
const suspended = ok(C.suspendPermit(authorized, 'Cambio de condiciones'));
assert.equal(suspended.status, 'Suspendido');
assert.equal(C.isPermitActive(suspended, ref), false);
const expired = C.refreshPermitStates([{ ...authorized, validUntil: '2026-11-22' }], ref);
assert.equal(expired[0].status, 'Vencido');
assert.equal(C.isPermitActive(expired[0], ref), false, 'un permiso vencido nunca debe aparecer vigente');
assert.equal(C.closePermit(expired[0]).record.status, 'Cerrado');

/* --- Contratistas y alertas de vencimiento --- */
const contractor = ok(C.createContractor({ ...base, name: 'Contratista Norte', identifier: 'CT-559', responsible: 'qa-admin', status: 'Activo', documents: [{ name: 'Seguro de responsabilidad civil', validUntil: '2026-11-20' }, { name: 'Registro ante autoridad', validUntil: '2027-05-01' }], trainings: [{ name: 'Inducción general', validUntil: '2026-12-10' }], requiredCompetencies: ['Altura', 'LOTO'] }, []));
assert.equal(contractor.documents[0].status, 'Vencido');
const contractorAlerts = C.contractorAlerts([contractor], ref, 30);
assert.equal(contractorAlerts.length, 2);
assert.equal(C.dedupeAlerts([...contractorAlerts, ...contractorAlerts]).length, 2);

/* --- Reincidencias: nunca confirmadas automáticamente --- */
const recurrentFindings = [
  { id: 'f1', folio: 'SM-F-1', date: '2026-10-01', departmentId: 'mantenimiento', area: 'Planta', equipmentId: 'EQ-01', description: 'Guarda de banda transportadora retirada sin autorizacion', risk: 'Alta', status: 'Cerrado' },
  { id: 'f2', folio: 'SM-F-2', date: '2026-11-10', departmentId: 'mantenimiento', area: 'Planta', equipmentId: 'EQ-01', description: 'Guarda de banda transportadora retirada sin autorizacion', risk: 'Alta', status: 'Cerrado' },
  { id: 'f3', folio: 'SM-F-3', date: '2026-10-02', departmentId: 'minas', area: 'Planta', equipmentId: 'EQ-01', description: 'Guarda de banda transportadora retirada sin autorizacion', risk: 'Alta', status: 'Cerrado' }
];
const suspects = C.detectRecurrences(recurrentFindings);
assert.equal(suspects.length, 1, 'solo el par del mismo departamento debe ser sospechoso');
assert.equal(suspects[0].status, 'Sospechosa');
assert.match(suspects[0].note, /requiere confirmación humana/i);
assert.equal(C.confirmRecurrence(suspects[0], '').ok, false);
assert.equal(C.confirmRecurrence(suspects[0], 'qa-hse').suspect.status, 'Confirmada');
assert.equal(C.detectRecurrences([recurrentFindings[0], { ...recurrentFindings[1], description: 'Evento ambiental sin relación' }]).length, 0, 'una coincidencia de texto no basta');
assert.equal(C.detectRecurrences([recurrentFindings[0], { ...recurrentFindings[1], date: '2025-01-01' }]).length, 0, 'fuera de la ventana de 90 días');
assert.equal(C.efficacyState({ status: 'Cerrado' }), 'Ejecutada');
assert.equal(C.efficacyState({ status: 'Cerrado' }, { verifiedBy: 'qa-hse' }), 'Eficaz');

/* --- Adaptador GMAO: preparado, sin simular sincronización --- */
const adapter = C.createMaintenanceAdapter();
assert.equal(adapter.mode, 'preparado');
const handoffResult = adapter.prepareHandoff({ folio: 'SM-F-1', equipmentId: 'EQ-01', departmentId: 'mantenimiento', description: 'Control eléctrico', priority: 'Alta', evidence: [{ name: 'foto.jpg', ref: 'EC-1' }] });
assert.equal(handoffResult.ok, true);
const handoff = handoffResult.handoff;
assert.equal(handoff.transmitted, false);
assert.equal(adapter.transmit().ok, false);
assert.match(adapter.transmit().error, /no se simula/i);
assert.equal(adapter.statusOf(handoff), 'Preparado');

/* --- Escenario A: ciclo completo con KPIs, gráficos, PDF tabular y auditoría --- */
const dataset = {
  plans: [{ date: '2026-11-05', departmentId: 'mantenimiento' }, { date: '2026-11-12', departmentId: 'minas' }],
  reports: [{ date: '2026-11-05', status: 'Finalizado', supervisor: 'qa-sup' }, { date: '2026-11-12', status: 'Borrador', supervisor: 'qa-sup' }],
  findings: recurrentFindings,
  actions: [{ id: 'a1', status: 'Cerrado', dueDate: '2026-11-01', verifiedBy: 'qa-hse' }, { id: 'a2', status: 'Pendiente', dueDate: '2026-11-20', priority: 4 }],
  criticalControls: [control, closedControl],
  incidents: [effective],
  workPermits: [authorized, expired[0]],
  contractors: [contractor]
};
const kpis = C.computeOpsKpis(dataset, ref);
assert.equal(kpis.supervisionesProgramadas, 2);
assert.equal(kpis.supervisionesEjecutadas, 1);
assert.equal(kpis.cumplimientoSupervisiones, 50);
assert.equal(kpis.hallazgosAbiertos, 0);
assert.equal(kpis.accionesVencidas, 1);
assert.equal(kpis.accionesVerificadas, 1);
assert.equal(kpis.controlesCriticosFallidos, 1);
assert.equal(kpis.casiAccidentes, 1);
assert.equal(kpis.incidentesRegistrados, 1);
assert.equal(kpis.reincidenciasSospechosas, 1);
assert.equal(Object.keys(kpis.formulas).length, 14);
const charts = C.opsChartData(dataset, ref);
assert.equal(Object.keys(charts).length, 9, 'ocho gráficos más el resumen');
assert.equal(charts.accionesPorEstado.Cerrado, 1);
assert.equal(charts.controlesCriticos['Bloqueo y etiquetado de energías (LOTO)'], 2);
const alerts = C.buildAlerts({ ...dataset, recurrences: suspects }, ref);
assert.equal(alerts.length >= 5, true);
assert.equal(alerts[0].priority, 'Alta');
assert.equal(alerts.every(a => a.dedupeKey && a.requiresHumanAction !== undefined), true);
const sheets = C.opsSheets(dataset);
assert.equal(sheets.length, 5);
const xml = C.excelXml(sheets);
assert.match(xml, /Controles criticos/);
assert.match(xml, /Incidentes/);

/* --- Escenario E: conectividad, borradores y ausencia de duplicados --- */
const offlineDraft = { ...base, categoryId: 'altura', supervisor: 'qa-sup', checkResults: Array(4).fill('Cumple'), status: 'Borrador' };
const retryA = ok(C.createControl(offlineDraft, []));
const retryB = ok(C.createControl(offlineDraft, [retryA]));
assert.notEqual(retryA.folio, retryB.folio, 'un reintento no debe reutilizar el folio');
assert.equal(retryA.id.length > 0 && retryB.id.length > 0, true);
assert.equal(C.createControl({ ...offlineDraft, categoryId: 'inexistente' }, []).ok, false);
assert.equal(C.createPermit({ ...base, activity: 'x', location: 'y', responsible: 'z', validFrom: '2026-11-30', validUntil: '2026-11-01' }, []).ok, false);
assert.equal(C.createIncident({ ...base, type: 'desconocido', description: 'x' }, []).ok, false);

console.log('Operación crítica: 18 categorías, controles, incidentes, permisos, contratistas, reincidencias, GMAO, 14 KPIs, 8 gráficos, alertas y 5 escenarios sintéticos: OK');
