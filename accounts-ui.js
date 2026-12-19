(()=>{
  const by=id=>document.getElementById(id),E=esc,me=AUTH.user,isAdmin=me.role==='admin' || (!globalThis.SM_CLOUD&&!!(me.permissions&&me.permissions.users));
  let users=ACCOUNT_USERS||[],notices=[],tab='received',editing=null,reference=null,pending=false,assignables=[],noticeImages=[];

  const SUITE_PERMS={nom_manage:'Normativa: administrar versiones',nom_validate:'Normativa: validar requisitos y evidencias',nom_assess:'Cumplimiento: evaluar requisitos',training_manage:'Pláticas: editar materiales',training_approve:'Pláticas: aprobar materiales',training_schedule:'Pláticas: programar actividades',training_attendance:'Pláticas: registrar asistencia',departments:'Departamentos: administrar catálogo',ops_critical:'Operación crítica: operar registros'};
  const PERM_KEYS=['dashboard','reports','edit_reports','program','edit_program','actions','edit_actions','progress','team','manage_team','notices','send_notices','users','view_all','assign',...Object.keys(SUITE_PERMS)];
  const grid=by('permissionGrid');
  for(const [key,label]of Object.entries(SUITE_PERMS)){if(by('userForm').elements['perm_'+key])continue;const item=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.name='perm_'+key;item.append(input,document.createTextNode(' '+label));grid?.append(item);}
  const roleSelect=by('userForm').elements.role;
  if(!roleSelect.querySelector('option[value="supervisor"]'))roleSelect.add(new Option('Supervisor','supervisor'));
  const DEFAULT_PERMS={
    admin:{dashboard:true,reports:true,edit_reports:true,program:true,edit_program:true,actions:true,edit_actions:true,progress:true,team:true,manage_team:true,notices:true,send_notices:true,users:true,view_all:true,assign:true,departments:true},
    operator:{dashboard:true,reports:true,edit_reports:true,program:true,edit_program:false,actions:true,edit_actions:true,progress:true,team:false,manage_team:false,notices:true,send_notices:true,users:false,view_all:false,assign:false,departments:false},
    supervisor:{dashboard:true,reports:true,edit_reports:true,program:true,edit_program:false,actions:true,edit_actions:true,progress:true,team:true,manage_team:false,notices:true,send_notices:true,users:false,view_all:false,assign:false,departments:false},
    member:{dashboard:true,reports:true,edit_reports:true,program:true,edit_program:false,actions:true,edit_actions:true,progress:true,team:false,manage_team:false,notices:true,send_notices:false,users:false,view_all:false,assign:false,departments:false}
  };
  function permsFor(role,custom){ const base={...(DEFAULT_PERMS[role]||DEFAULT_PERMS.member)};for(const key of Object.keys(SUITE_PERMS))base[key]=role==='admin'; if(custom&&typeof custom==='object'){ for(const k of PERM_KEYS){ if(k in custom) base[k]=!!custom[k]; } } return base; }
  function myPerms(){const p=permsFor(me.role,me.permissions||AUTH.user.permissions);if(globalThis.SM_CLOUD&&me.role!=='admin')for(const key of ['users','assign','edit_program','manage_team','departments'])p[key]=false;return p;}

  by('profileName').textContent=me.name;by('profileRole').textContent=(me.role==='admin'?'ADMINISTRADOR DE SEGURIDAD':me.role==='operator'?'OPERADOR':me.role==='supervisor'?'SUPERVISOR':'USUARIO OPERATIVO');by('profileInitials').textContent=(me.name||'SM').split(' ').slice(0,2).map(s=>s[0]).join('').toUpperCase();

  function applyUIPermissions(){
    const p=myPerms();
    // nav items
    const navMap={dashboard:'dashboard',reports:'reports',program:'program',actions:'actions',progress:'progress',team:'team',notices:'notices',users:'users',departments:'departments'};
    document.querySelectorAll('nav [data-view]').forEach(btn=>{ const v=btn.dataset.view; const k=navMap[v]; if(!k) return; btn.hidden = !p[k]; });
    // sections and admin-only elements based on granular perms
    if(!p.users){ document.querySelectorAll('[data-view="users"]').forEach(el=>el.hidden=true); }
    if(!p.team){ document.querySelectorAll('[data-view="team"]').forEach(el=>el.hidden=true); }
    if(!p.view_all){ by('supervisorFilter').value=''; by('supervisorFilter').disabled=true; by('supervisorFilter').placeholder='Mis registros'; const sb=by('scopeBar')||document.querySelector('.scope-bar'); if(sb) sb.hidden=true; }
    if(!p.assign){ const ar=by('assignRecords'); if(ar) ar.hidden=true; }
    // editing controls hints (soft enforcement in UI)
    if(!p.edit_reports){ const nb=by('newReport'); if(nb) nb.hidden=true; const hn=by('heroNew'); if(hn) hn.hidden=true; }
    if(!p.edit_actions){ const aa=by('addAction'); if(aa) aa.hidden=true; }
    if(!p.edit_program){ const ap=by('addPerson'); if(ap) ap.hidden=true; }
    if(!p.manage_team){ const ap=by('addPerson'); if(ap) ap.hidden=true; }
    if(!p.send_notices){ const cn=by('composeNotice'); if(cn) cn.hidden=true; }
    // if current view hidden, go to first allowed
    const allowed=Object.entries(navMap).filter(([v,k])=>p[k]).map(([v])=>v);
    const activeBtn=document.querySelector('nav button.active');
    if(activeBtn && activeBtn.hidden && allowed.length){ const first=document.querySelector(`nav [data-view="${allowed[0]}"]`); if(first) first.click(); }
  }

  async function api(path,body,method){const m=method||(body?'POST':'GET');const r=await fetch('/api/'+path,{method:m,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store'});let data;try{data=await r.json()}catch{throw Error('No se pudo conectar con el panel.')}if(!r.ok)throw Error(data.error||'No se pudo completar la operación.');return data}
  function scopeOptions(){const selected=by('userScope').value;by('userScope').innerHTML='<option value="">Todos los usuarios · Vista general</option>'+users.map(u=>`<option value="${E(u.id)}">${E(u.name)}${u.active?'':' · Inactivo'}</option>`).join('');by('userScope').value=selected;}
  function applyScope(id){globalThis.SM_SCOPE_ACCOUNT=id;by('userScope').value=id;by('supervisorFilter').value='';render();}
  by('userScope').onchange=()=>applyScope(by('userScope').value);
  by('noticeBell').onclick=()=>{navigate('notices');loadNotices()};
  function userCanReadRole(user){if(user.isOwner)return'Encargado principal';if(user.role==='admin')return'Administrador';if(user.role==='operator')return'Operador';if(user.role==='member')return'Usuario operativo';if(user.role==='supervisor')return'Supervisor';return user.name||'Sin rol'}

  function userTable(){if(!myPerms().users && me.role!=='admin')return;by('usersTable').innerHTML=`<table class="work-table"><thead><tr><th>USUARIO</th><th>CORREO DE ACCESO</th><th>UNIDAD</th><th>PERMISOS</th><th>ESTADO</th><th></th></tr></thead><tbody>${users.map(u=>{const up=permsFor(u.role,u.permissions); const custom = u.permissions ? 'Personalizados' : 'Por rol'; const deptInfo = Array.isArray(u.allowedUnitIds) && u.allowedUnitIds.length ? ' · Departamentos: '+u.allowedUnitIds.join(', ') : ''; const unitInfo = (u.restrictUnits && Array.isArray(u.allowedUnits) && u.allowedUnits.length ? ' · Unidades: '+u.allowedUnits.join(', ') : '')+deptInfo; return `<tr><td class="row-main"><strong>${E(u.name)}</strong><small>${u.isOwner?'Cuenta propietaria':'Cuenta independiente'} · ${custom}${E(unitInfo)}</small></td><td>${E(u.email)}</td><td>${E(u.unit||'—')}</td><td>${userCanReadRole(u)}</td><td><span class="user-status ${u.active?'':'inactive'}">${u.active?'Activo':'Inactivo'}</span></td><td><button class="row-edit" data-scope-user="${E(u.id)}">Ver avances</button> ${u.isOwner?'':`<button class="row-edit" data-edit-user="${E(u.id)}">Editar</button> <button class="row-edit" data-delete-user="${E(u.id)}" style="color:#b94a48">Eliminar</button>`}</td></tr>`}).join('')}</tbody></table>`;scopeOptions()}

  async function refreshUsers(){if(!myPerms().users && me.role!=='admin')return;try{users=await api('users');globalThis.ACCOUNT_USERS=users;}catch(e){} try{globalThis.ACCOUNT_DIRECTORY=await api('directory');}catch(e){} userTable()}
  function setPermFields(perms){ for(const k of PERM_KEYS){ const el=by('userForm').elements['perm_'+k]; if(el){el.checked=!!perms[k];if(globalThis.SM_CLOUD&&['users','assign','edit_program','manage_team','departments'].includes(k)){el.disabled=by('userForm').elements.role.value!=='admin';el.closest('label').title='Esta función corresponde a cuentas administradoras.';}} } }
  function readPermFields(){ const p={...(editing?.permissions||{})}; for(const k of PERM_KEYS){ const el=by('userForm').elements['perm_'+k]; if(el&&!el.disabled)p[k]=!!el.checked; } return p; }
  function applyRoleDefaults(role){ setPermFields(permsFor(role,null)); }
  function openUser(id){editing=id?structuredClone(users.find(u=>u.id===id)):{revision:0,role:'member',active:true,unit:'',allowedUnits:[],allowedUnitIds:[],departmentId:'',restrictUnits:false};if(!editing||(editing.isOwner && me.id!==editing.id && !isAdmin))return;const f=by('userForm');f.reset();const adminOption=f.elements.role.querySelector('option[value="admin"]');const canAssignAdmin=!globalThis.SM_CLOUD||!!me.isPrincipal;if(adminOption)adminOption.disabled=!canAssignAdmin;f.elements.name.value=editing.name||'';f.elements.email.value=editing.email||'';f.elements.unit.value=editing.unit||'';f.elements.role.value=editing.role||'member';f.elements.active.value=String(editing.active!==false);if(f.elements.password) f.elements.password.value='';if(f.elements.allowedUnits) f.elements.allowedUnits.value=Array.isArray(editing.allowedUnits)?editing.allowedUnits.join(', '):(editing.allowedUnits||'');if(f.elements.allowedUnitIds) f.elements.allowedUnitIds.value=Array.isArray(editing.allowedUnitIds)?editing.allowedUnitIds.join(', '):'';if(f.elements.restrictUnits) f.elements.restrictUnits.checked=!!editing.restrictUnits;setPermFields(permsFor(editing.role||'member', editing.permissions));f.elements.email.readOnly=!!id;by('userEditorTitle').textContent=id?'Editar acceso y permisos':'Registrar usuario';globalThis.SMStaff?.formLink(f,editing,!id);by('userEditor').showModal()}
  by('addUser').onclick=()=>openUser();
  by('userForm').elements.role.addEventListener('change',e=>{ if(!editing || !editing.id) applyRoleDefaults(e.target.value); else if(window.confirm('¿Aplicar permisos predeterminados del rol seleccionado? (puedes personalizarlos después)')) applyRoleDefaults(e.target.value); else setPermFields(readPermFields()); });
  by('userForm').onsubmit=async e=>{e.preventDefault();if(pending)return;const f=e.target;const allowedUnitsRaw=(f.elements.allowedUnits?f.elements.allowedUnits.value:'').split(',').map(s=>s.trim()).filter(Boolean);const allowedUnitIdsRaw=(f.elements.allowedUnitIds?f.elements.allowedUnitIds.value:'').split(',').map(s=>s.trim()).filter(Boolean).map(x=>globalThis.SAFETY?.departmentId?.(x)||x);const body={...(editing.id?{id:editing.id}:{}),revision:editing.revision||0,name:f.elements.name.value.trim(),email:f.elements.email.value.trim(),unit:f.elements.unit.value.trim(),role:f.elements.role.value,active:f.elements.active.value==='true',password:f.elements.password?f.elements.password.value:'',permissions:readPermFields(),allowedUnits:allowedUnitsRaw,allowedUnitIds:[...new Set(allowedUnitIdsRaw)],staffId:editing.staffId||'',departmentId:editing.departmentId||'',restrictUnits:!!(f.elements.restrictUnits&&f.elements.restrictUnits.checked)};if(!editing.id && !body.password){toast('Asigna una contraseña para el nuevo usuario.');return}if(body.role==='admin'&&editing.role!=='admin'&&!window.confirm('Esta cuenta tendrá permisos de administrador. ¿Continuar?'))return;pending=true;by('saveUser').disabled=true;try{await api('users',body);await refreshUsers();by('userEditor').close();toast(body.active?'Usuario y permisos guardados correctamente.':'Cuenta desactivada.'); const isSelf = (editing && editing.id===me.id) || (body.email||'').toLowerCase()===(me.email||'').toLowerCase(); if(isSelf){ toast('Tus permisos pueden haber cambiado. Recargando…'); setTimeout(()=>location.reload(),800); }}catch(err){toast(err.message)}finally{pending=false;by('saveUser').disabled=false}};

  function recipients(selected){return (isAdmin?'<option value="all">Todo el equipo activo</option>':'')+ACCOUNT_DIRECTORY.map(u=>`<option value="${E(u.id)}" ${u.id===selected?'selected':''}>${E(u.name)}${u.id===me.id?' · Yo':''}</option>`).join('')}

  async function readNoticeFiles(files){
    const list=[...files||[]].filter(f=>f && /^image\//.test(f.type));
    const out=[];
    for(const file of list){
      const dataUrl=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej();r.readAsDataURL(file);}).catch(()=>null);
      if(!dataUrl) continue;
      const optimized=await new Promise(res=>{
        const img=new Image();
        img.onload=()=>{
          try{
            const maxBytes=850000;
            let max=1600,quality=0.92,type=/png/i.test(file.type)?'image/png':'image/jpeg';
            const draw=()=>{
              let w=img.width,h=img.height;
              if(w>max||h>max){const s=max/Math.max(w,h);w=Math.round(w*s);h=Math.round(h*s);}
              const cv=document.createElement('canvas');cv.width=w;cv.height=h;
              cv.getContext('2d').drawImage(img,0,0,w,h);
              return cv.toDataURL(type,type==='image/jpeg'?quality:undefined);
            };
            let result=draw();
            for(let i=0;i<14&&result.length>maxBytes;i++){
              if(max>900)max=Math.round(max*0.85);
              if(quality>0.6)quality=Math.max(0.6,quality-0.06);
              if(type==='image/png'&&(max<=1000||i>=4))type='image/jpeg';
              result=draw();
            }
            res(result);
          }catch{res(dataUrl)}
        };
        img.onerror=()=>res(dataUrl);
        img.src=dataUrl;
      });
      out.push({name:file.name||('imagen-'+(out.length+1)),type:optimized.startsWith('data:image/png')?'image/png':'image/jpeg',dataUrl:optimized});
    }
    return out;
  }

  function renderNoticeImagePreview(){
    const box=by('noticeImagePreview'); if(!box) return;
    box.innerHTML=noticeImages.map((img,i)=>`<div class="notice-image-thumb"><img src="${E(img.dataUrl)}" alt="${E(img.name)}"><button type="button" data-remove-notice-image="${i}" aria-label="Quitar imagen">×</button><span>${E(img.name)}</span></div>`).join('');
  }
  function openImage(dataUrl,name){
    try{
      const w=window.open(''); if(!w) return;
      const safe=(name||'imagen').replace(/[<>"]/g,'');
      w.document.write('<!doctype html><title>'+safe+'</title><meta charset="utf-8"><style>body{margin:0;background:#111;display:grid;place-items:center;min-height:100vh}img{max-width:100vw;max-height:100vh;object-fit:contain}</style><img src="'+dataUrl+'" alt="'+safe+'">');
      w.document.close();
    }catch{ window.open(dataUrl,'_blank'); }
  }

  function compose(options={}){reference=options.reference||null;noticeImages=[];renderNoticeImagePreview();const f=by('noticeForm');f.reset();f.elements.recipient.innerHTML=recipients(options.to);if(!options.to&&f.elements.recipient.querySelector(`option[value="${me.id}"]`))f.elements.recipient.value=ACCOUNT_DIRECTORY.find(u=>u.id!==me.id)?.id||me.id;f.elements.type.value=options.type||'Alerta';if(!isAdmin)f.elements.type.querySelector('option:last-child').disabled=true;f.elements.text.value=options.text||'';if(f.elements.images) f.elements.images.value='';by('noticeReference').textContent=reference?'Vinculado al registro '+reference.label+'. El destinatario debe tener acceso a ese registro.':'Aviso interno. Los usuarios lo verán en su bandeja al abrir la página.';by('noticeEditor').showModal()}
  by('composeNotice').onclick=()=>compose();const _ni=by('noticeImages'); if(_ni) _ni.onchange=async e=>{try{const imgs=await readNoticeFiles(e.target.files); noticeImages=noticeImages.concat(imgs); renderNoticeImagePreview();}catch{toast('No se pudieron cargar algunas imágenes.')} e.target.value='';};by('noticeForm').onsubmit=async e=>{e.preventDefault();if(pending)return;const f=e.target,target=f.elements.recipient.value,toAccountIds=target==='all'?ACCOUNT_DIRECTORY.filter(u=>u.id!==me.id).map(u=>u.id):[target];if(!toAccountIds.length)return toast('Registra al menos un usuario activo antes de enviar al equipo.');pending=true;by('sendNotice').disabled=true;try{const result=await api('notices',{toAccountIds,type:f.elements.type.value,severity:f.elements.severity.value,text:f.elements.text.value.trim(),attachments:noticeImages,...(reference?{referenceId:reference.id,referenceCollection:reference.collection,referenceLabel:reference.label}:{})});by('noticeEditor').close();noticeImages=[];renderNoticeImagePreview();await loadNotices();toast(result.count===1?'Aviso enviado.':'Aviso enviado a '+result.count+' personas.')}catch(err){toast(err.message)}finally{pending=false;by('sendNotice').disabled=false}};
  // v27 · Entrega de guardia sobre los avisos inmutables existentes.
  // No añade una colección ni concede permisos. Solo el destinatario confirma lectura.
  const shiftType='Entrega de turno',shiftSection=by('notices'),shiftTab=document.createElement('button'),shiftNew=document.createElement('button');
  shiftTab.type='button';shiftTab.id='v27ShiftTab';shiftTab.dataset.noticeTab='shifts';shiftTab.textContent='Entregas de turno';shiftSection.querySelector('.notice-tabs').append(shiftTab);
  shiftNew.type='button';shiftNew.id='v27ShiftNew';shiftNew.className='secondary';shiftNew.textContent='＋ Entrega de turno';shiftSection.querySelector('.action-heading').append(shiftNew);
  const shiftDialog=document.createElement('dialog');shiftDialog.id='v27ShiftDialog';shiftDialog.className='v22-dialog v26-wide';shiftDialog.setAttribute('aria-labelledby','v27ShiftTitle');
  shiftDialog.innerHTML='<div class="dialog-top"><div><span class="eyebrow">CONTINUIDAD OPERATIVA</span><h2 id="v27ShiftTitle">Entrega y recepción de turno</h2></div><button type="button" class="close" id="v27ShiftClose" aria-label="Cerrar entrega">×</button></div><form id="v27ShiftForm" class="v27-shift-form"><p class="v22-desc">La entrega se enviará a la cuenta seleccionada, que debe tener acceso a Avisos. Quedará en el historial y el receptor podrá confirmar su lectura. No equivale a autorización de un trabajo de riesgo.</p><div class="v25-report-options"><label>Fecha de entrega *<input type="date" name="date" required></label><label>Guardia saliente *<select name="shift" required><option>Día</option><option>Noche</option><option>Otra / extraordinaria</option></select></label><label>Área / unidad *<input name="area" required maxlength="150" placeholder="Área, nivel o frente"></label><label>Supervisor receptor *<select name="recipient" required></select></label><label>Prioridad<select name="priority"><option value="normal">Normal</option><option value="urgent">Urgente</option></select></label></div><label>Condiciones inseguras / hallazgos<textarea name="hazards" rows="3" maxlength="750" placeholder="Registra lo observado o indica sin novedades"></textarea></label><label>Trabajos de alto riesgo pendientes<textarea name="work" rows="3" maxlength="750"></textarea></label><label>Áreas restringidas y controles vigentes<textarea name="restrictions" rows="3" maxlength="750"></textarea></label><label>Incidentes o casi accidentes<textarea name="incidents" rows="3" maxlength="750"></textarea></label><label>Compromisos para el siguiente turno<textarea name="commitments" rows="4" maxlength="1000" placeholder="Acción, responsable, fecha compromiso"></textarea></label><label><span>Otras observaciones</span><textarea name="notes" rows="2" maxlength="500"></textarea></label><p class="v22-desc" role="status" id="v27ShiftStatus"></p><button type="submit" class="primary" id="v27ShiftSend">Enviar entrega al receptor</button></form>';
  by('appRoot').append(shiftDialog);
  const shiftForm=by('v27ShiftForm'),shiftStatus=by('v27ShiftStatus'),shiftSend=by('v27ShiftSend');
  let shiftBusy=false;
  const shiftAuth=write=>{const u=globalThis.AUTH?.user;return !!(u?.id===me.id&&u.active!==false&&!by('appRoot').hidden&&(u.role==='admin'||u.permissions?.notices===true&&(!write||u.permissions?.send_notices===true)))};
  const shiftRecipients=()=>((globalThis.ACCOUNT_DIRECTORY||[]).filter(u=>u.id&&u.id!==me.id&&u.active!==false));
  const closeShift=()=>{if(shiftBusy)return;if(typeof shiftDialog.close==='function')shiftDialog.close();else shiftDialog.removeAttribute('open');shiftForm.reset();shiftStatus.textContent=''};
  function openShift(){
    if(!shiftAuth(true))return;shiftForm.reset();shiftStatus.textContent='';shiftForm.elements.date.value=globalThis.SMProgress?.date?.()||new Date().toISOString().slice(0,10);
    shiftForm.elements.area.value=String(globalThis.AUTH.user.unit||'').slice(0,150);const recipients=shiftRecipients();shiftForm.elements.recipient.innerHTML='<option value="">Selecciona un receptor</option>'+recipients.map(u=>'<option value="'+E(u.id)+'">'+E(u.name||u.id)+(u.unit?' · '+E(u.unit):'')+'</option>').join('');
    shiftSend.disabled=!recipients.length;if(!recipients.length)shiftStatus.textContent='No hay otros usuarios activos disponibles. No se puede enviar la entrega.';
    if(typeof shiftDialog.showModal==='function')shiftDialog.showModal();else shiftDialog.setAttribute('open','');
  }
  shiftNew.onclick=openShift;by('v27ShiftClose').onclick=closeShift;
  shiftDialog.addEventListener('cancel',e=>{if(shiftBusy)e.preventDefault();else{shiftForm.reset();shiftStatus.textContent=''}});
  const shiftFields=[['hazards','Condiciones inseguras / hallazgos'],['work','Trabajos de alto riesgo pendientes'],['restrictions','Áreas restringidas y controles vigentes'],['incidents','Incidentes o casi accidentes'],['commitments','Compromisos para el siguiente turno'],['notes','Otras observaciones']];
  shiftForm.onsubmit=async e=>{
    e.preventDefault();if(shiftBusy||!shiftDialog.open||!shiftAuth(true))return;
    const f=shiftForm.elements,to=f.recipient.value,date=f.date.value,area=f.area.value.trim(),shift=f.shift.value,priority=f.priority.value;
    if(!shiftRecipients().some(u=>u.id===to)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!area||!['Día','Noche','Otra / extraordinaria'].includes(shift)||!['normal','urgent'].includes(priority)){shiftStatus.textContent='Completa fecha, área, guardia y receptor válido.';return}
    if(!shiftFields.some(([key])=>f[key].value.trim())){shiftStatus.textContent='Documenta al menos una condición u observación. Si no hubo novedades, indícalo expresamente.';return}
    const text=['CENTINELA | ENTREGA DE TURNO','Fecha: '+date,'Guardia saliente: '+shift,'Área / unidad: '+area,...shiftFields.map(([key,label])=>label+':\n'+(f[key].value.trim()||'No informado'))].join('\n\n');
    if(text.length>5000){shiftStatus.textContent='La entrega supera 5000 caracteres. Reduce las observaciones.';return}
    shiftBusy=true;for(const el of shiftForm.elements)el.disabled=true;shiftStatus.textContent='Enviando entrega…';
    try{const result=await api('notices',{toAccountIds:[to],type:shiftType,severity:priority,text});if(!shiftAuth(false))return;if(Number(result.count)!==1)throw Error('No se pudo confirmar el envío a un único receptor. Revisa Enviados.');shiftBusy=false;closeShift();tab='shifts';await loadNotices();toast('Entrega enviada. La lectura solo la confirma el receptor.')}
    catch(error){shiftStatus.textContent=String(error.message||error)+' Si la conexión se interrumpió, revisa el historial antes de reenviar.'}
    finally{shiftBusy=false;for(const el of shiftForm.elements)el.disabled=false;shiftSend.disabled=!shiftRecipients().length}
  };
  function shiftControls(){shiftNew.hidden=!shiftAuth(true);shiftTab.hidden=!shiftAuth(false)}
  function isShift(n){return n?.type===shiftType}
  async function exportShift(noticeId){
    if(!shiftAuth(false))return;const n=notices.find(n=>String(n.id)===String(noticeId)&&isShift(n)&&(isAdmin||n.fromAccountId===me.id||n.toAccountId===me.id));if(!n)return;
    try{const bytes=await globalThis.generateShiftHandoverPDF(n);if(!shiftAuth(false)||!notices.some(x=>x.id===n.id&&isShift(x)))return;
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='Centinela_Entrega_Turno_'+String(n.created||'').slice(0,10)+'_'+String(n.id).replace(/[^A-Za-z0-9-]/g,'').slice(0,12)+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);toast('PDF de entrega generado.')}
    catch(error){toast('No se pudo generar el PDF: '+String(error.message||error))}
  }
  window.addEventListener('sm:auth',()=>{if(shiftDialog.open){if(typeof shiftDialog.close==='function')shiftDialog.close();else shiftDialog.removeAttribute('open')}shiftForm.reset();shiftStatus.textContent='';shiftControls();if(!shiftAuth(false)&&tab==='shifts'){tab='received';by('noticeList').replaceChildren()}});

  function drawNotices(){const visible=notices.filter(n=>tab==='shifts'?shiftAuth(false)&&isShift(n)&&(isAdmin||n.fromAccountId===me.id||n.toAccountId===me.id):tab==='sent'?n.fromAccountId===me.id:tab==='observations'?n.type==='Observación'&&(n.toAccountId===me.id||isAdmin):tab==='unread'?n.incoming&&!n.read:n.incoming);shiftControls();const unread=notices.filter(n=>n.incoming&&!n.read).length;by('unreadBadge').textContent=unread;by('bellBadge').textContent=unread;by('noticeBell').setAttribute('aria-label',`Ver alertas: ${unread} sin leer`);document.querySelectorAll('[data-notice-tab]').forEach(b=>b.classList.toggle('selected',b.dataset.noticeTab===tab));by('noticeList').innerHTML=visible.map(n=>{const atts=Array.isArray(n.attachments)?n.attachments:[];const attHtml=atts.length?`<div class="notice-attachments">${atts.map((a,i)=>`<figure class="notice-attachment"><button type="button" data-open-notice-image="${E(n.id)}" data-image-index="${i}" title="Ver imagen"><img src="${E(a.dataUrl||'')}" alt="${E(a.name||'Imagen adjunta')}"></button><figcaption>${E(a.name||'Imagen')}</figcaption></figure>`).join('')}</div>`:'';return `<article class="notice-card ${n.incoming&&!n.read?'unread':''} ${n.severity==='urgent'?'urgent':''}"><div class="notice-head"><span class="notice-type">${E(n.type)}${n.severity==='urgent'?' · Urgente':''}</span><time>${E(n.created.slice(0,16).replace('T',' '))} UTC</time></div><h3>${E(n.fromName)} → ${E(n.toName)}</h3><p class="notice-body">${E(n.text)}</p>${attHtml}<div class="notice-bottom"><small>${isShift(n)?(n.read?'Recepción confirmada (lectura)':'Recepción pendiente de confirmación'):(n.incoming?(n.read?'Marcado como leído':'Sin leer'):(n.read?'Lectura confirmada':'Enviado · lectura aún no confirmada'))}${n.referenceLabel?' · '+E(n.referenceLabel):''}${atts.length?' · '+atts.length+' imagen(es)':''}</small>${n.referenceId?`<button class="secondary" data-open-reference="${E(n.id)}">Abrir registro ↗</button>`:''}${n.incoming&&!n.read?`<button class="secondary" data-read-notice="${E(n.id)}">${isShift(n)?'Confirmar recepción (lectura)':'Marcar leído'}</button>`:''}${isShift(n)?`<button class="secondary" data-shift-pdf="${E(n.id)}">PDF de entrega</button>`:''}${!n.automatic&&n.fromAccountId!==me.id?`<button class="secondary" data-reply-notice="${E(n.id)}">Responder</button>`:''}</div></article>`}).join('')||'<div class="empty"><h3>Tu bandeja está al día.</h3><p>No hay avisos en esta vista.</p></div>';renderInlineReviews()}
  async function loadNotices(){try{notices=await api('notices');drawNotices()}catch(e){by('noticeList').innerHTML='<div class="empty"><p>No se pudieron cargar los avisos. Vuelve a abrir esta sección.</p></div>'}}
  function renderInlineReviews(){const editor=by('editor'),actionEditor=by('actionEditor');for(const [dialog,collection,folioId] of [[editor,'reports','folio'],[actionEditor,'actions','actionFolio']]){dialog.querySelector('.inline-reviews')?.remove();if(!dialog.open)continue;let id;if(collection==='reports')id=active?.id;else id=dialog.dataset.recordId;const reviews=notices.filter(n=>n.type==='Observación'&&n.referenceCollection===collection&&n.referenceId===id);if(!reviews.length)continue;const el=document.createElement('div');el.className='inline-reviews';el.innerHTML='<h3>Observaciones de seguridad</h3>'+reviews.map(n=>{const atts=Array.isArray(n.attachments)?n.attachments:[];const imgs=atts.length?`<div class="notice-inline-attachments">${atts.map((a,i)=>`<a href="#" data-open-notice-image="${E(n.id)}" data-image-index="${i}" title="${E(a.name||'Imagen')}"><img src="${E(a.dataUrl||'')}" alt="${E(a.name||'Imagen adjunta')}"></a>`).join('')}</div>`:'';return `<small>${E(n.fromName)} · ${E(n.created.slice(0,16).replace('T',' '))} UTC</small><p>${E(n.text)}</p>${imgs}`}).join('');const location=collection==='reports'?dialog.querySelector('.editor-scroll'):dialog.querySelector('.action-editor-grid');location.prepend(el)}}
  async function referenceNotice(collection,id){if(!isAdmin)return;let record;if(collection==='reports')record=reports.find(r=>r.id===id);else{const all=await api('actions');record=all.find(r=>r.id===id)}if(!record)return toast('Recarga la página para consultar este registro.');compose({type:'Observación',to:record.assignedAccountId||record.ownerAccountId||'owner',reference:{collection,id,label:record.folio||record.id}})}
  function enhanceRecordButtons(){if(!isAdmin)return;document.querySelectorAll('.report-card').forEach(card=>{const button=card.querySelector('[data-open]');if(button&&!card.querySelector('[data-observe-report]')){const b=document.createElement('button');b.className='review-button';b.dataset.observeReport=button.dataset.open;b.textContent='Observación';card.querySelector('.card-controls').prepend(b)}});document.querySelectorAll('#actionTable [data-action]').forEach(button=>{if(!button.parentElement.querySelector('[data-observe-action]')){const b=document.createElement('button');b.className='review-button';b.dataset.observeAction=button.dataset.action;b.textContent='Observación';button.parentElement.append(b)}})}
  async function assignOptions(){const collection=by('assignForm').elements.collection.value;assignables=await api('assignable?collection='+collection);by('assignForm').elements.record.innerHTML='<option value="">Selecciona un registro…</option>'+assignables.map(r=>`<option value="${E(r.id)}">${E(r.label)} · ${E(r.detail)}</option>`).join('')}
  by('assignRecords').onclick=async()=>{if(!myPerms().assign && !isAdmin)return;try{by('assignForm').reset();by('assignForm').elements.account.innerHTML=users.filter(u=>u.active).map(u=>`<option value="${E(u.id)}">${E(u.name)}</option>`).join('');await assignOptions();by('assignEditor').showModal()}catch(e){toast(e.message)}};by('assignForm').elements.collection.onchange=()=>assignOptions().catch(e=>toast(e.message));by('assignForm').onsubmit=async e=>{e.preventDefault();if(pending)return;pending=true;by('saveAssignment').disabled=true;try{const f=e.target;await api('assign',{collection:f.elements.collection.value,id:f.elements.record.value,accountId:f.elements.account.value});by('assignEditor').close();toast('Registro asignado. Actualizando la vista…');location.reload()}catch(err){toast(err.message)}finally{pending=false;by('saveAssignment').disabled=false}};
  document.addEventListener('click',async e=>{const imgOpen=e.target.closest('[data-open-notice-image]'); if(imgOpen){e.preventDefault();const n=notices.find(x=>x.id===imgOpen.dataset.openNoticeImage);const idx=Number(imgOpen.dataset.imageIndex||0);const a=n&&n.attachments&&n.attachments[idx]; if(a&&a.dataUrl) openImage(a.dataUrl,a.name||'imagen'); return;} const rm=e.target.closest('[data-remove-notice-image]'); if(rm){const i=Number(rm.dataset.removeNoticeImage); if(!Number.isNaN(i)){noticeImages.splice(i,1); renderNoticeImagePreview();} return;} const b=e.target.closest('button');if(!b)return;if(b.dataset.shiftPdf){await exportShift(b.dataset.shiftPdf);return}if(b.dataset.accountClose&&!pending)by(b.dataset.accountClose).close();if(b.dataset.editUser)openUser(b.dataset.editUser);if(b.dataset.deleteUser){const id=b.dataset.deleteUser;const u=users.find(x=>x.id===id);if(u&&window.confirm('¿Eliminar al usuario "'+(u.name||u.email)+'"? Esta acción no se puede deshacer.')){try{await api('users/'+id,null,'DELETE');await refreshUsers();toast(globalThis.SM_CLOUD?'Usuario desactivado (se conserva su historial).':'Usuario eliminado.')}catch(err){toast(err.message)}}}if(b.dataset.scopeUser){applyScope(b.dataset.scopeUser);navigate('progress')}if(b.dataset.noticeTab){tab=b.dataset.noticeTab;drawNotices()}if(b.dataset.readNotice){const n=notices.find(n=>n.id===b.dataset.readNotice);if(!n||n.toAccountId!==me.id||globalThis.AUTH?.user?.id!==me.id||globalThis.AUTH.user.active===false||n.read)return;try{await api('notices/'+b.dataset.readNotice+'/read',{});await loadNotices()}catch(err){toast(err.message)}}if(b.dataset.replyNotice){const n=notices.find(n=>n.id===b.dataset.replyNotice);compose({to:n.fromAccountId,type:'Mensaje',reference:n.referenceId?{id:n.referenceId,collection:n.referenceCollection,label:n.referenceLabel}:null})}if(b.dataset.deleteNotice){const n=notices.find(x=>x.id===b.dataset.deleteNotice);if(!n)return;if(!window.confirm('¿Eliminar este aviso? Esta acción no se puede deshacer.'))return;try{await api('notices/'+b.dataset.deleteNotice,null,'DELETE');await loadNotices();toast('Aviso eliminado.')}catch(err){toast(err.message)}return}if(b.dataset.openReference){const n=notices.find(n=>n.id===b.dataset.openReference);try{if(n.referenceCollection==='reports'){navigate('reports');if(!reports.some(r=>r.id===n.referenceId))return toast('El registro no está disponible en tu vista actual. Recarga para actualizar.');openReport(n.referenceId)}else if(n.referenceCollection==='actions'){navigate('actions');openWorkspaceAction(n.referenceId)}else navigate('program');renderInlineReviews()}catch(err){toast('Recarga para actualizar el registro.')}}if(b.dataset.observeReport)referenceNotice('reports',b.dataset.observeReport).catch(e=>toast(e.message));if(b.dataset.observeAction)referenceNotice('actions',b.dataset.observeAction).catch(e=>toast(e.message));if(b.dataset.view==='notices')loadNotices()});
  const observer=new MutationObserver(()=>{enhanceRecordButtons()});observer.observe(by('recent'),{childList:true,subtree:true});observer.observe(by('reportList'),{childList:true,subtree:true});observer.observe(by('actionTable'),{childList:true,subtree:true});
  const dialogsObserver=new MutationObserver(()=>renderInlineReviews());dialogsObserver.observe(by('editor'),{attributes:true,attributeFilter:['open']});dialogsObserver.observe(by('actionEditor'),{attributes:true,attributeFilter:['open']});

  window.addEventListener('sm:live',event=>{
    const name=event.detail&&event.detail.collection;
    if(name==='notices'||name==='noticeReads')loadNotices();
    if(name==='profiles')refreshUsers();
  });
  applyUIPermissions();shiftControls();
  if(myPerms().users || me.role==='admin')userTable();
  enhanceRecordButtons();loadNotices();setInterval(()=>{if(!document.hidden)loadNotices()},60000);
})();
