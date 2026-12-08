import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {searchStandards,officialSource} from './regulatory-core.js';
const html=fs.readFileSync('index.html','utf8');
const shell=vm.runInNewContext(fs.readFileSync('sw.js','utf8').match(/const APP_SHELL = (\[[\s\S]*?\]);/)[1]);
for(const resource of shell)assert(fs.existsSync(resource==='/'?'index.html':'.'+resource),'Falta recurso precargado '+resource);
const errors=[],virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',e=>errors.push(e.message));
const dom=new JSDOM(html,{url:'https://qa.invalid/',runScripts:'outside-only',virtualConsole,pretendToBeVisual:true}),w=dom.window;
Object.defineProperty(w,'innerWidth',{value:390,writable:true});
w.localStorage.setItem('sm-sidebar-collapsed','1');
let legacyClicks=0;w.document.getElementById('menuToggle').onclick=()=>{legacyClicks++;w.document.body.classList.toggle('nav-open');};
w.eval(fs.readFileSync('phase3-ui.js','utf8'));w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
const menu=w.document.getElementById('menuToggle'),body=w.document.body;
menu.click();assert(body.classList.contains('nav-open'));assert.equal(menu.getAttribute('aria-expanded'),'true');assert.equal(legacyClicks,0);
menu.click();assert(!body.classList.contains('nav-open'));
menu.click();w.document.querySelector('.mobile-backdrop').click();assert(!body.classList.contains('nav-open'));assert.equal(menu.getAttribute('aria-expanded'),'false');
const added=w.document.createElement('button');added.dataset.trainingSuiteView='talks';added.textContent='Pláticas';w.document.querySelector('#sidebar nav').append(added);
menu.click();added.click();assert(!body.classList.contains('nav-open'));
menu.click();w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(!body.classList.contains('nav-open'));
w.innerWidth=1400;menu.click();assert(!body.classList.contains('sidebar-collapsed'));menu.click();assert(body.classList.contains('sidebar-collapsed'));assert.equal(w.localStorage.getItem('sm-sidebar-collapsed'),'1');
w.eval(fs.readFileSync('integration.js','utf8'));w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
w.AUTH={user:{role:'admin'}};w.SM_ACTIVE={id:'first'};
const editor=w.document.getElementById('editor');editor.setAttribute('open','');await new Promise(r=>setTimeout(r,0));
let received;w.addEventListener('sm:action-from-report',e=>received=e.detail);
w.document.querySelector('[data-action-from-report]').click();assert.equal(received.id,'first');
editor.removeAttribute('open');await new Promise(r=>setTimeout(r,0));w.SM_ACTIVE={id:'second'};editor.setAttribute('open','');await new Promise(r=>setTimeout(r,0));
assert.equal(w.document.querySelectorAll('[data-action-from-report]').length,1);w.document.querySelector('[data-action-from-report]').click();assert.equal(received.id,'second');
// v22: menús, preferencias, búsqueda del alcance cargado y avisos sin API adicional.
{
const app=w.document.getElementById('appRoot');app.hidden=false;
w.AUTH={user:{id:'qa-reader',role:'operator',active:true,permissions:{reports:true,actions:false,program:true,notices:true,users:false}}};w.SM_CLOUD=true;
const nav=w.document.querySelector('#sidebar nav'),deny=nav.querySelector('[data-view="actions"]');deny.hidden=true;
w.document.getElementById('reportList').innerHTML='<article class="report-card">Folio SM-LOCAL-123 · revisión de taller</article>';
w.document.getElementById('actionTable').innerHTML='<table><tbody><tr><td>RESERVADO-QA-123</td></tr></tbody></table>';
w.dispatchEvent(new w.Event('sm:auth'));await new Promise(r=>setTimeout(r,0));
assert(nav.querySelector('[data-ui-group="control"] .v22-nav-items [data-view="reports"]'));
assert(nav.querySelector('[data-view="reports"] svg.v22-icon'));
assert.equal(nav.querySelectorAll('.v22-nav-section').length,6);
const head=nav.querySelector('[data-ui-group="control"] .v22-nav-heading');head.click();assert.equal(head.getAttribute('aria-expanded'),'false');head.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert.equal(head.getAttribute('aria-expanded'),'true');
let apiCount=0;w.fetch=()=>{apiCount++;throw Error('UI v22 no puede hacer consultas')};
const search=w.document.getElementById('v22Search');w.document.getElementById('v22SearchButton').click();assert(search.open);
const input=search.querySelector('input'),find=term=>{input.value=term;input.dispatchEvent(new w.Event('input',{bubbles:true}));return search.querySelector('.v22-search-results').textContent};
assert(find('SM-LOCAL-123').includes('SM-LOCAL-123'));
assert(!find('RESERVADO-QA-123').includes('RESERVADO-QA-123'));
assert(!find('Usuarios y permisos').includes('Usuarios y permisos'));
assert(find('TALLER').includes('taller'));
search.querySelector('.close').click();assert(!search.open);
w.document.getElementById('v22PrefsButton').click();const preferences=w.document.getElementById('v22Prefs');assert(preferences.open);
const [scale,density]=preferences.querySelectorAll('select');scale.value='125';scale.dispatchEvent(new w.Event('change'));density.value='compact';density.dispatchEvent(new w.Event('change'));
assert.equal(w.document.documentElement.dataset.uiScale,'125');assert.equal(w.document.documentElement.dataset.uiDensity,'compact');assert.equal(JSON.parse(w.localStorage.getItem('sm-ui-v22-preferences')).scale,'125');
assert(preferences.querySelector('.v22-quota').hidden,'consumo de Firebase solo administrador');
w.document.getElementById('v22ResetPrefs').click();assert.equal(w.document.documentElement.dataset.uiScale,'100');assert.equal(w.document.documentElement.dataset.uiDensity,'normal');
preferences.querySelector('.close').click();
w.AUTH.user={id:'qa-admin',role:'admin',active:true};w.dispatchEvent(new w.Event('sm:auth'));w.document.getElementById('v22PrefsButton').click();assert(!preferences.querySelector('.v22-quota').hidden);preferences.querySelector('.close').click();
w.document.getElementById('unreadBadge').textContent='3';await new Promise(r=>setTimeout(r,0));assert(w.document.getElementById('v22NoticeSummary').textContent.includes('3 avisos internos sin leer'));
// v23: encabezado compacto, búsqueda exacta, favoritos y recientes aislados por cuenta.
assert(w.SM_UI.v23);
w.innerWidth=390;
const more=w.document.getElementById('v23MoreButton');more.click();assert.equal(more.getAttribute('aria-expanded'),'true');
assert(more.parentElement.classList.contains('v23-expanded'));
w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(more.getAttribute('aria-expanded'),'false');
w.AUTH.user={id:'qa-reader',role:'operator',active:true,permissions:{reports:true,actions:false,program:true,notices:true,progress:true,users:false}};
w.dispatchEvent(new w.Event('sm:auth'));await new Promise(r=>setTimeout(r,0));
w.document.getElementById('reportList').innerHTML='<article class="report-card">Folio SM-LOCAL-123 taller <button data-open="r1">Consultar</button></article><article class="report-card">Folio SM-LOCAL-456 taller <button data-open="r2">Consultar</button></article>';
w.document.getElementById('v22SearchButton').click();
const mode=search.querySelector('select');mode.value='modules';mode.dispatchEvent(new w.Event('change'));assert(!find('taller').includes('SM-LOCAL'));
mode.value='records';mode.dispatchEvent(new w.Event('change'));assert(find('taller').includes('SM-LOCAL-456'));
const matches=[...search.querySelectorAll('.v22-search-result')];assert.equal(matches.length,2);
matches.find(b=>b.textContent.includes('SM-LOCAL-456')).click();await new Promise(r=>setTimeout(r,45));
assert(w.document.querySelector('[data-open="r2"]').closest('article').classList.contains('v22-search-hit'));
assert(!w.document.querySelector('[data-open="r1"]').closest('article').classList.contains('v22-search-hit'));
const quick=w.document.getElementById('v23Quick'),quickButton=w.document.getElementById('v23QuickButton');quickButton.click();assert(quick.open);
assert(!quick.textContent.includes('Usuarios y permisos'));assert(!quick.textContent.includes('Seguimiento de acciones'));
assert(quick.querySelectorAll('.v23-quick-section')[1].textContent.includes('Formatos del supervisor'));
const add=quick.querySelector('[aria-label="Añadir a favoritos: Reporte de avances"]');assert(add);add.click();
assert(quick.querySelectorAll('.v23-quick-section')[0].textContent.includes('Reporte de avances'));
assert(JSON.parse(w.localStorage.getItem('sm-ui-v23-shortcuts:qa-reader')).favorites.includes('view:progress'));
quick.querySelector('.close').click();assert(!quick.open);quickButton.click();
assert(quick.querySelectorAll('.v23-quick-section')[0].textContent.includes('Reporte de avances'));
w.AUTH.user={id:'qa-other',role:'operator',active:true,permissions:{reports:true,actions:false,program:true,progress:true,users:false}};
w.dispatchEvent(new w.Event('sm:auth'));assert(!quick.open);quickButton.click();
assert(!quick.querySelectorAll('.v23-quick-section')[0].textContent.includes('Reporte de avances'));
assert(!quick.querySelectorAll('.v23-quick-section')[1].textContent.includes('Formatos del supervisor'));
quick.querySelector('.close').click();
console.log('Centinela v23: menú compacto, selección exacta del registro, favoritos y recientes por cuenta sin acceso a módulos denegados: OK');
// v24: cálculos, seguridad, estados incompletos, plazos y navegación sin consultas.
assert(w.SM_UI.v24);
const executive=w.document.getElementById('v24Dashboard'),summary=w.SM_UI.summarizeExecutive;
const fixture={accountId:'qa-admin',today:'2026-11-15',period:'2026-11',mode:'monthly',first:'2026-11-01',last:'2026-11-30',scopeLabel:'Vista QA',reportsState:'ready',actionsState:'ready',programState:'ready',
 reportRows:[{date:'2026-11-16',status:'Finalizado',group:'Liderazgo'},{date:'2026-11-17',status:'Borrador'},{date:'2026-11-18',status:'Finalizado',group:'Inspecciones'}],
 programGroups:[{label:'Inspecciones',goal:5,executed:8,credit:5},{label:'Liderazgo',goal:5,executed:1,credit:1}],
 actionRows:[
 {folio:'A-1',due:'2026-11-14',status:'Pendiente',priority:'Alta',description:'<img src=x onerror=alert(1)>',owner:'QA'},
 {folio:'A-2',due:'2026-11-15',status:'Por verificar'},
 {folio:'A-3',due:'2026-11-22',status:'Pendiente'},
 {folio:'A-4',due:'2026-11-23',status:'Por verificar'},
 {folio:'A-5',due:'2026-11-12',status:'Cerrado'},
 {folio:'A-6',due:'2026-11-12',status:'Cancelado'},
 {folio:'A-7',due:'2026-02-30',status:'Pendiente'}]};
const model=summary(fixture,{state:'ready',alerts:[{priority:'Crítica',read:true},{priority:'Alta'}]});
assert.equal(model.percent,60);assert.equal(model.goal,10);assert.equal(model.credit,6);
assert.deepEqual(JSON.parse(JSON.stringify(model.actionCounts)),{overdue:1,soon:2,verify:1,pending:1,closed:1,canceled:1});
assert.equal(model.actionTotal,7);assert.equal(model.verifyTotal,2);assert.equal(model.deadlines.length,3);assert.equal(model.undated,1);
assert.equal(model.criticalAlerts,1,'leer alerta no la resuelve');assert.equal(model.signal,'red');
assert.equal(summary({...fixture,actionRows:[],actionsState:'error'},{state:'ready',alerts:[]}).signal,'gray');
assert.equal(summary({...fixture,actionRows:[],reportRows:[],programGroups:[]},{state:'ready',alerts:[]}).signal,'gray','sin actividad no equivale a seguro');
assert.equal(summary({...fixture,actionRows:[]},{state:'partial',alerts:[{priority:'Crítica'}]}).signal,'red','la consulta parcial no oculta una alerta conocida');
assert.equal(summary({...fixture,programGroups:[]},{state:'ready',alerts:[]}).percent,null);
w.AUTH.user={id:'qa-admin',role:'admin',active:true};w.SMExecutiveWorkspace=()=>fixture;
deny.hidden=false;w.document.getElementById('dashboard').hidden=false;
w.dispatchEvent(new w.Event('sm:auth'));await new Promise(r=>setTimeout(r,0));
assert(executive.textContent.includes('60%'));assert(executive.textContent.includes('A-1'));assert(!executive.querySelector('img'));
assert(executive.querySelector('.v24-signal[data-tone="red"]'));
assert(executive.querySelector('[data-exec-module="actions"]'));
// v25: vista previa, rangos semanales, detalle, comparación y exportación local.
assert(w.SM_UI.v26&&w.SM_UI.v28);w.eval(fs.readFileSync('workspace-pdf.js','utf8'));w.TextEncoder=TextEncoder;const build=w.SM_UI.buildExecutiveReport;
const previous={...fixture,period:'2026-10',first:'2026-10-01',last:'2026-10-31',reportRows:[]};
fixture.reportRows.forEach((r,i)=>Object.assign(r,{id:'r'+i,folio:'QA-F-'+i,supervisor:i?'Carlos':'Ana',department:i?'Mina':'Taller',typeLabel:'Formato QA'}));fixture.actionRows.forEach((r,i)=>Object.assign(r,{id:'a'+i,department:i?'Mina':'Taller'}));fixture.programBreakdown=[{owner:'Ana',department:'Taller',goal:5,credit:5,executed:8},{owner:'Carlos',department:'Mina',goal:5,credit:1,executed:1}];fixture.annualByMonth=Array.from({length:12},(_,i)=>({month:'2026-'+String(i+1).padStart(2,'0'),done:i===10?2:0,total:i===10?3:0}));
// v45: six indicators, calendar day selection and department drill-down.
fixture.trend=[{month:'2026-06',goal:0,credit:0,percent:null},{month:'2026-07',goal:4,credit:2,percent:50},{month:'2026-08',goal:0,credit:0,percent:null},{month:'2026-09',goal:10,credit:8,percent:80},{month:'2026-10',goal:0,credit:0,percent:null},{month:'2026-11',goal:10,credit:6,percent:60}];
w.dispatchEvent(new w.Event('sm:executive'));
assert(w.SM_UI.v45);assert.equal(executive.querySelectorAll('.v45-kpi').length,6);assert.equal(executive.querySelectorAll('[data-v45-day]').length,30);assert(executive.querySelector('.v45-trend'));
executive.querySelector('[data-v45-day="2026-11-16"]').click();assert.equal(executive.querySelector('[data-v45-day="2026-11-16"]').getAttribute('aria-pressed'),'true');assert(executive.querySelector('.v45-cal-detail').textContent.includes('1 formatos'));
executive.querySelector('[data-v45-group="taller"]').click();assert(w.document.getElementById('v26Center').open);assert(w.document.getElementById('v26CenterDrill').textContent.includes('QA-F-0'));w.document.getElementById('v26Center').querySelector('.close').click();
let requestedDepartment='';w.SMExecutiveWorkspace=(options={})=>{requestedDepartment=options.department;return fixture};const filter=executive.querySelector('#v45Department');filter.value='Taller';filter.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(requestedDepartment,'Taller');assert.equal(executive.querySelector('#v45Department').value,'Taller');const resetFilter=executive.querySelector('#v45Department');resetFilter.value='';resetFilter.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(requestedDepartment,'');
const cc=w.SM_UI.commandCenter(fixture,{state:'ready',alerts:[]},'department');assert.equal(cc.rows.reduce((n,g)=>n+g.credit,0),6);assert.equal(cc.rows.reduce((n,g)=>n+g.done,0),2);assert.equal(cc.rows[0].label,'Taller');assert.equal(cc.annual.length,12);
w.document.getElementById('v26CenterOpen').click();const center=w.document.getElementById('v26Center');assert(center.open);assert(center.textContent.includes('Taller'));center.querySelector('[data-center-group="taller"]').click();assert(center.textContent.includes('QA-F-0'));assert(center.textContent.includes('A-1'));assert(!center.querySelector('img'));center.querySelector('.close').click();
const monthly=build(fixture,{state:'ready',alerts:[]},previous,true);
assert.equal(monthly.daily.length,30);assert.equal(monthly.daily.reduce((n,d)=>n+d.done,0),2);assert.equal(monthly.comparison.delta,2);
assert.equal(monthly.commitmentCount,5);assert.equal(monthly.commitments.length,5);assert.equal(monthly.commitments[0].folio,'A-1');
assert.equal(build(fixture,null,null,false).commitments.length,0);
assert.equal(build({...fixture,first:'2000-01-01'},null),null);
assert.equal(w.SM_UI.mondayOf('2026-12-06'),'2026-11-30');
const week={...fixture,mode:'weekly',first:'2026-11-16',last:'2026-11-22',programState:'weekly'};
const weekly=build(week,{state:'ready',alerts:[]});
assert.equal(weekly.daily.length,7);assert.equal(weekly.model.percent,null);assert.equal(weekly.activities.reduce((n,a)=>n+a.executed,0),2);assert(weekly.activities.every(a=>a.goal===null));
const reportDialog=w.document.getElementById('v25Report'),reportKind=w.document.getElementById('v25ReportKind'),reportWeek=w.document.getElementById('v25ReportWeek'),preview=w.document.getElementById('v25ReportPreview');
w.SMExecutiveWorkspace=(options={})=>options.weekStart?week:options.period==='2026-10'?previous:fixture;
w.document.getElementById('period').value='2026-11';w.document.getElementById('v25ReportOpen').click();assert(reportDialog.open);assert(preview.textContent.includes('2026-11-01 a 2026-11-30'));
reportKind.value='weekly';reportWeek.value='2026-11-18';reportKind.dispatchEvent(new w.Event('change',{bubbles:true}));assert(preview.textContent.includes('2026-11-16 a 2026-11-22'));assert(preview.textContent.includes('Sin meta semanal'));
let exported=null,downloaded='';w.generateExecutiveWorkbook=p=>{exported=p;return new Uint8Array([1,2,3])};w.URL.createObjectURL=()=> 'blob:qa';w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=function(){downloaded=this.download};
w.document.getElementById('v25IncludeDetails').checked=false;
w.document.getElementById('v25ExportExcel').click();await new Promise(r=>setTimeout(r,0));
assert.equal(exported.mode,'weekly');assert.equal(exported.commitments.length,0);assert(downloaded.endsWith('Semanal_2026-11-16_a_2026-11-22.xlsx'));
w.document.getElementById('v28OpenPresentation').click();const pres=w.document.getElementById('v28Presentation');assert(pres.open);assert(!reportDialog.open);assert(pres.querySelector('svg'));assert(pres.textContent.includes('Informe de seguridad industrial'));w.document.getElementById('v28Next').click();assert(pres.textContent.includes('Resumen ejecutivo'));w.document.getElementById('v28Download').click();assert(downloaded.endsWith('.pptx'));assert(pres.textContent.includes('Presentación generada'));w.document.getElementById('v28Back').click();assert(reportDialog.open);assert(!pres.open);reportDialog.querySelector('.close').click();assert(!reportDialog.open);
w.AUTH.user={id:'qa-reader',role:'operator',active:true,permissions:{dashboard:true,reports:false,actions:false,program:false}};
w.SMExecutiveWorkspace=()=>({...fixture,accountId:'qa-reader'});deny.hidden=true;
w.dispatchEvent(new w.Event('sm:auth'));await new Promise(r=>setTimeout(r,0));
assert(!executive.textContent.includes('A-1'));assert(!executive.textContent.includes('60%'));assert(!executive.querySelector('[data-exec-module="actions"]'));assert(executive.textContent.includes('Sin permiso de consulta'));
w.document.getElementById('v26CenterOpen').click();assert(center.open);assert(!center.textContent.includes('Taller'));center.querySelector('.close').click();w.document.getElementById('v25ReportOpen').click();assert(reportDialog.open);assert(!preview.textContent.includes('A-1'));assert(!preview.textContent.includes('60%'));
w.AUTH.user={id:'qa-other',role:'operator',active:true,permissions:{dashboard:true,reports:true,actions:true,program:true}};
w.dispatchEvent(new w.Event('sm:auth'));await new Promise(r=>setTimeout(r,0));assert(!executive.textContent.includes('A-1'),'aislamiento de fuentes por sesión');
app.hidden=true;await new Promise(r=>setTimeout(r,0));assert(executive.hidden);assert.equal(executive.textContent,'');
app.hidden=false;
console.log('Centinela v26-v28: centro agrupado, origen de registros, permisos, presentación SVG, navegación y PPTX: OK');
console.log('Centinela v25: vista previa, semana transmensual, detalle optativo, comparación, exportación XLSX y permisos: OK');
console.log('Centinela v24: metas acreditables, plazos de 7 días, estados excluyentes, semáforo parcial, XSS, permisos, sesión y cero solicitudes: OK');
assert.equal(apiCount,0,'la búsqueda, preferencias y resumen no hacen solicitudes adicionales');
assert.equal(w.document.getElementById('saveDraft').dataset.uiAction,'save');
assert.equal(w.document.getElementById('formPdf').dataset.uiAction,'export');
assert.equal(w.document.getElementById('finish').dataset.uiAction,'approve');
assert(deny.hidden,'la modernización no cambia permisos');
// v48: iconos vectoriales locales, semántica, accesibilidad y acciones originales.
assert(w.SM_UI.v48);
const iconOf=el=>el.querySelector('svg.v48-icon')?.dataset.icon;
assert.equal(iconOf(nav.querySelector('[data-view="reports"]')),'clipboard');
assert.equal(iconOf(nav.querySelector('[data-view="actions"]')),'clipboardCheck');
assert.equal(iconOf(w.document.getElementById('menuToggle')),'menu');
assert.equal(iconOf(w.document.getElementById('noticeBell')),'bell');
assert.equal(iconOf(w.document.getElementById('monthlyPdf')),'download');
assert.equal(iconOf(w.document.getElementById('finish')),'check');
assert.equal(w.document.getElementById('bellBadge').textContent,'0');
assert.equal(w.document.getElementById('monthlyPdf').textContent.trim(),'Reporte mensual PDF');
const dynamic=w.document.createElement('button');dynamic.className='secondary';dynamic.textContent='＋ Nuevo permiso';let presses=0;dynamic.addEventListener('click',()=>presses++);
w.document.querySelector('main').append(dynamic);await new Promise(r=>setTimeout(r,0));
assert.equal(iconOf(dynamic),'plus');assert.equal(dynamic.textContent,'Nuevo permiso');dynamic.querySelector('svg').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));assert.equal(presses,1);
dynamic.textContent='Suspender permiso';await new Promise(r=>setTimeout(r,0));assert.equal(iconOf(dynamic),'pause');
dynamic.textContent='Guardar documento';await new Promise(r=>setTimeout(r,0));assert.equal(iconOf(dynamic),'save');assert.equal(dynamic.querySelectorAll('svg').length,1);
dynamic.remove();
const dynamicNav=w.document.createElement('button');dynamicNav.dataset.view='opsPermits';dynamicNav.innerHTML='▣ <span>Permisos de trabajo</span>';
nav.append(dynamicNav);await new Promise(r=>setTimeout(r,0));assert.equal(iconOf(dynamicNav),'permit');assert.equal(dynamicNav.getAttribute('aria-label'),'Permisos de trabajo');dynamicNav.remove();
const themeButton=w.document.querySelector('[data-theme-toggle]');themeButton.textContent='☀ Día';await new Promise(r=>setTimeout(r,0));assert.equal(iconOf(themeButton),'sun');assert.equal(themeButton.textContent.trim(),'Día');
themeButton.textContent='☾ Noche';await new Promise(r=>setTimeout(r,0));assert.equal(iconOf(themeButton),'moon');assert(themeButton.querySelector('svg').getAttribute('aria-hidden')==='true');
assert([...app.querySelectorAll('svg.v48-icon')].every(svg=>svg.querySelector('path')&&svg.getAttribute('focusable')==='false'));
console.log('Centinela v48: iconos para navegación, acciones dinámicas y tema, sin duplicados ni cambios de permisos: OK');
console.log('Centinela v22: navegación agrupada, tamaño/densidad, búsqueda local limitada a permisos, avisos, acceso a consumo y botones semánticos: OK');
}
for(const name of ['index.html','biblioteca-nom.html']){
 const page=new JSDOM(fs.readFileSync(name,'utf8'));
 const ids=[...page.window.document.querySelectorAll('[id]')].map(e=>e.id);assert.equal(new Set(ids).size,ids.length,'IDs repetidos en '+name);
 for(const e of page.window.document.querySelectorAll('[src],[href]')){const p=e.getAttribute('src')||e.getAttribute('href');if(p.startsWith('/')&&!p.startsWith('//'))assert(fs.existsSync('.'+p),'Falta recurso '+p);}
 page.window.close();
}
const library=new JSDOM(fs.readFileSync('biblioteca-nom.html','utf8'),{url:'https://qa.invalid/',runScripts:'outside-only'}),l=library.window;
const resourceLib=await import('./normative-library.js');l.mountNomCatalog=resourceLib.mountNomCatalog;l.resourceIcon=resourceLib.resourceIcon;l.searchStandards=searchStandards;l.officialSource=officialSource;l.fetch=async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('normative-catalog.json','utf8'))});
l.eval(fs.readFileSync('library-page.js','utf8').replace(/^import .*;\r?\n/,'').replace('await load();','window.ready=load();'));await l.ready;
assert.equal(l.document.querySelectorAll('[data-id]').length,44);
l.document.querySelector('[data-id="NOM-004-STPS-1999"]').click();assert(l.document.getElementById('nomDetail').textContent.includes('Pendiente de verificar'));l.document.querySelector('#nomDetail .close').click();
const theme=l.document.getElementById('libraryTheme');assert.equal(theme.querySelector('svg').dataset.icon,'moon');theme.click();assert.equal(theme.querySelector('svg').dataset.icon,'sun');assert.equal(l.document.documentElement.dataset.theme,'dark');assert.equal(l.localStorage.getItem('sm-theme'),'dark');theme.click();assert.equal(l.document.documentElement.dataset.theme,'light');
const search=l.document.getElementById('nomSearch');search.value='soldadura';search.dispatchEvent(new l.Event('input'));assert(l.document.getElementById('nomList').textContent.includes('NOM-027-STPS'));
assert.deepEqual(errors,[]);dom.window.close();library.window.close();

