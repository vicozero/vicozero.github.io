globalThis.generateWorkspacePDF=async function(rows,options={}){
 const {PDFDocument,StandardFonts,rgb}=PDFLib,doc=await PDFDocument.create(),regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const W=1240,H=720,M=32,C={ink:rgb(.14,.24,.2),green:rgb(.12,.35,.27),muted:rgb(.47,.54,.44),line:rgb(.87,.91,.83),pale:rgb(.95,.97,.92),lime:rgb(.64,.78,.3),amber:rgb(.88,.76,.44),red:rgb(.82,.56,.43),blue:rgb(.32,.57,.65)};
 let page,y,pageNumber=0,logo;const title=options.mode==='matrix'?'Reporte de avances por responsable':'Seguimiento de acciones';
 doc.setTitle('Sierra Madre · '+title);doc.setAuthor('Sierra Madre · Seguridad Industrial');
 try{logo=await doc.embedPng(options.logoBytes||await(await fetch('/assets/sierra-madre.png')).arrayBuffer())}catch{}
 const clean=s=>String(s??'').replace(/[\u2010-\u2015]/g,'-').replace(/\u2026/g,'...').replace(/[^\x20-\x7e\xa0-\xff\n]/g,'');
 function text(s,x,yy,size=9,font=regular,color=C.ink){page.drawText(clean(s),{x,y:yy,size,font,color})}
 function wrap(value,width,size=9,font=regular){const out=[];for(const para of clean(value).split('\n')){let current='';for(const word of para.split(/\s+/)){if(font.widthOfTextAtSize((current?' ':'')+current+word,size)>width&&current){out.push(current);current=''}if(font.widthOfTextAtSize(word,size)>width){let part='';for(const c of word){if(font.widthOfTextAtSize(part+c,size)>width){out.push(part);part=''}part+=c}current=part}else current+=(current?' ':'')+word}out.push(current)}return out}
 function newPage(heading=title){page=doc.addPage([W,H]);pageNumber++;page.drawRectangle({x:0,y:H-6,width:W,height:6,color:C.green});text(heading,M,H-48,23,bold,C.green);text('SIERRA MADRE | Seguridad Industrial · '+(options.period||'')+(options.example?' · EJEMPLO ILUSTRATIVO, SIN DATOS OPERATIVOS':''),M,H-69,9,regular,C.muted);if(logo)page.drawImage(logo,{x:W-177,y:H-87,width:140,height:69});page.drawLine({start:{x:M,y:H-103},end:{x:W-M,y:H-103},color:C.line,thickness:1});text('Fecha de emisión: '+new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',dateStyle:'short'}).format(new Date())+' · Estado actual de los registros',M,24,8,regular,C.muted);text('Página '+pageNumber,W-M-50,24,8,regular,C.muted);y=H-126}
 function room(h,heading){if(y-h<51)newPage(heading)}
 function paragraph(label,value){const lines=wrap(value,W-2*M-16,10);room(40,title);text(label.toUpperCase(),M+8,y,8,bold,C.muted);y-=17;for(const line of lines){room(16,title);text(line,M+8,y,10);y-=15}y-=13}
 function section(s){room(38,title);page.drawRectangle({x:M,y:y-23,width:W-2*M,height:25,color:C.pale});text(s,M+9,y-15,10,bold,C.green);y-=36}
 newPage();
 if(options.mode==='matrix'){
  const groups=SMProgress.groups,inner=W-2*M,widths=[180,137,101,...groups.flatMap(()=>[30,30,30]),...Array(3).fill((inner-958)/3)],starts=[];let x=M;for(const w of widths){starts.push(x);x+=w}
  const totalP=rows.reduce((n,r)=>n+r.p,0),credit=rows.reduce((n,r)=>n+r.cells.reduce((s,c)=>s+Math.min(c.e,c.p),0),0);
  text(`${rows.length} responsables | ${totalP} actividades programadas | Cumplimiento general: ${totalP?Math.round(credit/totalP*100)+'%':'Sin programa'}`,M,y,11,bold,C.green);y-=22;
  text('Filtros: '+(options.unit||'Todas las unidades')+' · '+(options.query||'Todos los responsables')+' · '+(options.level?'KPI '+options.level:'Todos los niveles'),M,y,8,regular,C.muted);y-=26;
  function box(x,top,w,h,fill=C.pale){page.drawRectangle({x,y:top-h,width:w,height:h,color:fill,borderColor:C.line,borderWidth:.5})}
  function centered(s,x,w,yy,size=8,font=regular,color=C.ink){const value=clean(s);text(value,x+(w-font.widthOfTextAtSize(value,size))/2,yy,size,font,color)}
  function header(){const top=y,h=55;['RESPONSABLE','UNIDAD / DEPARTAMENTO','CUMPLIMIENTO'].forEach((s,i)=>{box(starts[i],top,widths[i],h);wrap(s,widths[i]-16,8,bold).forEach((l,k)=>centered(l,starts[i],widths[i],top-23-k*11,8,bold,C.green))});groups.forEach(([,name],g)=>{const start=3+g*3;box(starts[start],top,90,30);wrap(name,82,8,bold).forEach((l,k)=>centered(l,starts[start],90,top-12-k*10,8,bold,C.green));['P','E','A'].forEach((s,j)=>{box(starts[start+j],top-30,30,25,rgb(.98,.99,.97));centered(s,starts[start+j],30,top-47,8,bold,j===0?C.blue:j===1?C.green:C.amber)})});const start=21,w=widths.slice(21).reduce((s,n)=>s+n,0);box(starts[start],top,w,30);centered('ACCIONES',starts[start],w,top-19,8,bold,C.green);['P','E','A'].forEach((s,j)=>{box(starts[start+j],top-30,widths[start+j],25);centered(s,starts[start+j],widths[start+j],top-47,8,bold)});y-=h}
  header();
  for(const r of rows){const nameLines=wrap(r.name,widths[0]-17,9,bold),unitLines=wrap(r.unit,widths[1]-15,8),deptLines=wrap(r.department,widths[1]-15,7),height=Math.max(45,nameLines.length*12+21,unitLines.length*11+deptLines.length*9+14);if(y-height<124){newPage();header()}for(let i=0;i<widths.length;i++)box(starts[i],y,widths[i],height,rgb(1,1,1));nameLines.forEach((l,k)=>text(l,starts[0]+8,y-16-k*12,9,bold,C.green));text(r.kpi?'KPI '+r.kpi:'Sin programa',starts[0]+8,y-height+9,7,regular,C.muted);unitLines.forEach((l,k)=>text(l,starts[1]+7,y-14-k*11,8));deptLines.forEach((l,k)=>text(l,starts[1]+7,y-17-unitLines.length*11-k*9,7,regular,C.muted));const bx=starts[2]+8,bw=widths[2]-16,by=y-height/2-10;page.drawRectangle({x:bx,y:by,width:bw,height:22,color:C.pale});const fill=r.percent===null?C.pale:r.percent>=100?C.lime:r.a?C.red:C.amber;if(r.percent!==null)page.drawRectangle({x:bx,y:by,width:bw*r.percent/100,height:22,color:fill});centered(r.percent===null?'Sin programa':r.percent+' %',bx,bw,by+7,8,bold,r.percent===null?C.muted:C.green);r.cells.forEach((c,g)=>[c.applicable?c.p:'-',c.e,c.a||'-'].forEach((v,j)=>centered(v,starts[3+g*3+j],30,y-height/2-3,9,regular,j===2&&c.a?C.red:C.ink)));[r.actions,r.closed,r.overdue].forEach((v,j)=>centered(v,starts[21+j],widths[21+j],y-height/2-3,9,bold,j===2&&v?C.red:C.green));y-=height}
  const note=['P = Programado. E = Ejecutado (formatos finalizados). A = Atrasado (metas pendientes de meses ya terminados).','Acciones: P = asignadas al periodo y pendientes arrastradas; E = cierres verificados; A = vencidas a la fecha de emisión.','El cumplimiento se limita a 100% por actividad: los excedentes de una actividad no compensan faltantes de otra.','Sin programa indica que no hay metas asignadas. Un borrador no suma como ejecutado.'];
  room(98,title);y-=22;for(const line of note){wrap(line,W-2*M,8).forEach(l=>{text(l,M,y,8,regular,C.muted);y-=13})}
 }else{
  const widths=[110,390,170,150,110,100,146];const sum=widths.reduce((s,n)=>s+n,0),scale=(W-2*M)/sum;for(let i=0;i<widths.length;i++)widths[i]*=scale;
  const headers=['Folio','Acción / origen','Responsable','Unidad','Compromiso','Avance','Estado'];
  function header(){let x=M;headers.forEach((h,i)=>{page.drawRectangle({x,y:y-28,width:widths[i],height:28,color:C.pale,borderColor:C.line,borderWidth:.5});text(h,x+7,y-18,8,bold,C.green);x+=widths[i]});y-=28}
  text('Acciones: '+rows.length+' · Filtros: '+(options.unit||'Todas las unidades')+' · '+(options.query||'Todos los responsables'),M,y,10,bold);y-=27;header();
  for(const a of rows){const status=SMProgress.actionStatus(a),data=[a.folio,a.description+'\nOrigen: '+a.source,a.owner,a.unit,a.due,a.progress+'%',status],cells=data.map((v,i)=>wrap(v,widths[i]-14,9));let offset=0,max=Math.max(...cells.map(c=>c.length));while(offset<max){if(y<90){newPage();header()}const capacity=Math.floor((y-55-18)/12),n=Math.min(max-offset,capacity),h=n*12+18;let x=M;cells.forEach((ls,i)=>{page.drawRectangle({x,y:y-h,width:widths[i],height:h,borderColor:C.line,borderWidth:.5});ls.slice(offset,offset+n).forEach((l,k)=>text(l,x+7,y-17-k*12,9,i===0?bold:regular,status==='Vencido'&&i===6?C.red:C.ink));x+=widths[i]});y-=h;offset+=n}}
  if(options.detail){const a=rows[0];y-=22;section('Control y verificación');paragraph('Solicitante',a.requester);paragraph('Verificado por / fecha',[a.verifier||'Pendiente de verificación',a.verifiedDate].filter(Boolean).join(' · '));section('Bitácora de seguimiento');for(const h of a.history||[]){paragraph((h.at||'').slice(0,19).replace('T',' ')+' UTC · '+h.status+' · '+h.progress+'%',(h.comment||'Actualización')+'\nRegistrado con el nombre: '+(h.by||''))}for(let i=0;i<(a.photos||[]).length;i++){const p=a.photos[i];newPage('Evidencia de acción · '+a.folio);const image=await doc.embedJpg(p.data),ratio=Math.min((W-2*M)/image.width,420/image.height),iw=image.width*ratio,ih=image.height*ratio;page.drawImage(image,{x:(W-iw)/2,y:y-ih,width:iw,height:ih});y-=ih+22;paragraph('Evidencia '+(i+1),p.caption||'Sin descripción')}}
 }
 return doc.save();
};

// v25: independent letter-size report and real OOXML workbook. Both consume
// only the authorized, in-memory projection supplied by the executive view.
(function(){
 const states={ready:'Disponible',denied:'Sin permiso',error:'No disponible',loading:'Aún no cargado',partial:'Consulta incompleta',filtered:'No aplica al filtro',weekly:'Sin meta semanal asignada'};
 const status=s=>states[s]||'No disponible';
 const actionLabels=[['overdue','Vencidas'],['soon','Próximas (7 días)'],['verify','Por verificar'],['pending','Otras abiertas'],['closed','Cerradas'],['canceled','Canceladas']];
 const title=p=>'Reporte ejecutivo '+(p.mode==='weekly'?'semanal':'mensual');
 const scope=p=>p.scopeLabel||'Alcance autorizado';
 const program=p=>p.mode==='weekly'?'Sin meta semanal asignada':p.model.programState!=='ready'?status(p.model.programState):p.model.percent==null?'Sin meta asignada':p.model.percent+'% acreditado';
 const reports=(p,key)=>p.model.reportState==='ready'?p.model.reportCounts[key]:null;
 const actions=(p,key)=>p.model.actionState==='ready'?p.model.actionCounts[key]:null;
 const alerts=p=>['ready','partial'].includes(p.model.opsState)?p.model.criticalAlerts+p.model.highAlerts:null;
 const fmt=v=>v==null?'No disponible':String(v);
 const compare=p=>p.comparison?'Periodo anterior ('+p.comparison.first+' a '+p.comparison.last+'): '+p.comparison.done+' finalizados; variación '+(p.comparison.delta>0?'+':'')+p.comparison.delta+'.':'Comparación no incluida o no disponible.';
 const notes=p=>[
  'Los estados corresponden al corte '+p.model.today+'; no se reconstruye un estado histórico.',
  'Las alertas de operación corresponden al alcance actual, no al periodo seleccionado.',
  p.mode==='weekly'?'No se prorratean metas mensuales ni se inventan porcentajes semanales.':'Acreditado = mínimo de meta y ejecución finalizada por actividad y responsable. Los excedentes no compensan faltantes.',
  'Las acciones abiertas arrastradas se incluyen; las categorías de estado son excluyentes. Vencidas y próximas tienen prioridad sobre por verificar.',
  'El semáforo no certifica ausencia de riesgo. Consulta los módulos de origen antes de tomar decisiones.',
  'Fuentes: formatos '+status(p.model.reportState)+'; programa '+status(p.model.programState)+'; acciones '+status(p.model.actionState)+'; alertas '+status(p.model.opsState)+'.'
 ];
 globalThis.generateExecutivePDF=async function(p,options={}){
  if(!p?.model)throw Error('Reporte sin fuentes válidas.');
  const {PDFDocument,StandardFonts,rgb}=PDFLib,doc=await PDFDocument.create(),regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const W=612,H=792,M=34,I=W-M*2,C={navy:rgb(.08,.16,.22),ink:rgb(.12,.19,.23),muted:rgb(.32,.39,.43),pale:rgb(.95,.97,.98),line:rgb(.82,.87,.89),white:rgb(1,1,1),gold:rgb(.72,.55,.25),green:rgb(.11,.43,.32),amber:rgb(.66,.43,.12),red:rgb(.64,.20,.19),gray:rgb(.41,.47,.51)};
  let page,y,logo;const m=p.model;
  doc.setTitle('Centinela | '+title(p)+' | '+p.first+' - '+p.last);doc.setAuthor('Sierra Madre | Seguridad Industrial');
  try{logo=await doc.embedPng(options.logoBytes||await(await fetch('/assets/sierra-madre.png',{cache:'force-cache'})).arrayBuffer())}catch{}
  const clean=v=>String(v??'').normalize('NFC').replace(/[\u2010-\u2015]/g,'-').replace(/\u2026/g,'...').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[^\x20-\x7e\xa0-\xff\n]/g,' ');
  const t=(v,x,yy,size=9,font=regular,col=C.ink)=>page.drawText(clean(v),{x,y:yy,size,font,color:col});
  const rect=(x,yy,w,h,color,border)=>page.drawRectangle({x,y:yy,width:w,height:h,color,borderColor:border,borderWidth:border?0.5:0});
  const line=(x,yy,x2,yy2,color=C.line)=>page.drawLine({start:{x,y:yy},end:{x:x2,y:yy2},thickness:.7,color});
  function wrap(v,w,sz=9,f=regular){const out=[];for(const paragraph of clean(v).split('\n')){let cur='';for(const word of paragraph.split(/\s+/)){if(!word)continue;const candidate=cur?cur+' '+word:word;if(f.widthOfTextAtSize(candidate,sz)<=w){cur=candidate;continue}if(cur){out.push(cur);cur=''}for(const ch of word){if(cur&&f.widthOfTextAtSize(cur+ch,sz)>w){out.push(cur);cur=''}cur+=ch}}out.push(cur)}return out}
  function block(v,x,yy,w,size=9,font=regular,col=C.ink,max=Infinity){let ls=wrap(v,w,size,font);if(ls.length>max){ls=ls.slice(0,max);let end=ls[max-1];while(end&&font.widthOfTextAtSize(end+'...',size)>w)end=end.slice(0,-1);ls[max-1]=end+'...'}ls.forEach((l,i)=>t(l,x,yy-i*(size+3),size,font,col));return ls.length*(size+3)}
  function newPage(heading){page=doc.addPage([W,H]);rect(0,H-66,W,66,C.navy);rect(0,H-68,W,2,C.gold);t('CENTINELA  /  SIERRA MADRE',M,H-28,13,bold,C.white);t('SEGURIDAD INDUSTRIAL  ·  INFORME DE GESTIÓN',M,H-44,8,regular,C.white);if(logo){rect(W-M-106,H-55,106,44,C.white);const r=Math.min(96/logo.width,34/logo.height);page.drawImage(logo,{x:W-M-53-logo.width*r/2,y:H-33-logo.height*r/2,width:logo.width*r,height:logo.height*r})}t(heading,M,H-101,22,bold,C.navy);t(p.first+' a '+p.last+'  |  Corte: '+m.today,M,H-121,10,regular,C.muted);y=H-137;return page}
  function ensure(h,heading='Detalle de gestión'){if(y-h<46)newPage(heading)}
  function section(s){ensure(35);t(s,M,y-12,12,bold,C.navy);line(M,y-18,W-M,y-18);y-=29}
  function paragraph(s){const ls=wrap(s,I,9);for(const l of ls){ensure(14);t(l,M,y-10,9,regular,C.muted);y-=13}y-=5}
  function metric(x,top,w,label,value,detail){rect(x,top-67,w,67,C.pale,C.line);t(label,x+11,top-16,9,bold,C.muted);block(fmt(value),x+11,top-36,w-22,15,bold,C.navy,1);block(detail,x+11,top-53,w-22,8,regular,C.muted,1)}
  newPage(title(p));
  const scopeH=block(scope(p),M,y,I,10,bold,C.muted,3);y-=scopeH+6;
  const tone=C[m.signal]||C.gray;
  rect(M,y-57,I,57,C.pale,C.line);rect(M,y-57,4,57,tone);t(m.signalTitle,M+13,y-17,13,bold,tone);
  block(m.signalDetail+(m.incomplete?' Información parcial.':''),M+13,y-32,I-26,9,regular,C.muted,2);y-=68;
  const cw=(I-10)/2;
  metric(M,y,cw,'FORMATOS FINALIZADOS',fmt(reports(p,'done')),m.reportState==='ready'?m.reportCounts.total+' registrados · '+m.reportCounts.draft+' borradores':status(m.reportState));
  metric(M+cw+10,y,cw,'PROGRAMA',program(p),p.mode==='monthly'&&m.programState==='ready'?m.credit+' acreditadas / '+m.goal+' programadas':status(m.programState));
  y-=77;
  metric(M,y,cw,'COMPROMISOS ABIERTOS',m.actionState==='ready'?p.commitmentCount:null,m.actionState==='ready'?m.actionCounts.overdue+' vencidos · '+m.verifyTotal+' por verificar':status(m.actionState));
  metric(M+cw+10,y,cw,'ALERTAS PRIORITARIAS',alerts(p),status(m.opsState)+' · actuales (altas y críticas)');y-=78;
  section('Actividad por día');
  if(p.daily.length){
   const graphH=78,base=y-graphH-5,start=M+26,gw=I-31,step=gw/p.daily.length,max=Math.max(1,...p.daily.map(d=>d.total));
   line(start,base,start+gw,base);line(start,base+graphH,start+gw,base+graphH);t(String(max),M,base+graphH-2,8,regular,C.muted);t('0',M+8,base-2,8,regular,C.muted);
   p.daily.forEach((d,i)=>{const x=start+i*step+step*.13,w=step*.74,total=d.total/max*graphH,done=d.done/max*graphH;if(total>0)rect(x,base,w,total,C.line);if(done>0)rect(x,base,w,done,C.green);if(p.daily.length<=7||i%5===0||i===p.daily.length-1)t(p.mode==='weekly'?d.date.slice(-2)+'/'+d.date.slice(5,7):d.date.slice(-2),x,base-11,7,regular,C.muted)});
   y=base-24;rect(M,y-1,8,8,C.green);t('Finalizados',M+12,y,8);rect(M+93,y-1,8,8,C.line);t('Otros estados',M+105,y,8);y-=19
  }else{paragraph('No hay una fuente de formatos disponible para representar la tendencia.')}
  section('Estados de los compromisos');
  if(m.actionState==='ready'){
   const bw=I-160,mx=Math.max(1,...actionLabels.map(([k])=>m.actionCounts[k]));
   actionLabels.forEach(([k,label])=>{t(label,M,y-3,8,regular,C.muted);rect(M+132,y-5,bw-4,7,C.pale);const n=m.actionCounts[k];if(n)rect(M+132,y-5,(bw-4)*n/mx,7,k==='overdue'?C.red:k==='soon'?C.amber:k==='closed'?C.green:C.gray);t(n,W-M-22,y-3,8,bold);y-=14});y-=5
  }else paragraph(status(m.actionState));
  ensure(30);paragraph(compare(p));paragraph('Detalle y criterios de interpretación en las páginas siguientes.');
  newPage('Actividades y compromisos');
  section(p.mode==='weekly'?'Formatos finalizados por actividad':'Programa y ejecución por actividad');
  function table(headers,widths,rows,heading){
   const header=()=>{let x=M;headers.forEach((h,i)=>{rect(x,y-28,widths[i],28,C.navy);block(h,x+6,y-11,widths[i]-12,8,bold,C.white,2);x+=widths[i]});y-=28};
   ensure(42,heading);header();
   for(let ri=0;ri<rows.length;ri++){
    const cells=rows[ri].map((v,i)=>wrap(v,widths[i]-12,8.5,i===0?bold:regular));const max=Math.max(...cells.map(c=>c.length));let index=0;
    while(index<max){
     let capacity=Math.floor((y-48-11)/11.5);
     if(capacity<1||(index===0&&max<=4&&capacity<max)){newPage(heading);header();capacity=Math.floor((y-48-11)/11.5)}
     const n=Math.min(max-index,capacity),h=n*11.5+11;let x=M;
     for(let i=0;i<widths.length;i++){rect(x,y-h,widths[i],h,ri%2?C.pale:C.white,C.line);cells[i].slice(index,index+n).forEach((l,j)=>t(l,x+6,y-12-j*11.5,8.5,i===0?bold:regular));x+=widths[i]}
     y-=h;index+=n;
    }
   }y-=16;
  }
  if(p.activities.length){
   if(p.mode==='weekly')table(['Actividad','Finalizados'],[I-95,95],p.activities.map(a=>[a.label,a.executed]),'Actividades');
   else table(['Actividad','Meta','Ejecutadas','Acreditadas','Pendientes'],[I-250,60,66,66,58],p.activities.map(a=>[a.label,a.goal,a.executed,a.credit,Math.max(0,a.goal-a.credit)]),'Actividades')
  }else paragraph(p.mode==='weekly'?(m.reportState==='ready'?'No se registraron formatos finalizados en la semana.':status(m.reportState)):(m.programState==='ready'?'No hay metas ni ejecución asociadas.':status(m.programState)));
  section('Compromisos abiertos');
  if(m.actionState!=='ready')paragraph(status(m.actionState));
  else if(!p.includeDetails)paragraph('Detalle omitido a solicitud. Total de compromisos abiertos: '+p.commitmentCount+'.');
  else if(!p.commitments.length)paragraph('No se encontraron compromisos abiertos en el alcance seleccionado.');
  else table(['Folio / responsable','Descripción / compromiso','Fecha / avance','Estado / prioridad'],[119,I-119-83-100,83,100],p.commitments.map(a=>[a.folio+'\n'+a.owner,a.description,a.due+'\n'+(a.progress==null?'Sin avance':a.progress+'%'),a.status+'\n'+a.priority+'\n'+a.attention]),'Compromisos abiertos (continuación)');
  const noteRows=notes(p),noteHeight=29+noteRows.reduce((h,s)=>h+wrap(s,I,9).length*13+5,0);ensure(noteHeight,'Notas de interpretación');section('Notas de interpretación');for(const s of noteRows)paragraph(s);
  const pages=doc.getPages();for(let i=0;i<pages.length;i++){page=pages[i];line(M,34,W-M,34);t('USO INTERNO · CENTINELA  |  Corte '+m.today,M,21,8,regular,C.muted);const label='Página '+(i+1)+' de '+pages.length;t(label,W-M-regular.widthOfTextAtSize(label,8),21,8,regular,C.muted)}
  return doc.save()
 };
 // ZIP "store" (no compression), UTF-8, CRC-32. Produces XLSX without a CDN
 // dependency, browser uploads, macros, formula cells or external links.
 function zip(files){
  const enc=new TextEncoder(),table=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
  const crc=b=>{let c=0xffffffff;for(const n of b)c=table[(c^n)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const parts=[],central=[];let offset=0,csize=0;
  for(const [name,body] of Object.entries(files)){
   const n=enc.encode(name),b=body instanceof Uint8Array?body:enc.encode(body),c=crc(b),header=new Uint8Array(30+n.length),l=new DataView(header.buffer);
   l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);l.setUint32(14,c,true);l.setUint32(18,b.length,true);l.setUint32(22,b.length,true);l.setUint16(26,n.length,true);header.set(n,30);
   const h=new Uint8Array(46+n.length),d=new DataView(h.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,c,true);d.setUint32(20,b.length,true);d.setUint32(24,b.length,true);d.setUint16(28,n.length,true);d.setUint32(42,offset,true);h.set(n,46);
   parts.push(header,b);central.push(h);offset+=header.length+b.length;csize+=h.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,csize,true);e.setUint32(16,offset,true);
  const out=new Uint8Array(offset+csize+22);let pos=0;for(const b of [...parts,...central,end]){out.set(b,pos);pos+=b.length}return out;
 }
 globalThis.generateExecutiveWorkbook=function(p){
  if(!p?.model)throw Error('Reporte sin fuentes válidas.');
  const m=p.model,sheets=[
   {name:'Resumen',widths:[36,100],rows:[['Indicador','Valor'],['Reporte',title(p)],['Inicio',p.first],['Fin',p.last],['Corte',m.today],['Alcance',scope(p)],['Semáforo',m.signalTitle],['Interpretación',m.signalDetail],['Información incompleta',m.incomplete?'Sí':'No'],['Formatos registrados',reports(p,'total')],['Formatos finalizados',reports(p,'done')],['Borradores',reports(p,'draft')],['Otros estados',reports(p,'other')],['Programa',program(p)],['Meta asignada',p.mode==='monthly'&&m.programState==='ready'?m.goal:null],['Acreditadas',p.mode==='monthly'&&m.programState==='ready'?m.credit:null],['Cumplimiento (%)',p.mode==='monthly'&&m.programState==='ready'?m.percent:null],['Compromisos abiertos',m.actionState==='ready'?p.commitmentCount:null],['Vencidas',actions(p,'overdue')],['Por verificar (total)',m.actionState==='ready'?m.verifyTotal:null],['Alertas altas y críticas actuales',alerts(p)],['Comparación',compare(p)],['Finalizados periodo anterior',p.comparison?.done??null],['Variación de finalizados',p.comparison?.delta??null],...notes(p).map((n,i)=>['Nota '+(i+1),n])]},
   {name:'Actividades',widths:[40,15,15,15,15],rows:[['Actividad','Meta','Ejecutadas','Acreditadas','Pendientes'],...p.activities.map(a=>[a.label,a.goal,a.executed,a.credit,a.goal==null?null:Math.max(0,a.goal-a.credit)]),...(!p.activities.length?[[p.mode==='weekly'?(m.reportState==='ready'?'Sin formatos finalizados':status(m.reportState)):(m.programState==='ready'?'Sin metas ni ejecución':status(m.programState))]]:[])]},
   {name:'Tendencia diaria',widths:[18,18,18,18],rows:[['Fecha','Registrados','Finalizados','Borradores'],...p.daily.map(d=>[d.date,d.total,d.done,d.draft]),...(!p.daily.length?[[status(m.reportState)]]:[])]},
   {name:'Compromisos',widths:[23,27,65,20,20,18,15,25],rows:[['Folio','Responsable','Descripción','Vencimiento','Estado','Prioridad','Avance (%)','Atención'],...p.commitments.map(a=>[a.folio,a.owner,a.description,a.due,a.status,a.priority,a.progress,a.attention]),...(!p.includeDetails?[['Detalle omitido']]:!p.commitments.length?[[m.actionState==='ready'?'Sin compromisos abiertos':status(m.actionState)]]:[])]},
   {name:'Estados de acciones',widths:[32,18],rows:[['Estado excluyente','Cantidad'],...actionLabels.map(([k,label])=>[label,actions(p,k)]),['Disponibilidad',status(m.actionState)]]}
  ];
  return managementWorkbook(sheets);
 };
 function managementWorkbook(sheets){
  if(!Array.isArray(sheets)||!sheets.length||sheets.length>12||sheets.some(s=>!s.name||s.name.length>31||!s.widths?.length||!s.rows?.length))throw Error('Hojas inválidas.');
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',ct='http://schemas.openxmlformats.org/package/2006/content-types';
  const esc=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').slice(0,32767).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const col=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
  const files={};
  files['[Content_Types].xml']=xml+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
  files['_rels/.rels']=xml+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  files['xl/workbook.xml']=xml+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
  files['xl/_rels/workbook.xml.rels']=xml+'<Relationships xmlns="'+pkg+'">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>';
  files['xl/styles.xml']=xml+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF142938"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  sheets.forEach((s,i)=>{
   const end=col(s.widths.length-1)+s.rows.length;
   files['xl/worksheets/sheet'+(i+1)+'.xml']=xml+'<worksheet xmlns="'+ns+'"><dimension ref="A1:'+end+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>'+s.widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+s.rows.map((row,r)=>{
    const ht=r?Math.min(150,Math.max(20,...row.map((v,c)=>Math.ceil(String(v??'').length/(s.widths[c]||30))*15+7))):29;
    return '<row r="'+(r+1)+'" ht="'+ht+'" customHeight="1">'+row.map((v,c)=>{const ref=col(c)+(r+1),style=r?'2':'1';return v==null?'<c r="'+ref+'" s="'+style+'"/>':typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'" s="'+style+'"><v>'+v+'</v></c>':'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>'}).join('')+'</row>'
   }).join('')+'</sheetData><autoFilter ref="A1:'+end+'"/></worksheet>'
  });return zip(files)
 }
 globalThis.generateManagementWorkbook=managementWorkbook;

 // v28: one slide model powers an in-page presentation and an editable .pptx.
 const slideColors={navy:'142938',dark:'0D202C',gold:'B99A58',white:'FFFFFF',ink:'203643',muted:'5E737E',light:'F0F4F5',line:'D5DFE3',green:'217D61',red:'AD3834',amber:'C18432',gray:'8899A2'};
 function imageDimensions(data){
  try{
   if(!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)||data.length>1800000)return null;
   const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
   if(data.startsWith('data:image/png')&&bytes.length>24&&view.getUint32(0)===0x89504e47)return {width:view.getUint32(16),height:view.getUint32(20),bytes,ext:'png'};
   if(bytes[0]!==255||bytes[1]!==216)return null;
   let i=2;while(i+9<bytes.length){if(bytes[i++]!==255)continue;let tag=bytes[i++];while(tag===255&&i<bytes.length)tag=bytes[i++];if(tag===216||tag===217||tag===1)continue;const len=view.getUint16(i);if(len<2||i+len>bytes.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(tag))return {width:view.getUint16(i+5),height:view.getUint16(i+3),bytes,ext:'jpeg'};i+=len}
  }catch{}return null
 }
 const cut=(value,len)=>{const s=String(value??'').replace(/\s+/g,' ').trim();return s.length<=len?s:s.slice(0,len-1)+'…'};
 function slideTextLines(value,w,size,maxLines=1){
  const limit=Math.max(4,Math.floor(w/(size*.57))),lines=[];
  let line='';for(const word of String(value??'').replace(/\s+/g,' ').trim().split(' ')){if(!word)continue;let v=word;if(v.length>limit){if(line){lines.push(line);line=''}while(v.length>limit){lines.push(v.slice(0,limit));v=v.slice(limit)}}if(line&&line.length+1+v.length>limit){lines.push(line);line=v}else line+=(line?' ':'')+v}if(line||!lines.length)lines.push(line);
  if(lines.length>maxLines){const out=lines.slice(0,maxLines);out[maxLines-1]=cut(out[maxLines-1],Math.max(2,limit-1))+'…';return out}return lines;
 }
 globalThis.SMExecutiveSlides=function(p,groups=[],evidence=[]){
  if(!p?.model)return [];const m=p.model,C=slideColors,slides=[];
  const rect=(s,x,y,w,h,fill)=>s.shapes.push({kind:'rect',x,y,w,h,fill});
  const text=(s,value,x,y,w,h,size=26,color=C.ink,bold=false,maxLines=1)=>s.shapes.push({kind:'text',lines:slideTextLines(value,w,size,maxLines),x,y,w,h,size,color,bold});
  const base=(heading,sub='')=>{const s={title:heading,shapes:[]};slides.push(s);rect(s,0,0,1280,720,C.white);rect(s,0,0,1280,76,C.navy);rect(s,0,76,1280,4,C.gold);text(s,'CENTINELA  /  SIERRA MADRE',48,24,850,34,22,C.white,true);text(s,'SEGURIDAD INDUSTRIAL',950,28,280,24,14,C.white,true);text(s,heading,48,103,1184,57,39,C.ink,true);if(sub)text(s,sub,48,166,1184,45,19,C.muted,false,2);rect(s,48,670,1184,2,C.line);text(s,'USO INTERNO  |  '+p.first+' a '+p.last+'  |  Corte '+m.today,48,683,1080,24,15,C.muted);text(s,String(slides.length).padStart(2,'0'),1180,683,52,22,16,C.muted,true);return s};
  let s={title:'Reporte de seguridad industrial',shapes:[]};slides.push(s);rect(s,0,0,1280,720,C.navy);rect(s,0,0,22,720,C.gold);rect(s,70,540,1140,3,C.gold);text(s,'SIERRA MADRE  /  CENTINELA',72,65,1100,50,30,C.white,true);text(s,'Informe de seguridad industrial',72,180,1100,140,62,C.white,true,2);text(s,p.mode==='weekly'?'REPORTE SEMANAL':'REPORTE MENSUAL',75,345,1100,42,27,C.gold,true);text(s,p.first+' a '+p.last,75,404,1100,55,32,C.white);text(s,scope(p),75,470,1090,65,20,C.white,false,2);text(s,'Corte de consulta: '+m.today+'  |  Uso interno',75,580,1080,35,20,C.white);
  s=base('Resumen ejecutivo','Indicadores del periodo y alcance autorizado');
  const metrics=[['FORMATOS FINALIZADOS',fmt(reports(p,'done')),m.reportState==='ready'?m.reportCounts.total+' registrados, '+m.reportCounts.draft+' borradores':status(m.reportState)],['PROGRAMA',program(p),m.programState==='ready'?m.credit+' de '+m.goal+' acreditadas':status(m.programState)],['COMPROMISOS ABIERTOS',m.actionState==='ready'?String(p.commitmentCount):'No disponible',m.actionState==='ready'?m.actionCounts.overdue+' vencidos, '+m.verifyTotal+' por verificar':status(m.actionState)],['ALERTAS PRIORITARIAS',fmt(alerts(p)),status(m.opsState)+' · alertas actuales']];
  metrics.forEach(([label,val,detail],i)=>{const x=48+(i%2)*600,y=228+Math.floor(i/2)*156;rect(s,x,y,584,140,C.light);rect(s,x,y,6,140,i===2&&m.actionCounts.overdue?C.red:C.gold);text(s,label,x+20,y+15,544,23,17,C.muted,true);text(s,val,x+20,y+45,544,62,val.length>21?27:36,C.ink,true,2);text(s,detail,x+20,y+116,544,22,15,C.muted)});
  rect(s,48,547,1184,96,C.light);text(s,m.signalTitle,65,555,1148,32,25,C[m.signal]||C.gray,true);text(s,m.signalDetail+(m.incomplete?' Fuentes incompletas.':''),65,594,1148,45,19,C.muted,false,2);
  s=base('Actividad del periodo','Formatos registrados y finalizados por día');
  if(p.daily.length){const max=Math.max(1,...p.daily.map(d=>d.total)),left=95,top=245,h=290,step=1110/p.daily.length;rect(s,left,top,1110,1,C.line);rect(s,left,top+h,1110,2,C.line);text(s,max,48,top-10,44,30,18,C.muted);text(s,'0',62,top+h-10,30,25,18,C.muted);
   p.daily.forEach((d,i)=>{const x=left+i*step+step*.15,w=step*.7,th=d.total/max*h,dh=d.done/max*h;if(th)rect(s,x,top+h-th,w,th,C.line);if(dh)rect(s,x,top+h-dh,w,dh,C.green);if(p.daily.length<=7||i%5===0||i===p.daily.length-1){text(s,p.mode==='weekly'?d.date.slice(-2)+'/'+d.date.slice(5,7):d.date.slice(-2),x-1,top+h+10,Math.max(step,32),28,p.daily.length<=7?18:14,C.muted)}});
   rect(s,60,583,16,16,C.green);text(s,'Finalizados',84,580,230,22,17,C.ink);rect(s,300,583,16,16,C.line);text(s,'Otros estados',324,580,240,22,17,C.ink);text(s,compare(p),60,624,1155,32,17,C.muted,false,1);
  }else text(s,'Tendencia no disponible: '+status(m.reportState),48,280,1184,80,30,C.muted,true,2);
  const activityRows=p.activities||[];
  for(let i=0;i<Math.max(1,activityRows.length);i+=7){s=base(p.mode==='weekly'?'Actividades finalizadas':'Programa y avance por actividad',p.mode==='weekly'?'Sin meta semanal asignada; se muestran formatos finalizados':'Meta, ejecución, acreditación y pendientes');const subset=activityRows.slice(i,i+7);
   if(!subset.length){text(s,p.mode==='weekly'?(m.reportState==='ready'?'Sin formatos finalizados':status(m.reportState)):(m.programState==='ready'?'Sin metas ni ejecución asociadas':status(m.programState)),48,275,1184,90,30,C.muted,true,2);continue}
   const cols=[['Actividad',48,540],['Meta',610,134],['Ejecutadas',760,140],['Acreditadas',918,145],['Pendientes',1090,142]];rect(s,48,228,1184,45,C.navy);for(const [label,x,w] of cols)text(s,label,x+8,241,w-16,25,17,C.white,true);
   subset.forEach((a,j)=>{const y=280+j*49;rect(s,48,y,1184,44,j%2?C.white:C.light);text(s,a.label,56,y+9,530,30,19,C.ink,true,1);[a.goal,a.executed,a.credit,a.goal==null?null:Math.max(0,a.goal-a.credit)].forEach((v,k)=>text(s,v==null?'—':v,cols[k+1][1]+8,y+8,cols[k+1][2]-16,28,20,C.ink,true))});
  }
  s=base('Estado de los compromisos','Categorías excluyentes, según el corte actual de consulta');
  if(m.actionState==='ready'){
   const max=Math.max(1,...actionLabels.map(([k])=>m.actionCounts[k]));actionLabels.forEach(([k,label],i)=>{const y=233+i*66,n=m.actionCounts[k];text(s,label,55,y,292,36,24,C.ink,true);rect(s,350,y+5,800,27,C.light);if(n)rect(s,350,y+5,n/max*800,27,k==='overdue'?C.red:k==='soon'?C.amber:k==='closed'?C.green:C.gray);text(s,n,1165,y,65,36,24,C.ink,true)});
  }else text(s,status(m.actionState),48,290,1180,60,30,C.muted,true);
  if(Array.isArray(groups)&&groups.length){const rows=groups.slice(0,8);s=base('Resultados por departamento','Ordenados por vencimientos y prioridad crítica; alcance autorizado');
   const labels=[['Departamento',48,475],['Finalizados',540,150],['Crédito / meta',708,195],['Abiertas',910,130],['Vencidas',1055,160]];rect(s,48,225,1184,44,C.navy);labels.forEach(([label,x,w])=>text(s,label,x+8,238,w-16,25,16,C.white,true));
   rows.forEach((r,i)=>{const y=276+i*43;rect(s,48,y,1184,40,i%2?C.white:C.light);text(s,r.label,56,y+9,460,25,19,C.ink,true);[m.reportState==='ready'?r.done:'—',m.programState==='ready'?(r.goal?r.credit+'/'+r.goal:'Sin meta'):'—',m.actionState==='ready'?r.open:'—',m.actionState==='ready'?r.overdue:'—'].forEach((v,j)=>text(s,v,labels[j+1][1]+8,y+9,labels[j+1][2]-16,25,18,j===3&&r.overdue?C.red:C.ink,true))});text(s,'Mostrando '+rows.length+' de '+groups.length+' departamentos; consulta el centro de mando para el detalle.',55,633,1170,24,16,C.muted);
  }
  if(p.includeDetails&&p.commitments?.length){const items=p.commitments.slice(0,10);for(let i=0;i<items.length;i+=5){s=base('Compromisos prioritarios','Mostrando '+items.length+' de '+p.commitmentCount+' compromisos abiertos; detalle completo en PDF o Excel');items.slice(i,i+5).forEach((a,j)=>{const y=224+j*83;rect(s,48,y,1184,73,C.light);rect(s,48,y,5,73,a.rank===0?C.red:a.rank===1?C.amber:C.gray);text(s,a.folio+'  |  '+a.owner,64,y+8,785,25,19,C.ink,true,1);text(s,a.description,64,y+35,785,34,16,C.muted,false,2);text(s,a.due+'  |  '+a.attention,870,y+10,344,25,18,a.rank===0?C.red:C.ink,true,1);text(s,a.status+'  |  '+(a.progress==null?'Sin avance':a.progress+'%'),870,y+41,344,25,16,C.muted, false,1)})}}
  const images=(Array.isArray(evidence)?evidence:[]).slice(0,6).flatMap(e=>{const dim=imageDimensions(e.data);return dim&&dim.width>0&&dim.height>0?[{...e,dim}]:[]});
  for(let i=0;i<images.length;i+=2){s=base('Evidencias del periodo','Fotografías disponibles de formatos finalizados en el alcance autorizado');images.slice(i,i+2).forEach((e,j)=>{const x=48+j*600,boxW=584,boxH=330,y=225;rect(s,x,y,boxW,boxH,C.light);const ratio=Math.min(boxW/e.dim.width,boxH/e.dim.height),w=e.dim.width*ratio,h=e.dim.height*ratio;s.shapes.push({kind:'image',x:x+(boxW-w)/2,y:y+(boxH-h)/2,w,h,data:e.data,ext:e.dim.ext,bytes:e.dim.bytes});text(s,e.folio+' | '+e.date,x,y+boxH+12,boxW,26,18,C.ink,true);text(s,e.caption,x,y+boxH+43,boxW,56,17,C.muted,false,3)})}
  s=base('Criterios de interpretación','Fuentes y límites de las cifras presentadas');
  notes(p).forEach((n,i)=>{const y=226+i*68;rect(s,49,y+3,8,39,C.gold);text(s,n,73,y,1150,60,22,C.ink,false,2)});
  return slides
 };
 // Native PowerPoint DrawingML shapes and pictures; no macros or external links.
 globalThis.generateExecutivePresentation=function(slides){
  if(!Array.isArray(slides)||!slides.length)throw Error('No hay diapositivas para exportar.');
  const nsP='http://schemas.openxmlformats.org/presentationml/2006/main',nsA='http://schemas.openxmlformats.org/drawingml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',ct='http://schemas.openxmlformats.org/package/2006/content-types',xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',EMU=9525;
  const x=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));
  const N=v=>Math.round(Number(v)*EMU),color=v=>/^[0-9A-F]{6}$/i.test(v)?v:'203643';
  const tr=s=>'<a:xfrm><a:off x="'+N(s.x)+'" y="'+N(s.y)+'"/><a:ext cx="'+N(s.w)+'" cy="'+N(s.h)+'"/></a:xfrm>';
  const fill=v=>'<a:solidFill><a:srgbClr val="'+color(v)+'"/></a:solidFill>';
  const group='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const ns=' xmlns:a="'+nsA+'" xmlns:r="'+rel+'" xmlns:p="'+nsP+'"';
  const files={},relations=entries=>xml+'<Relationships xmlns="'+pkg+'">'+entries.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
  files['_rels/.rels']=relations([['rId1','officeDocument','ppt/presentation.xml']]);
  files['ppt/presentation.xml']=xml+'<p:presentation'+ns+'><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+slides.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+2)+'"/>').join('')+'</p:sldIdLst><p:sldSz cx="'+N(1280)+'" cy="'+N(720)+'" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>';
  files['ppt/_rels/presentation.xml.rels']=relations([['rId1','slideMaster','slideMasters/slideMaster1.xml'],...slides.map((_,i)=>['rId'+(i+2),'slide','slides/slide'+(i+1)+'.xml'])]);
  const map='<p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/>';
  files['ppt/slideMasters/slideMaster1.xml']=xml+'<p:sldMaster'+ns+'><p:cSld name="Centinela"><p:spTree>'+group+'</p:spTree></p:cSld>'+map+'<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>';
  files['ppt/slideMasters/_rels/slideMaster1.xml.rels']=relations([['rId1','slideLayout','../slideLayouts/slideLayout1.xml'],['rId2','theme','../theme/theme1.xml']]);
  files['ppt/slideLayouts/slideLayout1.xml']=xml+'<p:sldLayout'+ns+' type="blank" preserve="1"><p:cSld name="En blanco"><p:spTree>'+group+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';
  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels']=relations([['rId1','slideMaster','../slideMasters/slideMaster1.xml']]);
  const themePairs=[['dk1','203643'],['lt1','FFFFFF'],['dk2','142938'],['lt2','F0F4F5'],['accent1','217D61'],['accent2','B99A58'],['accent3','AD3834'],['accent4','C18432'],['accent5','8899A2'],['accent6','5E737E'],['hlink','217D61'],['folHlink','5E737E']];
  const font='<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
  const solids=Array.from({length:3},()=>'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>').join('');
  files['ppt/theme/theme1.xml']=xml+'<a:theme xmlns:a="'+nsA+'" name="Centinela"><a:themeElements><a:clrScheme name="Centinela">'+themePairs.map(([k,v])=>'<a:'+k+'><a:srgbClr val="'+v+'"/></a:'+k+'>').join('')+'</a:clrScheme><a:fontScheme name="Arial"><a:majorFont>'+font+'</a:majorFont><a:minorFont>'+font+'</a:minorFont></a:fontScheme><a:fmtScheme name="Centinela"><a:fillStyleLst>'+solids+'</a:fillStyleLst><a:lnStyleLst>'+[6350,12700,19050].map(w=>'<a:ln w="'+w+'"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>').join('')+'</a:lnStyleLst><a:effectStyleLst>'+Array.from({length:3},()=>'<a:effectStyle><a:effectLst/></a:effectStyle>').join('')+'</a:effectStyleLst><a:bgFillStyleLst>'+solids+'</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>';
  let media=0;
  slides.forEach((s,i)=>{const entries=[['rId1','slideLayout','../slideLayouts/slideLayout1.xml']];const shapes=s.shapes.map((a,j)=>{const id=j+2;
   if(a.kind==='image'){const ext=a.ext==='png'?'png':'jpeg',name='image'+(++media)+'.'+ext;files['ppt/media/'+name]=a.bytes instanceof Uint8Array?a.bytes:imageDimensions(a.data).bytes;const rid='rId'+(entries.length+1);entries.push([rid,'image','../media/'+name]);return '<p:pic><p:nvPicPr><p:cNvPr id="'+id+'" name="Evidencia '+id+'"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'+tr(a)+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>'}
   const isText=a.kind==='text',props='<p:nvSpPr><p:cNvPr id="'+id+'" name="'+(isText?'Texto ':'Elemento ')+id+'"/><p:cNvSpPr'+(isText?' txBox="1"':'')+'/><p:nvPr/></p:nvSpPr><p:spPr>'+tr(a)+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'+(isText?'<a:noFill/>':fill(a.fill))+'<a:ln><a:noFill/></a:ln></p:spPr>';
   let body='';if(isText){const sz=Math.round(a.size*75);body='<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"/><a:lstStyle/>'+a.lines.map(l=>'<a:p><a:pPr><a:lnSpc><a:spcPct val="100000"/></a:lnSpc><a:spcAft><a:spcPts val="0"/></a:spcAft></a:pPr><a:r><a:rPr lang="es-MX" sz="'+sz+'" b="'+(a.bold?'1':'0')+'">'+fill(a.color)+'<a:latin typeface="Arial"/></a:rPr><a:t>'+x(l)+'</a:t></a:r><a:endParaRPr lang="es-MX" sz="'+sz+'"/></a:p>').join('')+'</p:txBody>'}
   return '<p:sp>'+props+body+'</p:sp>'
  }).join('');
   files['ppt/slides/slide'+(i+1)+'.xml']=xml+'<p:sld'+ns+'><p:cSld name="'+x(s.title)+'"><p:spTree>'+group+shapes+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
   files['ppt/slides/_rels/slide'+(i+1)+'.xml.rels']=relations(entries);
  });
  const override=(part,type)=>'<Override PartName="/'+part+'" ContentType="application/vnd.openxmlformats-officedocument.'+type+'+xml"/>';
  files['[Content_Types].xml']=xml+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>'+override('ppt/presentation.xml','presentationml.presentation.main')+override('ppt/slideMasters/slideMaster1.xml','presentationml.slideMaster')+override('ppt/slideLayouts/slideLayout1.xml','presentationml.slideLayout')+override('ppt/theme/theme1.xml','theme')+slides.map((_,i)=>override('ppt/slides/slide'+(i+1)+'.xml','presentationml.slide')).join('')+'</Types>';
  return zip(files)
 };
 // v27: printable handover from the immutable notice, not an unsubmitted draft.
 globalThis.generateShiftHandoverPDF=async function(n,options={}){
  if(!n||n.type!=='Entrega de turno')throw Error('Entrega no disponible.');
  const {PDFDocument,StandardFonts,rgb}=PDFLib,doc=await PDFDocument.create(),f=await doc.embedFont(StandardFonts.Helvetica),b=await doc.embedFont(StandardFonts.HelveticaBold),W=612,H=792,M=36,I=W-2*M;
  const navy=rgb(.08,.16,.22),gold=rgb(.72,.55,.25),ink=rgb(.12,.19,.23),muted=rgb(.32,.39,.43),white=rgb(1,1,1),line=rgb(.83,.87,.89);
  let page,y,logo;try{logo=await doc.embedPng(options.logoBytes||await(await fetch('/assets/sierra-madre.png',{cache:'force-cache'})).arrayBuffer())}catch{}
  const clean=v=>String(v??'').normalize('NFC').replace(/[\u2010-\u2015]/g,'-').replace(/\u2026/g,'...').replace(/[^\x20-\x7e\xa0-\xff\n]/g,' ');
  const write=(v,x,yy,size=10,font=f,color=ink)=>page.drawText(clean(v),{x,y:yy,size,font,color});
  function wrap(value,w,size=10){const lines=[];for(const p of clean(value).split('\n')){let cur='';for(let word of p.split(/\s+/)){if(!word)continue;if(cur&&f.widthOfTextAtSize(cur+' '+word,size)>w){lines.push(cur);cur=''}if(cur){cur+=' '+word;continue}for(const c of word){if(f.widthOfTextAtSize(cur+c,size)>w){lines.push(cur);cur=''}cur+=c}}lines.push(cur)}return lines}
  function newPage(){page=doc.addPage([W,H]);page.drawRectangle({x:0,y:H-66,width:W,height:66,color:navy});page.drawRectangle({x:0,y:H-68,width:W,height:2,color:gold});write('CENTINELA / SIERRA MADRE',M,H-27,14,b,white);write('SEGURIDAD INDUSTRIAL · CONTINUIDAD OPERATIVA',M,H-43,8,f,white);if(logo){page.drawRectangle({x:W-M-105,y:H-55,width:105,height:44,color:white});const r=Math.min(95/logo.width,34/logo.height);page.drawImage(logo,{x:W-M-52.5-logo.width*r/2,y:H-33-logo.height*r/2,width:logo.width*r,height:logo.height*r})}write('Entrega y recepción de turno',M,H-103,21,b,navy);y=H-128}
  function para(v){for(const l of wrap(v,I,10)){if(y<52)newPage();write(l,M,y,10);y-=14}y-=6}
  doc.setTitle('Centinela | Entrega de turno');doc.setAuthor('Sierra Madre | Seguridad Industrial');newPage();
  para('De: '+(n.fromName||'No informado'));para('Para: '+(n.toName||'No informado'));para('Envío: '+String(n.created||'').slice(0,19).replace('T',' ')+' UTC');para('Folio: '+String(n.id||'Sin folio'));para('Prioridad: '+(n.severity==='urgent'?'Urgente':'Normal'));para(n.read?'Recepción confirmada por el destinatario (lectura).':'Recepción pendiente de confirmación.');
  if(y<80)newPage();page.drawLine({start:{x:M,y},end:{x:W-M,y},color:line,thickness:1});y-=15;
  para(n.text);para('La confirmación de lectura no constituye autorización para ejecutar trabajos de riesgo.');
  const pages=doc.getPages();pages.forEach((p,i)=>{page=p;page.drawLine({start:{x:M,y:34},end:{x:W-M,y:34},color:line,thickness:.7});write('USO INTERNO · ENTREGA DE TURNO',M,22,8,f,muted);const label='Página '+(i+1)+' de '+pages.length;write(label,W-M-f.widthOfTextAtSize(label,8),22,8,f,muted)});
  return doc.save()
 };
})();
