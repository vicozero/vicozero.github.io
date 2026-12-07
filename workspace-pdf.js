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
   const n=enc.encode(name),b=enc.encode(body),c=crc(b),header=new Uint8Array(30+n.length),l=new DataView(header.buffer);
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
 };
})();
