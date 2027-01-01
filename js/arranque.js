/* Biblioteca · instalar, actualizarse y arrancar. © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Parte de lo que era app.js (2.39): se carga justo después del anterior y comparte con él las variables globales. */
"use strict";
/* ===================== INSTALAR EN LA PANTALLA DE INICIO ===================== */
const UA=navigator.userAgent;
const IS_IOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const IS_ANDROID=/Android/.test(UA);
const IN_APP=/FBAN|FBAV|Instagram|Line\/|; wv\)|GSA\//.test(UA);
const IOS_OTHER=IS_IOS&&/CriOS|FxiOS|EdgiOS/.test(UA);
const IS_IPAD=/iPad/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let diferido=null;
function iosVersion(){const sv=UA.match(/Version\/(\d+)(?:\.(\d+))?.*Safari/);if(sv&&!IOS_OTHER)return [+sv[1],+(sv[2]||0)];const os=UA.match(/OS (\d+)_(\d+)/);return os?[+os[1],+os[2]]:[0,0]}
function isStandalone(){return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
addEventListener("beforeinstallprompt",ev=>{ev.preventDefault();diferido=ev;avisoInstalar()});
addEventListener("appinstalled",()=>{diferido=null;store.set("bib.inst-oculto",1);cerrarHoja(true);avisoInstalar()});
const dondeInst=()=>IS_IPAD?"tu iPad":IS_IOS?"tu iPhone":IS_ANDROID?"tu móvil":"tu ordenador";
function avisoInstalar(){
  const c=$("#aviso-inst");
  if(isStandalone()||store.get("bib.inst-oculto",0)||(!IS_IOS&&!IS_ANDROID&&!diferido)){c.innerHTML="";document.body.style.paddingBottom="";return}
  c.innerHTML=`<div class="inst"><img src="iconos/icon-192.png" alt=""><div><b>Instálala en ${dondeInst()}</b><br>${IS_IOS||IS_ANDROID?"Tenla en la pantalla de inicio, como una app.":"Tenla como una app más, en su propia ventana."}${IS_IOS?` Así el ${IS_IPAD?"iPad":"iPhone"} no borrará tus libros aunque pases días sin abrirla.`:""}</div><button class="btn" id="ib-how">${diferido?"Instalar":"Ver cómo"}</button><button class="x" id="ib-x" aria-label="No mostrar más el aviso de instalar">×</button></div>`;
}
$("#aviso-inst").addEventListener("click",e=>{if(e.target.closest("#ib-how"))abrirInstalar();if(e.target.closest("#ib-x")){store.set("bib.inst-oculto",1);avisoInstalar()}});
async function instalarYa(){if(!diferido)return;diferido.prompt();try{await diferido.userChoice}catch(e){}diferido=null}
const SV=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const SHARE_SVG=SV('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>');
const DOTS_SVG=SV('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>');
const MENU3_SVG=SV('<path d="M5 7h14M5 12h14M5 17h10"/>');
const HDOTS_SVG=SV('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>');
const PLUS_SVG=SV('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>');
function abrirInstalar(){
  if(diferido&&!IS_IOS){instalarYa();return}
  let body;
  if(IN_APP){
    body=`<p>Has abierto el enlace dentro de otra app. Para instalarla, ábrela primero en el navegador:</p><ol class="steps-list"><li><span>Toca el menú ${DOTS_SVG} o el botón ${SHARE_SVG} de esta pantalla.</span></li><li><span>Elige <b>«Abrir en ${IS_IOS?"Safari":"Chrome"}»</b> (o «Abrir en el navegador»).</span></li><li><span>Allí, ve a <b>Ajustes → Cómo añadirla a la pantalla de inicio</b>.</span></li></ol>`;
  }else if(IS_IOS){
    const [maj,min]=iosVersion(),dev=IS_IPAD?"iPad":"iPhone";
    const ver=maj?`<p class="hintbox">Tu ${dev} tiene <b>iOS ${maj}${min?"."+min:""}</b>. Estos son los pasos para esa versión.</p>`:"";
    const fin=`<li><span>Si aparece <b>«Abrir como app web»</b>, déjalo activado y pulsa <span class="kbd">Añadir</span> (arriba a la derecha).</span></li><li><span>Listo: el icono <b>Biblioteca</b> aparecerá en tu pantalla de inicio. Ábrela siempre desde ahí.</span></li>`;
    if(maj&&(maj<16||(maj===16&&min<4))&&IOS_OTHER){
      body=ver+`<p>En esta versión de iOS solo se puede instalar desde <b>Safari</b>:</p><ol class="steps-list"><li><span>Copia el enlace y ábrelo en <b>Safari</b>. <button class="btn" id="inst-copy" style="margin-top:6px">Copiar enlace</button></span></li><li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG} de la barra de abajo.</span></li><li><span>Elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${fin}</ol>`;
    }else if(IOS_OTHER){
      body=ver+`<p>Desde este navegador (o desde Safari):</p><ol class="steps-list"><li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG}, en la barra de direcciones o en el menú del navegador.</span></li><li><span>Elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}. Si no está, toca <b>«Más»</b> o baja en la lista.</span></li>${fin}</ol>`;
    }else if(maj>=26){
      body=ver+`<ol class="steps-list"><li><span>${maj>=27&&!IS_IPAD?`Toca el botón ${MENU3_SVG} de tres rayas que está a la izquierda, dentro de la barra de la dirección (abajo).`:`Toca el botón ${HDOTS_SVG} que está a la derecha de la barra de la dirección${IS_IPAD?" (arriba)":" (abajo)"}.`}</span></li><li><span>Toca <b>«Compartir»</b> ${SHARE_SVG}.</span></li><li><span>Toca <b>«Ver más»</b> si hace falta, baja en la lista y elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${fin}</ol>`;
    }else{
      body=ver+`<ol class="steps-list"><li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG}${IS_IPAD?", arriba a la derecha.":", en el centro de la barra de abajo. Si no ves la barra, desliza un poco la página hacia arriba."}</span></li><li><span>Baja en la lista y elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${fin}</ol>`;
    }
  }else if(IS_ANDROID){
    body=`<p>En el móvil Android, con Chrome:</p><ol class="steps-list"><li><span>Toca el menú ${DOTS_SVG} (arriba a la derecha).</span></li><li><span>Elige <b>«Añadir a pantalla de inicio»</b> o <b>«Instalar aplicación»</b>.</span></li><li><span>Pulsa <span class="kbd">Instalar</span>. El icono aparecerá en tu pantalla de inicio.</span></li></ol>`;
  }else{
    const mac=/Macintosh/.test(UA),saf=mac&&/Safari/.test(UA)&&!/Chrome|Chromium|Edg|Firefox/.test(UA);
    body=(saf?`<p>En el Mac, con Safari:</p><ol class="steps-list"><li><span>En el menú de arriba, abre <b>Archivo</b> y elige <b>«Añadir al Dock…»</b> (o el botón Compartir ${SHARE_SVG} › «Añadir al Dock»).</span></li><li><span>Pulsa <span class="kbd">Añadir</span>. <b>Biblioteca</b> queda en el Dock y en Launchpad.</span></li></ol><p class="hint">Hace falta macOS Sonoma (14) o posterior. La app del Dock guarda sus libros aparte de los de Safari.</p>`
      :`<p>En el ordenador, con Chrome o Edge:</p><ol class="steps-list"><li><span>Busca el icono de instalar ${PLUS_SVG} a la derecha de la barra de direcciones y pulsa <b>«Instalar»</b>.</span></li></ol>${mac?`<p>Con Safari: menú <b>Archivo › «Añadir al Dock…»</b>.</p>`:""}`)
      +`<p>También puedes tenerla en el iPhone, el iPad o el móvil: abre allí este mismo enlace y sigue los pasos.</p>`;
  }
  const h=abrirHoja("Instalar la app",`<div class="about"><img src="iconos/icon-192.png" alt="" width="56" height="56"><span class="hint" style="margin:0">Gratis, sin tienda y sin registrarse</span></div>${body}<p class="hint">Una vez instalada se abre a pantalla completa, funciona sin conexión y se actualiza sola.</p>`,diferido?`<button class="btn primario block" id="inst-now">Instalar ahora</button>`:null);
  const c=h.querySelector("#inst-copy");if(c)c.addEventListener("click",async()=>{toast(await copiarTexto(location.origin+location.pathname)?"Enlace copiado":"No se ha podido copiar")});
  const n=h.querySelector("#inst-now");if(n)n.addEventListener("click",instalarYa);
}
if(/[?&]instalar\b/.test(location.search)&&!isStandalone()){history.replaceState(null,"",location.pathname);setTimeout(abrirInstalar,400)}

/* ===================== ACTUALIZACIÓN AUTOMÁTICA ===================== */
function verNovedades(desde){
  const todas=NOVEDADES.filter(([v])=>!desde||verCmp(v,desde)>0);if(!todas.length)return;
  abrirHoja(desde?"¡La app se ha actualizado!":"Novedades",`<div class="nov">${todas.slice(0,4).map(([v,it])=>`<h3>Versión ${v}</h3><ul>${it.map(i=>`<li>${i}</li>`).join("")}</ul>`).join("")}</div>`);
}
const EN_WEB=/\.github\.io$/.test(location.hostname)||location.hostname==="localhost";
let actPendiente=false;
// Nunca se recarga con una ventana abierta, escribiendo, con el dedo sobre el texto ni con un libro a medio cargar
// 3.26: ni leyendo: con un libro abierto se espera a salir de él, o a volver a la app después de diez minutos fuera
let fueraDesde=0,vuelveLarga=0;
const leyendoAhora=()=>document.body.classList.contains("en-lector")||(typeof VP!=="undefined"&&!!VP.id);
// 3.30: ni con libros añadiéndose, importándose de Libros de Apple o bajando de la nube (siguen aunque se cierre su ventana)
const conTarea=()=>(typeof ANAD!=="undefined"&&!!ANAD.on)||(typeof APIMP!=="undefined"&&APIMP.ocupado)||(typeof PAL!=="undefined"&&PAL.ocupado)||(typeof LN!=="undefined"&&LN.baja.size>0)||(typeof LIMP!=="undefined"&&LIMP.buscando);
function seguroRecargar(){
  if(conTarea())return false;
  if(leyendoAhora()&&Date.now()-vuelveLarga>8000)return false;
  if(!$("#sheet").hidden)return false;
  const a=document.activeElement;if(a&&/^(TEXTAREA|INPUT)$/.test(a.tagName))return false;
  if(lector&&(lector.g||lector.cargando))return false;
  return true;
}
function recargar(){guardarPos(true);$("#barra-act").hidden=false;const h=location.hash;setTimeout(()=>{location.replace(location.pathname+"?u="+Date.now()+h)},900)}
let ultComp=0;
async function buscarVersion(forzar){
  if(!EN_WEB)return null;
  if(!forzar&&Date.now()-ultComp<4000)return null;
  ultComp=Date.now();
  try{
    const j=await (await fetch("version.json?v="+Date.now(),{cache:"no-store"})).json();const v=j&&j.version;
    if(v&&verCmp(v,VERSION)>0){if(seguroRecargar())recargar();else actPendiente=true;return v}
    return v||null;
  }catch(e){return null}
}
setInterval(()=>{if(actPendiente&&seguroRecargar()){actPendiente=false;recargar()}},3000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){if(fueraDesde&&Date.now()-fueraDesde>600000)vuelveLarga=Date.now();buscarVersion()}else{fueraDesde=Date.now();guardarPos(true)}});
setInterval(buscarVersion,90*1000);
addEventListener("focus",()=>buscarVersion());addEventListener("pageshow",()=>buscarVersion());addEventListener("pagehide",()=>guardarPos(true));

