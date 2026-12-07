import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const sw=fs.readFileSync('sw.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const css=fs.readFileSync('phase3.css','utf8');
const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));

assert.match(sw,/sm-seguridad-v45-1/);
const shell=sw.slice(sw.indexOf('const APP_SHELL'),sw.indexOf('];',sw.indexOf('const APP_SHELL')));
for(const file of ['advanced-core.js','advanced-pdf.js','advanced-ui.js','safety-ops-core.js','safety-ops-export.js','safety-ops-ui.js','field-core.js','field-qr.js','field-ui.js','field.css','management.js'])assert(shell.includes(`'/${file}'`),`Falta ${file} en APP_SHELL`);
assert(sw.includes("cache.addAll(APP_SHELL.map(path => new Request(new URL(path, self.location.origin), {cache:'reload'})))"),'Precache debe evitar caché HTTP anterior');
assert(sw.includes("fetch(req,{cache:'reload'})"),'Petición estática debe evitar caché HTTP anterior');
assert(!shell.includes('/api/'),'/api/ no debe entrar en la caché estática');
assert(sw.includes("url.pathname.startsWith('/api/')"),'El service worker debe ignorar todas las API');
assert(!/addEventListener\(\s*['"]sync['"]/i.test(sw),'No se permite sincronización offline implícita');
assert(/return new Response\('Sin conexión/.test(sw),'Debe existir respuesta explícita sin conexión');
assert(!/caches\.match\(req\)\.then\(response=>response|caches\.match\(request\)\)\?\?response\.text\(\)/.test(sw));
// Simula el ciclo real del worker: nunca conservar HTTP previo, ni cachear API.
const handlers = {}, stored = new Map(), preloaded = [], network = [];
let online = true;
const cache = {addAll: async requests => preloaded.push(...requests),
  put: async (request,response) => stored.set(request.url,response),
  match: async request => stored.get(request.url)};
vm.runInNewContext(sw, {URL,Request,Response,Promise,
  self:{location:{origin:'https://qa.local'},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting(){},clients:{claim(){}}},
  caches:{open:async()=>cache,keys:async()=>[],delete:async()=>true},
  fetch:async (request,options)=>{network.push(options.cache);if(!online)throw Error('offline');return new Response('versión actual');}});
let installation;handlers.install({waitUntil: promise=>installation=promise});await installation;
assert(preloaded.length>20 && preloaded.every(request=>request.cache==='reload'));
const simulate=request=>{let pending;handlers.fetch({request,respondWith:response=>pending=response});return pending;};
const webScript=new Request('https://qa.local/supervisor.js');
assert.equal(await (await simulate(webScript)).text(),'versión actual');assert.equal(network[0],'reload');
assert.equal(simulate(new Request('https://qa.local/api/reports')),undefined);
assert.equal(simulate(new Request('https://qa.local/supervisor.js?v=22')),undefined);
online=false;assert.equal(await (await simulate(webScript)).text(),'versión actual');


assert(html.includes('<html lang="es">'));
assert(html.includes('name="viewport"'));
assert(html.includes('rel="manifest"'));
assert(html.includes('aria-label="Abrir o cerrar navegación"'));
assert(html.includes('id="toast" role="status"'));

assert((css.match(/@media\s*\(max-width/g)||[]).length>=4,'Deben existir breakpoints móviles/tablet');
assert(css.includes('focus-visible'));
assert(/prefers-reduced-motion/.test(css));

assert.equal(manifest.lang,'es-MX');
assert.equal(manifest.display,'standalone');
assert.equal(manifest.scope,'/');
assert(manifest.icons.some(icon=>icon.purpose==='maskable'));
console.log('PWA y accesibilidad: caché v45.1 sin API ni sincronización insegura, shell responsive, foco visible y manifiesto válido: OK');
