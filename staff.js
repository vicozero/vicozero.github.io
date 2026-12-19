// Directorio de Centinela. No crea usuarios ni modifica permisos.
(()=>{
  const by=id=>document.getElementById(id), norm=s=>globalThis.SMDepartments.norm(s);
  const user=()=>globalThis.AUTH?.user||{};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Clave reproducible para las filas originales sin identificador. Se conserva al editar.
  function idFor(p,dep){
    if(p.staffId)return p.staffId;
    let a=2166136261,b=5381;
    for(const c of dep+'|'+norm(p.name)){a=Math.imul(a^c.charCodeAt(0),16777619);b=Math.imul(b,33)^c.charCodeAt(0)}
    return 'sm-'+(a>>>0).toString(36)+'-'+(b>>>0).toString(36);
  }
  const flatten=deps=>deps.flatMap(d=>(Array.isArray(d.notes?.staff)?d.notes.staff:[]).map(p=>({...p,staffId:idFor(p,d.id),area:d.name,departmentId:d.id,active:p.active!==false&&d.activo!==false,kpi:p.role==='Supervisor'?'2':'1'})));
  function allowed(d){
    const u=user();
    if(u.role==='admin'||!u.restrictUnits)return true;
    return (u.allowedUnitIds||[]).includes(d.id)||(u.allowedUnits||[]).some(v=>SMDepartments.id(v)===d.id);
  }
  const areas=()=>SMDepartments.catalog().filter(d=>d.activo!==false&&allowed(d));
  const people=()=>flatten(areas()).filter(p=>p.active);
  const unique=list=>list.length===1?list[0]:null;
  const find=name=>name?unique(people().filter(p=>norm(p.name)===norm(name))):null;
  function account(u){
    if(!u)return null;
    if(u.staffId)return unique(people().filter(p=>p.staffId===u.staffId));
    const p=find(u.name);
    return p&&(!u.departmentId||u.departmentId===p.departmentId)?p:null;
  }
  function stamp(row,p,keepLocation=false){
    if(!p)return row;
    Object.assign(row,{staffId:p.staffId,staffRole:p.role,supervisor:p.name,department:p.area,kpi:p.kpi,observerDepartmentId:p.departmentId});
    if(!keepLocation)row.departmentId=p.departmentId;
    return row;
  }
  function defaults(row,prefill){
    const u=user(),p=account(u);
    if(u.role!=='admin'&&p)stamp(row,p,!!row.departmentId);
    else if(u.role!=='admin'&&!row.department&&u.departmentId)row.department=areas().find(d=>d.id===u.departmentId)?.name||'';
    if(prefill?.managementLocation||prefill?.qrDepartment)row.locationDepartmentId=row.departmentId;
    return row;
  }
  const names=arr=>arr.map(p=>'<option value="'+esc(p.name)+'">'+esc(p.area+' · '+p.role)+'</option>').join('');
  const locations=()=>areas().filter(d=>!globalThis.SM_DEPARTMENT_CATALOG?.length||globalThis.SM_DEPARTMENT_CATALOG.some(r=>r.id===d.id));
  function dataList(id){
    if(!by(id)){const d=document.createElement('datalist');d.id=id;document.body.append(d)}
    return by(id);
  }
  const aliases=new Map();
  function refresh(){
    aliases.clear();for(const p of flatten(areas()))for(const n of p.aliases||[])aliases.set(norm(n),p.name);
    const list=people();
    dataList('smStaffNames').innerHTML=names(list);
    dataList('smStaffIds').innerHTML=locations().map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('');
    dataList('smStaffAreas').innerHTML=locations().map(d=>'<option value="'+esc(d.name)+'"></option>').join('');
    if(by('supervisorFilter'))by('supervisorFilter').setAttribute('list','smStaffFilter');
    updateFilter();

  }
  function updateFilter(){
    const values=[...new Set([...people().map(p=>p.name),...Array.from(by('supervisors')?.options||[],o=>o.value)])];
    dataList('smStaffFilter').innerHTML=values.map(n=>'<option value="'+esc(n)+'"></option>').join('');
  }
  const listFor=(el,id='smStaffNames')=>{if(el&&el.tagName==='INPUT')el.setAttribute('list',id)};
  const level=p=>p.kpi==='1'?'1 · Superintendente / Jefe':'2 · Supervisor';
  function report(row,isNew){
    const form=by('reportForm'),f=form.elements,dep=f.department,who=f.supervisor,kpi=f.kpi;
    const panel=by('commonFields'),locked=row.status==='Finalizado';
    const badge=document.createElement('label');
    badge.innerHTML='Puesto del observador<input readonly placeholder="Según el directorio" aria-label="Puesto del observador">';
    panel.append(badge);
    const job=badge.querySelector('input');job.value=row.staffRole||'';

    const admin=user().role==='admin';
    const options=locations();
    const selected=document.createElement('select');
    selected.name='department';
    selected.add(new Option('Selecciona un departamento…',''));
    for(const d of options)selected.add(new Option(d.name,d.name));
    if(dep.value&&!options.some(d=>d.name===dep.value))selected.add(new Option(dep.value,dep.value));
    selected.value=dep.value;
    if(options.length){dep.replaceWith(selected)}
    const department=f.department;
    const label=department.closest?.('label'),observer=who.closest?.('label');
    if(label&&observer){observer.before(label);observer.after(badge)}
    if(!admin&&row.staffId)department.setAttribute('aria-readonly','true');
    if(admin&&label&&observer){
      const hint=document.createElement('small');
      hint.textContent='Elige primero un departamento o busca por nombre.';
      hint.style.cssText='grid-column:1/-1;font-size:1rem;line-height:1.4';
      label.before(hint);
    }
    const dl=document.createElement('datalist');dl.id='smObserverNames';panel.append(dl);
    if(admin){listFor(who,dl.id);who.placeholder='Escribe o selecciona el nombre';who.autocomplete='off'}
    const filter=()=>{
      const id=SMDepartments.id(department.value);
      const results=people().filter(p=>!department.value||p.departmentId===id);
      dl.innerHTML=names(results);
      if(admin)who.placeholder=results.length?'Buscar entre '+results.length+' personas…':'Escribe el nombre';
    };
    const forget=()=>{
      delete row.staffId;delete row.staffRole;delete row.observerDepartmentId;
      job.value='';kpi.style.pointerEvents='';kpi.removeAttribute('aria-readonly');
    };
    function apply(p){
      stamp(row,p,!!row.locationDepartmentId);
      who.value=p.name;department.value=p.area;job.value=p.role;kpi.value=level(p);
      kpi.setAttribute('aria-readonly','true');filter();
      if(['eppPlant','eppWelder'].includes(row.type)&&f.position)f.position.value=p.role;
    }
    filter();
    who.oninput=who.onchange=()=>{
      if(!admin)return;
      const p=find(who.value);
      if(p)apply(p);else {if(row.staffId)kpi.value='2 · Supervisor';forget();if(!who.value){department.value='';kpi.value='2 · Supervisor';filter()}}
    };
    department.onchange=()=>{
      const p=admin?find(who.value):account(user());
      if(!admin&&p&&row.staffId){apply(p);return}
      if(admin&&p&&p.area!==department.value){who.value='';forget();kpi.value='2 · Supervisor'}
      if(!row.locationDepartmentId)row.departmentId=SMDepartments.id(department.value)||'';
      filter();
    };
    kpi.onchange=()=>{if(row.staffId)kpi.value=row.kpi==='1'?'1 · Superintendente / Jefe':'2 · Supervisor'};
    if(locked){department.disabled=true;job.disabled=true}
    if(isNew&&row.staffId){const p=account(user());if(p)apply(p)}
  }
  function enforceLevel(e){const p=find(e.target.form.elements.person.value);if(p)e.target.value=p.kpi}
  function formLink(form,record,isNew){
    const f=form.elements,plan=form.id==='personForm',profile=form.id==='userForm';
    const who=plan?f.person:profile?f.name:f.owner;
    listFor(who);listFor(f.department,'smStaffAreas');
    let info=form.querySelector('[data-staff-info]');
    if(!info){info=document.createElement('small');info.dataset.staffInfo='1';who.closest('label').after(info)}
    info.style.cssText='display:block;align-self:center;font-size:1rem;line-height:1.5;font-weight:600';
    const describe=p=>info.textContent=p?'Departamento: '+p.area+' · Puesto: '+p.role:'';
    describe(record.staffId?people().find(p=>p.staffId===record.staffId):find(who.value));
    function apply(){
      const p=find(who.value);describe(p);
      if(!p){
        if(record.staffId){record.staffId='';if(!plan)record.department='';delete record.staffRole;record.departmentId='';if(!profile)delete record.assignedAccountId}
        return;
      }
      who.value=p.name;
      if(!profile&&record.staffId!==p.staffId)delete record.assignedAccountId;
      record.staffId=p.staffId;record.staffRole=p.role;record.departmentId=p.departmentId;
      if(f.department)f.department.value=p.area;else record.department=p.area;
      if(f.unit&&!f.unit.value)f.unit.value='La Guitarra';
      if(plan&&f.kpi.value!==p.kpi){f.kpi.value=p.kpi;f.kpi.dispatchEvent(new Event('change',{bubbles:true}))}
    }
    who.oninput=who.onchange=apply;
    if(plan){
      f.department.onchange=()=>{const p=find(who.value);if(p&&norm(p.area)!==norm(f.department.value)){who.value='';apply()}record.departmentId=SMDepartments.id(f.department.value)||''};
      f.kpi.removeEventListener('change',enforceLevel,true);f.kpi.addEventListener('change',enforceLevel,true);

    }
    if(isNew&&!plan&&!profile&&who.readOnly&&account(user()))who.value=account(user()).name;
    if(isNew&&who.value&&find(who.value))apply();
  }
  async function history(p){
    const dlg=document.createElement('dialog');
    dlg.style.cssText='width:min(94vw,850px);padding:24px;max-height:88dvh;overflow:auto';
    dlg.innerHTML='<div class="dialog-top"><h2>'+esc(p.name)+'</h2><button type="button" class="close" aria-label="Cerrar historial">×</button></div><p>Formatos como observador · Todos los periodos</p><div>Consultando…</div>';
    document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.querySelector('button').onclick=()=>dlg.close();dlg.showModal();
    const box=dlg.lastElementChild;
    try{
      const res=await fetch('/api/reports',{cache:'no-store'});if(!res.ok)throw Error();
      const old=[p.name,...(p.aliases||[])].map(norm);
      const rows=(await res.json()).filter(r=>r.staffId?r.staffId===p.staffId:old.includes(norm(r.supervisor))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
      box.innerHTML='<strong>'+rows.length+' formatos</strong>'+rows.map(r=>'<p>'+[r.date,r.folio,globalThis.SAFETY.types.find(t=>t.id===r.type)?.name||r.type,r.department,r.status].map(esc).join(' · ')+'</p>').join('');
    }catch{box.textContent='No se pudo consultar el historial. Intenta de nuevo.'}
  }
  // Campos secundarios y filas que el portal crea al agregar participantes y hallazgos.
  const personFields=/^(person|instructor|reviewer|inspector|verifier|detector|witness[12]|areaChief|areaLeader|operationSupervisor|incomingSupervisor|hazardResponsible|responsible|owner(-\d+)?)$/;
  function suggest(el){
    if(el.tagName!=='INPUT'||el.type!=='text')return;
    const k=el.dataset.key||el.name,form=el.form;
    if(el.hasAttribute('data-action-responsible'))listFor(el);
    if(!form)return;
    if(form.id==='reportForm'&&personFields.test(k))listFor(el);
    if(form.id==='reportForm'&&el.dataset.key==='department')listFor(el,'smStaffAreas');
    if(form.id==='actionForm'&&k==='verifier')listFor(el);
    if(/^(ops(Controls|Incidents|Permit|Contractor)Form|advancedInspectionForm)$/.test(form.id)){
      if(personFields.test(k)||k==='supervisor')listFor(el);
      if(k==='department')listFor(el,'smStaffAreas');
      if(k==='departmentId'&&!el.getAttribute('list'))listFor(el,'smStaffIds');
    }
  }
  function fillExtra(el){
    const form=el.form,k=el.dataset.key||el.name;
    if(!form||el.disabled||el.readOnly||el.getAttribute('list')!=='smStaffNames')return;
    const p=find(el.value);
    const fill=(target,val)=>{
      if(!target||target.disabled||target.readOnly)return;
      if(!target.value||target.dataset.autoStaff===target.value){
        target.value=p?val:'';
        target.dataset.autoStaff=target.value;
      }
    };
    if(p)el.value=p.name;
    const row=el.closest('[data-row],[data-worker]');
    if(row&&k==='person'){
      fill(row.querySelector('[data-key=position]'),p?.role);
      fill(row.querySelector('[data-key=department]'),p?.area);
    }else if(form.id==='reportForm'){
      if(k==='instructor')fill(form.elements.instructorPosition||form.elements.position,p?.role);
      if(k==='person'&&['risk','pst'].includes(globalThis.SM_ACTIVE?.type))fill(form.elements.position,p?.role);
    }else if(/^ops|^advancedInspectionForm/.test(form.id)){
      if(k==='supervisor'||(k==='responsible'&&!form.elements.supervisor)){
        fill(form.elements.departmentId,p?.departmentId);
        fill(form.elements.department,p?.area);
      }
      if(k==='reviewer')fill(form.elements.reviewRole,p?.role);
    }
  }
  function attend(form){
    const field=form.elements.attendees;if(!field)return;
    const lab=document.createElement('label');lab.textContent='Agregar asistente del directorio';
    const options=document.createElement('select');options.add(new Option('Selecciona una persona…',''));
    for(const p of people())options.add(new Option(p.name+' · '+p.area+' · '+p.role,p.staffId));
    options.onchange=()=>{
      const p=people().find(p=>p.staffId===options.value);if(!p)return;
      const exists=field.value.split('\n').some(line=>{const [id,name]=line.split('|');return id.trim()===p.staffId||norm(name)===norm(p.name)});
      if(!exists)field.value=[field.value.trim(),[p.staffId,p.name,p.area,p.role].join(' | ')].filter(Boolean).join('\n');
      options.value='';
    };
    lab.append(options);field.closest('label').before(lab);
  }
  function instructor(form,directory){
    const f=form.elements;listFor(f.department,'smStaffAreas');
    const label=document.createElement('label'),trainer=document.createElement('select');
    trainer.name='staffTrainer';label.textContent='Instructor del directorio';
    trainer.add(new Option('Usar el nombre de la cuenta responsable',''));
    for(const p of people())trainer.add(new Option(p.name+' · '+p.role+' · '+p.area,p.staffId));
    label.append(trainer);f.instructorId.closest('label').before(label);
    const desc=document.createElement('small');desc.textContent='La cuenta responsable recibe la asignación. Elegir instructor no crea accesos.';
    f.instructorId.closest('label').after(desc);
    if(directory.some(u=>u.id===user().id))f.instructorId.value=user().id;
    const update=p=>{
      if(!f.department.value||f.department.dataset.autoStaff===f.department.value){
        f.department.value=p?.area||'';f.department.dataset.autoStaff=f.department.value;
      }
    };
    const match=()=>account(directory.find(u=>u.id===f.instructorId.value));
    const defaultPerson=match();trainer.value=defaultPerson?.staffId||'';update(defaultPerson);
    trainer.onchange=()=>update(people().find(p=>p.staffId===trainer.value)||match());
    f.instructorId.addEventListener('change',()=>{if(!trainer.value)update(match())});
  }
  function trainerData(id){
    if(!id)return {};
    const p=people().find(p=>p.staffId===id);
    if(!p)throw Error('Actualiza la selección del instructor.');
    return {trainerId:p.staffId,trainerName:p.name,trainerRole:p.role,trainerKpi:p.kpi};
  }
  function currentName(name){
    if(!name)return name;
    return aliases.size?aliases.get(norm(name))||name:name;
  }
  if(typeof document!=='undefined'){
    const attach=root=>{
      if(root.nodeType!==1)return;
      if(root.matches('input'))suggest(root);
      for(const el of root.querySelectorAll('input'))suggest(el);
      for(const form of [root,...root.querySelectorAll('form')]){
        if(!['opsControlsForm','advancedInspectionForm'].includes(form.id))continue;
        const p=account(user()),who=form.elements.supervisor;
        if(p&&who&&norm(who.value)===norm(user().name)){
          who.value=p.name;fillExtra(who);
        }
      }
    };
    new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)attach(node)}).observe(document.body,{subtree:true,childList:true});
    for(const e of ['input','change'])document.addEventListener(e,event=>{if(event.target.tagName==='INPUT')fillExtra(event.target)},true);
    document.addEventListener('focusin',e=>{if(e.target.tagName==='INPUT')suggest(e.target)});
    // Recargar el directorio al regresar a una pestaña sin tocar borradores abiertos.
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&globalThis.SM_CLOUD&&globalThis.AUTH?.user)globalThis.loadDepartments?.()});
  }
  globalThis.SMStaff={trainerData,instructor,attend,currentName,idFor,flatten,areas,people,find,account,defaults,report,formLink,history,refresh,updateFilter,stamp};
})();
