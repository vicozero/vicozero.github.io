import {mountNomCatalog,resourceIcon} from './normative-library.js';
const by=id=>document.getElementById(id);
function setTheme(value){
 document.documentElement.dataset.theme=value;
 const dark=value==='dark',button=by('libraryTheme');button.innerHTML=resourceIcon(dark?'sun':'moon')+(dark?' Día':' Noche');
 button.setAttribute('aria-label',dark?'Activar modo día':'Activar modo noche');button.setAttribute('aria-pressed',String(dark));
}
let theme='light';try{theme=localStorage.getItem('sm-theme')==='dark'?'dark':'light';}catch{}
setTheme(theme);
by('libraryTheme').onclick=()=>{const value=document.documentElement.dataset.theme==='dark'?'light':'dark';setTheme(value);try{localStorage.setItem('sm-theme',value);}catch{}};
async function load(){
 try{
  const response=await fetch('./normative-catalog.json');if(!response.ok)throw Error('HTTP '+response.status);
  const catalog=await response.json();if(!Array.isArray(catalog.standards))throw Error('Catálogo inválido');
  by('nomError').hidden=true;by('nomPublicCatalog').hidden=false;
  mountNomCatalog({catalog,root:by('nomPublicCatalog'),document,standalone:true});
 }catch(error){by('nomPublicCatalog').hidden=true;by('nomError').hidden=false;by('nomErrorText').textContent='No se pudo cargar la biblioteca: '+error.message;}
}
by('nomRetry').innerHTML=resourceIcon('refresh')+' Reintentar';
by('nomRetry').onclick=load;
await load();