/* ===================== ARRANQUE ===================== */
(async function(){
  if(document.readyState==="loading")await new Promise(r=>document.addEventListener("DOMContentLoaded",r,{once:true}));   // 2.27: que todos los scripts estén cargados antes de arrancar
  aplicaTema();iconos();
  await GRANDE.listo();   // 3.27: vocabulario, Wikipedia y cuadernos, antes de que nadie los use
  if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("sw.js").catch(()=>{});
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  if(!(await DB.prueba()))$("#aviso-guardado").hidden=false;
  avisoInstalar();
  const vista=store.get("bib.version",null);
  if(vista&&vista!==VERSION)await segCopia("actualizacion",vista);   // copia de lo de antes, antes de que la versión nueva toque nada
  store.set("bib.version",VERSION);
  setTimeout(()=>segDiaria(),3000);
  const atajo=typeof atajoInicial==="function"?atajoInicial():null;   // 3.4: accesos directos del icono
  if(atajo==="seguir")await atajoSeguir();
  else if(!atajo&&typeof alAbrirApp==="function")await alAbrirApp();   // 2.21: ir directamente al último libro
  await ruta();
  if(atajo&&atajo!=="seguir"&&!location.hash)irVista(atajo);
  if(typeof abrirConArchivos==="function")abrirConArchivos();   // 3.4: abrir libros con doble clic en el ordenador
  if(typeof articuloInicial==="function")articuloInicial();   // 3.14: «?articulo=…» (el marcador del ordenador)
  migrarFichas().catch(()=>{}).then(migrarTam).catch(()=>{}).then(()=>carpInicio()).catch(()=>{}).then(migrarPortadas).then(migrarMeta).catch(()=>{}).then(migrarAutores).catch(()=>{}).then(migrarBlandos).catch(()=>{});
  if(vista&&verCmp(VERSION,vista)>0){const nov=()=>{if(leyendoAhora())addEventListener("hashchange",()=>setTimeout(nov,600),{once:true});else verNovedades(vista)};setTimeout(nov,600)}   // 3.26: no encima del libro
  buscarVersion();
})();
