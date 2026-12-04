/* OPERACIÓN CRÍTICA · Exportadores PDF/Excel aditivos de Seguridad Industrial.
 * Sigue el patrón de carga de pdf-lib y el saneamiento de texto de advanced-pdf.js.
 * Sin RED, sin secretos, sin fuentes externas: solo Helvetica / HelveticaBold.
 */
(function(global){
  'use strict';
  const LETTER=[612,792];
  const MARGIN=36, WIDTH=LETTER[0]-MARGIN*2, TOP=700, BOTTOM=56;
  // safe() replica exactamente el criterio del exportador histórico: ASCII sin diacríticos.
  const safe=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7E]/g,' ').replace(/\s+/g,' ').trim();
  // literal() se reserva para las dos etiquetas obligatorias (WinAnsi admite sus caracteres).
  const literal=value=>String(value??'').normalize('NFC').replace(/\s+/g,' ').trim();
  const asList=value=>Array.isArray(value)?value:[];
  const NOTE_RESPONSIBILITY='No genera conclusiones automáticas sobre responsabilidad individual';
  const NOTE_REVIEW='constancia de revisión — no firma electrónica';

  function requirePdf(){
    const P=global.PDFLib;
    if(!P?.PDFDocument||typeof P.rgb!=='function')throw Error('La librería PDF no está disponible.');
    return P;
  }
  function requireCore(){
    const core=global.SMSafetyOpsCore;
    if(!core||typeof core.excelXml!=='function'||typeof core.opsSheets!=='function')throw Error('El núcleo de operación no está disponible.');
    return core;
  }
  // pdf-lib exige sus propios objetos Color; se crean de forma diferida.
  const C={};
  for(const [name,values] of Object.entries({
    INK:[.08,.14,.18],MUTED:[.36,.42,.46],GOLD:[.73,.58,.26],LINE:[.86,.88,.89],
    WHITE:[1,1,1],NAVY:[.04,.12,.17],SOFT:[.98,.985,.987],TITLE:[.85,.89,.91],
    SUBTLE:[.92,.94,.95],ALERT:[.72,.18,.15]
  }))Object.defineProperty(C,name,{get(){
    const value=requirePdf().rgb(...values);
    Object.defineProperty(C,name,{value,configurable:true});
    return value;
  },configurable:true});

  function header(page,font,title,subtitle){
    page.drawRectangle({x:0,y:742,width:612,height:50,color:C.NAVY});
    page.drawText('SIERRA MADRE  ·  SEGURIDAD INDUSTRIAL',{x:36,y:760,size:10,font,color:C.WHITE});
    page.drawText(safe(title),{x:36,y:752,size:8,font,color:C.TITLE});
    if(subtitle)page.drawText(safe(subtitle),{x:36,y:724,size:9,font,color:C.MUTED});
  }
  function footer(page,font,folio,index,total){
    page.drawLine({start:{x:36,y:38},end:{x:576,y:38},thickness:0.6,color:C.LINE});
    page.drawText(safe(folio||'SM-SIERRA-MADRE'),{x:36,y:24,size:7,font,color:C.MUTED});
    page.drawText('Documento generado electronicamente · Uso interno',{x:276,y:24,size:7,font,color:C.MUTED});
    page.drawText('Pagina '+index+' de '+total,{x:516,y:24,size:7,font,color:C.MUTED});
  }
  // Ajuste por presupuesto de caracteres y verificación con las métricas de Helvetica.
  function wrap(value,width,size,font,clean){
    const text=(clean||safe)(value);
    if(!text)return [''];
    const budget=Math.max(8,Math.floor(width/(size*0.5)));
    const out=[];
    for(const paragraph of text.split(/\r?\n/)){
      const words=paragraph.split(/\s+/).filter(Boolean);
      if(!words.length){out.push('');continue;}
      let line='';
      for(let word of words){
        while(word.length>budget){
          if(line){out.push(line);line='';}
          let cut=budget;
          while(cut>1&&font.widthOfTextAtSize(word.slice(0,cut),size)>width)cut--;
          out.push(word.slice(0,cut));
          word=word.slice(cut);
        }
        const candidate=line?line+' '+word:word;
        if(candidate.length<=budget&&font.widthOfTextAtSize(candidate,size)<=width){line=candidate;continue;}
        if(line){out.push(line);line='';}
        let cut=1;
        while(cut<word.length&&cut<budget&&font.widthOfTextAtSize(word.slice(0,cut+1),size)<=width)cut++;
        if(cut<word.length){out.push(word.slice(0,cut));line=word.slice(cut);}else line=word;
      }
      if(line)out.push(line);
    }
    return out.length?out:[''];
  }

  async function createWriter(options){
    const P=requirePdf();
    const doc=await P.PDFDocument.create();
    const fonts={body:await doc.embedFont(P.StandardFonts.Helvetica),bold:await doc.embedFont(P.StandardFonts.HelveticaBold)};
    doc.setTitle(safe(options.docTitle||options.title||'Operacion critica Sierra Madre'));
    doc.setAuthor('Sierra Madre · Seguridad Industrial');
    const pages=[],sanitize=typeof options.sanitize==='function'?options.sanitize:(value=>value);
    let page=null,y=TOP;
    function addPage(){
      page=doc.addPage(LETTER);
      pages.push(page);
      header(page,fonts.body,options.title||'OPERACION CRITICA',options.subtitle||'');
      y=TOP;
    }
    function ensure(height){if(y-height<BOTTOM)addPage();}
    function text(value,opts){
      const config=opts||{},size=config.size||9;
      const leading=config.leading||Math.round(size*1.45);
      const font=config.bold?fonts.bold:fonts.body;
      const lines=wrap(sanitize(value),config.width||WIDTH,size,font);
      for(const line of lines){
        ensure(leading);
        page.drawText(line,{x:config.x||MARGIN,y,size,font,color:config.color||C.INK});
        y-=leading;
      }
      return y;
    }
    function fields(pairs,columns){
      const count=columns||2,colWidth=WIDTH/count;
      for(let i=0;i<pairs.length;i+=count){
        const group=pairs.slice(i,i+count);
        const cells=group.map(pair=>({label:pair[0],lines:wrap(sanitize(pair[1]),colWidth-16,9,fonts.body)}));
        const rowHeight=Math.max(...cells.map(cell=>cell.lines.length))*13+22;
        ensure(rowHeight);
        group.forEach((pair,index)=>{
          const x=MARGIN+index*colWidth,cell=cells[index];
          page.drawText(safe(cell.label)+':',{x,y,size:8,font:fonts.bold,color:C.MUTED});
          cell.lines.forEach((line,n)=>page.drawText(line,{x,y:y-13-n*13,size:9,font:fonts.body,color:C.INK}));
        });
        y-=rowHeight;
      }
    }
    function section(title){
      ensure(42);
      page.drawRectangle({x:MARGIN,y:y-20,width:WIDTH,height:22,color:C.TITLE});
      page.drawText(safe(title),{x:MARGIN+8,y:y-13,size:9,font:fonts.bold,color:C.INK});
      y-=34;
    }
    function note(value,opts){
      const config=opts||{},size=config.size||9,leading=config.leading||13;
      const lines=wrap(value,WIDTH-24,size,fonts.body,literal);
      const height=lines.length*leading+16;
      ensure(height+10);
      page.drawRectangle({x:MARGIN+2,y:y-height,width:WIDTH-4,height,color:C.SOFT,borderColor:config.borderColor||C.GOLD,borderWidth:0.8});
      lines.forEach((line,index)=>page.drawText(line,{x:MARGIN+12,y:y-11-index*leading,size,font:fonts.body,color:config.color||C.INK}));
      y-=height+12;
    }
    function warning(value){
      const lines=wrap(value,WIDTH-24,10,fonts.body,literal);
      const height=lines.length*14+18;
      ensure(height+10);
      page.drawRectangle({x:MARGIN+2,y:y-height,width:WIDTH-4,height,color:C.SOFT,borderColor:C.ALERT,borderWidth:1.2});
      lines.forEach((line,index)=>page.drawText(line,{x:MARGIN+12,y:y-13-index*14,size:10,font:fonts.body,color:C.ALERT}));
      y-=height+12;
    }
    function table(headers,rows,weights,title){
      const widths=weights.map(weight=>Math.floor(WIDTH*weight));
      widths[widths.length-1]=WIDTH-widths.slice(0,-1).reduce((sum,value)=>sum+value,0);
      function drawHeader(){
        ensure(34);
        let x=MARGIN;
        headers.forEach((heading,index)=>{
          page.drawRectangle({x,y:y-26,width:widths[index],height:26,color:C.TITLE,borderColor:C.LINE,borderWidth:0.5});
          wrap(heading,widths[index]-10,8,fonts.bold).slice(0,2).forEach((line,n)=>
            page.drawText(line,{x:x+5,y:y-10-n*9,size:8,font:fonts.bold,color:C.INK}));
          x+=widths[index];
        });
        y-=26;
      }
      drawHeader();
      for(const row of rows){
        const cells=row.map((value,index)=>wrap(sanitize(value),widths[index]-10,8,fonts.body));
        const total=Math.max(1,...cells.map(cell=>cell.length));
        let offset=0;
        while(offset<total){
          let capacity=Math.floor((y-BOTTOM-10)/11);
          if(capacity<1){addPage();drawHeader();capacity=Math.floor((y-BOTTOM-10)/11);}
          const take=Math.max(1,Math.min(total-offset,capacity));
          const height=take*11+10;
          let x=MARGIN;
          cells.forEach((lines,index)=>{
            page.drawRectangle({x,y:y-height,width:widths[index],height,borderColor:C.LINE,borderWidth:0.4});
            lines.slice(offset,offset+take).forEach((line,n)=>
              page.drawText(line,{x:x+5,y:y-11-n*11,size:8,font:fonts.body,color:C.INK}));
            x+=widths[index];
          });
          y-=height;
          offset+=take;
        }
      }
      y-=10;
      if(title&&!rows.length)text('Sin registros en '+safe(title).toLowerCase()+'.',{size:8,color:C.MUTED});
    }
    addPage();
    return {
      text,fields,section,note,warning,table,
      finish(){
        pages.forEach((item,index)=>footer(item,fonts.body,options.folio,index+1,pages.length));
        return doc.save();
      }
    };
  }

  async function generateCriticalControlsPDF(data){
    const payload=data||{},core=global.SMSafetyOpsCore;
    const controls=asList(payload.criticalControls);
    const failed=controls.filter(control=>control&&control.status==='No cumple').length;
    const writer=await createWriter({
      title:'CONTROLES CRITICOS',
      subtitle:'Sierra Madre · Operacion critica · '+controls.length+' registros',
      docTitle:'Controles criticos Sierra Madre',
      folio:'SM-OPS-CC'
    });
    writer.section('RESUMEN DE CONTROLES');
    writer.fields([
      ['Registros',controls.length],
      ['No cumple',failed],
      ['Referencia',payload.period||core?.today?.()||'']
    ]);
    writer.table(
      ['Folio','Categoria','Departamento','Resultado','Estatus','Desviacion'],
      controls.map(control=>[
        control.folio||'',control.categoryName||control.categoryId||'',control.departmentId||'',
        control.result||'',control.status||'',control.deviation||''
      ]),
      [.15,.20,.14,.11,.12,.28],
      'CONTROLES CRITICOS'
    );
    writer.text('Evaluacion humana requerida: cada control critico debe ser verificado por personal competente.',{size:8,color:C.MUTED});
    return writer.finish();
  }

  function sensitiveValues(record){
    const found=[];
    const visit=(value,depth)=>{
      if(!value||typeof value!=='object'||depth>4)return;
      for(const [key,item] of Object.entries(value)){
        if(/diagnostic|medic|clinic|paciente|curp|rfc|telefon|direccion|sensitive/i.test(key)){
          if(typeof item==='string'&&item.trim())found.push(item.trim());
          else if(item&&typeof item==='object')for(const nested of Object.values(item))if(typeof nested==='string'&&nested.trim())found.push(nested.trim());
        }
        if(item&&typeof item==='object')visit(item,depth+1);
      }
    };
    visit(record,0);
    return [...new Set(found)].filter(value=>value.length>=4).sort((a,b)=>b.length-a.length);
  }
  function makeRedactor(values){
    if(!values.length)return value=>value;
    return value=>{
      let out=String(value??'');
      for(const secret of values){
        const escaped=secret.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        out=out.replace(new RegExp(escaped,'gi'),'[dato sensible omitido]');
      }
      return out;
    };
  }

  async function generateIncidentPDF(record){
    const item=record||{},core=global.SMSafetyOpsCore;
    const redact=makeRedactor(sensitiveValues(item));
    const writer=await createWriter({
      title:'INVESTIGACION DE INCIDENTE',
      subtitle:'Sierra Madre · '+String(item.folio||''),
      docTitle:'Incidente '+(item.folio||'sin folio'),
      folio:item.folio||'SM-OPS-INC',
      sanitize:redact
    });
    const type=asList(core?.INCIDENT_TYPES).find(entry=>entry.id===(item.eventType||item.type));
    writer.fields([
      ['Folio',item.folio||''],['Tipo',type?.name||item.eventType||item.type||''],
      ['Fecha',item.date||''],['Departamento',item.departmentId||item.department||''],
      ['Severidad',item.severity||''],['Estatus',item.status||''],
      ['Area',item.area||''],['Responsable',item.responsible||'']
    ]);
    writer.section('DESCRIPCION');
    writer.text(item.description||'Sin descripcion registrada.');
    writer.section('MEDIDAS INMEDIATAS');
    writer.text(item.immediateMeasures||'Sin medidas inmediatas registradas.');
    writer.section('CINCO PORQUES');
    const whys=asList(item.investigation&&item.investigation.fiveWhys);
    writer.text(whys.length?whys.map((answer,index)=>(index+1)+'. '+answer).join('\n'):'Sin cinco porques registrados.');
    writer.section('ARBOL CAUSAL');
    const nodes=asList(item.investigation&&item.investigation.causalTree);
    if(nodes.length){
      const byId=new Map(nodes.map(node=>[String(node.id||''),node]));
      const depthOf=node=>{
        let depth=0,current=node;
        const seen=new Set();
        while(current&&current.parentId&&seen.size<8&&!seen.has(String(current.id))){
          seen.add(String(current.id));
          const parent=byId.get(String(current.parentId));
          if(!parent)break;
          current=parent;
          depth++;
        }
        return Math.min(3,depth);
      };
      writer.text(nodes.map(node=>'   '.repeat(depthOf(node))+'- '+String(node.label||'')).join('\n'));
    }else writer.text('Sin arbol causal registrado.');
    writer.section('ACCIONES CORRECTIVAS');
    const actions=asList(item.correctiveActions);
    writer.table(
      ['Accion','Responsable','Vencimiento','Estatus','Eficacia'],
      actions.map(action=>[
        action.description||'',action.responsible||'',action.dueDate||'',action.status||'',action.efficacy||''
      ]),
      [.44,.16,.14,.13,.13],
      'ACCIONES CORRECTIVAS'
    );
    writer.section('VERIFICACION DE EFICACIA');
    const efficacy=item.efficacyVerification||{};
    writer.fields([['Estado',efficacy.state||'Sin registrar'],['Verificado por',efficacy.verifiedBy||''],['Fecha',efficacy.at||'']]);
    writer.section('DATOS SENSIBLES');
    writer.text(item.sensitiveRef&&item.sensitiveRef.hasSensitiveData
      ?'Existe una referencia separada a datos sensibles; su contenido no se reproduce en este documento.'
      :'No se registro una referencia a datos sensibles.');
    writer.note(NOTE_RESPONSIBILITY);
    return writer.finish();
  }

  async function generateWorkPermitPDF(record){
    const item=record||{},core=global.SMSafetyOpsCore;
    const status=String(item.status||'Borrador');
    const expired=!!item.validUntil&&String(item.validUntil)<String(core?.today?.()||'');
    const notVigente=/suspendido|vencido/i.test(safe(status))||expired;
    const writer=await createWriter({
      title:'PERMISO DE TRABAJO',
      subtitle:'Sierra Madre · '+String(item.folio||''),
      docTitle:'Permiso de trabajo '+(item.folio||'sin folio'),
      folio:item.folio||'SM-OPS-PT'
    });
    writer.fields([
      ['Folio',item.folio||''],['Actividad',item.activity||''],
      ['Ubicacion',item.location||''],['Departamento',item.departmentId||item.department||''],
      ['Responsable',item.responsible||''],['Estatus',status],
      ['Cuadrilla',asList(item.crew).join(', ')],['Observaciones',item.observations||'']
    ]);
    writer.section('ESTADO OPERATIVO');
    if(notVigente)writer.warning('NO VIGENTE — este permiso no está vigente y no autoriza la ejecución de la actividad.');
    else writer.note('VIGENTE: el permiso se encuentra dentro de su vigencia y con la autorización correspondiente.',{color:C.INK,borderColor:C.LINE});
    writer.section('PELIGROS Y MEDIDAS DE CONTROL');
    const hazards=asList(item.hazards);
    writer.table(
      ['Peligro','Riesgo','Medidas de control'],
      hazards.map(hazard=>[
        hazard.description||'',hazard.risk||'',asList(hazard.controls).join('; ')
      ]),
      [.34,.12,.54],
      'PELIGROS Y CONTROLES'
    );
    if(asList(item.controls).length){
      writer.section('CONTROLES GENERALES');
      writer.text(asList(item.controls).map((control,index)=>(index+1)+'. '+control).join('\n'));
    }
    writer.section('EQUIPO DE PROTECCION PERSONAL');
    writer.text(asList(item.ppe).length?asList(item.ppe).map((ppe,index)=>(index+1)+'. '+ppe).join('\n'):'Sin EPP registrado.');
    writer.section('VIGENCIA');
    writer.fields([['Desde',item.validFrom||''],['Hasta',item.validUntil||'']]);
    writer.section('AUTORIZACION Y CONSTANCIAS');
    writer.note(NOTE_REVIEW,{color:C.INK,borderColor:C.LINE});
    const statements=asList(item.reviewStatements);
    writer.table(
      ['Revisor','Rol','Fecha','Constancia'],
      statements.map(statement=>[statement.reviewer||'',statement.role||'',statement.at||'',NOTE_REVIEW]),
      [.20,.18,.20,.42],
      'CONSTANCIAS DE REVISION'
    );
    const authorization=item.authorization||{};
    writer.fields([['Autorizado por',authorization.approver||'Sin autorizacion'],['Fecha',authorization.at||'']]);
    writer.note(NOTE_REVIEW,{color:C.INK,borderColor:C.LINE});
    writer.section('SUSPENSION');
    const suspension=item.suspension||{};
    if(suspension.reason)writer.fields([['Motivo',suspension.reason],['Fecha',suspension.at||'']]);
    else writer.text('Sin suspension registrada.');
    if(notVigente)writer.warning('NO VIGENTE — no debe iniciarse ni continuarse ninguna actividad bajo este permiso.');
    return writer.finish();
  }

  const CHART_KEYS=[
    'cumplimientoPorDepartamento','comparativoMensual','riesgosPorClasificacion','accionesPorEstado',
    'tendenciaHallazgos','hallazgosRecurrentes','controlesCriticos','cumplimientoPorSupervisor'
  ];
  async function generateExecutiveOpsPDF(data){
    const core=requireCore(),payload=data||{};
    const kpis=core.computeOpsKpis(payload),charts=core.opsChartData(payload),alerts=core.buildAlerts(payload);
    const formulas=core.KPI_FORMULAS_OPS||{},keys=Object.keys(formulas);
    const writer=await createWriter({
      title:'REPORTE EJECUTIVO DE OPERACION',
      subtitle:'Sierra Madre · Indicadores de operacion critica',
      docTitle:'Reporte ejecutivo de operacion Sierra Madre',
      folio:'SM-OPS-EJEC'
    });
    writer.section('INDICADORES ('+keys.length+')');
    for(let index=0;index<keys.length;index+=3){
      writer.fields(keys.slice(index,index+3).map(key=>[key,kpis[key]??0]),3);
    }
    writer.section('RESUMENES DE GRAFICAS ('+CHART_KEYS.length+')');
    for(const key of CHART_KEYS){
      const value=charts[key];
      writer.text(key+':',{bold:true,size:9,leading:12});
      let summary='Sin datos.';
      if(Array.isArray(value))summary=value.slice(0,3).map(entry=>safe(JSON.stringify(entry))).join(' | ')||summary;
      else if(value&&typeof value==='object'){
        const entries=Object.entries(value).sort((a,b)=>Number(b[1])-Number(a[1])).slice(0,3).map(([name,count])=>name+' = '+count);
        summary=entries.join(' | ')||summary;
      }
      writer.text(summary,{size:8,leading:11,color:C.MUTED});
    }
    writer.section('ALERTAS');
    const byPriority={};
    for(const alert of alerts)byPriority[alert.priority]=(byPriority[alert.priority]||0)+1;
    writer.fields(Object.entries(byPriority).length?Object.entries(byPriority):[['Total',alerts.length]]);
    writer.table(
      ['Tipo','Prioridad','Titulo','Destinatario'],
      alerts.slice(0,8).map(alert=>[alert.type||'',alert.priority||'',alert.title||'',alert.recipient||'']),
      [.22,.12,.44,.22],
      'ALERTAS RECIENTES'
    );
    writer.section('APENDICE DE FORMULAS');
    for(const key of keys)writer.text(key+': '+String(formulas[key]||''),{size:8,leading:11});
    return writer.finish();
  }

  async function generateContractorsPDF(data){
    const contractors=asList(data&&data.contractors);
    const writer=await createWriter({
      title:'CONTRATISTAS Y CAPACITACION',
      subtitle:'Sierra Madre · Vigencia documental',
      docTitle:'Contratistas Sierra Madre',
      folio:'SM-OPS-CT'
    });
    writer.section('LISTADO DE CONTRATISTAS');
    writer.table(
      ['Nombre','Identificador','Departamento','Responsable','Estatus'],
      contractors.map(contractor=>[
        contractor.name||'',contractor.identifier||'',contractor.departmentId||'',
        contractor.responsible||'',contractor.status||''
      ]),
      [.24,.18,.16,.22,.20],
      'CONTRATISTAS'
    );
    writer.section('DOCUMENTOS Y CAPACITACIONES');
    const expiries=[];
    for(const contractor of contractors){
      for(const kind of ['documents','trainings']){
        for(const item of asList(contractor[kind]))expiries.push([
          contractor.name||'',kind==='documents'?'Documento':'Capacitacion',
          item.name||'',item.validUntil||'',item.status||''
        ]);
      }
    }
    writer.table(
      ['Contratista','Tipo','Documento / capacitacion','Vigencia hasta','Estatus'],
      expiries,[.22,.12,.30,.18,.18],
      'VIGENCIAS'
    );
    writer.text('Datos personales minimizados: el expediente no reproduce informacion sensible.',{size:8,color:C.MUTED});
    return writer.finish();
  }

  function downloadOpsExcel(data){
    const core=requireCore();
    const xml=core.excelXml(core.opsSheets(data||{}));
    if(typeof document!=='undefined'&&document.createElement&&typeof Blob==='function'){
      const blob=new Blob([xml],{type:'application/vnd.ms-excel;charset=utf-8'});
      const url=URL.createObjectURL(blob);
      const anchor=document.createElement('a');
      anchor.href=url;
      anchor.download=(core.today?core.today():'ops')+'-seguridad-industrial.xls';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if(URL.revokeObjectURL)setTimeout(()=>URL.revokeObjectURL(url),0);
      return true;
    }
    return xml;
  }

  const API={
    generateCriticalControlsPDF,generateIncidentPDF,generateWorkPermitPDF,
    generateExecutiveOpsPDF,generateContractorsPDF,downloadOpsExcel,LETTER
  };
  global.SMSafetyOpsExport=API;
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);
