/* Biblioteca · lógica de la app. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
const VERSION=document.querySelector('meta[name="app-version"]').content;
const NOVEDADES=[
  ["1.0.1",["🖥️ En pantallas anchas, el aviso de biblioteca vacía ocupa todo el ancho.","📱 En móviles pequeños, la barra de colores ya no tapa las últimas líneas de la página."]],
  ["1.0",["📚 Primera versión: biblioteca de tus libros EPUB, con portadas y «seguir leyendo».","✍️ Subrayar con el dedo, sin menús: pasa el dedo sobre el texto y queda marcado. Cinco estilos y una goma.","📝 Notas en cada subrayado y resumen del libro, ordenado por capítulos, para Word, Markdown, copiar o imprimir."]]
];
/* ===================== UTILIDADES ===================== */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{const j=JSON.stringify(v);if(localStorage.getItem(k)===j)return true;localStorage.setItem(k,j);return true}catch(e){return false}}};
function verCmp(a,b){const x=String(a).split(".").map(Number),y=String(b).split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}
const nuevoId=()=>"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const IC={
  mas:'<path d="M12 5v14M5 12h14"/>',ajustes:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  atras:'<path d="M15 5l-7 7 7 7"/>',adelante:'<path d="M9 5l7 7-7 7"/>',lista:'<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  lapiz:'<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',aa:'<path d="M3 18L8 6l5 12M5 14h6M15 18l3-7 3 7M16 16h4"/>',
  resumen:'<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>'
};
function iconos(raiz){(raiz||document).querySelectorAll("[data-i]").forEach(e=>{if(!e.firstChild)e.innerHTML=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[e.dataset.i]||""}</svg>`})}
const icono=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
function toast(msg,act){const t=$("#toast");t.textContent=msg;t.classList.remove("act");
  if(act){const b=document.createElement("button");b.className="toast-act";b.textContent=act.label;b.addEventListener("click",()=>{t.classList.remove("on");act.fn()});t.append(b);t.classList.add("act")}
  t.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("on"),act?7000:2600)}
const anuncia=m=>{const a=$("#anuncio");if(a)a.textContent=m};

/* ===================== PREFERENCIAS Y TEMA ===================== */
const PREF=Object.assign({tema:"auto",fsApp:"m",lector:{}},store.get("bib.pref",{}));
PREF.lector=Object.assign({fs:20,fuente:"serif",lh:1,margen:1,tema:"auto",justificar:false},PREF.lector);
const guardaPref=()=>store.set("bib.pref",PREF);
const mqOscuro=matchMedia("(prefers-color-scheme: dark)");
const esOscuro=()=>PREF.tema==="oscuro"||(PREF.tema==="auto"&&mqOscuro.matches);
function aplicaTema(){
  document.documentElement.dataset.t=esOscuro()?"oscuro":"claro";
  document.documentElement.dataset.fs=PREF.fsApp;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.removeAttribute("media"));
  const tcs=[...document.querySelectorAll('meta[name="theme-color"]')];tcs.forEach((m,i)=>{if(i>0)m.remove()});
  if(tcs[0])tcs[0].content=esOscuro()?"#121214":"#f6f4ef";
  const lt=PREF.lector.tema;$("#lector").dataset.lt=lt==="auto"?(esOscuro()?"noche":"blanco"):lt;
}
mqOscuro.addEventListener("change",aplicaTema);

/* ===================== BASE DE DATOS (en este dispositivo) ===================== */
const DB=(()=>{
  let db=null,ko=null;
  const abre=()=>db?Promise.resolve(db):new Promise((ok,no)=>{
    if(!window.indexedDB){no(new Error("sin indexedDB"));return}
    const r=indexedDB.open("biblioteca",1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("libros",{keyPath:"id"});d.createObjectStore("archivos");const m=d.createObjectStore("marcas",{keyPath:"id"});m.createIndex("libro","libro")};
    r.onsuccess=()=>{db=r.result;ok(db)};r.onerror=()=>no(r.error);
  });
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const hecho=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});
  return {
    async todos(n){const d=await abre();return req(d.transaction(n).objectStore(n).getAll())},
    async get(n,k){const d=await abre();return req(d.transaction(n).objectStore(n).get(k))},
    async put(n,v,k){const d=await abre();const t=d.transaction(n,"readwrite");k===undefined?t.objectStore(n).put(v):t.objectStore(n).put(v,k);return hecho(t)},
    async del(n,k){const d=await abre();const t=d.transaction(n,"readwrite");t.objectStore(n).delete(k);return hecho(t)},
    async marcasDe(libro){const d=await abre();return req(d.transaction("marcas").objectStore("marcas").index("libro").getAll(libro))},
    async cambiarMarcas(puts,dels){const d=await abre();const t=d.transaction("marcas","readwrite");const s=t.objectStore("marcas");puts.forEach(m=>s.put(m));dels.forEach(k=>s.delete(k));return hecho(t)},
    async borrarLibro(id){const d=await abre();const t=d.transaction(["libros","archivos","marcas"],"readwrite");t.objectStore("libros").delete(id);t.objectStore("archivos").delete(id);
      const ix=t.objectStore("marcas").index("libro"),c=ix.openKeyCursor(IDBKeyRange.only(id));
      c.onsuccess=()=>{const cur=c.result;if(cur){t.objectStore("marcas").delete(cur.primaryKey);cur.continue()}};return hecho(t)},
    async prueba(){try{await abre();return true}catch(e){return false}}
  };
})();
async function hashDe(buf){
  try{const h=await crypto.subtle.digest("SHA-256",buf);return [...new Uint8Array(h)].slice(0,12).map(b=>b.toString(16).padStart(2,"0")).join("")}
  catch(e){let h=2166136261;const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=7){h^=u[i];h=Math.imul(h,16777619)}return "f"+(h>>>0).toString(16)+u.length.toString(16)}
}

/* ===================== HOJAS (VENTANAS) ===================== */
let ultimoFoco=null,alCerrarHoja=null,hojaT0=0;
function abrirHoja(titulo,cuerpo,pie,alCerrar){
  if(!$("#sheet").hidden)cerrarHoja(true);
  ultimoFoco=document.activeElement;alCerrarHoja=alCerrar||null;
  const s=$("#sheet");
  s.innerHTML=`<div class="sheet-bg" data-cerrar="1"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="grab" aria-hidden="true"></div>
    <button class="xbtn" data-cerrar="1" aria-label="Cerrar">✕</button><h2 id="sh-t">${titulo}</h2>${cuerpo}${pie===null?"":`<div style="margin-top:14px">${pie||`<button class="btn primario block" data-cerrar="1">Entendido</button>`}</div>`}</div></div>`;
  s.hidden=false;iconos(s);hojaT0=Date.now();
  setTimeout(()=>{const b=s.querySelector(".xbtn");b&&b.focus({preventScroll:true})},30);
  return s.querySelector(".sheet");
}
function cerrarHoja(sinFoco){
  const s=$("#sheet");if(s.hidden)return;
  const cb=alCerrarHoja;alCerrarHoja=null;
  s.hidden=true;s.innerHTML="";
  if(cb)try{cb()}catch(e){}
  if(!sinFoco&&ultimoFoco&&document.contains(ultimoFoco))try{ultimoFoco.focus({preventScroll:true})}catch(e){}
}
$("#sheet").addEventListener("click",e=>{
  if(Date.now()-hojaT0<450)return; // el «clic fantasma» del dedo que acaba de abrir la hoja no la cierra
  if(e.target.dataset&&e.target.dataset.cerrar)return cerrarHoja();
  if(e.target.closest("button[data-cerrar]"))return cerrarHoja();
});

/* ===================== BIBLIOTECA ===================== */
const portadas=new Map();
function urlPortada(m){if(!m.portada)return "";if(!portadas.has(m.id))portadas.set(m.id,URL.createObjectURL(m.portada));return portadas.get(m.id)}
const COLS_PORTADA=["#7b2d26","#2d5a4a","#2f4a7a","#6b4a2a","#4a3a6b","#8a5a1e","#1f5f6b","#5a2d4a"];
function colorDe(id){let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return COLS_PORTADA[h%COLS_PORTADA.length]}
function textoProgreso(m){const p=m.prog||0;return !p&&!(m.pos&&(m.pos.cap>0||m.pos.off>0))?"Sin empezar":(p>=99?"Terminado":p+" %")}
async function renderBiblio(){
  const libros=(await DB.todos("libros")).sort((a,b)=>(b.ultimo||0)-(a.ultimo||0));
  const cont=$("#estante");
  if(!libros.length){
    cont.innerHTML=`<div class="vacio"><div class="grande" aria-hidden="true">📚</div><h2>Tu biblioteca está vacía</h2>
      <p>Añade un libro en formato <b>EPUB</b> desde la app Archivos de tu móvil. Se queda guardado solo en este dispositivo.</p>
      <ol><li>Toca <b>Añadir libro</b>.</li><li>Elige el archivo .epub.</li><li>Ábrelo y, para subrayar, toca el centro de la página y luego <b>Subrayar</b>.</li></ol></div>`;
    return;
  }
  cont.innerHTML=libros.map(m=>{
    const u=urlPortada(m);
    return `<div class="lib" data-id="${esc(m.id)}"><button class="lib-p" data-abrir="${esc(m.id)}" aria-label="Abrir «${esc(m.titulo)}»">${u?`<img src="${u}" alt="">`:`<div class="falsa" style="background:${colorDe(m.id)}"><b>${esc(m.titulo)}</b><span>${esc(m.autor)}</span></div>`}</button>
      <div class="lib-i"><div><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}</small><small>${textoProgreso(m)}</small><div class="barra-p" aria-hidden="true"><i style="width:${Math.min(100,m.prog||0)}%"></i></div></div>
      <button class="btn" data-mas="${esc(m.id)}" aria-label="Más opciones de «${esc(m.titulo)}»">···</button></div></div>`;
  }).join("");
}
$("#estante").addEventListener("click",e=>{
  const a=e.target.closest("[data-abrir]");if(a){location.hash="#leer/"+a.dataset.abrir;return}
  const m=e.target.closest("[data-mas]");if(m)opcionesLibro(m.dataset.mas,m);
});
async function opcionesLibro(id,btn){
  const m=await DB.get("libros",id);if(!m)return;
  const n=(await DB.marcasDe(id)).length;
  const h=abrirHoja(esc(m.titulo),`<p class="hint">${esc(m.autor||"")}</p>
    <div class="lista-b"><button class="btn block primario" data-x="leer">Leer</button>
    <button class="btn block" data-x="resumen">Resumen de subrayados (${n})</button>
    <button class="btn block peligro" data-x="quitar">Quitar de la biblioteca</button></div>`,null);
  ultimoFoco=btn;
  h.addEventListener("click",async e=>{
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="leer"){cerrarHoja(true);location.hash="#leer/"+id}
    else if(x.dataset.x==="resumen"){cerrarHoja(true);location.hash="#resumen/"+id}
    else if(x.dataset.x==="quitar"){
      const h2=abrirHoja("¿Quitar este libro?",`<p>Se borrará <b>«${esc(m.titulo)}»</b> de este móvil, con sus <b>${n}</b> subrayados y notas. El archivo original no se toca.</p><p class="hint">Si quieres conservar los subrayados, antes exporta el resumen o haz una copia de seguridad en Ajustes.</p>`,
        `<button class="btn block peligro" data-borrar="1">Sí, quitar el libro</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h2.querySelector("[data-borrar]").addEventListener("click",async()=>{await DB.borrarLibro(id);portadas.delete(id);cerrarHoja(true);await renderBiblio();toast("Libro quitado")});
    }
  });
}
$("#f-libro").addEventListener("change",async e=>{
  const fs=[...e.target.files];e.target.value="";
  for(const f of fs)await anadirLibro(f);
});
document.addEventListener("dragover",e=>{if($("#biblio").hidden)return;e.preventDefault()});
document.addEventListener("drop",async e=>{if($("#biblio").hidden)return;e.preventDefault();for(const f of [...(e.dataTransfer&&e.dataTransfer.files||[])])if(/\.epub$/i.test(f.name))await anadirLibro(f)});
async function anadirLibro(file){
  const h=abrirHoja("Preparando el libro",`<p id="imp-t">Leyendo «${esc(file.name)}»…</p><div class="barra-p" style="height:8px"><i id="imp-b" style="width:3%"></i></div>`,null);
  try{
    const buf=await file.arrayBuffer();
    const id=await hashDe(buf);
    if(await DB.get("libros",id)){cerrarHoja(true);toast("Ese libro ya estaba en la biblioteca");return}
    const r=await EPUB.importar(buf,(i,n)=>{const b=$("#imp-b");if(b){b.style.width=Math.round(5+90*i/n)+"%";$("#imp-t").textContent=`Preparando el libro… capítulo ${i} de ${n}`}});
    const por=await EPUB.portada(r.libro);
    const cum=[];let t=0;r.longs.forEach(n=>{cum.push(t);t+=n});
    const rec={id,titulo:r.meta.titulo,autor:r.meta.autor,idioma:r.meta.idioma,nCap:r.longs.length,longs:r.longs,total:t,toc:r.toc,portada:por,limpieza:r.limpieza,
      anadido:Date.now(),ultimo:Date.now(),pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true}};
    await DB.put("archivos",new Blob([buf],{type:"application/epub+zip"}),id);
    await DB.put("libros",rec);
    cerrarHoja(true);await renderBiblio();toast("«"+rec.titulo+"» añadido");
  }catch(err){
    cerrarHoja(true);
    abrirHoja("No se ha podido añadir",`<p>${esc(err&&err.message||"Error desconocido")}</p><p class="hint">Solo se pueden abrir libros EPUB sin protección (sin DRM). Los libros comprados en tiendas con protección no se pueden abrir.</p>`);
  }
}

