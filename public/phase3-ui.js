// FASE 3 - Mejoras de UI aditivas (no toca la logica existente)
(function(){
  'use strict';
  const KEY = 'sm-sidebar-collapsed';

  function ready(fn){
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn, { once: true });
  }

  ready(function(){
    if(window.SM_UI?.installed)return;
    const body = document.body;
    const toggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');

    try { if (localStorage.getItem(KEY) === '1') body.classList.add('sidebar-collapsed'); } catch (e) {}

    let backdrop = document.querySelector('.mobile-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'mobile-backdrop';
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', closeMenu);
    }

    function closeMenu(){
      body.classList.remove('nav-open','sidebar-open');
      toggle?.setAttribute('aria-expanded','false');
    }
    function labelNavigation(){
      sidebar?.querySelectorAll('nav button, nav a').forEach(btn=>{
        if(!btn.title)btn.title=btn.textContent.trim();
        if(!btn.getAttribute('aria-label'))btn.setAttribute('aria-label',btn.textContent.trim());
      });
    }
    labelNavigation();
    if(sidebar)new MutationObserver(labelNavigation).observe(sidebar.querySelector('nav'),{childList:true,subtree:true});

    if (toggle) {
      toggle.addEventListener('click', function(e){
        e.preventDefault();
        // workspace.js has a legacy click handler; a single controller owns the menu.
        e.stopImmediatePropagation();
        if (window.innerWidth <= 800) {
          body.classList.remove('sidebar-open');
          const open=body.classList.toggle('nav-open');
          toggle.setAttribute('aria-expanded',String(open));
        } else {
          closeMenu();
          body.classList.toggle('sidebar-collapsed');
          toggle.setAttribute('aria-expanded',String(!body.classList.contains('sidebar-collapsed')));
          try { localStorage.setItem(KEY, body.classList.contains('sidebar-collapsed') ? '1' : '0'); } catch (e) {}
        }
      },true);
    }

    sidebar?.querySelector('nav')?.addEventListener('click',function(e){
      if(e.target.closest('button,a'))closeMenu();
    });
    document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
    window.addEventListener('resize',closeMenu);

    const tools = document.querySelector('.header-tools');
    const searchInput = document.getElementById('search');
    if (tools && searchInput) {
      const wrap = document.createElement('label');
      wrap.className = 'header-search';
      wrap.innerHTML = '<span>&#8981;</span><input type="search" placeholder="Buscar en esta vista..." aria-label="Busqueda global">';
      const inp = wrap.querySelector('input');
      inp.addEventListener('input', function(){
        searchInput.value = inp.value;
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      });
      searchInput.addEventListener('input', function(){ inp.value = searchInput.value; });
      const bell = document.getElementById('noticeBell');
      if (bell) bell.insertAdjacentElement('beforebegin', wrap);
      else tools.prepend(wrap);
    }

    window.SM_UI = window.SM_UI || {};
    window.SM_UI.installed=true;
    window.SM_UI.loading = function(show){
      let ov = document.querySelector('.loading-overlay');
      if (show) {
        if (!ov) {
          ov = document.createElement('div');
          ov.className = 'loading-overlay';
          ov.innerHTML = '<div class="spinner"></div>';
          document.body.appendChild(ov);
        }
      } else if (ov) {
        ov.remove();
      }
    };
  });
})();

