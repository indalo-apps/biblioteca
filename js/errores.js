/* Biblioteca · registro de errores (3.32). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Apunta los errores de JavaScript que nadie recoge («error» y «unhandledrejection») y los archivos de la app que no se cargan,
   para que un fallo en el iPad o el iPhone deje rastro. Solo en este dispositivo (localStorage «bib.err», los 30 últimos): no se
   sincroniza ni sale de aquí salvo que se copie. Se ven en Ajustes › Mantenimiento › «Registro de fallos», con los parones (diag.js).
   Se carga el primero, así que no usa nada de los demás archivos. */
"use strict";
const ERR={MAX:30,quedan:200,ult:"",t:0};
function errLista(){try{const l=JSON.parse(localStorage.getItem("bib.err"));return Array.isArray(l)?l:[]}catch(e){return []}}
// «https://…/js/leer.js?r=abc:12:5» → «leer.js:12:5»
const errSitio=s=>String(s||"").replace(/(?:https?|blob|file):\/\/[^\s)]*?([\w.-]*)(?:\?[^\s:)]*)?(:\d+(?::\d+)?)?(?=[\s)]|$)/g,(_,f,l)=>(f||"página")+(l||""));
function errPantalla(){try{const v=id=>{const e=document.getElementById(id);return !!e&&!e.hidden};
  return (v("lector")?"lector":v("visor-pdf")?"PDF":v("resumen")?"resumen":"biblioteca")+(v("sheet")?" · "+((document.getElementById("sh-t")||{}).textContent||"ventana").slice(0,40):"")}catch(e){return ""}}
function errApunta(msj,sitio,pila){
  msj=errSitio(String(msj||"Error sin texto")).slice(0,300);
  // de fuera de la app, o sin importancia: extensiones del navegador, el aviso de ResizeObserver y lo que se cancela a propósito
  if(/ResizeObserver loop|^AbortError|^Script error\.?$/.test(msj)||/-extension:\/\//.test(String(sitio)+pila))return;
  sitio=errSitio(sitio);const k=msj+"|"+sitio,ahora=Date.now();
  if(ERR.quedan<=0||(k===ERR.ult&&ahora-ERR.t<2000))return;   // uno que se repite sin parar no llena el registro ni frena la app
  ERR.ult=k;ERR.t=ahora;ERR.quedan--;
  try{const l=errLista(),i=l.findIndex(x=>x.m===msj&&x.s===sitio),y=i>=0?l.splice(i,1)[0]:null;
    l.push({t:ahora,n:(y?y.n||1:0)+1,m:msj,s:sitio,p:errSitio(pila).split("\n").map(x=>x.trim()).filter(x=>x&&!x.includes(msj)).slice(0,6).join(" < ").slice(0,500),
      en:errPantalla(),v:((document.querySelector("meta[name=app-version]")||{}).content||"")});
    localStorage.setItem("bib.err",JSON.stringify(l.slice(-ERR.MAX)))}catch(e){}
}
addEventListener("error",e=>{const t=e.target;
  if(t&&t!==window){if(t.tagName==="SCRIPT"||t.tagName==="LINK")errApunta("No se ha cargado "+(t.src||t.href||""),"","");return}   // las imágenes no cuentan
  const x=e.error;errApunta(x&&x.name?x.name+": "+x.message:e.message,(e.filename||"")+(e.lineno?":"+e.lineno+":"+(e.colno||0):""),(x&&x.stack)||"")},true);
addEventListener("unhandledrejection",e=>{const x=e.reason,pila=(x&&x.stack)||"";
  errApunta(x&&x.name?x.name+": "+x.message:"Promesa: "+String(x),"",pila)});
