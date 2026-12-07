import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {TextDecoder} from 'node:util';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
globalThis.self=globalThis;
vm.runInThisContext(fs.readFileSync('assets/pdf-lib.min.js','utf8'));
const PDFLib=globalThis.PDFLib;
require('./safety-ops-core.js');
require('./safety-ops-export.js');
const Core=globalThis.SMSafetyOpsCore;
const Export=globalThis.SMSafetyOpsExport;
const decoder=new TextDecoder('windows-1252');

// pdf-lib escribe cada drawText como <hex> Tj con codificación WinAnsi.
async function pdfText(bytes){
  const doc=await PDFLib.PDFDocument.load(bytes);
  const chunks=[];
  for(let pageIndex=0;pageIndex<doc.getPageCount();pageIndex++){
    const contents=doc.getPage(pageIndex).node.Contents();
    const streams=doc.context.lookup(contents);
    const count=streams&&typeof streams.size==='function'?streams.size():0;
    for(let index=0;index<count;index++){
      const stream=doc.context.lookup(streams.get(index));
      if(!stream||!stream.contents)continue;
      let raw=Buffer.from(stream.contents);
      try{raw=zlib.inflateSync(raw);}catch{}
      const content=raw.toString('latin1');
      for(const match of content.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)){
        const hex=match[1];
        const codes=[];
        for(let cursor=0;cursor<hex.length;cursor+=2)codes.push(parseInt(hex.slice(cursor,cursor+2),16));
        chunks.push(decoder.decode(Uint8Array.from(codes)));
      }
    }
  }
  return chunks.join('\n');
}

const today=Core.today(),past=Core.addDays(today,-12),soon=Core.addDays(today,10);
const controlResult=Core.createControl({
  categoryId:'loto',departmentId:'Mina Norte',supervisor:'Ana Garcia',date:today,
  result:'No cumple',deviation:'Falta candado en fuente de energia',area:'Taller',
  checklist:['Cumple','No cumple','Cumple','Cumple','Cumple'].map(result=>({result,note:'Falta candado en fuente de energia',action:'Corregir y verificar',responsible:'Responsable QA',due:soon}))
},[]);
assert(controlResult.ok);
const exposed=['DIAGNOSTICO_FALSO_NO_MEDICO','PACIENTE_FALSO_NO_MEDICO','CURP_FALSA_NO_MEDICA','TELEFONO_FALSO_NO_MEDICO'];
const incidentResult=Core.createIncident({
  type:'casiAccidente',date:today,departmentId:'Mina Norte',area:'Taller',
  description:'Casi accidente durante maniobra de izaje en el area de taller.',
  severity:'Alta',immediateMeasures:'Se detuvo la maniobra y se delimito el area.',
  diagnostico:exposed[0],nombrePaciente:exposed[1],curp:exposed[2],telefonoPersonal:exposed[3],
  createdBy:'qa'
},[]);
assert(incidentResult.ok);
let incident=incidentResult.record;
const whys=Core.addFiveWhys(incident,[
  'No se senalizo la zona de maniobra','Falta de procedimiento documentado',
  'Capacitacion incompleta del equipo','Supervision insuficiente durante el turno',
  'El plan de trabajo no fue revisado'
]);
assert(whys.ok);
incident=whys.record;
const tree=Core.addCausalTree(incident,[
  {id:'c1',label:'Fallo de senalizacion en el area'},
  {id:'c2',parentId:'c1',label:'Procedimiento de izaje incompleto'}
]);
assert(tree.ok);
incident=tree.record;
const action=Core.linkIncidentAction(incident,{
  description:'Actualizar el procedimiento de izaje',responsible:'Luis Ruiz',dueDate:soon
});
assert(action.ok);
const efficacy=Core.verifyIncidentEfficacy(action.record,{
  text:'Verificacion documentada sin reincidencia',verifiedBy:'Ana Garcia'
});
assert(efficacy.ok);
incident=efficacy.record;

