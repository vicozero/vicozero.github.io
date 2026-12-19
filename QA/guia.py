"""Render the portal in an isolated browser with an empty, in-memory service."""
import json, pathlib, re, shutil
topics=json.loads(pathlib.Path("manual/temas.json").read_text())
assert len(topics)==len(set(x['k'] for x in topics))==68
for x in topics:
 f=pathlib.Path('manual/pics/'+x['k']+('.png' if x['k']=='mobile' else '.jpg')).read_bytes()
 assert (f[:2]==b'\xff\xd8' and f[-2:]==b'\xff\xd9') or (x['k']=='mobile' and f[:4]==b'\x89PNG'),x['k']
for k in ['manual-A','manual-G','manual-S','rapida']:
 f=pathlib.Path('manual/'+k+'.pdf').read_bytes()
 assert f.startswith(b'%PDF') and f.rstrip().endswith(b'%%EOF')
print('PASS assets')
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
out=pathlib.Path('capturas');out.mkdir(exist_ok=True)
html=pathlib.Path('index.html').read_text()
auth=pathlib.Path('firebase-auth.js').read_text()
scripts=re.search(r"const required=\[(.*?)\]",auth)[1].replace("'","\"")
scripts=json.loads('['+scripts+']')
html=re.sub(r'<script [^>]*firebase-auth.js"></script>|<script>if\(.*?<\/script>', '',html)
login='<div class="access-mark">'+auth.split('<div class="access-mark">')[1].split(chr(96)+');')[0]
login=re.sub(r'\$\{message.*','',login)
user=dict(name='Ejemplo',id='demo',role='admin',active=True,permissions={},email='ejemplo@example.invalid')
data=dict(users=[],actions=[],reports=[],plans=[],notices=[],departments=[],directory=[],me=user,findings=[],templates=[],alerts=[],audit=[],criticalControls=[],incidents=[],workPermits=[],contractors=[],recurrences=[])
writes=[]
def route(r):
 u=urlsplit(r.request.url)
 if u.path.endswith('/firebase-firestore.js'):return r.fulfill(content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'},body='export const getDocs=async()=>({docs:[]}),collection=()=>{},doc=0,setDoc=0,updateDoc=0,serverTimestamp=0,getDoc=0,runTransaction=0')
 if u.netloc!='centinela.test':return r.abort()
 if u.path.startswith('/api/'):
  if r.request.method!='GET':writes.append(u.path);return r.abort()
  if u.path.split('/')[-1] in ['plans','reports','actions','notices','users','assignable']:return r.fulfill(json=[])
  return r.fulfill(json={**data,'data':data})
 if u.path=='/':return r.fulfill(content_type='text/html',body=html)
 path=pathlib.Path(u.path[1:])
 if path.is_file() and '..' not in path.parts:return r.fulfill(path=path)
 return r.abort()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--disable-background-networking'])
 p=b.new_page(viewport={'width':1440,'height':1050},service_workers='block')
 p.set_default_timeout(3500)
 p.route('**/*',route)
 p.on('pageerror',lambda e:print('PAGE',str(e)[:170]))
 p.goto('https://centinela.test/')
 def shot(name,sel):
  try:
   node=p.locator(sel).first
   node.scroll_into_view_if_needed()
   box=node.bounding_box()
   if not box:return
   p.screenshot(path=out/(name+'.jpg'),type='jpeg',quality=88,clip={'x':max(0,box['x']),'y':max(0,box['y']),'width':min(1440-max(0,box['x']),box['width']),'height':min(1050-max(0,box['y']),box['height'],520)},animations='disabled')
  except Exception as e:print('missing',name,str(e)[:80])
 
 p.locator('.access-card').evaluate('(c,v)=>c.innerHTML=v',login)
 shot('login','.access-card')
 p.locator('.access-top .smHelp').click()
 frame=p.frame_locator('#smGuide iframe')
 frame.locator('#titulo').get_by_text('Entrar y recuperar el acceso').wait_for()
 frame.locator('#tour').click()
 p.locator('#smSteps[open]').wait_for()
 assert p.locator('#smCounter').inner_text().startswith('Paso')
 p.locator('#smButtons button').nth(1).click()
 p.locator('#smButtons button').first.click()
 p.locator('#smButtons button').nth(2).click()
 p.locator('#smButtons button').last.click()
 print('PASS tour')
 p.evaluate("""u=>{window.AUTH={user:u};window.ACCOUNT_USERS=[];window.ACCOUNT_DIRECTORY=[];window.SM_SCOPE_ACCOUNT='';document.body.dataset.role=u.role;document.querySelector('#accessScreen').hidden=true;document.querySelector('#appRoot').hidden=false}""",user)
 for s in scripts:
  try:p.add_script_tag(url='/'+s)
  except Exception as e:print('script',s,str(e)[:80])
 p.evaluate("""async()=>{await (await import('/normative-library.js')).installNormativeLibrary();await (await import('/training-suite.js')).installTrainingSuite({me:AUTH.user,store:new Proxy({},{get:()=>async()=>[]})})}""")
 p.wait_for_timeout(550)
 print(p.locator('nav button').all_text_contents())
 def press(sel):
  try:p.locator(sel).first.evaluate('b=>b.click()');p.wait_for_timeout(180)
  except Exception as e:print('press',sel,str(e)[:75])
 def close():
  p.evaluate("()=>document.querySelectorAll('dialog[open]').forEach(e=>e.close())")
 def helpcheck(k):
  p.locator('#smLine button').evaluate('b=>b.click()')
  frame.locator('#titulo').get_by_text(next(x['t'] for x in topics if x['k']==k),exact=True).wait_for()
  frame.locator('#tour').click()
  p.locator('#smSteps[open]').wait_for()
  print('MODULE',k,p.locator('#smCounter').inner_text())
  p.locator('#smButtons button').last.click()
 shot('header','header')
 p.locator('#smLine button').click()
 frame.locator('#titulo').get_by_text('Centro de control',exact=True).wait_for()
 p.screenshot(path=out/'ayudaDesktop.jpg')
 for profile,answers,n in [('S',[1,2,1],54),('A',[1,0,2],68),('G',[1,2,0],35)]:
  frame.locator('#perfil').select_option(profile)
  assert frame.locator('#lista button').count()==n
  frame.locator('#practica').click()
  frame.locator('#comprobar').click()
  assert '0 de 3' in frame.locator('#resultado').inner_text()
  for i,v in enumerate(answers):frame.locator('#campos select').nth(i).select_option(str(v))
  frame.locator('#comprobar').click()
  assert '3 de 3' in frame.locator('#resultado').inner_text()
  frame.locator('#sim input').fill("TALLER-01")
  frame.locator('#sim button').click()
  frame.locator('#sim button').click()
  assert frame.locator('#sim input').input_value()=='TALLER-01'
  frame.locator('#otra').click()
  assert not frame.locator('#sim input').input_value()
  assert frame.locator('#campos select').first.input_value()==''
  frame.locator('#fin').click()
  print('PASS',profile)
 frame.locator('#perfil').select_option('A')
 assert frame.locator('body').evaluate("""async b=>{for(const x of b.querySelectorAll('nav button')){x.click();await b.querySelector('#foto').decode();if(!b.querySelector('#foto').naturalWidth)return false}return true}""")
 print('PASS 68 topics')
 frame.locator('#perfil').select_option('G')
 frame.locator('#buscar').fill('vigencias')
 frame.locator('#lista button').first.click()
 frame.locator('#zoom').click()
 frame.locator('#regresa').click()
 frame.locator('#tema').click()
 frame.locator('#letra').click()
 for width in [320,390,768,1366]:
  p.set_viewport_size({'width':width,'height':844});p.wait_for_timeout(350)
  print('width',width,frame.locator('body').evaluate('e=>e.scrollWidth-e.clientWidth'))
  if width==390:p.screenshot(path=out/'ayudaMovil.jpg')
 frame.locator('#salir').click()
 p.set_viewport_size({'width':1440,'height':1050})
 p.locator('#newReport').click()
 p.locator('#chooser [data-template=unsafe]').click()
 p.locator('#editor .smHelp').click()
 assert 'Actos y condiciones' in frame.locator('#titulo').inner_text()
 frame.locator('#tour').click()
 p.locator('#smSteps[open]').wait_for()
 p.screenshot(path=out/'recorrido.jpg')
 p.locator('#smButtons button').last.click()
 close()
 print('PASS context')
 p.evaluate("async()=>{(await import('/cloud-sessions.js')).installSessionReport({},AUTH.user)}")
 press('#adminSessionsButton');shot('sessions','.session-dialog');close()
 press('#assignRecords');shot('assign','#assignEditor');close()
 press('#v25ReportOpen');press('#v28OpenPresentation');shot('presentation','#v28Presentation');close()
 shot('scope','.scope-bar')
 for t in p.locator('#templates [data-template]').evaluate_all("bs=>bs.map(b=>b.dataset.template)"):
  press('#newReport');press('[data-template="'+t+'"]')
  if t=='leadership':shot('common','#editor')
  p.locator('#specificFields').evaluate("e=>e.scrollIntoView({block:'start'})");p.wait_for_timeout(110);shot('fmt-'+t,'#editor');close()
 press('#newReport');press('[data-template="leadership"]');shot('save','#editor .editor-footer');close()
 shot('dashboard','.v45-banner')
 for i in ['v22PrefsButton','v25ReportOpen','v26CenterOpen','newReport','v22SearchButton','v23QuickButton']:
  press('#'+i);shot(i,'dialog[open]');close()
 for attr in ['field','v40']:
  for k in p.locator('[data-'+attr+'-launch]').evaluate_all('(ls,k)=>ls.map(b=>b.getAttribute(k))','data-'+attr+'-launch'):
   press('[data-'+attr+'-launch="'+k+'"]');shot(attr+k,'dialog[open]');close()
 for k in p.locator('nav button[data-view]').evaluate_all("ls=>ls.map(b=>b.dataset.view)"):
  if k=='dashboard':continue
  press('nav [data-view="'+k+'"]')
  shot(k,'#'+k);helpcheck(k)
  if k=='notices':press('#v27ShiftNew');shot('shift','#v27ShiftDialog');close()
  for sub in {'actions':'addAction','users':'addUser','team':'addPerson','departments':'addDepartment','notices':'composeNotice'}.get(k,'').split():
   press('#'+sub);shot(sub,'dialog[open]');close()
 for k,t in [('trainingSuite','training-suite'),('normativeLibrary','normative')]:
  press('[data-'+t+'-view]');shot(k,'#'+k);helpcheck(k)
 press('nav [data-view="dashboard"]')
 p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(450);p.evaluate('window.scrollTo(0,0)');p.screenshot(path=out/'mobile.png')
 print('writes',writes);assert not writes
 print('count',len(list(out.glob('*.jpg'))))
