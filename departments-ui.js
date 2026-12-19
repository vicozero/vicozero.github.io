/* UI del catálogo de departamentos. Aditiva: no modifica otros módulos ni campos históricos. */
(()=>{
  const by=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let items=[],loaded=false,editing=null,busy=false;

  function allowed(){
    const user=globalThis.AUTH?.user||{};
    return user.role==='admin'||user.permissions?.departments===true;
  }
  function notify(text){
    const el=by('toast');
    if(el){el.textContent=text;el.hidden=false;}
  }
  async function api(path,body,method){
    const response=await fetch('/api/'+path,{method:method||(body?'POST':'GET'),headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store'});
    let data;try{data=await response.json()}catch{throw Error('No se pudo leer la respuesta del catálogo.')}
    if(!response.ok)throw Error(data.error||'No se pudo completar la operación.');
    return data;
  }
  function editStaff(p){
    if(!allowed())return;
    const dlg=document.createElement('dialog');
    dlg.style.cssText='width:min(94vw,620px);padding:22px;max-height:90dvh;overflow:auto';
    dlg.innerHTML=`<form><div class="dialog-top"><h2>${p?'Editar persona':'Nueva persona'}</h2><button type="button" class="close" aria-label="Cerrar ficha">×</button></div>
      <div style="display:grid;gap:16px;margin:20px 0">
      <label>Nombre completo<input name="full" maxlength="200" required value="${esc(p?.name)}"></label>
      <label>Departamento<select name="dep" required><option value="">Selecciona…</option>${items.filter(d=>d.activo!==false).map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('')}</select></label>
      <label>Puesto<select name="job" required><option>Supervisor</option><option>Jefe</option><option>Superintendente</option></select></label>
      <label>Estado en el directorio<select name="state"><option value="on">Activo</option><option value="off">Inactivo</option></select></label></div>
      <p>Los cambios se aplican a nuevas capturas. Los formatos anteriores y los permisos de acceso se conservan.</p>
      <p role="alert"></p><button class="primary" type="submit">Guardar persona</button></form>`;
    document.body.append(dlg);dlg.onclose=()=>dlg.remove();
    const form=dlg.querySelector('form'),f=form.elements;
    f.dep.value=p?.departmentId||by('staffArea').value&&items.find(d=>d.name===by('staffArea').value)?.id||'';
    f.job.value=p?.role||'Supervisor';f.state.value=p?.active===false?'off':'on';
    f.state.disabled=!p;dlg.querySelector('.close').onclick=()=>dlg.close();
    form.onsubmit=async e=>{
      e.preventDefault();const save=form.querySelector('[type=submit]');if(save.disabled)return;save.disabled=true;
      try{
        const name=f.full.value.trim();
        if(!name||/[|\t\n]/.test(name))throw Error('Escribe un nombre válido.');
        const result=await api('department-staff',{rows:[{id:f.dep.value,name,role:f.job.value}],active:f.state.value==='on',
          edit:p?{name:p.name,role:p.role,departmentId:p.departmentId,version:p.version||0}:null});
        if(result.added!==1)throw Error('La persona ya existe. Usa Editar en su fila.');
        dlg.close();by('staffMessage').textContent=p?'Cambios guardados.':'Persona registrada.';
        await load();
      }catch(error){form.querySelector('[role=alert]').textContent=error.message}finally{save.disabled=false}
    };dlg.showModal();
  }
  function staffPanel(){
    let panel=by('staffDirectory');
    if(!allowed()){panel?.remove();return}
    const key=globalThis.SMDepartments.norm;
    const all=SMStaff.flatten(items);
    if(!panel){
      panel=document.createElement('section');
      panel.id='staffDirectory';
      panel.className='panel';
      panel.innerHTML='<div class="section-heading"><h2>Personal por departamento</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary" id="staffOne">Nueva persona</button><button class="secondary" id="staffAdd">Carga masiva</button></div></div>'+
        '<div id="staffEntry" hidden><p>Una persona por línea. Separa departamento, nombre y puesto con tabuladores al copiar de Excel. Usa Supervisor, Jefe o Superintendente. Las filas idénticas se omiten. Esta carga no crea accesos ni metas.</p>'+
        '<label>Departamento · Nombre · Puesto<textarea style="width:100%;font-size:1rem" rows="6" id="staffText"></textarea></label><button class="primary" id="staffSave">Guardar personal</button></div>'+
        '<p role="status" id="staffMessage"></p><div class="filter-bar"><input type="search" placeholder="Buscar por nombre" aria-label="Buscar por nombre" id="staffQuery"><select id="staffArea" aria-label="Filtrar departamento"></select><select id="staffRole" aria-label="Filtrar puesto"><option value="">Todos los puestos</option><option>Supervisor</option><option>Jefe</option><option>Superintendente</option></select><select id="staffState" aria-label="Filtrar estado"><option value="">Todos los estados</option><option value="active">Activo</option><option value="off">Inactivo</option></select></div>'+
        '<p id="staffCount"></p><div class="table-wrap" style="max-height:32rem;overflow:auto"><table class="work-table" style="width:100%;text-align:left;font-size:1rem"><thead><tr><th>Departamento</th><th>Nombre</th><th>Puesto</th><th>Estado</th><th>Acciones</th></tr></thead><tbody id="staffBody"></tbody></table></div>';
      by('departmentSummary').after(panel);
      by('staffAdd').onclick=()=>{by('staffEntry').hidden=!by('staffEntry').hidden};
      by('staffSave').onclick=async()=>{
        const button=by('staffSave'),msg=by('staffMessage');
        button.disabled=true;
        try{
          const rows=by('staffText').value.split(/\r?\n/).filter(s=>s.trim()).map((line,i)=>{
            const parts=line.split('\t').map(s=>s.trim());
            const [area,name,title]=parts;
            const id=items.find(d=>key(d.name)===key(area))?.id;
            const role=['Supervisor','Jefe','Superintendente'].find(r=>key(r)===key(title));
            if(parts.length!==3||!name||!id||!role)throw Error('Revisa la fila '+(i+1)+'. Usa un departamento registrado y un puesto válido.');
            return {id,name,role};
          });
          const result=await api('department-staff',{rows});
          if(!Number.isInteger(result.added))throw Error('No se pudo confirmar la carga.');
          by('staffText').value='';by('staffEntry').hidden=true;
          msg.textContent='Altas guardadas: '+result.added+' · Omitidas por duplicado: '+(rows.length-result.added);
          await load();
        }catch(e){msg.textContent=e.message}finally{button.disabled=false}
      };
    }
    const area=by('staffArea'),role=by('staffRole'),q=by('staffQuery'),prev=area.value;
    area.innerHTML='<option value="">Todos los departamentos</option>'+items.map(d=>'<option>'+esc(d.name)+'</option>').join('');
    area.value=prev;
    function draw(){
      const state=by("staffState").value;const list=all.filter(p=>(!state||state===(p.active?"active":"off"))&&(!area.value||area.value===p.area)&&(!role.value||role.value===p.role)&&key(p.name).includes(key(q.value)));
      const heads=list.filter(p=>p.role==='Jefe').length,supers=list.filter(p=>p.role==='Superintendente').length;
      by('staffCount').textContent=list.length+' personas · '+(list.length-heads-supers)+' supervisores · '+heads+' jefes · '+supers+' superintendentes · '+list.filter(p=>!p.active).length+' inactivos';
      by('staffBody').innerHTML=list.map((p,i)=>'<tr><td>'+esc(p.area)+'</td><td><strong>'+esc(p.name)+'</strong></td><td>'+esc(p.role)+'</td><td>'+(p.active?'Activo':'Inactivo')+'</td><td><button type="button" class="secondary" data-staff-edit="'+i+'" aria-label="Editar a '+esc(p.name)+'">Editar</button> <button type="button" class="secondary" data-staff-history="'+i+'">Historial</button></td></tr>').join('');
      by('staffBody').onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        if(b.dataset.staffEdit!==undefined)editStaff(list[b.dataset.staffEdit]);
        if(b.dataset.staffHistory!==undefined)SMStaff.history(list[b.dataset.staffHistory]);
      };
    }
    by('staffOne').onclick=()=>editStaff();
    by('staffState').onchange=area.onchange=role.onchange=q.oninput=draw;draw();
  }
  function render(){
    staffPanel();
    const table=by('departmentsTable');
    if(!table)return;
    const canEdit=allowed();
    const registered=new Set(items.map(d=>d.id));
    const rows=globalThis.SMDepartments?.catalog()||items;
    const summary=by('departmentSummary');
    if(summary){
      const active=rows.filter(d=>d.activo!==false).length;
      const alerts=globalThis.SMDepartments?.duplicateAliases(rows)||[];
      summary.innerHTML='<article class="kpi-card"><span class="kpi-label">Departamentos activos</span><span class="kpi-value">'+active+'</span></article>'+
        '<article class="kpi-card"><span class="kpi-label">Registrados</span><span class="kpi-value">'+items.length+'</span></article>'+
        '<article class="kpi-card"><span class="kpi-label">Aliases duplicados</span><span class="kpi-value">'+(alerts.length?esc(alerts.length):'0')+'</span></article>';
    }
    table.innerHTML='<thead><tr><th>ID ESTABLE</th><th>NOMBRE</th><th>ALIASES</th><th>VIGENCIA</th><th>ESTADO</th>'+(canEdit?'<th></th>':'')+'</tr></thead><tbody>'+
      (rows.length?rows.map(dep=>'<tr><td><code>'+esc(dep.id)+'</code></td><td class="row-main"><strong>'+esc(dep.name)+'</strong></td><td>'+esc((dep.aliases||[]).join(', '))+'</td><td>'+esc((dep.validFrom||'—')+' al '+(dep.validTo||'—'))+'</td><td>'+(!registered.has(dep.id)?'Catálogo base · por registrar':dep.activo===false?'Inactivo':'Activo')+'</td>'+
        (canEdit?'<td><button class="row-edit" data-edit-department="'+esc(dep.id)+'">'+(registered.has(dep.id)?'Editar':'Registrar')+'</button></td>':'')+'</tr>').join(''):'<tr><td colspan="'+(canEdit?6:5)+'">No hay departamentos registrados.</td></tr>')+'</tbody>';
    table.querySelectorAll('[data-edit-department]').forEach(btn=>btn.onclick=()=>openEditor(rows.find(d=>d.id===btn.dataset.editDepartment),!registered.has(btn.dataset.editDepartment)));
  }
  function openEditor(dep,register=false){
    const form=by('departmentForm');
    if(!form)return;
    editing=register?null:(dep||null);
    form.elements.id.value=dep?.id||'';
    form.elements.id.readOnly=!!dep;
    form.elements.name.value=dep?.name||'';
    form.elements.aliases.value=(dep?.aliases||[]).join(', ');
    form.elements.activo.value=dep?.activo===false?'false':'true';
    form.elements.validFrom.value=dep?.validFrom||'';
    form.elements.validTo.value=dep?.validTo||'';
    by('departmentEditorTitle').textContent=dep&&!register?'Editar departamento':'Nuevo departamento';
    by('departmentEditor').showModal();
  }
  async function load(){
    if(!by('departmentsTable'))return;
    try{
      items=await api('departments');
      if(!Array.isArray(items))items=[];
      loaded=true;
      globalThis.SMDepartments?.setCatalog(items);globalThis.SM_DEPARTMENT_CATALOG=items;if(globalThis.SM_CLOUD)globalThis.SM_CLOUD.departments=items;globalThis.SMStaff?.refresh();
      render();
    }catch(error){notify(error.message)}
  }
  async function save(event){
    event.preventDefault();
    if(busy)return;
    const form=event.target,idValue=form.elements.id.value.trim();
    const idKey=globalThis.SMDepartments?.norm(idValue)||idValue.toLowerCase();
    if(!idKey||!form.elements.name.value.trim()){notify('Completa el identificador y el nombre.');return}
    const payload={
      id:idKey,
      name:form.elements.name.value.trim(),
      aliases:form.elements.aliases.value.split(',').map(s=>s.trim()).filter(Boolean),
      activo:form.elements.activo.value==='true',
      validFrom:form.elements.validFrom.value||'',
      validTo:form.elements.validTo.value||''
    };
    busy=true;
    try{
      await api(editing?'departments/'+encodeURIComponent(editing.id):'departments',payload,editing?'PUT':'POST');
      by('departmentEditor').close();
      await load();
      notify('Departamento guardado correctamente.');
    }catch(error){notify(error.message)}finally{busy=false}
  }
  function init(){
    const add=by('addDepartment'),form=by('departmentForm');
    if(add)add.onclick=()=>openEditor(null);
    if(form)form.onsubmit=save;
    const close=by('departmentEditorClose');
    if(close)close.onclick=()=>by('departmentEditor').close();
    load();
  }
  globalThis.renderDepartments=()=>{if(!by('departmentsTable'))return;if(globalThis.SMDepartments&&items.length)globalThis.SMDepartments.setCatalog(items);render();};
  globalThis.loadDepartments=load;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