/* CENTINELA v25 · tablero y reportes ejecutivos. Sin consultas nuevas. */
(function(){
  'use strict';
  const ready=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fn,{once:true}):fn();
  ready(()=>{
    const by=id=>document.getElementById(id), root=by('appRoot'), nav=by('sidebar')?.querySelector('nav'), tools=document.querySelector('.header-tools');
    if(!root||!nav||!tools||window.SM_UI?.v22)return;
    const ui=window.SM_UI=window.SM_UI||{};ui.v22=true;ui.v23=true;
    const prefKey='sm-ui-v22-preferences',groupKey='sm-ui-v22-groups';
    const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
    const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
    const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
    const pref=object(read(prefKey,{})), groups=object(read(groupKey,{}));
    const sizes=['85','100','110','125'],densities=['compact','normal','wide'];
    let scale=sizes.includes(String(pref.scale))?String(pref.scale):'100',density=densities.includes(pref.density)?pref.density:'normal';
    function applyPrefs(){document.documentElement.dataset.uiScale=scale;document.documentElement.dataset.uiDensity=density;}
    applyPrefs();

    // v48 · iconografía vectorial propia: líneas redondeadas y acento tonal.
    // Las figuras son locales, decorativas y no dependen de fuentes ni CDN.
    const icons={
      dashboard:['M4 3h6a1.5 1.5 0 0 1 1.5 1.5v6H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 14h6a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-6Z','M14.5 3H20a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-5.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 13.5h6.5v6.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5.5a1 1 0 0 1 1-1Z'],
      clipboard:['M8 4H5.5A2.5 2.5 0 0 0 3 6.5v13A2.5 2.5 0 0 0 5.5 22h13a2.5 2.5 0 0 0 2.5-2.5v-13A2.5 2.5 0 0 0 18.5 4H16','M10 2h4a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a2 2 0 0 1 2-2ZM7 12h10m-10 5h7'],
      calendar:['M4 5h16a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z','M7 2v6m10-6v6M2 10h20M7 14h.01M12 14h.01M17 14h.01M7 18h.01M12 18h.01'],
      check:['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z','m7.5 12 3 3 6-6'],
      chart:['M3 3v17a1 1 0 0 0 1 1h17','M7 17v-4h3v4ZM12 17V9h3v8ZM17 17V5h3v12Z'],
      users:['M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM2 21v-2a7 7 0 0 1 14 0v2Z','M16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 5 5v2'],
      bell:['M6 9a6 6 0 0 1 12 0v5l2 3a1 1 0 0 1-.8 1.5H4.8A1 1 0 0 1 4 17l2-3Z','M10 21a2.5 2.5 0 0 0 4 0M12 1.5v1.5'],
      building:['M3 21h18M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17','M9 7h.01M15 7h.01M9 11h.01M15 11h.01M9 15h.01M15 15h.01M10 21v-3h4v3'],
      shield:['M12 2 21 6v6c0 5-4 8-9 10-5-2-9-5-9-10V6Z','m8 12 3 3 5-6'],
      alert:['M10.3 3.8a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z','M12 9v4.5m0 3.5h.01'],
      book:['M12 6C9 3.8 5.5 3 2.5 4.5v15C6 18 9 19 12 21c3-2 6-3 9.5-1.5v-15C18.5 3 15 3.8 12 6Z','M12 6v15M6 8l3 1M6 12l3 1m6-4 3-1m-3 5 3-1'],
      search:['M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Z','m16 16 5 5'],
      star:['M10.9 3.4a1.2 1.2 0 0 1 2.2 0l2.3 5 5.4.6a1.2 1.2 0 0 1 .7 2.1l-4 3.8 1.1 5.2a1.2 1.2 0 0 1-1.8 1.3L12 18.7l-4.8 2.7a1.2 1.2 0 0 1-1.8-1.3l1.1-5.2-4-3.8A1.2 1.2 0 0 1 3.2 9l5.4-.6Z'],
      more:['','M4.5 12h.01M12 12h.01M19.5 12h.01'],
      settings:['M3 6h18M3 12h18M3 18h18','M8 3v6m8 0v6m-6 0v6'],
      chevron:['','m5.5 9 6.5 6.5L18.5 9'],
      arrow:['','M5 12h14m-5-5 5 5-5 5'],
      external:['M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6','M14 3h7v7m0-7L10 14'],
      file:['M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z','M14 2v6h6M8 13h8m-8 4h8'],
      edit:['M4 16 16.5 3.5a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1Z','m14 6 4 4'],
      delete:['M5 6h14l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z','M3 6h18M9 6V3h6v3M10 10v8m4-8v8'],
      save:['M4 3h13l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z','M7 3v7h10V3M7 21v-7h10v7'],
      clipboardCheck:['M8 4H5.5A2.5 2.5 0 0 0 3 6.5v13A2.5 2.5 0 0 0 5.5 22h13a2.5 2.5 0 0 0 2.5-2.5v-13A2.5 2.5 0 0 0 18.5 4H16','M10 2h4a2 2 0 0 1 2 2v2H8V4a2 2 0 0 1 2-2Zm-3 12 3.5 3.5L17 11'],
      target:['M12 2a10 10 0 1 0 10 10','M12 6a6 6 0 1 0 6 6m-6 0 8-8m-2 0h2v2'],
      analytics:['M3 3v16a2 2 0 0 0 2 2h16','m6 15 4-5 4 3 6-8m-4 0h4v4'],
      hardhat:['M5 15v-3a7 7 0 0 1 14 0v3m-9-11v7m4-7v7M3 15h18v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z','M7 17h10'],
      permit:['M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z','M14 2v6h6M8 12h5m-5 5 2 2 6-6'],
      contractor:['M4 7h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z','M8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M2 13h20m-12 0v3h4v-3'],
      id:['M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z','M8 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6M4 17a4 4 0 0 1 8 0m3-7h4m-4 4h4'],
      message:['M5 3h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-9l-6 3v-3a3 3 0 0 1-2-3V6a3 3 0 0 1 3-3Z','M7 9h10M7 14h6'],
      training:['M2 8 12 3l10 5-10 5Z','M6 10v7c2 3 10 3 12 0v-7m4-2v8'],
      report:['M5 2h9l5 5v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z','M14 2v6h5M7 18v-4m4 4v-7m4 7v-3'],
      monitor:['M4 3h16a2 2 0 0 1 2 2v13H2V5a2 2 0 0 1 2-2Z','M7 22h10m-5-4v4M5 12h3l2-5 4 7 2-3h3'],
      incident:['M12 2 21 7v10l-9 5-9-5V7Z','M12 7v6m0 4h.01'],
      menu:['','M3 5h18M3 12h18M3 19h18'],
      sun:['M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z','M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'],
      moon:['M20.8 15A9.5 9.5 0 0 1 9 3.2 9.5 9.5 0 1 0 20.8 15Z','M16 3v5m-2.5-2.5h5'],
      plus:['','M12 5v14M5 12h14'],
      close:['','m6 6 12 12M18 6 6 18'],
      download:['','M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4'],
      upload:['','M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4'],
      refresh:['','M20 10a8 8 0 1 0-2 8M20 3v7h-7'],
      filter:['M3 4h18l-7 8v7l-4 2v-9Z'],
      history:['M12 3a9 9 0 1 1-8.3 5.5','M3 3v6h6m3-3v6l4 2'],
      list:['','M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01'],
      board:['M3 4h18v16H3Z','M9 4v16m6-16v16'],
      lock:['M5 10h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z','M7 10V7a5 5 0 0 1 10 0v3m-5 5v3'],
      send:['M3 3 22 12 3 21l4-9Z','M7 12h15'],
      logout:['M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h6','M12 12h10m-4-4 4 4-4 4'],
      user:['M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21v-2a8 8 0 0 1 16 0v2Z'],
      link:['','m9 15 6-6M8 17l-1 1a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m0 8a3.5 3.5 0 0 0 5 0l5-5a3.5 3.5 0 0 0-5-5l-1 1'],
      clock:['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z','M12 6v6l4 2'],
      pause:['M6 4h4v16H6Zm8 0h4v16h-4Z'],
      camera:['M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12H2V8a1 1 0 0 1 1-1Z','M12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z'],
      eye:['M2 12c2-4 5.7-7 10-7s8 3 10 7c-2 4-5.7 7-10 7S4 16 2 12Z','M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'],
      inbox:['M3 4h18l1 12v4H2v-4Z','M2 15h6l2 3h4l2-3h6'],
      eraser:['M3 14 13 4a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 8H8Z','m8 9 9 9M13 20h9'],
      printer:['M6 3h12v6H6Zm-2 6h16a2 2 0 0 1 2 2v6h-4v5H6v-5H2v-6a2 2 0 0 1 2-2Z','M6 17v-3h12v3m0-5h.01'],
      qr:['M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Z','M14 14h3v3h4v4h-4m-3 0v-3'],
      map:['M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2Z','M9 3v16m6-14v16'],
      folder:['M3 5h7l2 3h9a1 1 0 0 1 1 1v11H2V6a1 1 0 0 1 1-1Z','M7 13h10']
    };
    const iconTones={dashboard:'blue',clipboard:'blue',calendar:'violet',check:'green',chart:'cyan',users:'violet',bell:'amber',building:'cyan',shield:'green',alert:'red',book:'violet',search:'blue',star:'amber',settings:'cyan',file:'blue',edit:'blue',delete:'red',save:'green',clipboardCheck:'green',target:'green',analytics:'cyan',hardhat:'amber',permit:'blue',contractor:'violet',id:'cyan',message:'blue',training:'violet',report:'cyan',monitor:'cyan',incident:'red',sun:'amber',moon:'violet',plus:'blue',download:'blue',upload:'blue',refresh:'cyan',filter:'blue',history:'violet',lock:'green',send:'blue',logout:'red',user:'blue',link:'cyan',clock:'amber',pause:'amber',camera:'violet',eye:'blue',inbox:'blue',eraser:'amber',printer:'cyan',qr:'cyan',map:'green',folder:'amber'};
    function icon(name){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      if(!Object.prototype.hasOwnProperty.call(icons,name))name='file';
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','v22-icon v48-icon');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
      svg.setAttribute('data-icon',name);svg.setAttribute('data-icon-tone',iconTones[name]||'neutral');
      svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.85');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
      const [base,detail]=icons[name];
      for(const [d,filled] of [[base,true],[detail,false]])if(d){const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);if(filled&&/z$/i.test(d)){p.setAttribute('fill','currentColor');p.setAttribute('fill-opacity','.13');}svg.append(p);}
      return svg;
    }
    const sections=[
      ['control','Centro de control',['dashboard','reports','program','actions']],
      ['supervision','Supervisión y resultados',['progress','team','advancedDashboard','advancedInspections','advancedFindings','advancedReports','advancedSupervision']],
      ['critica','Operación crítica',['opsControls','opsIncidents','opsPermits','opsContractors','opsAlerts','opsDashboard']],
      ['normas','Normatividad y capacitación',[]],
      ['gestion','Comunicación y administración',['notices','users','departments']],
      ['otros','Más módulos',[]]
    ];
    const navIcons={dashboard:'dashboard',reports:'clipboard',program:'calendar',actions:'clipboardCheck',progress:'analytics',team:'target',notices:'message',users:'id',departments:'building',advancedDashboard:'monitor',advancedInspections:'hardhat',advancedSupervision:'hardhat',advancedFindings:'alert',advancedReports:'report',opsControls:'shield',opsIncidents:'incident',opsPermits:'permit',opsContractors:'contractor',opsAlerts:'bell',opsDashboard:'chart'};
    const navIcon=node=>navIcons[node.dataset.view]||(node.dataset.trainingSuiteView?'training':node.dataset.normativeView?'book':node.matches('a[href*="biblioteca-nom"]')?'book':'file');
    function sectionOf(node){
      if(node.dataset.trainingSuiteView||node.dataset.normativeView||node.matches('a[href*="biblioteca-nom"]'))return 'normas';
      return sections.find(s=>s[2].includes(node.dataset.view))?.[0]||(node.dataset.view?.startsWith('advanced')?'supervision':node.dataset.view?.startsWith('ops')?'critica':'otros');
    }
    function permitted(node){
      const user=window.AUTH?.user;
      if(!user||user.active===false||node.hidden||node.style.display==='none')return false;
      if(node.classList.contains('admin-only')&&user.role!=='admin'&&user.permissions?.[node.dataset.view]!==true)return false;
      const key={dashboard:'dashboard',reports:'reports',program:'program',actions:'actions',progress:'progress',team:'team',notices:'notices',users:'users',departments:'departments'}[node.dataset.view];
      if(user.role!=='admin'&&key&&user.permissions?.[key]===false)return false;
      if(window.SM_CLOUD&&user.role!=='admin'&&['users','departments'].includes(node.dataset.view))return false;
      return true;
    }
    function upgradeNavItem(node){
      if(node.querySelector('svg.v22-icon'))return;
      const span=node.querySelector('span'), text=(span?.textContent||node.textContent).trim();
      let label=text;
      if(node.tagName==='A'&&node.querySelectorAll('span').length>1)label=node.querySelector('span:last-child').textContent.trim();
      if(node.matches('a[href*="biblioteca-nom"]'))label='Biblioteca NOM · página independiente';
      if(!label)return;
      const name=navIcon(node);
      // Conservar el botón, ID, eventos y contador existentes.
      const badge=node.querySelector('b'),keep=badge?badge:null;
      const caption=document.createElement('span');caption.textContent=label;
      node.replaceChildren(icon(name),caption);if(keep)node.append(keep);
      node.title=label;node.setAttribute('aria-label',label);
    }
    function setGroup(section,open,persist=false){
      if(section.classList.contains('is-closed')===open)section.classList.toggle('is-closed',!open);
      section.querySelector('.v22-nav-heading').setAttribute('aria-expanded',String(open));
      if(persist){groups[section.dataset.uiGroup]=open;write(groupKey,groups);}
    }
    let lastActive=null;
    function updateGroups(){
      // Los módulos aditivos pueden añadir botones después de iniciar sesión.
      for(const legacy of nav.querySelectorAll(':scope > .nav-group:not(.v22-legacy-group)')){
        legacy.classList.add('v22-legacy-group');legacy.setAttribute('aria-hidden','true');
      }
      for(const [key,label] of sections){
        let section=nav.querySelector('.v22-nav-section[data-ui-group="'+key+'"]');
        if(!section){
          section=document.createElement('div');section.className='v22-nav-section';section.dataset.uiGroup=key;
          const heading=document.createElement('div');heading.className='v22-nav-heading';heading.setAttribute('role','button');heading.setAttribute('aria-label','Grupo: '+label);heading.tabIndex=0;heading.textContent=label;heading.append(icon('chevron'));
          const items=document.createElement('div');items.className='v22-nav-items';items.id='v22-nav-'+key;heading.setAttribute('aria-controls',items.id);
          const toggle=()=>setGroup(section,section.classList.contains('is-closed'),true);
          heading.addEventListener('click',toggle);heading.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});
          section.append(heading,items);nav.append(section);setGroup(section,groups[key]!==false);
        }
      }
      for(const node of nav.querySelectorAll(':scope > button,:scope > a')){
        const dest=nav.querySelector('.v22-nav-section[data-ui-group="'+sectionOf(node)+'"] .v22-nav-items');
        if(dest){upgradeNavItem(node);dest.append(node);}
      }
      for(const section of nav.querySelectorAll('.v22-nav-section')){
        const items=[...section.querySelectorAll('.v22-nav-items > button,.v22-nav-items > a')];
        // El atributo hidden pertenece a los permisos originales y nunca se quita.
        const authorized=window.AUTH?.user?items.some(permitted):items.some(n=>!n.hidden);
        if(section.hidden===authorized)section.hidden=!authorized;
      }
      const active=nav.querySelector('button.active');
      if(active&&active!==lastActive&&permitted(active)){lastActive=active;const section=active.closest('.v22-nav-section');if(section)setGroup(section,true,true)}
    }

    // Herramientas del encabezado. No sustituyen los controles y permisos existentes.
    const button=(label,name,id)=>{const b=document.createElement('button');b.type='button';b.id=id;b.className='v22-tool';b.append(icon(name),document.createTextNode(label));return b};
    const searchButton=button('Buscar','search','v22SearchButton'),prefsButton=button('Vista','settings','v22PrefsButton');
    const quickButton=button('Accesos','star','v23QuickButton'),moreButton=button('Más opciones','more','v23MoreButton');
    tools.prepend(searchButton,quickButton,prefsButton,moreButton);
    tools.id=tools.id||'v23HeaderTools';moreButton.setAttribute('aria-controls',tools.id);moreButton.setAttribute('aria-expanded','false');
    function setMore(open){if(tools.classList.contains('v23-expanded')!==open)tools.classList.toggle('v23-expanded',open);moreButton.setAttribute('aria-expanded',String(open))}
    moreButton.addEventListener('click',()=>setMore(!tools.classList.contains('v23-expanded')));
    document.addEventListener('click',e=>{if(!tools.contains(e.target))setMore(false)});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tools.classList.contains('v23-expanded')){setMore(false);moreButton.focus()}});
    window.addEventListener('resize',()=>{if(window.innerWidth>800)setMore(false)});
    for(const control of [searchButton,quickButton,prefsButton,moreButton]){control.setAttribute('aria-label',control.textContent);control.title=control.textContent}

    function makeDialog(id,title,eyebrow){
      const dialog=document.createElement('dialog');dialog.id=id;dialog.className='v22-dialog';dialog.setAttribute('aria-labelledby',id+'Title');
      const head=document.createElement('div');head.className='dialog-top';
      const heading=document.createElement('div'),caption=document.createElement('span'),h2=document.createElement('h2');caption.className='eyebrow';caption.textContent=eyebrow;h2.id=id+'Title';h2.textContent=title;heading.append(caption,h2);
      const close=document.createElement('button');close.type='button';close.className='close';close.textContent='×';close.setAttribute('aria-label','Cerrar '+title);close.addEventListener('click',()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')});
      head.append(heading,close);dialog.append(head);root.append(dialog);return dialog;
    }
    function showDialog(dialog){
      if(!window.AUTH?.user||window.AUTH.user.active===false||root.hidden)return false;
      if(dialog.open)return true;
      if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
      return true;
    }
    function hideDialog(dialog){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')}

    const searchDialog=makeDialog('v22Search','Buscar en Centinela','NAVEGACIÓN Y REGISTROS');
    const explain=document.createElement('p');explain.className='v22-desc';explain.textContent='Busca módulos y registros ya cargados en tus vistas, según los permisos y filtros actuales. No consulta otros registros ni el historial aún no cargado.';
    const query=document.createElement('input');query.type='search';query.className='v22-search-box';query.placeholder='Folio, responsable, unidad o módulo…';query.setAttribute('aria-label','Buscar módulos y registros');query.maxLength=120;
    const results=document.createElement('div');results.className='v22-search-results';results.setAttribute('role','region');results.setAttribute('aria-label','Resultados de búsqueda');
    const resultInfo=document.createElement('p');resultInfo.className='v22-desc';resultInfo.setAttribute('role','status');
    const searchMode=document.createElement('select');searchMode.className='v23-search-mode';searchMode.setAttribute('aria-label','Tipo de búsqueda');
    for(const [value,label]of [['all','Todo'],['modules','Módulos'],['records','Registros cargados']]){const option=document.createElement('option');option.value=value;option.textContent=label;searchMode.append(option)}
    const searchBar=document.createElement('div');searchBar.className='v23-search-bar';searchBar.append(query,searchMode);
    searchDialog.append(explain,searchBar,resultInfo,results);
    const normalize=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
    const recordSelectors={
      reports:'#reportList .report-card,#reportList article,#reportList tbody tr',
      actions:'#actionTable tbody tr',program:'#programTable tbody tr',
      notices:'#noticeList .notice-card',
      opsControls:'#opsControlsList .ops-record',opsIncidents:'#opsIncidentsList .ops-record',opsPermits:'#opsPermitsList [data-permit-row]',opsContractors:'#opsContractorsList .ops-record'
    };
    const navButtons=()=>[...nav.querySelectorAll('button[data-view],button[data-training-suite-view],button[data-normative-view],a[href*="biblioteca-nom"]')].filter(permitted);
    function recordText(record){
      const preview=record.cloneNode(true);preview.querySelectorAll('[hidden],[aria-hidden=true],input,textarea,select').forEach(node=>node.remove());
      return String(preview.textContent||'').replace(/\s+/g,' ').trim();
    }
    function recordIdentity(record){
      for(const attr of ['data-open','data-action','data-permit-row','data-read-notice','data-reply-notice']){
        const value=(record.matches('['+attr+']')?record:record.querySelector('['+attr+']'))?.getAttribute(attr);
        if(value)return attr+':'+value;
      }
      return '';
    }
    function openModule(navItem){
      if(!permitted(navItem))return false;
      const section=navItem.closest('.v22-nav-section');if(section)setGroup(section,true,true);
      setMore(false);navItem.click();return true;
    }
    function resultRow(navItem,summary,match){
      const row=document.createElement('button');row.className='v22-search-result';row.type='button';
      const title=document.createElement('strong');title.textContent=navItem.title||navItem.textContent.trim();row.append(title,icon('arrow'));
      if(summary){const sub=document.createElement('small');sub.textContent=summary;row.append(sub);}
      row.addEventListener('click',()=>{
        if(!permitted(navItem))return;
        hideDialog(searchDialog);query.value='';results.replaceChildren();
        if(!openModule(navItem)||navItem.tagName==='A')return;
        if(match)requestAnimationFrame(()=>{
          const sel=recordSelectors[navItem.dataset.view],nodes=sel?[...document.querySelectorAll(sel)]:[];
          if(!permitted(navItem))return;
          const available=nodes.filter(node=>!node.hidden&&node.style.display!=='none');
          const records=available.filter(node=>normalize(recordText(node))===match.text);
          const record=(match.key?available.find(node=>recordIdentity(node)===match.key):null)||(match.element?.isConnected&&available.includes(match.element)&&normalize(recordText(match.element))===match.text?match.element:null)||records[match.occurrence];

          if(record){record.classList.add('v22-search-hit');record.scrollIntoView?.({block:'center',behavior:'smooth'});setTimeout(()=>record.classList.remove('v22-search-hit'),3500);}
        });
      });return row;
    }
    function drawSearch(){
      results.replaceChildren();if(!window.AUTH?.user||window.AUTH.user.active===false){resultInfo.textContent='Sesión no disponible.';return;}
      const term=normalize(query.value),matches=[];
      for(const item of navButtons()){
        if(searchMode.value!=='records'&&(!term||normalize(item.title||item.textContent).includes(term)))matches.push(resultRow(item,'Abrir módulo'));
        const sel=recordSelectors[item.dataset.view];if(searchMode.value==='modules'||term.length<2||!sel)continue;
        const occurrences=new Map();
        for(const record of document.querySelectorAll(sel)){
          if(record.hidden||record.style.display==='none')continue;
          const text=recordText(record),normalized=normalize(text),occurrence=occurrences.get(normalized)||0;occurrences.set(normalized,occurrence+1);
          if(normalized.includes(term)){const idx=normalized.indexOf(term);const snippet=text.slice(Math.max(0,idx-35),Math.max(0,idx-35)+160);matches.push(resultRow(item,snippet,{element:record,key:recordIdentity(record),text:normalized,occurrence}));}
          if(matches.length>=20)break;
        }
        if(matches.length>=20)break;
      }
      results.append(...matches.slice(0,20));resultInfo.textContent=matches.length?matches.length>=20?'Mostrando hasta 20 coincidencias. Refina la búsqueda.':matches.length+' coincidencia(s).':'No hay coincidencias en las vistas cargadas.';
    }
    const openSearch=()=>{if(showDialog(searchDialog)){setMore(false);query.value='';searchMode.value='all';drawSearch();query.focus()}};
    searchButton.addEventListener('click',openSearch);query.addEventListener('input',drawSearch);searchMode.addEventListener('change',drawSearch);
    searchDialog.addEventListener('close',()=>{query.value='';results.replaceChildren()});
    document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!root.hidden&&!document.querySelector('dialog[open]')){e.preventDefault();openSearch()}});

    // Favoritos y recientes son únicamente rutas de navegación, nunca registros.
    const quickDialog=makeDialog('v23Quick','Accesos rápidos','TU ESPACIO DE TRABAJO');
    const quickDesc=document.createElement('p');quickDesc.className='v22-desc';quickDesc.textContent='Marca tus módulos favoritos y vuelve a los últimos que abriste. Las preferencias se guardan en este navegador para tu cuenta; solo aparecen módulos autorizados.';
    const quickBody=document.createElement('div');quickBody.className='v23-quick-body';quickDialog.append(quickDesc,quickBody);
    const routeKey=item=>item.dataset.view?'view:'+item.dataset.view:item.dataset.trainingSuiteView?'training:'+item.dataset.trainingSuiteView:item.dataset.normativeView?'nom:'+item.dataset.normativeView:item.matches('a[href*="biblioteca-nom"]')?'link:biblioteca-nom':'';
    const routeStore=()=>{const user=window.AUTH?.user;return user?.id&&user.active!==false?'sm-ui-v23-shortcuts:'+user.id:null};
    const cleanRoutes=raw=>Array.isArray(raw)?[...new Set(raw.filter(v=>typeof v==='string'&&v.length<100))].slice(0,100):[];
    const defaults=['view:reports','view:actions','view:program','view:opsAlerts'];
    function routePrefs(){const key=routeStore(),value=key?object(read(key,{})):{};return {favorites:cleanRoutes(value.favorites===undefined?defaults:value.favorites),recent:cleanRoutes(value.recent)}}
    function saveRoutes(value){const key=routeStore();if(key)write(key,{favorites:cleanRoutes(value.favorites),recent:cleanRoutes(value.recent).slice(0,8)})}
    function remember(item){const key=routeKey(item);if(!key||!permitted(item))return;const pref=routePrefs();pref.recent=[key,...pref.recent.filter(v=>v!==key)].slice(0,8);saveRoutes(pref)}
    function drawQuick(){
      quickBody.replaceChildren();
      if(!window.AUTH?.user||window.AUTH.user.active===false)return;
      const items=navButtons().filter(item=>routeKey(item)),map=new Map(items.map(item=>[routeKey(item),item])),pref=routePrefs();
      function section(title,keys,empty,stars=false){
        const wrap=document.createElement('section');wrap.className='v23-quick-section';
        const h=document.createElement('h3');h.textContent=title;wrap.append(h);
        const grid=document.createElement('div');grid.className='v23-quick-grid';
        for(const key of keys){
          const item=map.get(key);if(!item)continue;
          const row=document.createElement('div');row.className='v23-quick-row';
          const launch=document.createElement('button');launch.type='button';launch.className='v23-quick-launch';launch.textContent=item.title||item.textContent.trim();launch.prepend(icon(navIcon(item)));launch.addEventListener('click',()=>{if(!permitted(item))return;hideDialog(quickDialog);openModule(item)});row.append(launch);
          if(stars){const star=document.createElement('button');star.type='button';star.className='v23-star';const selected=pref.favorites.includes(key);star.setAttribute('aria-pressed',String(selected));star.setAttribute('aria-label',(selected?'Quitar de favoritos: ':'Añadir a favoritos: ')+launch.textContent);star.title=star.getAttribute('aria-label');star.append(icon('star'));star.addEventListener('click',()=>{if(!permitted(item))return;const current=routePrefs();current.favorites=selected?current.favorites.filter(v=>v!==key):[...current.favorites,key];saveRoutes(current);drawQuick();const next=[...quickBody.querySelectorAll('.v23-star')].find(b=>b.getAttribute('aria-label')===(!selected?'Quitar de favoritos: ':'Añadir a favoritos: ')+launch.textContent);next?.focus()});row.append(star)}
          grid.append(row);
        }
        if(!grid.childNodes.length){const p=document.createElement('p');p.className='v22-desc';p.textContent=empty;grid.append(p)}
        wrap.append(grid);quickBody.append(wrap);
      }
      section('Favoritos',pref.favorites,'Aún no hay favoritos disponibles. Marca los módulos de la lista.',true);
      section('Últimos módulos abiertos',pref.recent,'Tus accesos recientes aparecerán aquí.');
      section('Todos los módulos autorizados',[...map.keys()],'No hay módulos disponibles.',true);
    }
    quickButton.addEventListener('click',()=>{if(showDialog(quickDialog)){setMore(false);drawQuick()}});
    nav.addEventListener('click',e=>{const item=e.target.closest('button[data-view],button[data-training-suite-view],button[data-normative-view],a[href*="biblioteca-nom"]');if(item)remember(item)},true);
    quickDialog.addEventListener('close',()=>quickBody.replaceChildren());
    const prefsDialog=makeDialog('v22Prefs','Ajustar visualización','PREFERENCIAS DEL DISPOSITIVO');
    const description=document.createElement('p');description.className='v22-desc';description.textContent='Ajusta el tamaño de texto y controles, y el espacio entre elementos. Solo afecta este navegador; no modifica registros ni formatos PDF.';
    const grid=document.createElement('div');grid.className='v22-pref-grid';
    function preference(label,items,value,onChange){const wrap=document.createElement('label');wrap.textContent=label;const select=document.createElement('select');for(const [key,text]of items){const option=document.createElement('option');option.value=key;option.textContent=text;select.append(option)}select.value=value;select.addEventListener('change',()=>{onChange(select.value);applyPrefs();write(prefKey,{scale,density})});wrap.append(select);grid.append(wrap);return select}
    const scaleInput=preference('Tamaño de interfaz',sizes.map(n=>[n,n+' %']),scale,val=>scale=val);
    const densityInput=preference('Densidad',[['compact','Compacta'],['normal','Normal'],['wide','Amplia']],density,val=>density=val);
    const reset=button('Restablecer vista','settings','v22ResetPrefs');reset.addEventListener('click',()=>{scale='100';density='normal';scaleInput.value=scale;densityInput.value=density;applyPrefs();write(prefKey,{scale,density})});
    const quota=document.createElement('div');quota.className='v22-quota';quota.hidden=true;
    quota.innerHTML='<h3>Firebase · supervisión de consumo</h3><p>Referencia del plan Spark: 1 GiB de datos, 50,000 lecturas y 20,000 escrituras al día, 10 GiB de transferencia al mes. Las cifras son límites, no consumo medido.</p><p>Para consultar el consumo real y evitar superar las cuotas, abre la consola oficial con tu cuenta autorizada.</p><a href="https://console.firebase.google.com/project/sierra-madre-seguridad/firestore" target="_blank" rel="noopener noreferrer">Abrir Firestore · pestaña Uso ↗</a>';
    prefsDialog.append(description,grid,reset,quota);
    prefsButton.addEventListener('click',()=>{quota.hidden=window.AUTH?.user?.role!=='admin';setMore(false);showDialog(prefsDialog)});

    const noticeList=by('noticeList'),summary=document.createElement('div');summary.className='v22-notice-summary';summary.id='v22NoticeSummary';summary.hidden=true;
    const summaryText=document.createElement('div'),summaryTitle=document.createElement('strong'),summaryBody=document.createElement('p');summaryTitle.textContent='Centro de notificaciones';summaryBody.setAttribute('role','status');summaryText.append(summaryTitle,summaryBody);
    const noticesLink=button('Alertas de operación','bell','v22OpsAlerts');noticesLink.addEventListener('click',()=>{const item=nav.querySelector('[data-view="opsAlerts"]');if(item&&permitted(item)){const section=item.closest('.v22-nav-section');if(section)setGroup(section,true);item.click()}});
    summary.append(summaryText,noticesLink);if(noticeList)noticeList.before(summary);
    function updateNotices(){
      const n=nav.querySelector('[data-view="notices"]'),o=nav.querySelector('[data-view="opsAlerts"]');
      const hideSummary=!n||!permitted(n),hideOps=!o||!permitted(o);
      if(summary.hidden!==hideSummary)summary.hidden=hideSummary;if(noticesLink.hidden!==hideOps)noticesLink.hidden=hideOps;
      if(summary.hidden)return;
      const unread=by('unreadBadge')?.textContent.trim()||'0';const ops=window.SMSafetyOpsUI?.state;
      const critical=ops?.loaded&&!ops.unavailableCollections?.length&&Array.isArray(ops.alerts)?ops.alerts.filter(a=>!a.read).length:null;
      const detail=critical===null?'':' · '+critical+(critical===1?' alerta crítica sin leer':' alertas críticas sin leer');
      const value=unread+(unread==='1'?' aviso interno sin leer':' avisos internos sin leer')+(noticesLink.hidden?'':detail);
      if(summaryBody.textContent!==value)summaryBody.textContent=value;
    }

    // Reemplazar símbolos de interfaz, nunca texto de registros ni estados de negocio.
    // Se conserva el nodo original, ID, dataset, listeners y nombre accesible.
    const symbols={'＋':'plus','+':'plus','✓':'check','☑':'check','↧':'download','↓':'download','↑':'upload','☷':'list','▥':'board','▦':'dashboard','▤':'clipboard','♧':'bell','☰':'menu','☀':'sun','☾':'moon','×':'close','✕':'close','↗':'external','→':'arrow','←':'arrow','⌄':'chevron','▾':'chevron','▸':'chevron'};
    const fixedIcons={menuToggle:'menu',noticeBell:'bell',newReport:'plus',heroNew:'plus',assignRecords:'users',monthlyPdf:'download',allReports:'arrow',addAction:'plus',linkFindings:'link',addPerson:'plus',composeNotice:'message',addUser:'users',addDepartment:'building',retryAccess:'refresh',signInButton:'lock',switchAccount:'users',sessionPanelButton:'clock'};
    const glyphLabels={menu:'Abrir o cerrar navegación',bell:'Ver alertas',close:'Cerrar',plus:'Agregar',check:'Confirmar',download:'Descargar',upload:'Importar',external:'Abrir',arrow:'Continuar',chevron:'Mostrar detalles',list:'Vista lista',board:'Vista tablero',sun:'Activar modo día',moon:'Activar modo noche',delete:'Eliminar',refresh:'Actualizar'};
    const prefixGlyph=/^\s*([＋+✓☑↧↓↑☷▥▦▤♧☰☀☾×✕↗→←⌄▾▸])(?=\s|$)/u;
    const suffixGlyph=/\s+([↗→⌄])\s*$/u;
    const actionRules=[
      [/^(?:limpiar|restablecer|reiniciar filtros)/,'eraser'],[/^(?:eliminar|borrar|descartar|quitar)/,'delete'],
      [/\b(?:pdf|excel|csv)\b|^(?:descargar|exportar)/,'download'],[/^(?:imprimir)/,'printer'],[/^(?:importar|subir|adjuntar|cargar archivo)/,'upload'],
      [/^(?:autorizar|aprobar|finalizar|verificar|confirmar|cerrar permiso|cerrar control)/,'check'],[/^(?:suspender|pausar)/,'pause'],
      [/^(?:editar|reabrir|modificar)/,'edit'],[/^(?:guardar)/,'save'],[/^(?:nuevo|nueva|agregar|anadir|registrar|capturar|crear|comenzar|programar)/,'plus'],
      [/^(?:actualizar|reintentar|recargar)/,'refresh'],[/^(?:ver historial|historial|registros guardados|permisos registrados|contratistas registrados|incidentes registrados|controles registrados)/,'history'],
      [/^(?:buscar|consultar)/,'search'],[/^(?:filtrar|aplicar filtros)/,'filter'],[/^(?:enviar|publicar)/,'send'],
      [/^(?:vincular|asociar)/,'link'],[/^(?:ver evidencia|ver ficha|ver detalle|ver requisitos|abrir seguimiento|atender)/,'eye'],
      [/^(?:cancelar|cerrar)$/,'close'],[/^(?:perfil|cambiar encargado|cambiar de cuenta)/,'user'],[/^(?:sesiones|tiempo de sesion)/,'clock'],[/^(?:salir)/,'logout'],
      [/^(?:alertas|avisos)/,'bell'],[/^(?:generar qr|etiqueta qr|codigo qr)/,'qr'],[/^(?:ir a|ver todos|abrir modulo|abrir ficha)/,'arrow'],[/^(?:reprogramar|calendario|programa mensual)/,'calendar']
    ];
    const launchIcons={risk:'map',incidents:'incident',unit:'building',validity:'clock',calendar:'calendar',qr:'qr',flash:'alert',recurrence:'analytics',recurrences:'analytics',kpi:'chart',dashboard:'monitor',tasks:'clipboardCheck',reports:'report',tareos:'clock',locations:'map',ids:'target'};
    function directGlyph(b){
      const nodes=[...b.childNodes].filter(n=>n.nodeType===3);
      for(const n of nodes){const match=(n.nodeValue||'').match(prefixGlyph);if(match)return [n,match,symbols[match[1]],true];}
      for(const n of nodes){const match=(n.nodeValue||'').match(suffixGlyph);if(match)return [n,match,symbols[match[1]],false];}
      return null;
    }
    function updateDecoration(b){
      // Los SVG preexistentes (menú, dashboard, biblioteca, pláticas, QR)
      // conservan su composición; no se insertan íconos duplicados.
      if(b.closest('#sidebar nav')||b.matches('[data-v45-day],[data-v45-group],.v45-dep-bar')||b.querySelector('svg:not(.v48-auto)'))return;
      let text=normalize(b.textContent);const g=directGlyph(b);
      text=text.replace(prefixGlyph,'').replace(suffixGlyph,'').trim();
      const semantic=b.matches('.primary,.secondary,.row-edit,.link-button,.resource-button,.text,.theme-button,.notice-button,.sign-out,.close,[role="tab"],[data-field-launch],[data-v40-launch],[data-action-view],[data-notice-tab],#menuToggle,#noticeBell,#signInButton,#switchAccount');
      let name=fixedIcons[b.id]||(b.matches('.sign-out')?'logout':b.matches('.close')?'close':null);
      if(b.hasAttribute('data-theme-toggle'))name=/dia/.test(text)?'sun':'moon';
      if(b.dataset.actionView)name=b.dataset.actionView==='list'?'list':'board';
      if(b.dataset.fieldLaunch||b.dataset.v40Launch)name=launchIcons[b.dataset.fieldLaunch||b.dataset.v40Launch]||'folder';
      if(!name&&semantic)name=actionRules.find(([rule])=>rule.test(text))?.[1];
      if(!name&&g)name=g[2];
      if(!name&&b.dataset.v48Text===text)name=b.dataset.v48Icon;
      const old=b.querySelector(':scope > svg.v48-auto');
      if(!name){if(old){old.remove();delete b.dataset.v48Icon;delete b.dataset.v48Text;}return;}
      if(g){
        // El nodo textual original mantiene su identidad: solo quitamos el glifo.
        const [node,match,,atStart]=g;node.nodeValue=atStart?node.nodeValue.slice(match[0].length).trimStart():node.nodeValue.slice(0,match.index).trimEnd();
        if(!b.textContent.trim()&&!b.getAttribute('aria-label'))b.setAttribute('aria-label',b.title||glyphLabels[name]||'Acción');
      }
      if(!old||old.dataset.icon!==name){
        const svg=icon(name);svg.classList.add('v48-auto');
        if(old)old.replaceWith(svg);else b.prepend(svg);
      }
      if(b.dataset.v48Icon!==name)b.dataset.v48Icon=name;
      const label=normalize(b.textContent).trim();if(b.dataset.v48Text!==label)b.dataset.v48Text=label;
    }
    function decorateActions(){
      for(const b of root.querySelectorAll('main :is(button.primary,button.secondary,button.row-edit,button.link-button),dialog :is(button.primary,button.secondary,button.row-edit,button.link-button)')){
        const name=normalize(b.textContent);let kind='';
        if(/eliminar|borrar|descartar/.test(name))kind='delete';
        else if(/\bpdf\b|\bexcel\b|\bcsv\b|exportar|descargar/.test(name))kind='export';
        else if(/autorizar|aprobar|finalizar|verificar y cerrar|cerrar accion|confirmar/.test(name))kind='approve';
        else if(/editar|reabrir|modificar/.test(name))kind='edit';
        else if(/guardar|registrar/.test(name))kind='save';
        if(kind){if(b.dataset.uiAction!==kind)b.dataset.uiAction=kind;}
        else if(b.dataset.uiAction)delete b.dataset.uiAction;
      }
      for(const b of root.querySelectorAll('button,a.primary,a.secondary,a.sign-out'))updateDecoration(b);
      const access=by('accessScreen');if(access)for(const b of access.querySelectorAll('button,a.primary,a.secondary'))updateDecoration(b);
      const formatIcons={leadership:'target',unsafe:'alert',inspection:'clipboardCheck',pst:'shield',talk:'message',area:'map',areaPlanta:'building',areaMina:'hardhat',eppPlant:'shield',eppWelder:'hardhat',risk:'alert',veo:'eye',observation:'eye',incident:'incident',training:'training',critical:'shield',flash:'alert'};
      const legacyFormatIcons={'▲':'target','⚠':'alert','Inspect':'clipboardCheck','PST':'shield','Talk':'message','Area':'map','Mina':'hardhat','EPP':'shield','Risk':'alert','VEO':'eye','OBS':'eye','INC':'incident','TRN':'training','◉':'shield','ϟ':'alert'};
      for(const mark of root.querySelectorAll('.template[data-template] > span:first-child,.kpi-icon,.v33-launch-arrow')){
        if(mark.querySelector('svg'))continue;
        const name=mark.matches('.v33-launch-arrow')?'external':formatIcons[mark.parentElement.dataset.template]||legacyFormatIcons[mark.textContent.trim()]||'clipboard';
        mark.replaceChildren(icon(name));mark.setAttribute('aria-hidden','true');
      }
      for(const mark of root.querySelectorAll('.v46-record-icon,.v47-record-icon,.cc-empty > span[aria-hidden="true"],.resource-note > span[aria-hidden="true"]')){
        if(mark.querySelector('svg'))continue;
        const name=mark.matches('.resource-note > span')?'book':mark.matches('.v46-record-icon')?'incident':mark.closest('#opsPermits')?'permit':mark.closest('#opsContractors')?'contractor':mark.matches('.cc-empty > span')?'inbox':'shield';
        mark.replaceChildren(icon(name));
      }
      for(const status of root.querySelectorAll('.editor-footer .status'))if(!status.hasAttribute('role'))status.setAttribute('role','status');
    }
    root.addEventListener('invalid',event=>{if(event.target.matches('input,select,textarea'))event.target.setAttribute('aria-invalid','true')},true);
    root.addEventListener('input',event=>{if(event.target.matches('[aria-invalid="true"]')&&event.target.validity?.valid)event.target.removeAttribute('aria-invalid')});
    nav.addEventListener('click',event=>{const target=event.target.closest('button[data-view]');const section=target?.closest('.v22-nav-section');if(section)setGroup(section,true,true)});
    // v24 · el centro ejecutivo proyecta fuentes existentes; no consulta ni modifica registros.
    ui.v24=true;
    const dashboard=by('dashboard'),executive=document.createElement('section');
    executive.id='v24Dashboard';executive.className='v24-dashboard';executive.setAttribute('aria-labelledby','v24ExecutiveTitle');
    dashboard.prepend(executive);dashboard.dataset.v24='true';dashboard.dataset.v45='true';
    let executiveDepartment='';
    const safeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const validDay=value=>{const day=String(value||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return '';const t=Date.parse(day+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===day?day:''};
    const plusDays=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
    const countNum=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
    const priority=v=>normalize(v);
    const alertAllowed=(a,user)=>{const col=a.ref?.collection;const perm=({reports:'reports',actions:'actions',plans:'program'})[col];return !perm||user.role==='admin'||user.permissions?.[perm]===true};
    function summarizeExecutive(source,ops){
      const status=key=>source?.[key+'State']||'loading';
      const reportState=status('reports'),actionState=status('actions'),programState=status('program');
      const today=validDay(source?.today)||window.SMProgress?.date?.()||new Date().toISOString().slice(0,10);
      const horizon=plusDays(today,7);
      const reports=reportState==='ready'&&Array.isArray(source.reportRows)?source.reportRows:[];
      const actions=actionState==='ready'&&Array.isArray(source.actionRows)?source.actionRows:[];
      const groups=programState==='ready'&&Array.isArray(source.programGroups)?source.programGroups.map(g=>({label:String(g.label||''),goal:countNum(g.goal),executed:countNum(g.executed),credit:Math.min(countNum(g.goal),countNum(g.credit),countNum(g.executed))})):[];
      const goal=groups.reduce((n,g)=>n+g.goal,0),credit=groups.reduce((n,g)=>n+g.credit,0);
      const actionCounts={overdue:0,soon:0,verify:0,pending:0,closed:0,canceled:0};
      let criticalActions=0,highActions=0,verifyTotal=0,undated=0;
      const deadlines=[];
      for(const row of actions){
        const state=normalize(row.status),due=validDay(row.due),p=priority(row.priority);
        if(state==='cerrado'){actionCounts.closed++;continue}
        if(state==='cancelado'){actionCounts.canceled++;continue}
        if(state==='por verificar')verifyTotal++;
        if(p==='critica'||p==='critico'||p==='4')criticalActions++;
        else if(p==='alta'||p==='alto'||p==='3')highActions++;
        if(!due)undated++;
        if(due&&due<today){actionCounts.overdue++;deadlines.push({...row,due,bucket:'overdue'})}
        else if(due&&due<=horizon){actionCounts.soon++;deadlines.push({...row,due,bucket:'soon'})}
        else if(state==='por verificar')actionCounts.verify++;
        else actionCounts.pending++;
      }
      deadlines.sort((a,b)=>a.due.localeCompare(b.due)||String(a.folio||'').localeCompare(String(b.folio||''),'es'));
      const alertRows=Array.isArray(ops?.alerts)?ops.alerts:[],opsState=ops?.state||'loading';
      const criticalAlerts=alertRows.filter(a=>['critica','critico','4'].includes(priority(a.priority))).length;
      const highAlerts=alertRows.filter(a=>['alta','alto','3'].includes(priority(a.priority))).length;
      const reportCounts={total:reports.length,done:reports.filter(r=>r.status==='Finalizado').length,draft:reports.filter(r=>r.status==='Borrador').length};
      reportCounts.other=reportCounts.total-reportCounts.done-reportCounts.draft;
      const incomplete=actionState!=='ready'||opsState!=='ready'||undated>0;
      let signal='gray',signalTitle='Información insuficiente',signalDetail='No se puede concluir el estado de los riesgos con fuentes incompletas.';
      if(actionCounts.overdue||criticalActions||criticalAlerts){signal='red';signalTitle='Atención prioritaria';signalDetail='Existen compromisos vencidos o señales de prioridad crítica.'}
      else if(actionCounts.soon||verifyTotal||highActions||highAlerts){signal='amber';signalTitle='Seguimiento requerido';signalDetail='Hay vencimientos próximos, verificaciones o señales de prioridad alta.'}
      else if(!incomplete&&(actions.length||reportCounts.total||alertRows.length)){signal='green';signalTitle='Sin señales prioritarias detectadas';signalDetail='En los datos consultados no aparecen las condiciones rojas o amarillas definidas.'}
      else if(!incomplete){signalTitle='Sin actividad registrada';signalDetail='No hay registros suficientes para evaluar la operación.'}
      return {today,horizon,period:source?.period||'',filteredScope:!!source?.filteredScope,reportState,actionState,programState,opsState,reportCounts,goal,credit,percent:goal?Math.round(credit/goal*100):null,groups,actionCounts,actionTotal:actions.length,verifyTotal,undated,criticalActions,highActions,criticalAlerts,highAlerts,alerts:alertRows.length,signal,signalTitle,signalDetail,incomplete,deadlineTotal:deadlines.length,deadlines:deadlines.slice(0,6).map(row=>({id:row.id,folio:row.folio,description:row.description,owner:row.owner,due:row.due,bucket:row.bucket}))};
    }
    ui.summarizeExecutive=summarizeExecutive;
    const moduleButton=(key,label)=>navButtons().some(b=>b.dataset.view===key)?'<button type="button" class="v24-link" data-exec-module="'+key+'">'+safeText(label)+' →</button>':'';
    const stateText=state=>({denied:'Sin permiso de consulta',error:'Datos no disponibles',loading:'Cargando datos…',partial:'Consulta incompleta',filtered:'No aplica al filtro seleccionado',weekly:'Sin meta semanal asignada'})[state]||'Datos disponibles';
    const showValue=(state,n)=>state==='ready'?String(n):'—';
    const visibleOps=source=>{
      const user=window.AUTH?.user,st=window.SMSafetyOpsUI?.state;
      if(!navButtons().some(b=>b.dataset.view==='opsAlerts'))return {state:'denied',alerts:[]};
      if(source.filteredScope)return {state:'filtered',alerts:[]};
      if(!st?.loaded||st.accountId!==user?.id)return {state:'loading',alerts:[]};
      return {state:st.unavailableCollections?.length?'partial':'ready',alerts:(st.alerts||[]).filter(a=>alertAllowed(a,user))};
    };
    function bar(label,value,total,tone){
      return '<div class="v24-bar-row"><div><span>'+safeText(label)+'</span><strong>'+value+'</strong></div><div class="v24-bar-track" role="img" aria-label="'+safeText(label+': '+value+' de '+total)+'"><i data-tone="'+tone+'" style="width:'+(total?Math.min(100,Math.round(value/total*100)):0)+'%"></i></div></div>';
    }
    function metric(label,value,note,tone='neutral',key='',link=''){
      return '<article class="v24-metric" data-tone="'+tone+'"><span>'+safeText(label)+'</span><strong>'+safeText(value)+'</strong><small>'+safeText(note)+'</small>'+(key?moduleButton(key,link):'')+'</article>';
    }
    // v25 · reportes semanales y mensuales sobre las mismas fuentes autorizadas.
    ui.v25=true;
    function mondayOf(day){const date=validDay(day);return date?plusDays(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7)):''}
    function previousSelection(source){
      if(source.mode==='weekly')return {weekStart:plusDays(source.first,-7)};
      return {period:plusDays(source.first,-1).slice(0,7)};
    }
    function buildExecutiveReport(source,ops,previous=null,includeDetails=true){
      if(!source||!validDay(source.first)||!validDay(source.last)||source.first>source.last||Date.parse(source.last)-Date.parse(source.first)>30*86400000)return null;
      const model=summarizeExecutive(source,ops);
      const daily=[],activityMap=new Map();
      if(model.reportState==='ready'){
        for(let day=source.first;day<=source.last;day=plusDays(day,1)){
          const rows=(source.reportRows||[]).filter(r=>validDay(r.date)===day);
          daily.push({date:day,total:rows.length,done:rows.filter(r=>r.status==='Finalizado').length,draft:rows.filter(r=>r.status==='Borrador').length});
        }
        for(const r of source.reportRows||[]){if(r.status==='Finalizado'){const group=r.group||'Otros formatos';activityMap.set(group,(activityMap.get(group)||0)+1)}}
      }
      const weekly=source.mode==='weekly';
      const activities=weekly?Array.from(activityMap,([label,executed])=>({label,executed,goal:null,credit:null})).sort((a,b)=>b.executed-a.executed||a.label.localeCompare(b.label,'es')):model.groups.filter(g=>g.goal||g.executed);
      // Listado completo de pendientes, no limitado a los seis que muestra el tablero.
      const open=model.actionState==='ready'?(source.actionRows||[]).filter(a=>!['cerrado','cancelado'].includes(normalize(a.status))):[];
      const commitments=open.map(a=>{
        const due=validDay(a.due),p=priority(a.priority),late=!!due&&due<model.today,soon=!!due&&!late&&due<=model.horizon,critical=['critica','critico','4'].includes(p),high=['alta','alto','3'].includes(p);
        return {folio:String(a.folio||'Sin folio'),description:String(a.description||'Sin descripción'),owner:String(a.owner||'Sin responsable'),due:due||'Sin fecha válida',status:String(a.status||'Sin estado'),priority:String(a.priority||'Sin prioridad'),progress:Number.isFinite(Number(a.progress))&&a.progress!==''&&a.progress!=null?Math.max(0,Math.min(100,Number(a.progress))):null,attention:late?'Vencida':critical?'Prioridad crítica':due===model.today?'Vence hoy':soon?'Próxima':high?'Prioridad alta':normalize(a.status)==='por verificar'?'Por verificar':!due?'Sin fecha válida':'Pendiente',rank:late||critical?0:soon||high||normalize(a.status)==='por verificar'?1:2};
      }).sort((a,b)=>a.rank-b.rank||a.due.localeCompare(b.due)||a.folio.localeCompare(b.folio,'es'));
      const prev=previous&&previous.reportsState==='ready'&&model.reportState==='ready'?summarizeExecutive(previous,null):null;
      const comparison=prev?{first:previous.first,last:previous.last,done:prev.reportCounts.done,delta:model.reportCounts.done-prev.reportCounts.done,priorPercent:prev.percent,currentPercent:model.percent}:null;
      return {version:25,mode:weekly?'weekly':'monthly',first:source.first,last:source.last,period:source.period,scopeLabel:source.scopeLabel||'Alcance autorizado',model,daily,activities,commitmentCount:commitments.length,commitments:includeDetails?commitments:[],includeDetails,comparison};
    }
    ui.buildExecutiveReport=buildExecutiveReport;ui.mondayOf=mondayOf;
    function authorizedExecutive(options={}){
      const user=window.AUTH?.user;
      if(root.hidden||!user||user.active===false||(user.role!=='admin'&&user.permissions?.dashboard!==true))return null;
      let source=null;try{source=window.SMExecutiveWorkspace?.({...options,department:executiveDepartment})}catch{}
      const can=key=>user.role==='admin'||user.permissions?.[key]===true;
      return source?.accountId===user.id?{...source,reportsState:can('reports')?source.reportsState:'denied',actionsState:can('actions')?source.actionsState:'denied',programState:can('program')&&can('reports')?source.programState:'denied'}:null;
    }
    const reportDialog=makeDialog('v25Report','Reportes ejecutivos','PRESENTACIÓN Y SEGUIMIENTO');
    const reportForm=document.createElement('div');reportForm.className='v25-report-form';
    reportForm.innerHTML='<p class="v22-desc">Genera un reporte carta con gráficas, resumen de riesgos y compromisos. Utiliza los filtros de cuenta, supervisor y departamento actuales. No se alteran registros ni se hacen consultas a Firebase.</p>'
      +'<div class="v25-report-options"><label>Tipo de reporte<select id="v25ReportKind"><option value="monthly">Mensual</option><option value="weekly">Semanal · lunes a domingo</option></select></label>'
      +'<label id="v25MonthField">Mes del reporte<input type="month" id="v25ReportMonth" min="2000-01" max="2099-12"></label><label id="v25WeekField" hidden>Día dentro de la semana<input type="date" id="v25ReportWeek" min="2000-01-01" max="2099-12-31"></label></div>'
      +'<div class="v25-week-quick" id="v25WeekQuick" hidden><button type="button" class="secondary" id="v25ThisWeek">Semana actual</button><button type="button" class="secondary" id="v25LastWeek">Semana anterior</button></div>'
      +'<label class="v25-check"><input type="checkbox" id="v25IncludeDetails" checked> Incluir detalle de compromisos abiertos (todas las páginas necesarias)</label>'
      +'<label class="v25-check"><input type="checkbox" id="v25Compare" checked> Comparar formatos finalizados del periodo anterior</label>'
      +'<label class="v25-check"><input type="checkbox" id="v28IncludeEvidence"> Incluir hasta seis fotografías disponibles (solo presentación PowerPoint)</label><div id="v25ReportPreview" class="v25-report-preview" aria-label="Vista previa del reporte"></div><p id="v25ReportStatus" class="v22-desc" role="status"></p>'
      +'<div class="v25-report-footer"><button type="button" class="primary" id="v25ExportPdf">Descargar PDF carta</button><button type="button" class="secondary" id="v25ExportExcel">Descargar Excel (.xlsx)</button><button type="button" class="secondary" id="v28OpenPresentation">Ver presentación ↗</button></div>';
    reportDialog.append(reportForm);
    const reportKind=by('v25ReportKind'),reportMonth=by('v25ReportMonth'),reportWeek=by('v25ReportWeek'),reportPreview=by('v25ReportPreview'),reportStatus=by('v25ReportStatus'),exportPdf=by('v25ExportPdf'),exportExcel=by('v25ExportExcel');
    let reportBusy=false;
    const reportToday=()=>window.SMProgress?.date?.()||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    function reportSelection(){return reportKind.value==='weekly'?{weekStart:mondayOf(reportWeek.value)}:{period:reportMonth.value}}
    function currentReport(){
      const selection=reportSelection();
      if(!selection.weekStart&&!selection.period)return null;
      const source=authorizedExecutive(selection);
      if(!source)return null;
      const prev=by('v25Compare').checked?authorizedExecutive(previousSelection(source)):null;
      return buildExecutiveReport(source,visibleOps(source),prev,by('v25IncludeDetails').checked);
    }
    const availableReport=p=>p&&[p.model.reportState,p.model.actionState,p.model.programState,p.model.opsState].some(s=>s==='ready'||s==='partial');
    function setReportButtons(payload){exportPdf.disabled=reportBusy||!availableReport(payload);exportExcel.disabled=reportBusy||!availableReport(payload);by('v28OpenPresentation').disabled=reportBusy||!availableReport(payload)||typeof window.SMExecutiveSlides!=='function'}
    function drawReportPreview(){
      if(!reportDialog.open)return;
      const weekly=reportKind.value==='weekly';by('v25MonthField').hidden=weekly;by('v25WeekField').hidden=!weekly;by('v25WeekQuick').hidden=!weekly;
      const p=currentReport();setReportButtons(p);
      if(!p){reportPreview.textContent='Selecciona un periodo válido. Si las fuentes aún no cargan, reabre el reporte.';return}
      const m=p.model;
      const alerts=m.opsState==='ready'||m.opsState==='partial'?m.criticalAlerts+m.highAlerts+(m.opsState==='partial'?'*':''):stateText(m.opsState);
      const meta=weekly?'Sin meta semanal asignada':m.programState==='ready'?(m.percent==null?'Sin meta asignada':m.percent+'% acreditado'):stateText(m.programState);
      const item=(label,value)=>'<div><small>'+safeText(label)+'</small><strong>'+safeText(value)+'</strong></div>';
      reportPreview.innerHTML='<strong>'+safeText(p.first+' a '+p.last)+'</strong><p>'+safeText(p.scopeLabel)+'</p><div class="v25-preview-grid">'
        +item('Formatos finalizados',m.reportState==='ready'?m.reportCounts.done:stateText(m.reportState))
        +item('Programa',meta)+item('Compromisos abiertos',m.actionState==='ready'?p.commitmentCount:stateText(m.actionState))+item('Alertas prioritarias',alerts)+'</div>'
        +'<p>'+safeText(m.signalTitle)+(m.incomplete?' · Información parcial':'')+'</p>'
        +(p.comparison?'<p>Periodo anterior: '+p.comparison.done+' finalizados · variación '+(p.comparison.delta>0?'+':'')+p.comparison.delta+'.</p>':'')
        +'<small>Los estados son actuales al corte de consulta; el reporte no reconstruye estados históricos. Las alertas corresponden al alcance autorizado actual, no a la fecha seleccionada.</small>';
    }
    function openReportDialog(){
      if(!showDialog(reportDialog))return;
      reportKind.value='monthly';reportMonth.value=by('period').value||reportToday().slice(0,7);reportWeek.value=reportToday();by('v25IncludeDetails').checked=true;by('v25Compare').checked=true;by('v28IncludeEvidence').checked=false;reportStatus.textContent='';drawReportPreview();
    }
    reportForm.addEventListener('change',drawReportPreview);
    by('v25ThisWeek').addEventListener('click',()=>{reportWeek.value=reportToday();drawReportPreview()});
    by('v25LastWeek').addEventListener('click',()=>{reportWeek.value=plusDays(mondayOf(reportToday()),-7);drawReportPreview()});
    const exportContext=()=>{const u=window.AUTH?.user;return JSON.stringify([u?.id,u?.active,u?.role,u?.permissions,window.SM_SCOPE_ACCOUNT||'',by('supervisorFilter').value,executiveDepartment,reportSelection(),by('v25IncludeDetails').checked,by('v25Compare').checked])};
    async function exportExecutive(format){
      if(reportBusy||!reportDialog.open)return;
      const payload=currentReport();if(!availableReport(payload)){reportStatus.textContent='No hay fuentes consultables para exportar.';return}
      const context=exportContext();reportBusy=true;setReportButtons(payload);reportStatus.textContent='Generando '+(format==='pdf'?'PDF':'Excel')+'…';
      try{
        const bytes=format==='pdf'?await window.generateExecutivePDF(payload):await window.generateExecutiveWorkbook(payload);
        if(root.hidden||!reportDialog.open||exportContext()!==context||!authorizedExecutive(reportSelection()))throw Error('El alcance o la sesión cambió. Abre el reporte nuevamente.');
        const mime=format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const filename='Centinela_Reporte_Ejecutivo_'+(payload.mode==='weekly'?'Semanal_'+payload.first+'_a_'+payload.last:'Mensual_'+payload.period)+'.'+format;
        const url=URL.createObjectURL(new Blob([bytes],{type:mime}));const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
        reportStatus.textContent='Reporte generado. Revisa la descarga de '+filename+'.';
      }catch(error){reportStatus.textContent='No se pudo generar: '+String(error.message||error)}
      finally{reportBusy=false;drawReportPreview()}
    }
    exportPdf.addEventListener('click',()=>exportExecutive('pdf'));exportExcel.addEventListener('click',()=>exportExecutive('xlsx'));
    reportDialog.addEventListener('close',()=>{reportPreview.replaceChildren();reportStatus.textContent=''});
    // v26 · Centro de mando: agregación exacta sobre fuentes ya consultadas.
    ui.v26=true;
    function commandCenter(source,ops,dimension='department'){
      if(!source)return null;
      const m=summarizeExecutive(source,ops),map=new Map();
      const get=name=>{const label=String(name|| (dimension==='department'?'Sin departamento asignado':'Sin responsable')).trim()||'Sin asignar',key=normalize(label);if(!map.has(key))map.set(key,{key,label,registered:0,done:0,draft:0,goal:0,credit:0,executed:0,open:0,overdue:0,critical:0,formats:[],actions:[]});return map.get(key)};
      if(m.reportState==='ready')for(const r of source.reportRows||[]){const g=get(dimension==='department'?r.department:r.supervisor);g.registered++;if(r.status==='Finalizado')g.done++;if(r.status==='Borrador')g.draft++;g.formats.push(r)}
      if(m.actionState==='ready')for(const a of source.actionRows||[]){const g=get(dimension==='department'?a.department:a.owner),open=!['cerrado','cancelado'].includes(normalize(a.status)),day=validDay(a.due);g.actions.push(a);if(open){g.open++;if(day&&day<m.today)g.overdue++;if(['critica','critico','4'].includes(priority(a.priority)))g.critical++}}
      if(m.programState==='ready')for(const p of source.programBreakdown||[]){const g=get(dimension==='department'?p.department:p.owner);g.goal+=countNum(p.goal);g.executed+=countNum(p.executed);g.credit+=Math.min(countNum(p.goal),countNum(p.credit),countNum(p.executed))}
      const rows=[...map.values()].map(g=>({...g,percent:g.goal?Math.round(g.credit/g.goal*100):null})).sort((a,b)=>b.overdue-a.overdue||b.critical-a.critical||b.open-a.open||a.label.localeCompare(b.label,'es'));
      return {model:m,rows,annual:m.reportState==='ready'?source.annualByMonth||[]:[]};
    }
    ui.commandCenter=commandCenter;
    const centerDialog=makeDialog('v26Center','Centro de mando','CONTROL POR ÁREA Y RESPONSABLE');
    centerDialog.classList.add('v26-wide');
    const centerBody=document.createElement('div');centerBody.className='v26-center-body';
    centerBody.innerHTML='<p class="v22-desc">Analiza los resultados y abre el formato o compromiso original. El mes, la cuenta, el supervisor y el departamento se toman del tablero. No se generan nuevas consultas.</p><div class="v25-report-options"><label>Agrupar por<select id="v26Dimension"><option value="department">Departamento</option><option value="supervisor">Supervisor / responsable</option></select></label><label>Buscar grupo<input id="v26GroupSearch" type="search" placeholder="Nombre del departamento o responsable"></label></div><div id="v26CenterSummary"></div><div id="v26CenterTable"></div><div id="v26CenterDrill"></div><p class="v22-desc" id="v26CenterStatus" role="status"></p>';
    centerDialog.append(centerBody);
    const dimension=by('v26Dimension'),groupSearch=by('v26GroupSearch'),centerSummary=by('v26CenterSummary'),centerTable=by('v26CenterTable'),centerDrill=by('v26CenterDrill'),centerStatus=by('v26CenterStatus');
    let selectedGroup='',centerPage=0;
    const centerData=()=>{const s=authorizedExecutive();return s?{source:s,data:commandCenter(s,visibleOps(s),dimension.value)}:null};
    const cell=(state,value)=>state==='ready'?safeText(value):'—';
    function drawCenter(){
      if(!centerDialog.open)return;const result=centerData();centerDrill.replaceChildren();
      if(!result){centerSummary.textContent='Fuentes no disponibles para esta sesión.';centerTable.replaceChildren();return}
      const {source,data}=result,m=data.model,search=normalize(groupSearch.value),groups=data.rows.filter(g=>!search||normalize(g.label).includes(search));
      const groupCount=groups.length;centerSummary.innerHTML='<div class="v26-head"><strong>'+safeText(source.period)+' · '+safeText(source.scopeLabel)+'</strong><small>'+safeText(m.signalTitle)+' · '+groupCount+' grupos visibles</small></div>';
      if(data.annual.length){
        const max=Math.max(1,...data.annual.map(a=>a.total));
        centerSummary.innerHTML+='<div class="v26-trend"><h3>Formatos registrados y finalizados · '+safeText(source.period.slice(0,4))+'</h3><div class="v26-months">'+data.annual.map(a=>'<div title="'+safeText(a.month+': '+a.done+' finalizados de '+a.total)+'"><strong>'+a.done+'</strong><div class="v26-column"><i style="height:'+Math.round(a.total/max*100)+'%"><b style="height:'+(a.total?Math.round(a.done/a.total*100):0)+'%"></b></i></div><small>'+safeText(a.month.slice(5))+'</small></div>').join('')+'</div><small>Verde: finalizados · gris: otros estados. Meses sin registros no equivalen a ausencia de riesgo.</small></div>';
      }else centerSummary.innerHTML+='<p class="v24-empty">Tendencia anual: '+safeText(stateText(m.reportState))+'</p>';
      const opsState=window.SMSafetyOpsUI?.state,opsLink=navButtons().find(b=>b.dataset.view==='opsDashboard');
      if(opsLink){
        const available=!source.filteredScope&&opsState?.loaded&&opsState.accountId===window.AUTH?.user?.id&&!opsState.unavailableCollections?.length, confirmed=available?(opsState.data?.recurrences||[]).filter(r=>r.status==='Confirmada'):[];
        const counts=new Map();for(const r of confirmed){const dep=r.departmentId?(window.SAFETY?.departmentName?.(r.departmentId)||r.departmentId):'Sin departamento asignado';counts.set(dep,(counts.get(dep)||0)+1)}
        const ranking=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'es')).slice(0,6);
        centerSummary.innerHTML+='<div class="v26-trend"><h3>Reincidencias confirmadas · alcance actual</h3>'+(available?(ranking.length?ranking.map(([name,n])=>'<div class="v26-recurrence"><span>'+safeText(name)+'</span><strong>'+n+'</strong></div>').join(''):'<p class="v24-empty">No hay reincidencias confirmadas en la fuente disponible.</p>'):'<p class="v24-empty">'+(source.filteredScope?'No se atribuyen reincidencias globales al filtro seleccionado.':'Fuente de operación crítica aún no disponible o incompleta.')+'</p>')+'<button type="button" class="v24-link" data-center-ops>Consultar operación crítica y sospechas →</button><small>Solo decisiones humanas confirmadas, no coincidencias automáticas. No corresponde exclusivamente al mes seleccionado.</small></div>';
      }
      centerTable.innerHTML='<div class="v26-table-wrap"><table class="work-table v26-table"><thead><tr><th>Grupo</th><th>Finalizados</th><th>Borradores</th><th>Crédito / meta</th><th>Abiertas</th><th>Vencidas</th><th>Críticas abiertas</th><th>Detalle</th></tr></thead><tbody>'+groups.map(g=>'<tr><td><strong>'+safeText(g.label)+'</strong></td><td>'+cell(m.reportState,g.done)+'</td><td>'+cell(m.reportState,g.draft)+'</td><td>'+cell(m.programState,g.goal?g.credit+' / '+g.goal+' · '+g.percent+'%':'Sin meta')+'</td><td>'+cell(m.actionState,g.open)+'</td><td class="'+(g.overdue?'v26-alert':'')+'">'+cell(m.actionState,g.overdue)+'</td><td>'+cell(m.actionState,g.critical)+'</td><td><button type="button" class="secondary" data-center-group="'+safeText(g.key)+'">Ver registros</button></td></tr>').join('')+'</tbody></table></div>'+(groups.length?'':'<p class="v24-empty">No hay grupos que coincidan con el alcance y búsqueda.</p>')+'<p class="v24-source-note">La meta se acredita por responsable y actividad; grupos sin meta no se consideran incumplidos. Alertas globales no se atribuyen a un departamento sin origen verificado.</p>';
      const chosen=groups.find(g=>g.key===selectedGroup);if(!chosen)return;
      const formats=m.reportState==='ready'?chosen.formats.map(r=>({kind:'reports',id:r.id,folio:r.folio,label:r.typeLabel||r.group,status:r.status,date:r.date})):[],actions=m.actionState==='ready'?chosen.actions.map(a=>({kind:'actions',id:a.id,folio:a.folio,label:a.description,status:a.status,date:a.due})):[],all=[...actions,...formats];
      const pages=Math.max(1,Math.ceil(all.length/12));centerPage=Math.min(centerPage,pages-1);
      centerDrill.innerHTML='<h3>'+safeText(chosen.label)+' · '+all.length+' registros</h3><div class="v26-records">'+all.slice(centerPage*12,centerPage*12+12).map(r=>'<article><div><strong>'+safeText(r.folio||'Sin folio')+'</strong><small>'+safeText(r.kind==='actions'?'Acción':'Formato')+' · '+safeText(r.status||'Sin estado')+' · '+safeText(r.date||'Sin fecha')+'</small><p>'+safeText(r.label||'Sin descripción')+'</p></div>'+(r.id&&navButtons().some(b=>b.dataset.view===r.kind)?'<button type="button" class="secondary" data-center-kind="'+r.kind+'" data-center-id="'+safeText(r.id)+'">Abrir</button>':'')+'</article>').join('')+'</div>'+(pages>1?'<div class="v26-pagination"><button type="button" class="secondary" data-center-page="-1" '+(centerPage===0?'disabled':'')+'>Anterior</button><span>Página '+(centerPage+1)+' de '+pages+'</span><button type="button" class="secondary" data-center-page="1" '+(centerPage+1===pages?'disabled':'')+'>Siguiente</button></div>':'')+(!all.length?'<p class="v24-empty">No hay registros disponibles para abrir.</p>':'');
    }
    function openCenter(){if(!showDialog(centerDialog))return;dimension.value='department';groupSearch.value='';selectedGroup='';centerPage=0;centerStatus.textContent='';drawCenter()}
    dimension.addEventListener('change',()=>{selectedGroup='';centerPage=0;drawCenter()});groupSearch.addEventListener('input',()=>{selectedGroup='';centerPage=0;drawCenter()});
    centerBody.addEventListener('click',event=>{
      if(event.target.closest('[data-center-ops]')){const target=navButtons().find(b=>b.dataset.view==='opsDashboard');if(target&&permitted(target)){hideDialog(centerDialog);openModule(target)}return}const group=event.target.closest('[data-center-group]'),page=event.target.closest('[data-center-page]'),record=event.target.closest('[data-center-kind]');
      if(group){selectedGroup=group.dataset.centerGroup;centerPage=0;drawCenter();centerDrill.scrollIntoView?.({block:'nearest'});return}
      if(page){centerPage=Math.max(0,centerPage+Number(page.dataset.centerPage));drawCenter();return}
      if(!record)return;const data=centerData(),kind=record.dataset.centerKind,id=record.dataset.centerId,target=navButtons().find(b=>b.dataset.view===kind);
      const selected=data?.data.rows.find(g=>g.key===selectedGroup),allowed=kind==='reports'?data?.data.model.reportState==='ready'&&selected?.formats.some(r=>String(r.id)===id):kind==='actions'&&data?.data.model.actionState==='ready'&&selected?.actions.some(a=>String(a.id)===id);
      if(!allowed||!target||!permitted(target)){centerStatus.textContent='El registro ya no está disponible en el alcance actual.';return}
      hideDialog(centerDialog);if(!openModule(target))return;try{if(kind==='reports')window.openReport?.(id);else window.openWorkspaceAction?.(id)}catch{centerStatus.textContent='No se pudo abrir el registro. Consulta el módulo original.'}
    });
    centerDialog.addEventListener('close',()=>{centerSummary.replaceChildren();centerTable.replaceChildren();centerDrill.replaceChildren();selectedGroup=''});
    // v28 · presentación visual con el mismo corte autorizado de v25.
    ui.v28=true;
    const presentationDialog=makeDialog('v28Presentation','Presentación ejecutiva','REUNIONES DE SEGURIDAD');
    presentationDialog.classList.add('v26-wide');
    const presentationBody=document.createElement('div');presentationBody.className='v28-presentation-body';
    presentationBody.innerHTML='<p id="v28PresentationInfo" class="v22-desc"></p><div id="v28Slide" class="v28-slide" role="img" aria-label="Diapositiva"></div><div class="v28-slide-controls"><button type="button" class="secondary" id="v28Prev">← Anterior</button><strong id="v28SlideCount"></strong><button type="button" class="secondary" id="v28Next">Siguiente →</button></div><div class="v25-report-footer"><button type="button" class="secondary" id="v28Back">Volver a opciones</button><button type="button" class="primary" id="v28Download">Descargar PowerPoint (.pptx)</button></div><p class="v22-desc" id="v28Status" role="status"></p>';
    presentationDialog.append(presentationBody);
    const slideBox=by('v28Slide'),slideCount=by('v28SlideCount'),presentationInfo=by('v28PresentationInfo'),presentationStatus=by('v28Status');
    let slides=[],slideIndex=0,slidesContext='',presentationBusy=false;
    function presentationContext(){return JSON.stringify([exportContext(),by('v28IncludeEvidence').checked])}
    function buildSlides(){
      const payload=currentReport();if(!availableReport(payload)||typeof window.SMExecutiveSlides!=='function')return null;
      const source=authorizedExecutive({...reportSelection(),includeEvidence:by('v28IncludeEvidence').checked});if(!source)return null;
      const groups=commandCenter(source,visibleOps(source),'department')?.rows||[];
      const evidence=by('v28IncludeEvidence').checked&&source.reportsState==='ready'?source.evidence||[]:[];
      const result=window.SMExecutiveSlides(payload,groups,evidence);
      return {payload,slides:result,requestedEvidence:by('v28IncludeEvidence').checked,imageCount:result.flatMap(s=>s.shapes).filter(s=>s.kind==='image').length};
    }
    function clearPresentation(){slides=[];slideIndex=0;slidesContext='';slideBox.replaceChildren();presentationInfo.textContent='';presentationStatus.textContent='';slideCount.textContent=''}
    function renderSlide(){
      const s=slides[slideIndex];if(!s)return;slideBox.replaceChildren();slideBox.setAttribute('aria-label',s.title);
      const ns='http://www.w3.org/2000/svg',make=(tag,attrs)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));return el};
      const svg=make('svg',{viewBox:'0 0 1280 720',role:'img','aria-label':s.title});
      for(const shape of s.shapes){
        if(shape.kind==='rect')svg.append(make('rect',{x:shape.x,y:shape.y,width:shape.w,height:shape.h,fill:'#'+shape.fill}));
        else if(shape.kind==='image'&&/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(shape.data))svg.append(make('image',{x:shape.x,y:shape.y,width:shape.w,height:shape.h,href:shape.data}));
        else if(shape.kind==='text'){const text=make('text',{x:shape.x,y:shape.y+shape.size*.87,fill:'#'+shape.color,'font-size':shape.size,'font-family':'Arial, sans-serif','font-weight':shape.bold?'700':'400'});shape.lines.forEach((l,i)=>{const t=make('tspan',{x:shape.x,dy:i?shape.size*1.04:0});t.textContent=l;text.append(t)});svg.append(text)}
      }
      slideBox.append(svg);slideCount.textContent=(slideIndex+1)+' de '+slides.length+' · '+s.title;by('v28Prev').disabled=slideIndex===0;by('v28Next').disabled=slideIndex===slides.length-1;by('v28Download').disabled=presentationBusy;
    }
    function openPresentation(){
      if(!reportDialog.open)return;
      let data;try{data=buildSlides()}catch(error){reportStatus.textContent='No se pudo preparar: '+String(error.message||error);return}
      if(!data||!data.slides.length){reportStatus.textContent='Aún no hay datos consultables para la presentación.';return}
      hideDialog(reportDialog);if(!showDialog(presentationDialog))return;
      slides=data.slides;slideIndex=0;slidesContext=presentationContext();presentationStatus.textContent='';
      presentationInfo.textContent=data.payload.first+' a '+data.payload.last+' · '+data.payload.scopeLabel+' · '+slides.length+' diapositivas'+(data.requestedEvidence?' · '+(data.imageCount?data.imageCount+' evidencias incluidas':'No se encontraron fotografías disponibles en los datos consultados'):' · Sin fotografías por defecto');
      renderSlide();
    }
    function navigateSlide(delta){if(!presentationDialog.open)return;if(presentationContext()!==slidesContext||!authorizedExecutive(reportSelection())){hideDialog(presentationDialog);clearPresentation();return}slideIndex=Math.max(0,Math.min(slides.length-1,slideIndex+delta));renderSlide()}
    by('v28Prev').addEventListener('click',()=>navigateSlide(-1));by('v28Next').addEventListener('click',()=>navigateSlide(1));
    presentationDialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();navigateSlide(e.key==='ArrowRight'?1:-1)}});
    by('v28Back').addEventListener('click',()=>{hideDialog(presentationDialog);clearPresentation();if(showDialog(reportDialog))drawReportPreview()});
    by('v28Download').addEventListener('click',()=>{
      if(presentationBusy||!presentationDialog.open||presentationContext()!==slidesContext)return;
      presentationBusy=true;by('v28Download').disabled=true;
      try{const data=buildSlides();if(!data||!data.slides.length||presentationContext()!==slidesContext)throw Error('Cambió el alcance o la sesión.');const bytes=window.generateExecutivePresentation(data.slides),filename='Centinela_Presentacion_'+(data.payload.mode==='weekly'?'Semanal_':'Mensual_')+data.payload.first+'_a_'+data.payload.last+'.pptx';
        const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);presentationStatus.textContent='Presentación generada: '+filename+'. El texto, las barras y las figuras son editables en PowerPoint.';
      }catch(error){presentationStatus.textContent='No se pudo generar: '+String(error.message||error)}finally{presentationBusy=false;by('v28Download').disabled=false}
    });
    presentationDialog.addEventListener('close',clearPresentation);
    by('v28OpenPresentation').addEventListener('click',openPresentation);
    // v45: tablero de operaciones, sobre las mismas proyecciones autorizadas.
    ui.v45=true;
    let calendarDay='';
    const v45Empty=message=>'<p class="v45-empty">'+safeText(message)+'</p>';
    const v45Icon=name=>icon(name).outerHTML;
    function v45Risk(source,user){
      const ctx=window.SMFieldWorkspace?.(),C=window.SMFieldCore,o=window.SMSafetyOpsUI?.state;
      if(!navButtons().some(b=>b.dataset.view==='advancedFindings')||!(user.role==='admin'||user.permissions?.actions===true))return {state:'denied',bins:[],total:0};
      if(!source||!C||ctx?.accountId!==user.id||!o?.loaded||o.accountId!==user.id)return {state:'loading',bins:[],total:0};
      if(o.unavailableCollections?.includes('findings')||!Array.isArray(o.data?.findings))return {state:'error',bins:[],total:0};
      const depts=window.SMDepartments?.catalog?.()||window.SM_DEPARTMENTS||window.SAFETY?.departments||[];
      const bins=[['Crítico','red',0],['Alto','orange',0],['Medio','amber',0],['Bajo','green',0],['Sin clasificar','gray',0]];
      const rows=C.scoped(o.data.findings,{account:ctx.scope,supervisor:ctx.query,user}).filter(r=>{
        const dep=C.areaOf(r,depts);
        if(user.role!=='admin'&&user.restrictUnits&&!depts.some(d=>d.id===dep.departmentId&&C.departmentAllowed(user,d)))return false;
        const label=dep.departmentId?(window.SAFETY?.departmentName?.(dep.departmentId)||dep.departmentId):'Sin departamento asignado';
        return (!executiveDepartment||normalize(label)===normalize(executiveDepartment))&&!['cerrado','cerrada','cancelado','cancelada','descartado','descartada'].includes(normalize(r.status));
      });
      for(const r of rows){const risk=normalize(r.risk||r.riskLevel);const bin=bins.find(b=>normalize(b[0])===risk)||bins[4];bin[2]++}
      return {state:'ready',bins,total:rows.length};
    }
    function v45Calendar(source,m){
      if(!source?.first||!validDay(source.first)||!validDay(source.last)||source.first.slice(0,7)!==source.last.slice(0,7))return {days:[],offset:0};
      const days=[];
      for(let d=source.first;d<=source.last;d=plusDays(d,1)){
        const reports=m.reportState==='ready'?(source.reportRows||[]).filter(r=>validDay(r.date)===d):[];
        const actions=m.actionState==='ready'?(source.actionRows||[]).filter(a=>validDay(a.due)===d&&!['cerrado','cancelado'].includes(normalize(a.status))):[];
        days.push({day:d,formats:reports.length,actions:actions.length,late:d<m.today&&actions.length>0});
      }
      return {days,offset:(new Date(source.first+'T00:00:00Z').getUTCDay()+6)%7};
    }
    function v45Panel(title,subtitle,ico,body,link='',cls=''){
      return '<article class="v45-panel '+cls+'"><div class="v45-panel-head"><div><h3>'+v45Icon(ico)+safeText(title)+'</h3><p>'+safeText(subtitle)+'</p></div>'+link+'</div>'+body+'</article>';
    }
    function v45Button(module,label,ico,tone='blue'){
      return navButtons().some(b=>b.dataset.view===module)?'<button type="button" data-exec-module="'+module+'" class="v45-shortcut" data-tone="'+tone+'">'+v45Icon(ico)+'<span>'+safeText(label)+'</span></button>':'';
    }
    function v45Metric(label,value,sub,ico,tone,module){
      const enabled=navButtons().some(b=>b.dataset.view===module);
      return '<'+(enabled?'button type="button" data-exec-module="'+module+'"':'article')+' class="v45-kpi" data-tone="'+tone+'"><span class="v45-kpi-top"><span class="v45-kpi-icon">'+v45Icon(ico)+'</span><span>'+safeText(label)+'</span></span><strong>'+safeText(value)+'</strong><small>'+safeText(sub)+'</small></'+(enabled?'button':'article')+'>';
    }
    function v45Trend(trend,state){
      if(state!=='ready')return v45Empty(stateText(state));
      if(!trend?.some(g=>g.percent!==null))return v45Empty('Sin metas asignadas en los últimos seis meses.');
      const pts=trend.map((g,i)=>({x:38+i*57,y:g.percent===null?null:133-Math.min(100,Math.max(0,g.percent))*1.02,...g}));
      const line=pts.map((p,i)=>p.y===null?'':(i===0||pts[i-1].y===null?'M':'L')+p.x+' '+p.y).join(' ');
      return '<svg class="v45-trend" viewBox="0 0 348 165" role="img" aria-label="Cumplimiento mensual acreditado">'+[0,25,50,75,100].map(n=>'<line x1="32" x2="330" y1="'+(133-n*1.02)+'" y2="'+(133-n*1.02)+'" class="v45-gridline"/><text x="26" y="'+(136-n*1.02)+'" text-anchor="end">'+n+'%</text>').join('')+'<path d="'+line+'" fill="none" stroke="var(--v45-blue)" stroke-width="2.8" stroke-linejoin="round"/>'+pts.map(p=>(p.y===null?'':('<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="var(--surface)" stroke="var(--v45-blue)" stroke-width="2"><title>'+safeText(p.month+': '+p.credit+' de '+p.goal)+'</title></circle><text class="v45-trend-value" x="'+p.x+'" y="'+(p.y-9)+'" text-anchor="middle">'+p.percent+'%</text>'))+'<text x="'+p.x+'" y="151" text-anchor="middle">'+safeText(new Intl.DateTimeFormat('es-MX',{month:'short',timeZone:'UTC'}).format(new Date(p.month+'-15T12:00:00Z')))+(p.y===null?' —':'')+'</text>').join('')+'</svg><p class="v45-foot">— Sin meta · cálculo con los datos actualmente disponibles.</p>';
    }
    function v45Render(source,m,groups,risk,cal,user){
      const R=m.reportState==='ready',A=m.actionState==='ready',P=m.programState==='ready',counts=m.actionCounts;
      const dateLabel=m.period&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m.period)?new Intl.DateTimeFormat('es-MX',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m.period+'-15T12:00:00Z')):'Periodo seleccionado';
      const depts=[...new Set([...(source?.departments||[]),...groups.map(g=>g.label),...(executiveDepartment?[executiveDepartment]:[])])].sort((a,b)=>a.localeCompare(b,'es'));
      const programGroups=groups.filter(g=>g.goal>0);
      const depBars=P?(programGroups.length?'<div class="v45-dept-bars">'+programGroups.map(g=>'<button type="button" data-v45-group="'+safeText(g.key)+'" title="'+safeText(g.label+': '+g.credit+' de '+g.goal)+'"><span>'+safeText(g.label)+'</span><span class="v45-track"><i style="width:'+g.percent+'%" data-level="'+(g.percent>=100?'green':g.percent>=80?'blue':'amber')+'"></i></span><strong>'+g.percent+'%</strong></button>').join('')+'</div>':v45Empty('Sin programa asignado para estos departamentos.')):v45Empty(stateText(m.programState));
      let pos=0;
      const riskGradient=risk.total?risk.bins.filter(b=>b[2]).map(b=>{const start=pos;pos+=b[2]/risk.total*100;return 'var(--v45-'+b[1]+') '+start+'% '+pos+'%'}).join(','):'var(--line) 0% 100%';
      const riskChart=risk.state==='ready'?'<div class="v45-risk"><div class="v45-donut" style="background:conic-gradient('+riskGradient+')" role="img" aria-label="'+risk.total+' hallazgos abiertos"><div><strong>'+risk.total+'</strong><small>Abiertos</small></div></div><div class="v45-legend">'+risk.bins.map(([label,tone,n])=>'<div><i data-color="'+tone+'"></i><span>'+label+'</span><strong>'+n+'</strong></div>').join('')+'</div></div>'+(!risk.total?v45Empty('Sin hallazgos abiertos en la fuente consultada.'):''):v45Empty(stateText(risk.state));
      const matrix=groups.length?'<div class="v45-table-wrap"><table class="v45-table"><thead><tr><th>Departamento</th><th>Meta</th><th>Acreditadas</th><th>Pendientes</th><th>Vencidas*</th><th>Cumplimiento</th></tr></thead><tbody>'+groups.map(g=>'<tr><td><button type="button" data-v45-group="'+safeText(g.key)+'">'+safeText(g.label)+'</button></td><td>'+cell(m.programState,g.goal||'—')+'</td><td>'+cell(m.programState,g.credit)+'</td><td>'+cell(m.programState,g.goal?g.goal-g.credit:'—')+'</td><td>'+cell(m.actionState,g.overdue)+'</td><td><span class="v45-chip" data-tone="'+(g.percent===null?'gray':g.percent>=100?'green':g.percent>=80?'blue':'amber')+'">'+cell(m.programState,g.percent===null?'Sin meta':g.percent+'%')+'</span></td></tr>').join('')+'</tbody><tfoot><tr><th>Total</th><td>'+cell(m.programState,m.goal||'—')+'</td><td>'+cell(m.programState,m.credit)+'</td><td>'+cell(m.programState,m.goal?m.goal-m.credit:'—')+'</td><td>'+cell(m.actionState,counts.overdue)+'</td><td>'+cell(m.programState,m.percent===null?'Sin meta':m.percent+'%')+'</td></tr></tfoot></table></div>':v45Empty('No hay departamentos con actividad en este periodo.');
      const actionBars=A?(m.actionTotal?[['Cerradas','closed','green'],['Por verificar (resto)','verify','blue'],['Otras pendientes','pending','gray'],['Vencen en 7 días','soon','amber'],['Vencidas','overdue','red'],['Canceladas','canceled','gray']].map(([label,k,tone])=>bar(label,counts[k],m.actionTotal,tone)).join(''):v45Empty('Sin acciones registradas en el alcance.')):v45Empty(stateText(m.actionState));
      if(!cal.days.some(d=>d.day===calendarDay))calendarDay=cal.days.some(d=>d.day===m.today)?m.today:cal.days[0]?.day||'';
      const chosen=cal.days.find(d=>d.day===calendarDay);
      const calendar=cal.days.length&&(R||A)?'<div class="v45-cal"><div class="v45-cal-title">'+safeText(dateLabel)+'</div><div class="v45-cal-grid">'+['L','M','M','J','V','S','D'].map(d=>'<span>'+d+'</span>').join('')+'<span></span>'.repeat(cal.offset)+cal.days.map(d=>'<button type="button" data-v45-day="'+d.day+'" aria-pressed="'+(d.day===calendarDay)+'" aria-label="'+safeText(d.day+': '+(R?d.formats+' formatos':'formatos no disponibles')+', '+(A?d.actions+' compromisos':'acciones no disponibles'))+'">'+Number(d.day.slice(8))+'<small>'+(d.formats?'<i data-color="blue"></i>':'')+(d.actions?'<i data-color="'+(d.late?'red':'amber')+'"></i>':'')+'</small></button>').join('')+'</div><div class="v45-cal-detail"><strong>'+safeText(chosen?.day||'')+'</strong><span>'+safeText((R?(chosen?.formats||0)+' formatos':'Formatos no disponibles')+' · '+(A?(chosen?.actions||0)+' vencimientos':'Acciones no disponibles'))+'</span></div></div>':v45Empty('Calendario no disponible para el alcance actual.');
      const alertRows=A?(m.deadlines.length?'<div class="v45-alert-list">'+m.deadlines.map(d=>'<'+(d.id&&navButtons().some(b=>b.dataset.view==='actions')?'button type="button" data-v45-action="'+safeText(d.id)+'"':'article')+' class="v45-alert" data-tone="'+(d.bucket==='overdue'?'red':'amber')+'">'+v45Icon(d.bucket==='overdue'?'alert':'calendar')+'<span><strong>'+safeText(d.folio||'Sin folio')+' · '+(d.bucket==='overdue'?'Vencida':'Próxima')+'</strong><small>'+safeText(d.description||'Acción de seguridad')+'</small><small>'+safeText(d.due+' · '+(d.owner||'Sin responsable'))+'</small></span></'+(d.id&&navButtons().some(b=>b.dataset.view==='actions')?'button':'article')+'>').join('')+'</div>':v45Empty('Sin compromisos vencidos o próximos (7 días) en la consulta.')):v45Empty(stateText(m.actionState));
      const critical=risk.state==='ready'?risk.bins[0][2]:'—';
      const opsNote=m.opsState==='ready'||m.opsState==='partial'?m.criticalAlerts+' críticas · '+m.highAlerts+' altas'+(m.opsState==='partial'?' · Consulta parcial':''):stateText(m.opsState);
      const accessibleNew=navButtons().some(b=>b.dataset.view==='reports')&&(user.role==='admin'||user.permissions?.edit_reports===true)&&by('newReport');
      executive.innerHTML='<header class="v45-banner"><div><span>SIERRA MADRE · SEGURIDAD INDUSTRIAL</span><h2 id="v24ExecutiveTitle">Centro de control</h2><p>Gestión preventiva, hallazgos y cumplimiento</p><small>'+safeText(source?.scopeLabel||'Alcance autorizado')+' · '+safeText(dateLabel)+'</small></div><div class="v45-banner-actions"><button type="button" id="v26CenterOpen">'+v45Icon('chart')+' Centro de mando</button><button type="button" id="v25ReportOpen">'+v45Icon('file')+' Reportes y presentaciones</button></div></header>'
        +'<div class="v45-toolbar"><label>Departamento <select id="v45Department"><option value="">Todos los departamentos</option>'+depts.map(d=>'<option value="'+safeText(d)+'" '+(d===executiveDepartment?'selected':'')+'>'+safeText(d)+'</option>').join('')+'</select></label><span>'+v45Icon('calendar')+' '+safeText(dateLabel)+'</span><small>Consulta local · datos autorizados</small></div>'
        +'<div class="v24-signal v45-signal" data-tone="'+m.signal+'"><span class="v24-signal-dot" aria-hidden="true"></span><div><strong>'+safeText(m.signalTitle)+'</strong><p>'+safeText(m.signalDetail)+(m.incomplete?' · Alcance incompleto.':'')+' No sustituye una evaluación en campo.</p></div></div>'
        +'<div class="v45-kpis">'+v45Metric('Actividades programadas',showValue(m.programState,m.goal),P?'Meta mensual asignada':stateText(m.programState),'clipboard','blue','program')
        +v45Metric('Formatos finalizados',showValue(m.reportState,m.reportCounts.done),R?m.reportCounts.draft+' borradores':stateText(m.reportState),'clipboardCheck','green','reports')
        +v45Metric('Cumplimiento',P?(m.percent===null?'Sin meta':m.percent+'%'):'—',P?m.credit+' actividades acreditadas':stateText(m.programState),'target','green','progress')
        +v45Metric('Pendientes de meta',P?(m.goal?m.goal-m.credit:'—'):'—',P?(m.goal?'Por acreditar':'Sin meta asignada'):stateText(m.programState),'calendar','amber','program')
        +v45Metric('Acciones vencidas',showValue(m.actionState,counts.overdue),A?counts.soon+' próximas':stateText(m.actionState),'alert','red','actions')
        +v45Metric('Hallazgos críticos',critical,risk.state==='ready'?'Abiertos · alcance actual':stateText(risk.state),'shield','red','advancedFindings')+'</div>'
        +'<div class="v45-charts">'+v45Panel('Cumplimiento por departamento','Crédito acreditado / meta','chart',depBars,moduleButton('progress','Avances'),'v45-compliance')+v45Panel('Clasificación de riesgo','Hallazgos abiertos · alcance actual','shield',riskChart,moduleButton('advancedFindings','Ver hallazgos'))+v45Panel('Evolución del cumplimiento','Últimos seis meses del periodo seleccionado','chart',v45Trend(source?.trend,m.programState))+'</div>'
        +'<div class="v45-lower">'+v45Panel('Matriz de cumplimiento','Meta mensual por departamento','building',matrix+'<p class="v45-foot">* Acciones vencidas. La meta se acredita por responsable y actividad.</p>','', 'v45-matrix')
        +v45Panel('Semáforo de acciones','Estados sin duplicar registros','check',actionBars+(A&&m.undated?'<p class="v45-foot">'+m.undated+' acción(es) sin fecha válida.</p>':''),moduleButton('actions','Seguimiento'))
        +v45Panel('Calendario de actividades','Formatos y compromisos por fecha','calendar',calendar,window.SMFieldUI?'<button type="button" class="v24-link" data-v45-calendar>Calendario completo →</button>':'')
        +v45Panel('Alertas y compromisos','Vencidos y próximos 7 días','bell',alertRows+'<p class="v45-foot">Alertas operativas: '+safeText(opsNote)+'</p>'+moduleButton('opsAlerts','Todas las alertas'),moduleButton('actions','Ver acciones'),'v45-alert-panel')+'</div>'
        +v45Panel('Accesos rápidos','Continúa tu flujo de trabajo','dashboard','<div class="v45-shortcuts">'+(accessibleNew?'<button type="button" class="v45-shortcut" data-v45-new data-tone="blue">'+v45Icon('clipboard')+'<span>Nuevo formato</span></button>':'')+v45Button('advancedFindings','Gestionar hallazgos','alert','red')+v45Button('actions','Seguimiento de acciones','check','amber')+v45Button('program','Programa mensual','calendar')+v45Button('progress','Reporte de avances','chart','green')+(navButtons().some(b=>b.dataset.view==='notices')?'<button type="button" class="v45-shortcut" id="v27ShiftOpen" data-tone="gold">'+v45Icon('users')+'<span>Entregas de turno</span></button>':'')+'</div>')
        +'<p class="v45-foot">Corte de plazos: '+safeText(m.today)+' (México). Los hallazgos abiertos corresponden al estado actual, no a una reconstrucción histórica. Ausencia de registros no implica ausencia de riesgo.</p>';
      dashboard.dataset.v24Reports=String(R&&!executiveDepartment&&navButtons().some(b=>b.dataset.view==='reports'));
    }
    let executiveSignature='';
    function updateExecutive(){
      const user=window.AUTH?.user;
      if(root.hidden||!user||user.active===false||(user.role!=='admin'&&user.permissions?.dashboard!==true)){
        if(presentationDialog.open){hideDialog(presentationDialog);clearPresentation()}if(centerDialog.open)hideDialog(centerDialog);if(centerSummary.childNodes.length)centerSummary.replaceChildren();if(centerTable.childNodes.length)centerTable.replaceChildren();if(centerDrill.childNodes.length)centerDrill.replaceChildren();if(reportDialog.open)hideDialog(reportDialog);if(reportPreview.childNodes.length)reportPreview.replaceChildren();
        if(executive.childNodes.length)executive.replaceChildren();executiveSignature='';dashboard.dataset.v24Reports='false';if(!executive.hidden)executive.hidden=true;return;
      }
      if(dashboard.hidden)return;
      if(executive.hidden)executive.hidden=false;
      const verified=authorizedExecutive({includeTrend:true});
      const scope=verified?visibleOps(verified):{state:'loading',alerts:[]};
      const m=summarizeExecutive(verified,scope);
      const risk=v45Risk(verified,user),groups=commandCenter(verified,scope)?.rows||[],calendar=v45Calendar(verified,m);
      if(risk.state==='ready'&&risk.bins[0][2]){m.signal='red';m.signalTitle='Atención prioritaria';m.signalDetail='Existen hallazgos críticos abiertos en el alcance autorizado.'}
      const signature=JSON.stringify([user.id,user.permissions,executiveDepartment,calendarDay,m,risk,groups,calendar,verified?.scopeLabel,verified?.departments,verified?.trend,navButtons().map(b=>b.dataset.view),!!window.SMFieldUI,centerDialog.open?verified?.annualByMonth:null,centerDialog.open?window.SMSafetyOpsUI?.state?.data?.recurrences?.map(r=>[r.id,r.status,r.departmentId]):null]);
      if(signature===executiveSignature)return;executiveSignature=signature;if(centerDialog.open)drawCenter();if(presentationDialog.open&&presentationContext()!==slidesContext){hideDialog(presentationDialog);clearPresentation()}
      v45Render(verified,m,groups,risk,calendar,user);
    }
    executive.addEventListener('change',event=>{if(event.target.id==='v45Department'){executiveDepartment=event.target.value;executiveSignature='';updateExecutive();by('v45Department')?.focus()}});
    executive.addEventListener('click',event=>{
      if(event.target.closest('#v27ShiftOpen')){const target=navButtons().find(b=>b.dataset.view==='notices');if(target&&openModule(target))by('v27ShiftTab')?.click();return}
      if(event.target.closest('#v26CenterOpen')){openCenter();return}
      if(event.target.closest('#v25ReportOpen')){openReportDialog();return}
      const group=event.target.closest('[data-v45-group]'),day=event.target.closest('[data-v45-day]'),action=event.target.closest('[data-v45-action]');
      if(group){const key=group.dataset.v45Group,source=authorizedExecutive();if(source&&commandCenter(source,visibleOps(source)).rows.some(g=>g.key===key)){openCenter();if(centerDialog.open){selectedGroup=key;drawCenter();centerDrill.scrollIntoView?.({block:'nearest'})}}return}
      if(day){calendarDay=day.dataset.v45Day;executiveSignature='';updateExecutive();[...executive.querySelectorAll('[data-v45-day]')].find(b=>b.dataset.v45Day===calendarDay)?.focus();return}
      if(action){const id=action.dataset.v45Action,source=authorizedExecutive(),target=navButtons().find(b=>b.dataset.view==='actions');if(source?.actionsState==='ready'&&source.actionRows.some(a=>String(a.id)===id)&&target&&openModule(target))window.openWorkspaceAction?.(id);return}
      if(event.target.closest('[data-v45-calendar]')){if(authorizedExecutive())window.SMFieldUI?.open('calendar');return}
      if(event.target.closest('[data-v45-new]')){const user=window.AUTH?.user;if(authorizedExecutive()&&navButtons().some(b=>b.dataset.view==='reports')&&(user.role==='admin'||user.permissions?.edit_reports===true))by('newReport')?.click();return}
      const link=event.target.closest('[data-exec-module]');if(!link)return;const target=navButtons().find(b=>b.dataset.view===link.dataset.execModule);if(target)openModule(target)
    });
    window.addEventListener('sm:executive',updateExecutive);
    updateGroups();updateNotices();decorateActions();updateExecutive();
    let scheduled=false;
    const refresh=()=>{if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;updateGroups();updateNotices();decorateActions();updateExecutive();if(root.hidden){if(presentationDialog.open){hideDialog(presentationDialog);clearPresentation()}if(centerDialog.open)hideDialog(centerDialog);if(centerSummary.childNodes.length)centerSummary.replaceChildren();if(centerTable.childNodes.length)centerTable.replaceChildren();if(centerDrill.childNodes.length)centerDrill.replaceChildren();if(reportDialog.open)hideDialog(reportDialog);if(reportPreview.childNodes.length)reportPreview.replaceChildren();if(quickDialog.open)hideDialog(quickDialog);if(quickBody.childNodes.length)quickBody.replaceChildren();setMore(false);if(searchDialog.open)hideDialog(searchDialog);if(prefsDialog.open)hideDialog(prefsDialog);query.value='';if(results.childNodes.length)results.replaceChildren();if(!quota.hidden)quota.hidden=true}})};
    const observer=new MutationObserver(mutations=>{if(mutations.some(m=>!m.target.closest?.('.session-timer')))refresh()});
    observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
    if(by('accessScreen'))observer.observe(by('accessScreen'),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
    ui.v48=true;
    window.addEventListener('sm:auth',()=>{executiveDepartment='';calendarDay='';if(presentationDialog.open)hideDialog(presentationDialog);clearPresentation();if(centerDialog.open)hideDialog(centerDialog);centerSummary.replaceChildren();centerTable.replaceChildren();centerDrill.replaceChildren();if(reportDialog.open)hideDialog(reportDialog);reportPreview.replaceChildren();reportStatus.textContent='';executiveSignature='';executive.replaceChildren();dashboard.dataset.v24Reports='false';lastActive=null;if(quickDialog.open)hideDialog(quickDialog);if(quickBody.childNodes.length)quickBody.replaceChildren();setMore(false);if(searchDialog.open)hideDialog(searchDialog);if(prefsDialog.open)hideDialog(prefsDialog);if(!quota.hidden)quota.hidden=true;query.value='';if(results.childNodes.length)results.replaceChildren();refresh()});
    window.addEventListener('sm:live',refresh);
  });
})();
