import pathlib,shutil,json
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
out=pathlib.Path("capturas")
out.mkdir(exist_ok=True)
writes=[];errors=[]
def route(r):
 u=urlsplit(r.request.url)
 if r.request.method!="GET" or u.path.startswith('/api'):writes.append(u.path);return r.abort()
 if u.netloc=='www.gstatic.com':return r.fulfill(body=pathlib.Path('QA/mock.js').read_text(),content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'})
 f=pathlib.Path(u.path[1:])
 if u.netloc!='centinela.test' or '..' in f.parts or not f.is_file():return r.abort()
 return r.fulfill(path=f)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which("google-chrome"))
 p=b.new_page(viewport={"width":1366,"height":860},service_workers='block')
 p.route('**/*',route);p.set_default_timeout(3000)
 p.on('dialog',lambda d:d.accept())
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('https://centinela.test/manual/manual.html')
 assert p.locator('a[href="curso.html"]').count()==1
 p.goto('https://centinela.test/manual/curso.html')
 def shot(n):p.screenshot(path=out/(n+'.jpg'),type='jpeg')
 def click(k):p.locator('#'+k).click()
 def width(w):
  p.set_viewport_size({"width":w,"height":850})
  diff=p.evaluate('document.documentElement.scrollWidth-innerWidth')
  assert diff<=1,(w,diff)
 shot('inicio')
 print('errors',errors,flush=True)
 assert p.locator('[data-i]').count()==17
 click('test');assert p.locator('#start').count()==0;click('pending')
 width(390);click('large');click('dark');width(320);shot('movil')
 click('large');click('dark')
 def fill(i,wrong=False):
  if p.locator('#add').count():click('add')
  p.evaluate("""([i,bad])=>{const exam=i>=17,item=exam?finals[i-17]:lessons[i],t=SAFETY.types.find(x=>x.id===item[0]);
   const f=document.getElementById('exercise');
   const v={date:'2027-04-10',shift:'Día / Turno 1',supervisor:'Demo',department:'Mantenimiento',place:item[2].location||item[3]?.place||({areaMina:'Mina',areaPlanta:'Planta',eppPlant:'Planta'}[item[0]]||'Taller'),kpi:'2 · Supervisor',...item[2]};
   if(exam)v.template=t.name;
   if(i===0)v.evidence='Entrega de turno';
   for(const [k,s] of Object.entries(item[3]||{}))v['row_'+k]=s;
   for(const el of f.elements){
    let k=el.name;if(!k)continue;
    if(k.startsWith('check')){const j=Number(k.slice(5)),fail=j==={pst:4,area:5,areaPlanta:0,areaMina:3,veo:0}[t.id];v[k]=t.id==='pst'?(fail?'No':'Sí'):(fail?'No cumple':'Cumple')}
    if(k.startsWith('row_epp'))v[k]=k==='row_epp1'?(t.id==='eppPlant'?'M · Malo':'E · Entregado o reposición'):'B · Bueno';
    if(v[k]===undefined)throw Error(k);el.value=v[k];if(!el.value)throw Error('rejected '+k);
   }
   if(bad)f.elements.supervisor.value='Otro';
   f.dispatchEvent(new Event('input',{bubbles:true}))
  }""",[i,wrong])
 for i in range(17):
  p.locator('[data-i="'+str(i)+'"]').click()
  width([320,390,768,1366][i%4])
  click('finish');assert p.locator('#feedback .note').is_visible()
  fill(i)
  if i==0:
   click('draft');p.reload();p.locator('[data-i="0"]').click();click('recover')
   assert p.locator('[name="person"]').input_value()=='Ana'
  if i in (5,9,15):shot('ficha'+str(i))
  click('finish')
  if not p.locator('#next').count():print('FAILED',i,p.locator('#feedback').inner_text(),errors,flush=True)
  assert p.locator('#next').count()==1
  click('home');assert p.locator('.done').count()==i+1
  print('PASS',i+1,flush=True)
 assert p.locator('a[href="instructor.pdf"]').count()==1
 for attempt in range(4):
  width(1366);click('test')
  if attempt==0:p.locator('#code').fill('SUP-07')
  click('start');p.locator('#sendQuiz').wait_for();assert p.locator('fieldset').count()==17
  click('sendQuiz');assert p.locator('#quiz').is_visible()
  p.evaluate("""n=>{for(let i=0;i<17;i++)document.querySelector('input[name=q'+i+'][value="'+(i<[0,17,13,14][n]?5:6)+'"]').click()}""",attempt)
  p.reload();assert p.locator('input:checked').count()==17
  click('sendQuiz')
  for i in range(17,20):
   fill(i,attempt<2 and i==17);click('finish')
  shot('resultado'+str(attempt))
  print(p.locator('.hero').inner_text(),flush=True)
  assert ('Aprobado' if attempt==3 else 'Requiere refuerzo') in p.locator('.hero').inner_text()
  assert ('3/3' if attempt>=2 else '2/3') in p.locator('.hero').inner_text()
  p.pdf(path=out/('informe'+str(attempt)+'.pdf'),format='Letter')
  assert 'Registrado' in p.locator('#delivery').inner_text(),p.locator('#delivery').inner_text()
  click('return')
 click('clear');assert not p.locator('.done').count()
 print('writes',writes,'errors',errors)
 assert not writes and not errors

 center='https://centinela.test/manual/centro.html'
 p.goto(center)
 print(p.locator('#info').inner_text(),errors,flush=True)
 assert p.locator('#panel').is_hidden() and 'exclusivo' in p.locator('#info').inner_text()
 p.evaluate("localStorage.uid='ad'");p.reload()
 print(p.locator('#stats').inner_text(),p.locator('#info').inner_text(),errors,flush=True)
 assert p.locator('#stats b').all_inner_texts()==['3','1','2','33 %']
 assert '4 intentos' in p.locator('#people').inner_text()
 assert p.locator('#mistakes .err').count()==17
 for w in (320,390,768,1366):width(w)
 p.locator('#sync summary').click()
 audit=p.locator('#audit').inner_text()
 assert '2 cuentas activas' in audit and '4 visibles de 4 recibidos' in audit and 'Sin vínculo en el directorio · 1' in audit
 p.locator('#sync summary').click()
 shot('centro')
 p.evaluate("window.notifyCenter()")
 click('big');click('contrast');width(320);click('big');click('contrast');width(1366)
 p.select_option('#area','Mina');assert '50 %' in p.locator('#stats').inner_text()
 p.select_option('#status','Pendiente');assert p.locator('#people .row').count()==1
 p.locator('[data-person]').first.click()
 sample=p.evaluate("Object.values(JSON.parse(localStorage.events)).at(-1).data")
 def upload(v):p.locator('#file').set_input_files({'name':'curso.json','mimeType':'application/json','buffer':json.dumps(v).encode()})
 upload({});assert 'inválido' in p.locator('#message').inner_text()
 upload(sample);assert 'ya está' in p.locator('#message').inner_text()
 sample['ticket']=p.evaluate('crypto.randomUUID()')
 upload(sample);p.locator('article').first.wait_for()
 click('back');assert '100 %' in p.locator('#stats').inner_text()
 p.select_option('#status','');p.locator('[data-person]').first.click()
 assert p.locator('article').count()==4 and p.locator('[data-issue]').count()==1
 p.locator('[data-issue]').click();p.locator('.cert').wait_for()
 width(320);width(1366);shot('constancia')
 p.pdf(path='capturas/constancia.pdf',format='Letter')
 import zxingcpp,io
 from PIL import Image
 qr=zxingcpp.read_barcode(Image.open(io.BytesIO(p.locator('.cert svg').screenshot())))
 assert qr.text==p.url
 p.reload();assert p.locator('.cert').is_visible()
 p.goto(center+'#falso');p.get_by_text('Folio sin validar').wait_for()
 p.evaluate("localStorage.empty='1'");p.goto(center);p.reload()
 p.locator('#sync summary').click()
 assert '0 visibles de 4 recibidos' in p.locator('#audit').inner_text() and 'sin asociar o inválidos · 4' in p.locator('#audit').inner_text()
 print('PASS detección de 4 intentos de cuenta sin asociar y 1 importación válida')
 p.evaluate("localStorage.removeItem('events')");p.reload()
 p.locator('#sync summary').click()
 assert 'Sin cuentas de supervisor activas' in p.locator('#audit').inner_text() and '0 visibles de 0 recibidos' in p.locator('#audit').inner_text()
 print('PASS diagnóstico con y sin cuentas activas')
 p.evaluate("localStorage.uid='s1'");p.reload();assert p.locator('#details').is_hidden()
 assert not errors and not writes
 print('PASS centro, acceso, 4 intentos, importación, errores, departamentos, constancia y lectura QR')
