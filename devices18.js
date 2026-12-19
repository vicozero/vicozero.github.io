import {collection,doc,updateDoc,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
export function installDevices(db,me,directory=[]){
 if(me.role!=='admin'||document.getElementById('devices18'))return;
 const names=new Map(directory.map(p=>[p.id,p.name]));names.set(me.id,me.name);
 const el=(tag,txt,cls)=>{const v=document.createElement(tag);if(txt!=null)v.textContent=txt;if(cls)v.className=cls;return v};
 const dlg=el('dialog');dlg.id='devices18';
 dlg.innerHTML=`<style>
 #devices18{width:min(1120px,96vw);max-height:90dvh;box-sizing:border-box;padding:0;border:0;border-radius:18px;background:#f2f6f5;color:#173640;font:16px/1.45 system-ui}
 #devices18::backdrop{background:#0c1d29a8}#devices18 .top18{padding:20px;background:#103642;color:white;display:flex;align-items:center;justify-content:space-between;gap:12px}
 #devices18 h2{color:white;margin:0;font-size:clamp(20px,3vw,27px)}#devices18 small{display:block;color:inherit;font-size:14px}#devices18 button{font:600 15px system-ui;padding:11px 14px;border-radius:10px;cursor:pointer;border:1px solid #97adaf;background:white;color:#143b46}
 #devices18 .content18{padding:18px}#devices18 .filters18{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
 #devices18 :is(input,select){color:#183a45;background:white;border:1px solid #9fb5b8;padding:11px;border-radius:9px;font:16px system-ui;min-width:0}
 #devices18 input{flex:1 1 240px}#devices18 .cards18{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,315px),1fr));gap:12px}
 #devices18 .card18{padding:16px;border-radius:14px;background:white;border:1px solid #ccd9d7;overflow-wrap:anywhere}
 #devices18 .card18 strong{display:block;font-size:19px;color:#143b46}#devices18 .card18 p{color:#244453;font-size:16px;margin:6px 0}
 #devices18 .card18 b{color:#715214}#devices18 .card18 b.live18{color:#006452}#devices18 .card18 button{color:#922c23;border-color:#e5b2a7;margin-top:10px}
 #devices18 .explain18{color:#395968;font-size:14px;margin-top:15px}#devices18 .count18{font-weight:bold;color:#00625d}
 </style><div class="top18"><div><small>SIERRA MADRE · SUPERVISOR 1.8+</small><h2>Dispositivos conectados</h2></div><button type="button">Cerrar</button></div>
 <div class="content18"><div class="count18" role="status"></div><div class="filters18"><input type="search" aria-label="Buscar dispositivo" placeholder="Nombre, departamento o modelo"><select aria-label="Estado de conexión"><option value="open">Sesiones abiertas</option><option value="online">En línea</option><option value="all">Incluir historial</option></select></div><div class="cards18"></div>
 <p class="explain18">La app de campo informa su estado al abrirse y cada minuto mientras está visible. Tras dos minutos sin señal, el estado es desconocido. Los pendientes se cuentan en el teléfono y los finalizados corresponden al historial de la cuenta. El cierre remoto se aplica al recibir la orden y conserva los pendientes locales. Las pruebas se mantienen en Firebase QA.</p></div>`;
 document.body.append(dlg);
 const get=s=>dlg.querySelector(s),cards=get('.cards18'),status=get('.count18'),q=get('input'),sel=get('select');
 let rows=[],unsub,timer,ready=false;
 const when=v=>v?.toDate?.().toLocaleString('es-MX',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'})||'Sin confirmar';
 const live=r=>r.state==='open'&&Date.now()-r.seen?.toMillis?.()<120000;
 function paint(){
 if(!ready)return;
 cards.replaceChildren();
 const recent=rows.filter(live),open=rows.filter(x=>x.state==='open');
 status.textContent=recent.length+' en línea · '+open.length+' sesiones abiertas · '+open.reduce((n,x)=>n+x.pending,0)+' pendientes informados';
 const term=q.value.trim().toLowerCase();
 for(const r of rows){
 const name=names.get(r.uid)||'Cuenta '+r.uid.slice(0,6);
 if(sel.value==='online'&&!live(r)||sel.value==='open'&&r.state!=='open'||![name,r.model,r.department,r.id.slice(0,8)].join(' ').toLowerCase().includes(term))continue;
 const c=el('div',null,'card18');
 c.append(el('b',live(r)?'En línea':r.state==='revoked'?'Cierre remoto solicitado':r.state==='closed'?'Sesión cerrada':'Sin señal reciente',live(r)?'live18':''),el('strong',name),el('p',r.department||'Sin departamento'),el('p',r.model+' · APK '+r.version),el('small','Sesión '+r.id.slice(0,8)+' · Inicio '+when(r.started)),el('p','Última señal · '+when(r.seen)),el('p','Sincronización · '+when(r.sync)),el('p',r.pending+' por enviar · '+r.sent+' finalizados'));
 if(r.state==='open'){
 const end=el('button','Cerrar sesión en este equipo');end.type='button';end.onclick=async()=>{
 if(!confirm('¿Cerrar la sesión '+r.id.slice(0,8)+' de '+name+' en '+r.model+'? Los borradores permanecerán en ese teléfono.'))return;
 end.disabled=true;try{await updateDoc(doc(db,'mobileDevices',r.id),{state:'revoked'})}catch{end.disabled=false;alert('No se pudo enviar el cierre. Actualiza el panel.')}
 };c.append(end)}
 cards.append(c)
 }
 if(!cards.childElementCount)cards.append(el('p',rows.length?'No hay dispositivos con este filtro.':'Aún no hay teléfonos registrados. Abre Supervisor 1.8 con tu cuenta de campo y conexión a internet.'));
 }
 function open(){
 if(dlg.open)return;dlg.showModal();ready=false;cards.replaceChildren();status.textContent='Consultando dispositivos…';
 unsub=onSnapshot(collection(db,'mobileDevices'),{includeMetadataChanges:true},s=>{
 if(s.metadata.fromCache){ready=false;status.textContent='Esperando confirmación del servidor…';cards.replaceChildren();return}
 rows=s.docs.map(x=>({...x.data(),id:x.id})).sort((a,b)=>b.seen?.toMillis()-a.seen?.toMillis());ready=true;paint()
 },()=>{ready=false;cards.replaceChildren();status.textContent='No se pudo leer el estado de los equipos. Verifica conexión y permisos.'});
 timer=setInterval(paint,15000)
 }
 get('button').onclick=()=>dlg.close();dlg.onclose=()=>{unsub?.();clearInterval(timer);ready=false;cards.replaceChildren();rows=[]};q.oninput=paint;sel.onchange=paint;
 const add=(parent,short)=>{if(!parent)return;const b=el('button',short?'Dispositivos':'Dispositivos conectados','secondary');b.title='Dispositivos conectados';b.type='button';b.onclick=open;parent.append(b)};
 add(document.getElementById('adminToolsActions')||document.getElementById('adminTools'),false);
 const box=document.querySelector('.header-tools');if(box){add(box,true);box.querySelector('.sign-out')?.before(box.lastElementChild)}
}