const handlers={},cache=new Map([['https://qa.invalid/supervisor.js',new Response('old')]]),deleted=[];
let online=true;
const cacheApi={match:async req=>cache.get(typeof req==='string'?req:req.url)?.clone(),put:async(req,res)=>cache.set(req.url,res),addAll:async()=>{}};
vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self:{location:{origin:'https://qa.invalid'},addEventListener:(n,f)=>handlers[n]=f,skipWaiting(){},clients:{claim(){}}},caches:{open:async()=>cacheApi,keys:async()=>['sm-seguridad-v1','unrelated-app'],delete:async key=>deleted.push(key)},fetch:async()=>{if(!online)throw Error('offline');return new Response('new');},URL,Response});
function request(path){let pending;handlers.fetch({request:new Request('https://qa.invalid'+path),respondWith:p=>pending=p});return pending;}
assert.equal(request('/api/reports'),undefined);assert.equal(request('/private-export.json'),undefined);assert.equal(request('/supervisor.js?token=private'),undefined);
assert.equal(await(await request('/supervisor.js')).text(),'new');online=false;
assert.equal(await(await request('/supervisor.js')).text(),'new');assert.equal((await request('/assets/not-cached.pdf')).status,503);
let activation;handlers.activate({waitUntil:p=>activation=p});await activation;assert.deepEqual(deleted,['sm-seguridad-v1']);
console.log('Interfaz: menú móvil/escritorio, cierre y accesibilidad, acción vigente sin botones duplicados, recursos, biblioteca única, día/noche y caché sin datos privados: OK');
