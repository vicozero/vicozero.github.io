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
 helpcheck('dashboard')
 for attr in ['field','v40']:
  for k in p.locator('[data-'+attr+'-launch]').evaluate_all('(ls,k)=>ls.map(b=>b.getAttribute(k))','data-'+attr+'-launch'):
   press('[data-'+attr+'-launch="'+k+'"]')
   p.locator('dialog[open] .smHelp').first.click()
   title=next(x['t'] for x in topics if x['k']==attr+k)
   frame.locator('#titulo').get_by_text(title,exact=True).wait_for()
   frame.locator('#tour').click()
   p.locator('#smSteps[open]').wait_for()
   assert p.locator('#smCounter').inner_text().startswith('Paso')
   p.locator('#smButtons button').last.click()
   close()
   print('PASS',k)
 # Confirm that reading a different manual never changes the account.
 for role,perms in [('supervisor',dict(dashboard=True,reports=True,edit_reports=True,team=True,users=False)),('member',dict(dashboard=True,reports=True,edit_reports=False,users=False,team=False,edit_actions=False,view_all=True))]:
  p.goto('https://centinela.test/')
  p.evaluate("""u=>{window.AUTH={user:u};window.ACCOUNT_USERS=[];window.ACCOUNT_DIRECTORY=[];window.SM_SCOPE_ACCOUNT='';document.body.dataset.role=u.role;document.querySelector('#accessScreen').hidden=true;document.querySelector('#appRoot').hidden=false}""",{**user,'role':role,'permissions':perms})
  for s in scripts:p.add_script_tag(url='/'+s)
  p.wait_for_timeout(400)
  orig=p.evaluate("()=>JSON.stringify(AUTH.user)")
  p.locator('#smLine button').click()
  frame.locator('#perfil').select_option('A')
  frame.locator('#buscar').fill('usuarios y permisos')
  frame.locator('#lista [data-topic=users]').click()
  frame.locator('#tour').click()
  p.locator('#smSteps[open]').wait_for()
  assert p.locator('#smFocus').is_hidden()
  p.locator('#smButtons button').last.click()
  assert p.evaluate("()=>JSON.stringify(AUTH.user)") == orig
  assert p.locator('nav button[data-view=users]').is_hidden()
  print('PASS no privilege change',role)
 p.goto('https://centinela.test/biblioteca-nom.html')
 p.locator('.smHelp').click()
 frame.locator('#titulo').get_by_text('Biblioteca normativa NOM').wait_for()
 frame.locator('#salir').click()
 print('PASS standalone NOM')
 assert not writes
