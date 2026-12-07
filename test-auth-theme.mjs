import fs from 'node:fs';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';

for(const blocked of [false,true]){
 const dom=new JSDOM('<div id="accessScreen"><div class="access-card"></div></div><div id="appRoot" hidden></div><div id="toast"></div><button data-theme-toggle></button>',{url:'https://test.local',runScripts:'outside-only'}),w=dom.window;
 w.initializeApp=()=>({});w.getAuth=()=>({});w.onAuthStateChanged=()=>{};w.setPersistence=()=>Promise.resolve();w.browserLocalPersistence={};
 if(blocked)Object.defineProperty(w,'localStorage',{get(){throw Error('Storage disabled');}});
 else w.localStorage.setItem('sm-theme','invalid-theme');
 const source=fs.readFileSync('firebase-auth.js','utf8').replace(/^import .*;\r?\n/gm,'');
 w.eval(source);
 assert.equal(w.document.documentElement.dataset.theme,'light');
 const button=w.document.querySelector('[data-theme-toggle]');button.click();
 assert.equal(w.document.documentElement.dataset.theme,'dark');assert.equal(button.getAttribute('aria-pressed'),'true');
 button.click();assert.equal(w.document.documentElement.dataset.theme,'light');
 if(!blocked)assert.equal(w.localStorage.getItem('sm-theme'),'light');
 dom.window.close();
}
console.log('Autenticación: botón día/noche cambia una vez y funciona incluso con almacenamiento deshabilitado: OK');


// El cierre de perfil nunca debe enviar el formulario ni actualizar credenciales.
{
 const dom=new JSDOM('<div id="accessScreen"><div class="access-card"></div></div><div id="appRoot" hidden><div class="header-tools"></div></div><div id="toast"></div>',{url:'https://test.local',runScripts:'outside-only'}),w=dom.window;
 w.initializeApp=()=>({});w.getAuth=()=>({});w.onAuthStateChanged=()=>{};w.setPersistence=()=>Promise.resolve();w.browserLocalPersistence={};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.eval(fs.readFileSync('firebase-auth.js','utf8').replace(/^import .*;\r?\n/gm,''));
 w.eval("mountProfile({uid:'qa-profile',email:'qa@example.test',displayName:'QA'})");
 const dialog=w.document.getElementById('profileDialog'),form=w.document.getElementById('profileForm');
 let submissions=0;form.addEventListener('submit',e=>{submissions++;e.preventDefault()});
 w.document.getElementById('profileSettings').click();assert(dialog.open);
 form.elements.name.value='No guardar';
 const close=dialog.querySelector('.dialog-top .close');assert.equal(close.type,'button');close.click();
 assert(!dialog.open);assert.equal(submissions,0);
 w.document.getElementById('profileSettings').click();w.document.getElementById('closeProfile').click();
 assert(!dialog.open);assert.equal(submissions,0);
 dom.window.close();
}
console.log('Perfil: la X y Cancelar cierran sin guardar el formulario: OK');