const permitResult=Core.createPermit({
  activity:'Trabajo en caliente',departmentId:'Mantenimiento',location:'Planta Sur',
  responsible:'Luis Ruiz',validFrom:today,validUntil:soon,
  hazards:[{description:'Superficie caliente',risk:'Alta',controls:['Aislamiento','Guardia de fuego']}],
  controls:['Retiro de combustibles'],ppe:['Guantes','Careta'],crew:['Juan Perez'],
  reviewStatements:[{reviewer:'Ana Garcia',role:'Supervisora',at:today}]
},[]);
assert(permitResult.ok);
const submitted=Core.submitPermit(permitResult.record);
assert(submitted.ok);
const authorized=Core.authorizePermit(submitted.record,'ana-01',[{accountId:'ana-01'}]);
assert(authorized.ok);
const permit=authorized.record;
const suspended=Core.suspendPermit(permit,'Cambio de condiciones en el area').record;
const expired={...permit,status:'Vencido',validUntil:past};
const contractorResult=Core.createContractor({
  name:'Contratista Norte SA',identifier:'CT-2026-001',responsible:'Luis Ruiz',
  departmentId:'Mantenimiento',status:'Activo',
  documents:[{name:'Seguro de responsabilidad civil',validUntil:past},{name:'Registro patronal',validUntil:soon}],
  trainings:[{name:'Induccion general de seguridad',validUntil:soon}],
  authorizedPersonnel:[{id:'P-1',role:'Soldador',active:true}]
},[]);
assert(contractorResult.ok);
const data={
  criticalControls:[controlResult.record],
  incidents:[incident],
  workPermits:[permit,suspended,expired],
  contractors:[contractorResult.record],
  findings:[
    {folio:'SM-H-01',description:'Guarda de maquina ausente',risk:'Critica',status:'Abierto',date:today,departmentId:'Mina Norte',equipmentId:'EQ-1'},
    {folio:'SM-H-02',description:'Guarda de maquina sin proteccion',risk:'Critica',status:'Abierto',date:past,departmentId:'Mina Norte',equipmentId:'EQ-1'}
  ],
  actions:[
    {id:'A-1',description:'Reparar guarda',status:'Abierto',dueDate:past,responsible:'Luis Ruiz'},
    {id:'A-2',description:'Verificar capacitacion',status:'Cerrado',dueDate:soon,verifiedBy:'Ana Garcia',efficacy:'Ejecutada'}
  ],
  plans:[{date:today,departmentId:'Mina Norte'},{date:past,departmentId:'Mantenimiento'}],
  reports:[{date:today,status:'Finalizado',supervisor:'Ana Garcia'},{date:past,status:'Borrador',supervisor:'Luis Ruiz'}]
};

const cases=[
  ['controles criticos',await Export.generateCriticalControlsPDF(data)],
  ['incidente',await Export.generateIncidentPDF(incident)],
  ['permiso autorizado',await Export.generateWorkPermitPDF(permit)],
  ['permiso suspendido',await Export.generateWorkPermitPDF(suspended)],
  ['permiso vencido',await Export.generateWorkPermitPDF(expired)],
  ['ejecutivo',await Export.generateExecutiveOpsPDF(data)],
  ['contratistas',await Export.generateContractorsPDF(data)]
];
for(const [label,bytes] of cases){
  assert(bytes.byteLength>1000,label+': PDF demasiado corto');
  assert.equal(Buffer.from(bytes).subarray(0,5).toString(),'%PDF-',label+': cabecera invalida');
  const loaded=await PDFLib.PDFDocument.load(bytes);
  assert(loaded.getPageCount()>=1,label+': sin paginas');
  const size=loaded.getPage(0).getSize();
  assert.equal(Math.round(size.width),612,label+': ancho no carta');
  assert.equal(Math.round(size.height),792,label+': alto no carta');
}
const executiveText=await pdfText(cases[5][1]);
const formulaKeys=Object.keys(Core.KPI_FORMULAS_OPS);
assert.equal(formulaKeys.length,14);
for(const key of formulaKeys)assert(executiveText.includes(key),'KPI ausente en el PDF ejecutivo: '+key);
assert(executiveText.includes('APENDICE DE FORMULAS'));
assert(executiveText.includes('ALERTAS'));
const incidentText=await pdfText(cases[1][1]);
for(const secret of exposed)assert(!incidentText.includes(secret),'dato sensible filtrado: '+secret);
assert(incidentText.includes('No genera conclusiones automáticas sobre responsabilidad individual'));
assert(incidentText.includes('sensitive')===false||incidentText.includes('referencia separada'));
const permitText=await pdfText(cases[2][1]);
assert(permitText.includes('constancia de revisión — no firma electrónica'));
assert(permitText.includes('VIGENTE'));
for(const index of [3,4]){
  const stateText=await pdfText(cases[index][1]);
  assert(stateText.includes('NO VIGENTE'),'estado no vigente no visible: '+cases[index][0]);
  assert(stateText.includes('no está vigente'));
  assert(stateText.includes('constancia de revisión — no firma electrónica'));
}
const xml=Export.downloadOpsExcel(data);
assert.equal(typeof xml,'string');
assert(xml.startsWith('<?xml'));
const sheetNames=Core.opsSheets(data).map(sheet=>sheet.name);
assert.equal(sheetNames.length,5);
for(const name of sheetNames)assert(xml.includes(name),'hoja ausente en Excel: '+name);
console.log('Exportacion de operacion critica: 7 PDFs carta validos, 14 KPI, sin datos sensibles y Excel con 5 hojas: OK');