/* ===================== LECTOR ===================== */
let L=null,LIB=null,MARC=new Map(),lector=null,ruta0=0;
const cumDe=(m)=>{const c=[];let t=0;m.longs.forEach(n=>{c.push(t);t+=n});return c};
function colorInfo(id){return COLORES.find(c=>c.id===id)||COLORES[0]}
function etiquetaPos(cap,off){let r=null;for(const t of L.toc){if(t.cap<cap||(t.cap===cap&&t.off<=off))r=t;else if(t.cap>cap)break}return r?r.label:L.titulo}
let guardaT=null;
function guardarPos(ya){clearTimeout(guardaT);const f=()=>{if(L)DB.put("libros",L).catch(()=>{})};if(ya)f();else guardaT=setTimeout(f,700)}
function alPagina(p){
  if(!L)return;
  L.pos={cap:p.cap,off:p.off};L.ultimo=Date.now();
  const fin=p.cap===L.nCap-1&&p.pag===p.npag-1;
  const pct=fin?100:Math.min(99,Math.round(100*(L.cum[p.cap]+p.off)/Math.max(1,L.total)));
  L.prog=pct;
  const lab=etiquetaPos(p.cap,p.off);
  $("#lt-run-top").textContent=lab;
  $("#lt-run-bot").textContent=`${pct} % · página ${p.pag+1} de ${p.npag}`;
  $("#lt-titulo").textContent=lab;
  anuncia(`Página ${p.pag+1} de ${p.npag}. ${lab}`);
  guardarPos();
}
function aplicaPrefLector(mantener){
  lector.aplicarPref({fs:PREF.lector.fs,fuente:PREF.lector.fuente,lh:PREF.lector.lh,margen:PREF.lector.margen,justificar:PREF.lector.justificar},mantener);
  aplicaTema();
}
function crearLector(){
  if(lector)return;
  lector=new Lector({stage:$("#lt-stage"),view:$("#lt-view"),cols:$("#lt-cols"),
    safe:()=>{const cs=getComputedStyle($("#lt-safe"));return {t:parseFloat(cs.paddingTop)||0,r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0}},
    cb:{pagina:alPagina,marcasDe:cap=>MARC.get(cap)||[],aplicar:aplicarMarca,toqueMarca:editarMarca,centro:()=>$("#lector").classList.toggle("chrome"),
      enlace:a=>{if(a.dataset.ext){toast("Este enlace sale del libro y no se abre");return}lector.irRuta(a.dataset.ruta,a.dataset.frag)},fin:()=>toast("Has llegado al final del libro")}});
  pintaColores();
}
async function abrirLector(id){
  const meta=await DB.get("libros",id);
  if(!meta){toast("No encuentro ese libro");location.hash="";return false}
  const blob=await DB.get("archivos",id);
  if(!blob){toast("El archivo del libro ya no está en este móvil");location.hash="";return false}
  try{LIB=await EPUB.abrir(await blob.arrayBuffer())}catch(e){toast(e.message||"No se puede abrir el libro");location.hash="";return false}
  L=meta;L.cum=cumDe(L);
  MARC=new Map();(await DB.marcasDe(id)).forEach(m=>{if(!MARC.has(m.cap))MARC.set(m.cap,[]);MARC.get(m.cap).push(m)});
  MARC.forEach(l=>l.sort((a,b)=>a.ini-b.ini));
  crearLector();
  $("#biblio").hidden=true;$("#resumen").hidden=true;$("#lector").hidden=false;document.body.classList.add("en-lector");
  $("#lector").classList.remove("chrome","marcando");lector.modo="off";
  await lector.abrir(LIB,L.idioma);
  aplicaPrefLector(false);
  const p=L.pos||{cap:0,off:0};
  await lector.irACap(Math.min(p.cap,L.nCap-1),{off:p.off});
  if(!store.get("bib.visto-ayuda",0)){store.set("bib.visto-ayuda",1);toast("Toca el centro de la página para ver las opciones")}
  $("#lector").focus&&$("#lector").setAttribute("tabindex","-1");
  return true;
}
function cerrarLector(){
  if(!lector||$("#lector").hidden)return;
  guardarPos(true);lector.limpiarPintura();lector.liberar();lector.raiz=null;$("#lt-cols").replaceChildren();
  $("#lector").hidden=true;$("#lector").classList.remove("chrome","marcando");document.body.classList.remove("en-lector");
  L=null;LIB=null;
}
/* ---- subrayar ---- */
function fusionar(lista,libro,cap,ini,fin,color,sacar,rec){
  rec=rec||((a,b)=>[a,b]);
  const out=[];let nIni=ini,nFin=fin,idKeep=null;const notas=[];
  for(const m of lista){
    if(m.fin<=ini||m.ini>=fin){out.push(m);continue}
    if(color&&m.color===color){nIni=Math.min(nIni,m.ini);nFin=Math.max(nFin,m.fin);if(m.nota)notas.push(m.nota);idKeep=idKeep||m.id;continue}
    const izq=m.ini<ini,der=m.fin>fin;
    if(izq){const [a,b]=rec(m.ini,ini);out.push({...m,ini:a,fin:b,texto:sacar(a,b)})}
    if(der){const [a,b]=rec(fin,m.fin);out.push({...m,id:izq?nuevoId():m.id,ini:a,fin:b,nota:izq?"":m.nota,texto:sacar(a,b)})}
  }
  if(color)out.push({id:idKeep||nuevoId(),libro,cap,ini:nIni,fin:nFin,texto:sacar(nIni,nFin),color,nota:notas.join("\n"),fecha:Date.now(),incluir:true});
  return out.filter(m=>m.texto&&/[\p{L}\p{N}]/u.test(m.texto)).sort((a,b)=>a.ini-b.ini);
}
async function fijarMarcas(cap,nueva){
  const vieja=MARC.get(cap)||[],mapa=new Map(vieja.map(m=>[m.id,JSON.stringify(m)]));
  const puts=nueva.filter(m=>mapa.get(m.id)!==JSON.stringify(m)),ids=new Set(nueva.map(m=>m.id)),dels=vieja.filter(m=>!ids.has(m.id)).map(m=>m.id);
  MARC.set(cap,nueva.map(m=>({...m})));
  await DB.cambiarMarcas(puts,dels);
}
async function aplicarMarca(cap,ini,fin,color){
  const vieja=(MARC.get(cap)||[]).map(m=>({...m}));
  const nueva=fusionar(vieja,L.id,cap,ini,fin,color,(a,b)=>lector.sacar(a,b),(a,b)=>lector.recortar(a,b));
  try{await fijarMarcas(cap,nueva)}catch(e){toast("No se ha podido guardar el subrayado");return}
  lector.setMarcas(nueva);
  toast(color?"Subrayado guardado":"Subrayado borrado",{label:"Deshacer",fn:async()=>{await fijarMarcas(cap,vieja);lector.setMarcas(vieja)}});
}
function editarMarca(m){
  const cap=lector.cap;
  const real=(MARC.get(cap)||[]).find(x=>x.id===m.id);if(!real)return;
  const cols=COLORES.map(c=>`<button class="col" role="radio" aria-checked="${c.id===real.color}" data-c="${c.id}"><i class="${c.id==="linea"?"linea":""}" style="${c.id==="linea"?"":"background:"+c.css}"></i>${c.nombre}</button>`).join("");
  const h=abrirHoja("Subrayado",`<p class="cita-t" style="--c:${colorInfo(real.color).css};font-family:inherit">«${esc(real.texto)}»</p>
    <div class="colores" role="radiogroup" aria-label="Color del subrayado" style="margin:.6rem 0">${cols}</div>
    <label class="lab" for="nota-m">Nota (opcional)</label><textarea id="nota-m" rows="3" placeholder="Escribe aquí lo que quieras recordar…">${esc(real.nota||"")}</textarea>`,
    `<div class="fila"><button class="btn" data-x="copiar">Copiar texto</button><button class="btn peligro" data-x="borrar">Borrar subrayado</button><button class="btn primario" data-cerrar="1" style="margin-left:auto">Listo</button></div>`);
  const ta=h.querySelector("#nota-m");
  const guarda=async()=>{const lista=(MARC.get(cap)||[]).map(x=>({...x}));const x=lista.find(y=>y.id===real.id);if(!x)return;x.nota=ta.value.trim();await fijarMarcas(cap,lista);lector.setMarcas(lista)};
  let t=null;ta.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(guarda,500)});
  ta.addEventListener("blur",guarda);
  h.addEventListener("click",async e=>{
    const c=e.target.closest("[data-c]");
    if(c){const lista=(MARC.get(cap)||[]).map(x=>({...x}));const x=lista.find(y=>y.id===real.id);x.color=c.dataset.c;await fijarMarcas(cap,lista);lector.setMarcas(lista);
      h.querySelectorAll("[data-c]").forEach(b=>b.setAttribute("aria-checked",b===c));h.querySelector(".cita-t").style.setProperty("--c",colorInfo(x.color).css);return}
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="copiar"){copiarTexto(real.texto).then(()=>toast("Copiado"))}
    if(x.dataset.x==="borrar"){const lista=(MARC.get(cap)||[]).filter(y=>y.id!==real.id);const vieja=(MARC.get(cap)||[]).map(y=>({...y}));await fijarMarcas(cap,lista);lector.setMarcas(lista);cerrarHoja(true);
      toast("Subrayado borrado",{label:"Deshacer",fn:async()=>{await fijarMarcas(cap,vieja);lector.setMarcas(vieja)}})}
  });
}
async function copiarTexto(t){
  try{await navigator.clipboard.writeText(t);return true}catch(e){
    const ta=document.createElement("textarea");ta.value=t;ta.style.cssText="position:fixed;opacity:0";document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand("copy")}catch(_){}ta.remove();return ok}
}
/* ---- barras del lector ---- */
function pintaColores(){
  const caja=$("#lt-bot .colores");
  caja.innerHTML=COLORES.map(c=>`<button class="col" role="radio" aria-checked="false" data-modo="sub" data-c="${c.id}"><i class="${c.id==="linea"?"linea":""}" style="${c.id==="linea"?"":"background:"+c.css}"></i>${c.nombre}</button>`).join("")+
    `<button class="col" role="radio" aria-checked="false" data-modo="borrar"><i class="goma"></i>Borrar</button>`;
  refrescaColores();
}
function refrescaColores(){
  document.querySelectorAll("#lt-bot .col").forEach(b=>{
    const on=lector.modo==="borrar"?b.dataset.modo==="borrar":(b.dataset.modo==="sub"&&b.dataset.c===lector.color);
    b.setAttribute("aria-checked",on);
  });
}
function modoSubrayar(on){
  $("#lector").classList.toggle("marcando",on);
  if(on){$("#lector").classList.remove("chrome");lector.modo=lector.modo==="off"?"sub":lector.modo;
    if(!store.get("bib.visto-sub",0)){store.set("bib.visto-sub",1);toast("Pasa el dedo sobre el texto para subrayarlo")}}
  else{lector.modo="off";lector.pintar()}
  refrescaColores();
}
$("#lt-bot").addEventListener("click",e=>{
  const col=e.target.closest(".col");
  if(col){if(col.dataset.modo==="borrar")lector.modo="borrar";else{lector.modo="sub";lector.color=col.dataset.c}refrescaColores();return}
  const b=e.target.closest("[data-a]");if(b)accionLector(b.dataset.a);
});
$("#lt-top").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b)accionLector(b.dataset.a)});
function accionLector(a){
  if(a==="salir"){location.hash="";return}
  if(a==="resumen"){location.hash="#resumen/"+L.id;return}
  if(a==="subrayar"){modoSubrayar(true);return}
  if(a==="listo"){modoSubrayar(false);return}
  if(a==="pag-sig"){lector.sig();return}
  if(a==="pag-ant"){lector.ant();return}
  if(a==="indice")return abrirIndice();
  if(a==="aa")return abrirTexto();
}
function abrirIndice(tab){
  tab=tab||store.get("bib.tab-idx","indice");
  const h=abrirHoja("Contenido",`<div class="tab-s"><div class="seg" role="group" aria-label="Qué mostrar"><button data-tab="indice" aria-pressed="${tab==="indice"}">Índice</button><button data-tab="marcas" aria-pressed="${tab==="marcas"}">Subrayados</button></div></div><div id="idx-c"></div>`,
    `<button class="btn block" data-cerrar="1">Cerrar</button>`);
  const pinta=t=>{
    store.set("bib.tab-idx",t);
    h.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===t));
    const c=h.querySelector("#idx-c");
    if(t==="indice"){
      c.innerHTML=L.toc.length?`<ul class="lista-m">${L.toc.map((x,i)=>`<li class="nivel${Math.min(x.nivel,2)}"><button class="fila-m" data-ir="${i}">${esc(x.label)}</button></li>`).join("")}</ul>`:`<p class="hint">Este libro no trae índice. Puedes seguir leyendo pasando de página.</p>`;
    }else{
      const todas=[];MARC.forEach(l=>l.forEach(m=>todas.push(m)));todas.sort((a,b)=>a.cap-b.cap||a.ini-b.ini);
      c.innerHTML=todas.length?`<ul class="lista-m">${todas.map(m=>`<li><button class="fila-m" data-m="${esc(m.id)}"><span class="chip ${m.color==="linea"?"linea":""}" style="${m.color==="linea"?"":"background:"+colorInfo(m.color).css}"></span><span>${esc(m.texto.length>160?m.texto.slice(0,160)+"…":m.texto)}<small>${esc(colorInfo(m.color).nombre)} · ${esc(etiquetaPos(m.cap,m.ini))}${m.nota?" · con nota":""}</small></span></button></li>`).join("")}</ul>`:`<p class="hint">Todavía no has subrayado nada en este libro.</p>`;
    }
  };
  pinta(tab);
  h.addEventListener("click",async e=>{
    const t=e.target.closest("[data-tab]");if(t){pinta(t.dataset.tab);return}
    const i=e.target.closest("[data-ir]");if(i){const x=L.toc[+i.dataset.ir];cerrarHoja(true);$("#lector").classList.remove("chrome");
      if(x.cap===lector.cap)lector.irAOff(x.off);else await lector.irACap(x.cap,{off:x.off});return}
    const m=e.target.closest("[data-m]");if(m){let r=null;MARC.forEach(l=>l.forEach(y=>{if(y.id===m.dataset.m)r=y}));if(r){cerrarHoja(true);$("#lector").classList.remove("chrome");
      if(r.cap===lector.cap)lector.irAOff(r.ini);else await lector.irACap(r.cap,{off:r.ini})}}
  });
}
function abrirTexto(){
  const P=PREF.lector;
  const h=abrirHoja("Texto y página",`
    <h3>Tamaño de letra</h3><div class="fila"><button class="btn" data-fs="-1" aria-label="Letra más pequeña">A−</button><span id="v-fs" class="hint" style="flex:1;text-align:center">${P.fs} px</span><button class="btn" data-fs="1" aria-label="Letra más grande">A+</button></div>
    <h3>Tipo de letra</h3><div class="seg" role="group" aria-label="Tipo de letra"><button data-f="serif" aria-pressed="${P.fuente==="serif"}">Con serifa</button><button data-f="sans" aria-pressed="${P.fuente==="sans"}">Sin serifa</button></div>
    <h3>Interlineado</h3><div class="seg" role="group" aria-label="Interlineado"><button data-lh="0" aria-pressed="${P.lh===0}">Junto</button><button data-lh="1" aria-pressed="${P.lh===1}">Normal</button><button data-lh="2" aria-pressed="${P.lh===2}">Amplio</button></div>
    <h3>Márgenes</h3><div class="seg" role="group" aria-label="Márgenes"><button data-mg="0" aria-pressed="${P.margen===0}">Estrechos</button><button data-mg="1" aria-pressed="${P.margen===1}">Normales</button><button data-mg="2" aria-pressed="${P.margen===2}">Anchos</button></div>
    <h3>Alineación</h3><div class="seg" role="group" aria-label="Alineación"><button data-j="0" aria-pressed="${!P.justificar}">Izquierda</button><button data-j="1" aria-pressed="${!!P.justificar}">Justificado</button></div>
    <h3>Fondo de la página</h3><div class="seg" role="group" aria-label="Fondo"><button data-t="auto" aria-pressed="${P.tema==="auto"}">Auto</button><button data-t="blanco" aria-pressed="${P.tema==="blanco"}">Blanco</button><button data-t="sepia" aria-pressed="${P.tema==="sepia"}">Sepia</button><button data-t="gris" aria-pressed="${P.tema==="gris"}">Gris</button><button data-t="noche" aria-pressed="${P.tema==="noche"}">Noche</button></div>`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`);
  const marca=(sel,val)=>h.querySelectorAll(sel).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[Object.keys(b.dataset)[0]])===String(val)));
  h.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.dataset.fs){P.fs=Math.max(14,Math.min(36,P.fs+(+b.dataset.fs)*2));$("#v-fs").textContent=P.fs+" px"}
    else if(b.dataset.f){P.fuente=b.dataset.f;marca("[data-f]",P.fuente)}
    else if(b.dataset.lh){P.lh=+b.dataset.lh;marca("[data-lh]",P.lh)}
    else if(b.dataset.mg){P.margen=+b.dataset.mg;marca("[data-mg]",P.margen)}
    else if(b.dataset.j!=null){P.justificar=b.dataset.j==="1";marca("[data-j]",b.dataset.j)}
    else if(b.dataset.t){P.tema=b.dataset.t;marca("[data-t]",P.tema)}
    else return;
    guardaPref();aplicaPrefLector(true);
  });
}
document.addEventListener("keydown",e=>{
  if(e.target.closest&&e.target.closest("textarea,input"))return;
  if(e.key==="Escape"){if(!$("#sheet").hidden)cerrarHoja();else if(!$("#lector").hidden)location.hash="";return}
  if($("#lector").hidden||!$("#sheet").hidden||!lector)return;
  if(e.key==="ArrowRight"||e.key==="PageDown"||(e.key===" "&&!e.shiftKey)){e.preventDefault();lector.sig()}
  else if(e.key==="ArrowLeft"||e.key==="PageUp"||(e.key===" "&&e.shiftKey)){e.preventDefault();lector.ant()}
});
let rsz=null;
function alRedimensionar(){clearTimeout(rsz);rsz=setTimeout(()=>{if(lector&&!$("#lector").hidden&&lector.raiz)lector.aplicarPref({},true)},180)}
addEventListener("resize",alRedimensionar);addEventListener("orientationchange",alRedimensionar);

/* ===================== RESUMEN ===================== */
let R=null;
async function abrirResumen(id){
  const meta=await DB.get("libros",id);if(!meta){location.hash="";return false}
  const marcas=await DB.marcasDe(id);
  R={meta,marcas,tab:"editar"};
  R.meta.resumen=Object.assign({intro:"",agrupar:"capitulos",notas:true},R.meta.resumen||{});
  $("#biblio").hidden=true;$("#lector").hidden=true;$("#resumen").hidden=false;
  pintaResumen();$("#resumen").scrollTop=0;return true;
}
const modeloR=(todos)=>RESUMEN.modelo(R.meta,R.marcas,{agrupar:R.meta.resumen.agrupar,notas:R.meta.resumen.notas,intro:R.meta.resumen.intro,todos});
let guardaRT=null;
const guardaResumen=()=>{clearTimeout(guardaRT);guardaRT=setTimeout(()=>DB.put("libros",R.meta).catch(()=>{}),500)};
function pintaResumen(){
  const r=R.meta.resumen,total=R.marcas.length,incl=R.marcas.filter(m=>m.incluir!==false).length;
  const el=$("#resumen");
  let cuerpo="";
  if(!total){
    cuerpo=`<div class="vacio"><div class="grande" aria-hidden="true">✍️</div><h2>Todavía no hay subrayados</h2><p>Abre el libro, toca el centro de la página y elige <b>Subrayar</b>. Después pasa el dedo sobre el texto.</p><button class="btn primario" data-r="leer">Abrir el libro</button></div>`;
  }else if(R.tab==="editar"){
    const M=modeloR(true);
    cuerpo=`<div class="opc">
      <div><div class="hint" id="l-ag">Ordenar por</div><div class="seg" role="group" aria-labelledby="l-ag"><button data-ag="capitulos" aria-pressed="${r.agrupar==="capitulos"}">Capítulos</button><button data-ag="colores" aria-pressed="${r.agrupar==="colores"}">Tipo de subrayado</button></div></div>
      <label class="cita-f"><input type="checkbox" id="o-notas" ${r.notas?"checked":""}> Incluir mis notas en el resumen</label>
      <div><label class="lab" for="o-intro" style="margin-top:0">Introducción o idea general (opcional)</label><textarea id="o-intro" rows="3" placeholder="Unas líneas sobre qué trata el libro o qué te llevas de él…">${esc(r.intro)}</textarea></div>
    </div>
    <p class="hint" id="r-cuenta">${incl} de ${total} subrayados en el resumen. Quita la marca a los que no quieras incluir.</p>`+
    M.secciones.map(s=>s.cabeceras.map(h=>`<h2 class="res-sec n${Math.min(h.nivel,2)}">${esc(h.texto)}</h2>`).join("")+s.items.map(it=>{
      const c=colorInfo(it.color);
      return `<div class="cita ${it.incl?"":"fuera"}" data-id="${esc(it.id)}"><div class="cita-t" style="--c:${c.css}">«${esc(it.texto)}»</div>
        <div class="cita-f"><label><input type="checkbox" data-inc="${esc(it.id)}" ${it.incl?"checked":""}> Incluir</label><span class="etq">${esc(c.nombre)}${M.agrupar==="colores"&&it.donde?" · "+esc(it.donde):""}</span></div>
        <textarea data-nota="${esc(it.id)}" rows="1" placeholder="Añadir nota…" aria-label="Nota del subrayado">${esc(R.marcas.find(m=>m.id===it.id).nota||"")}</textarea></div>`}).join("")).join("");
  }else{
    cuerpo=`<div class="doc">${RESUMEN.aHtml(modeloR(false))}</div>`;
  }
  const exp=total?`<div class="exportar"><button class="btn primario" data-r="docx">Word (.docx)</button><button class="btn" data-r="md">Markdown (.md)</button><button class="btn" data-r="copiar">Copiar texto</button><button class="btn" data-r="imprimir">Imprimir o PDF</button></div>`:"";
  el.innerHTML=`<div class="res-cab"><button class="btn icono" data-r="atras" aria-label="Volver"><span data-i="atras"></span></button><h1>Resumen · ${esc(R.meta.titulo)}</h1></div>
    <div class="res-c">${total?`<div class="tab-s"><div class="seg" role="group" aria-label="Vista"><button data-tab="editar" aria-pressed="${R.tab==="editar"}">Editar</button><button data-tab="ver" aria-pressed="${R.tab==="ver"}">Vista previa</button></div></div>`:""}${exp}${cuerpo}</div>`;
  iconos(el);el.querySelectorAll("textarea[data-nota]").forEach(autosize);
}
function autosize(t){t.style.height="auto";t.style.height=Math.max(44,t.scrollHeight+2)+"px"}
$("#resumen").addEventListener("input",e=>{
  const t=e.target;
  if(t.matches("textarea[data-nota]")){autosize(t);const m=R.marcas.find(x=>x.id===t.dataset.nota);m.nota=t.value;clearTimeout(t._g);t._g=setTimeout(()=>DB.cambiarMarcas([{...m}],[]),400)}
  else if(t.id==="o-intro"){autosize(t);R.meta.resumen.intro=t.value;guardaResumen()}
});
$("#resumen").addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.inc){const m=R.marcas.find(x=>x.id===t.dataset.inc);m.incluir=t.checked;DB.cambiarMarcas([{...m}],[]);t.closest(".cita").classList.toggle("fuera",!t.checked);
    const c=$("#r-cuenta");if(c)c.textContent=`${R.marcas.filter(x=>x.incluir!==false).length} de ${R.marcas.length} subrayados en el resumen. Quita la marca a los que no quieras incluir.`}
  else if(t.id==="o-notas"){R.meta.resumen.notas=t.checked;guardaResumen()}
});
$("#resumen").addEventListener("click",async e=>{
  const ag=e.target.closest("[data-ag]");if(ag){R.meta.resumen.agrupar=ag.dataset.ag;guardaResumen();pintaResumen();return}
  const tab=e.target.closest("[data-tab]");if(tab){R.tab=tab.dataset.tab;pintaResumen();$("#resumen").scrollTop=0;return}
  const b=e.target.closest("[data-r]");if(!b)return;
  const a=b.dataset.r;
  if(a==="atras"){history.back();return}
  if(a==="leer"){location.hash="#leer/"+R.meta.id;return}
  const M=modeloR(false);
  if(!M.total){toast("No hay ningún subrayado incluido");return}
  if(a==="docx"){b.disabled=true;try{const blob=await RESUMEN.aDocx(M);await entregar(blob,RESUMEN.nombreArchivo(M.titulo,"docx"))}finally{b.disabled=false}}
  else if(a==="md"){await entregar(new Blob([RESUMEN.aMd(M)],{type:"text/markdown"}),RESUMEN.nombreArchivo(M.titulo,"md"))}
  else if(a==="copiar"){toast(await copiarTexto(RESUMEN.aTexto(M))?"Resumen copiado":"No se ha podido copiar")}
  else if(a==="imprimir"){$("#imprimir").innerHTML=RESUMEN.aHtml(M);setTimeout(()=>print(),60)}
});
async function entregar(blob,nombre){
  const f=new File([blob],nombre,{type:blob.type});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:nombre});return}catch(e){if(e&&e.name==="AbortError")return}}
  const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=nombre;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
  toast("Archivo guardado: "+nombre);
}

/* ===================== RUTAS ===================== */
async function ruta(){
  const tok=++ruta0,h=location.hash.slice(1),m=h.match(/^(leer|resumen)\/(.+)$/);
  cerrarHoja(true);
  if(R&&(!m||m[1]!=="resumen")){R=null}
  if(!m){
    cerrarLector();$("#resumen").hidden=true;$("#biblio").hidden=false;
    try{await renderBiblio()}catch(e){$("#estante").innerHTML='<div class="vacio"><h2>No se puede usar el almacenamiento</h2><p>Este navegador no deja guardar libros aquí. Prueba a abrir la app desde Safari, fuera de la navegación privada.</p></div>'}
    $("#biblio").focus({preventScroll:true});return;
  }
  if(m[1]==="leer"){
    if(L&&L.id===m[2]&&!$("#lector").hidden)return;
    cerrarLector();const ok=await abrirLector(m[2]);if(tok!==ruta0)return;if(!ok)return;
  }else{
    cerrarLector();$("#resumen").hidden=true;await abrirResumen(m[2]);
  }
}
addEventListener("hashchange",ruta);

/* ===================== AJUSTES ===================== */
$("#b-ajustes").addEventListener("click",abrirAjustes);
function abrirAjustes(){
  const h=abrirHoja("Ajustes",`
    <h3>Apariencia</h3>
    <div class="hint" id="a-t">Tema de la app</div><div class="seg" role="group" aria-labelledby="a-t"><button data-tema="auto" aria-pressed="${PREF.tema==="auto"}">Automático</button><button data-tema="claro" aria-pressed="${PREF.tema==="claro"}">Claro</button><button data-tema="oscuro" aria-pressed="${PREF.tema==="oscuro"}">Oscuro</button></div>
    <div class="hint" id="a-l" style="margin-top:.7rem">Tamaño de letra de la app</div><div class="seg" role="group" aria-labelledby="a-l"><button data-fsapp="m" aria-pressed="${PREF.fsApp==="m"}">Normal</button><button data-fsapp="g" aria-pressed="${PREF.fsApp==="g"}">Grande</button><button data-fsapp="xg" aria-pressed="${PREF.fsApp==="xg"}">Muy grande</button></div>
    <h3>Instalar en el móvil</h3>
    <button class="btn block" data-x="instalar">${isStandalone()?"✓ Ya la estás usando como app instalada":"📲 Cómo añadirla a la pantalla de inicio"}</button>
    <h3>Copia de seguridad</h3>
    <p class="hint">Los libros y los subrayados se guardan solo en este móvil. La copia guarda tus subrayados, notas y posiciones (no los libros) para poder recuperarlos.</p>
    <div class="fila"><button class="btn" data-x="exportar">Guardar copia</button><label class="btn">Recuperar copia<input type="file" id="f-copia" accept=".json,application/json" hidden></label></div>
    <h3>Acerca de</h3>
    <div class="about"><img src="icon-192.png" alt="" width="56" height="56"><div><b>Biblioteca</b><div class="hint" style="margin:0">Versión ${esc(VERSION)}</div></div></div>
    <p class="hint">Autor: Carlos Moreno Otto.<br>© 2026 Carlos Moreno Otto. Todos los derechos reservados. Uso personal y educativo gratuito.</p>
    <div class="fila"><a class="btn" href="https://github.com/indalo-apps/biblioteca/issues" target="_blank" rel="noopener">✉️ Contacto y sugerencias</a><button class="btn" data-x="privacidad">🔒 Privacidad</button></div>
    <h3>Fuentes</h3>
    <p class="hint">Lectura de archivos .zip: JSZip 3.10 (licencia MIT). Los libros son tuyos: la app no incluye ni descarga ninguno.</p>
    <h3>Aviso</h3>
    <p class="hint">Esta app es una ayuda de lectura y puede contener errores. Si vas a citar un texto, comprueba la cita en el libro original. Solo abre EPUB sin protección (sin DRM).</p>
    <h3>Versión</h3>
    <div class="fila"><button class="btn" data-x="buscar">🔄 Buscar actualizaciones</button><button class="btn" data-x="novedades">Ver novedades</button></div><p class="hint" id="a-act" role="status">Se actualiza sola cuando hay una versión nueva.</p>`,
    `<button class="btn primario block" data-cerrar="1">Cerrar</button>`);
  h.addEventListener("click",async e=>{
    const b=e.target.closest("button,label");if(!b)return;
    if(b.dataset.tema){PREF.tema=b.dataset.tema;guardaPref();aplicaTema();h.querySelectorAll("[data-tema]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
    if(b.dataset.fsapp){PREF.fsApp=b.dataset.fsapp;guardaPref();aplicaTema();h.querySelectorAll("[data-fsapp]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
    const x=b.dataset.x;
    if(x==="instalar"){cerrarHoja(true);abrirInstalar()}
    else if(x==="exportar")exportarCopia();
    else if(x==="privacidad")abrirHoja("Privacidad",`<p>Esta app <b>no recoge ningún dato</b> ni los envía a ningún sitio. No hay cuentas, ni publicidad, ni rastreo.</p><p>Tus libros, subrayados, notas y ajustes se guardan solo en este dispositivo, dentro del navegador o de la app instalada. Si borras los datos del navegador o desinstalas la app, se pierden: por eso conviene guardar de vez en cuando una copia de seguridad.</p>`);
    else if(x==="buscar"){const v=await buscarVersion(true);$("#a-act").textContent=!v?"No se ha podido comprobar (¿sin conexión?).":(verCmp(v,VERSION)>0?"Hay una versión nueva ("+v+"): se está instalando…":"✓ Tienes la última versión ("+VERSION+")")}
    else if(x==="novedades")verNovedades();
  });
  h.querySelector("#f-copia").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(f)importarCopia(f)});
}
async function exportarCopia(){
  const libros=(await DB.todos("libros")).map(m=>({id:m.id,titulo:m.titulo,autor:m.autor,pos:m.pos,prog:m.prog,resumen:m.resumen,ultimo:m.ultimo}));
  const marcas=await DB.todos("marcas");
  const j={app:"biblioteca",version:1,fecha:new Date().toISOString(),libros,marcas};
  await entregar(new Blob([JSON.stringify(j)],{type:"application/json"}),"Biblioteca copia "+new Date().toISOString().slice(0,10)+".json");
}
async function importarCopia(f){
  try{
    const j=JSON.parse(await f.text());
    if(j.app!=="biblioteca"||!Array.isArray(j.marcas))throw new Error("Este archivo no es una copia de Biblioteca.");
    const ya=new Set((await DB.todos("marcas")).map(m=>m.id));
    const nuevas=j.marcas.filter(m=>m&&m.id&&m.libro&&!ya.has(m.id));
    await DB.cambiarMarcas(nuevas,[]);
    for(const l of j.libros||[]){const m=await DB.get("libros",l.id);if(m){m.resumen=Object.assign({},l.resumen,m.resumen&&m.resumen.intro?m.resumen:{});if(!m.prog){m.pos=l.pos;m.prog=l.prog}await DB.put("libros",m)}}
    cerrarHoja(true);await renderBiblio();toast(nuevas.length?`Recuperados ${nuevas.length} subrayados`:"No había subrayados nuevos que recuperar");
  }catch(e){toast(e.message||"No se ha podido leer la copia")}
}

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
function avisoInstalar(){
  const c=$("#aviso-inst");
  if(isStandalone()||store.get("bib.inst-oculto",0)||(!IS_IOS&&!IS_ANDROID&&!diferido)){c.innerHTML="";document.body.style.paddingBottom="";return}
  c.innerHTML=`<div class="inst"><img src="icon-192.png" alt=""><div><b>📲 Instálala en tu móvil</b><br>Tenla en la pantalla de inicio, como una app.</div><button class="btn" id="ib-how">${diferido?"Instalar":"Ver cómo"}</button><button class="x" id="ib-x" aria-label="No mostrar más el aviso de instalar">×</button></div>`;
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
    body=`<p>Está pensada para el móvil: abre este mismo enlace en el teléfono y sigue los pasos que salen allí.</p><ol class="steps-list"><li><span>En el ordenador también se puede instalar con Chrome o Edge: busca el icono de instalar ${PLUS_SVG} a la derecha de la barra de direcciones.</span></li></ol>`;
  }
  const h=abrirHoja("Instalar la app",`<div class="about"><img src="icon-192.png" alt="" width="56" height="56"><span class="hint" style="margin:0">Gratis, sin tienda y sin registrarse</span></div>${body}<p class="hint">Una vez instalada se abre a pantalla completa, funciona sin conexión y se actualiza sola.</p>`,diferido?`<button class="btn primario block" id="inst-now">Instalar ahora</button>`:null);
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
function seguroRecargar(){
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
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")buscarVersion();else guardarPos(true)});
setInterval(buscarVersion,90*1000);
addEventListener("focus",()=>buscarVersion());addEventListener("pageshow",()=>buscarVersion());addEventListener("pagehide",()=>guardarPos(true));

/* ===================== ARRANQUE ===================== */
(async function(){
  aplicaTema();iconos();
  if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("sw.js").catch(()=>{});
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  if(!(await DB.prueba()))$("#aviso-guardado").hidden=false;
  if(!(window.CSS&&CSS.highlights&&window.Highlight))store.set("bib.sin-resaltado",1);
  avisoInstalar();
  const vista=store.get("bib.version",null);store.set("bib.version",VERSION);
  await ruta();
  if(vista&&verCmp(VERSION,vista)>0)setTimeout(()=>verNovedades(vista),600);
  buscarVersion();
})();
