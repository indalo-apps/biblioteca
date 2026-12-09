/* Biblioteca · lógica de la app. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
const VERSION=document.querySelector('meta[name="app-version"]').content;
const NOVEDADES=[
  ["1.1",["✍️ Subraya sin entrar en el modo: mantén el dedo sobre una palabra y arrastra. Y ahora se puede subrayar de un capítulo al siguiente.","📌 Notas al pie en una ventanita, botón «Volver a donde estaba», marcapáginas, búsqueda en el libro y una barra para moverte por todo el libro. La página sigue al dedo al pasarla.","📝 Resumen: retocar el texto de una cita, indicar dónde está cada una y elegir qué tipos de subrayado entran.","📚 Biblioteca: buscar, ordenar y colecciones; al quitar un libro puedes guardar sus subrayados; copia completa con los libros y recordatorio de copia.","📖 Botón de diccionario al tocar una palabra subrayada; y los subrayados se ven también en móviles con iOS antiguo."]],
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
  resumen:'<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
  lupa:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',marcador:'<path d="M7 3h10v18l-5-4-5 4z"/>'
};
// texto sin tildes ni mayúsculas y con la MISMA longitud (para buscar y luego señalar lo encontrado en el texto original)
function plano(s){s=String(s||"");let o="";for(let i=0;i<s.length;i++){const c=s[i],b=(c.normalize("NFD")[0]||c).toLowerCase();o+=b.length===1?b:c}return o}
function iconos(raiz){(raiz||document).querySelectorAll("[data-i]").forEach(e=>{if(!e.firstChild)e.innerHTML=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[e.dataset.i]||""}</svg>`})}
const icono=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
function toast(msg,act){const t=$("#toast");t.textContent=msg;t.classList.remove("act");
  if(act){const b=document.createElement("button");b.className="toast-act";b.textContent=act.label;b.addEventListener("click",()=>{t.classList.remove("on");act.fn()});t.append(b);t.classList.add("act")}
  t.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("on"),act?7000:2600)}
const anuncia=m=>{const a=$("#anuncio");if(a)a.textContent=m};

/* ===================== PREFERENCIAS Y TEMA ===================== */
const PREF=Object.assign({tema:"auto",fsApp:"m",lector:{}},store.get("bib.pref",{}));
PREF.lector=Object.assign({fs:20,fuente:"serif",lh:1,margen:1,tema:"auto",justificar:false,color:"amarillo"},PREF.lector);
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
    async borrarLibro(id,conMarcas=true){const d=await abre();const t=d.transaction(["libros","archivos","marcas"],"readwrite");t.objectStore("libros").delete(id);t.objectStore("archivos").delete(id);
      if(!conMarcas)return hecho(t);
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
let LIBROS=[],NMARC=new Map(),HUERF=0;
const FILTRO={q:"",orden:store.get("bib.orden","ultimo"),col:store.get("bib.col","")};
const coleccionesDe=()=>[...new Set(LIBROS.flatMap(m=>m.colecciones||[]))].sort((a,b)=>a.localeCompare(b,"es"));
async function renderBiblio(){
  LIBROS=await DB.todos("libros");
  const ms=await DB.todos("marcas"),ids=new Set(LIBROS.map(l=>l.id));let ant=Infinity,n=0;
  NMARC=new Map();HUERF=0;
  ms.forEach(m=>{if(ids.has(m.libro)){n++;NMARC.set(m.libro,(NMARC.get(m.libro)||0)+1);if(m.fecha)ant=Math.min(ant,m.fecha)}else HUERF++});
  avisoCopia(n,ant);
  pintaEstante();
}
function pintaEstante(){
  const cont=$("#estante");
  $("#herr").hidden=LIBROS.length<2;$("#b-orden").value=FILTRO.orden;
  const cols=coleccionesDe();if(FILTRO.col&&!cols.includes(FILTRO.col))FILTRO.col="";
  const bc=$("#b-cols");bc.hidden=!cols.length||!LIBROS.length;
  bc.innerHTML=cols.length?[`<button data-col="" aria-pressed="${!FILTRO.col}">Todos</button>`,...cols.map(c=>`<button data-col="${esc(c)}" aria-pressed="${FILTRO.col===c}">${esc(c)}</button>`)].join(""):"";
  if(!LIBROS.length){
    cont.innerHTML=`<div class="vacio"><div class="grande" aria-hidden="true">📚</div><h2>Tu biblioteca está vacía</h2>
      <p>Añade un libro en formato <b>EPUB</b> desde la app Archivos de tu móvil. Se queda guardado solo en este dispositivo.</p>
      <ol><li>Toca <b>Añadir libro</b>.</li><li>Elige el archivo .epub.</li><li>Ábrelo y, para subrayar, <b>mantén el dedo sobre una palabra y arrastra</b>. Para elegir el color, toca el centro de la página y luego <b>Subrayar</b>.</li></ol></div>`;
    return;
  }
  const q=plano(FILTRO.q.trim()).replace(/\s+/g," ");
  const cmp={titulo:(a,b)=>a.titulo.localeCompare(b.titulo,"es"),autor:(a,b)=>(a.autor||"￿").localeCompare(b.autor||"￿","es")||a.titulo.localeCompare(b.titulo,"es"),prog:(a,b)=>(b.prog||0)-(a.prog||0)||(b.ultimo||0)-(a.ultimo||0)}[FILTRO.orden]||((a,b)=>(b.ultimo||0)-(a.ultimo||0));
  const libros=LIBROS.filter(m=>(!FILTRO.col||(m.colecciones||[]).includes(FILTRO.col))&&(!q||plano(m.titulo+" "+(m.autor||"")).replace(/\s+/g," ").includes(q))).sort(cmp);
  if(!libros.length){cont.innerHTML=`<div class="vacio"><p>No hay ningún libro${FILTRO.q?` que coincida con «${esc(FILTRO.q)}»`:""}${FILTRO.col?` en la colección «${esc(FILTRO.col)}»`:""}.</p></div>`;return}
  cont.innerHTML=libros.map(m=>{
    const u=urlPortada(m),n=NMARC.get(m.id)||0;
    return `<div class="lib" data-id="${esc(m.id)}"><button class="lib-p" data-abrir="${esc(m.id)}" aria-label="Abrir «${esc(m.titulo)}»">${u?`<img src="${u}" alt="">`:`<div class="falsa" style="background:${colorDe(m.id)}"><b>${esc(m.titulo)}</b><span>${esc(m.autor)}</span></div>`}</button>
      <div class="lib-i"><div><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}</small><small>${textoProgreso(m)}${n?` · <span class="n-sub">${n} subrayado${n===1?"":"s"}</span>`:""}</small><div class="barra-p" aria-hidden="true"><i style="width:${Math.min(100,m.prog||0)}%"></i></div></div>
      <button class="btn" data-mas="${esc(m.id)}" aria-label="Más opciones de «${esc(m.titulo)}»">···</button></div></div>`;
  }).join("");
}
$("#b-buscar").addEventListener("input",e=>{FILTRO.q=e.target.value;pintaEstante()});
$("#b-orden").addEventListener("change",e=>{FILTRO.orden=e.target.value;store.set("bib.orden",FILTRO.orden);pintaEstante()});
$("#b-cols").addEventListener("click",e=>{const b=e.target.closest("[data-col]");if(!b)return;FILTRO.col=b.dataset.col;store.set("bib.col",FILTRO.col);pintaEstante()});
/* Recordatorio de copia de seguridad: si hay subrayados y la última copia es vieja (o no hay ninguna y ya hay bastante que perder) */
function avisoCopia(n,ant){
  const c=$("#aviso-copia"),u=store.get("bib.ultima-copia",0),pos=store.get("bib.copia-pospuesta",0),D=864e5,ahora=Date.now();
  const toca=n>0&&ahora>pos&&(u?ahora-u>30*D:(n>=10||ahora-ant>7*D));
  if(!toca){c.innerHTML="";return}
  c.innerHTML=`<div class="aviso" role="note"><div><b>💾 ${u?`Tu última copia de seguridad es de hace ${Math.floor((ahora-u)/D)} días.`:"Aún no has guardado ninguna copia de tus subrayados."}</b><br>Ahora solo están en este móvil.</div><button class="btn" data-x="copia">Hacer copia</button><button class="x" data-x="luego" aria-label="Recordármelo más adelante">×</button></div>`;
}
$("#aviso-copia").addEventListener("click",async e=>{const b=e.target.closest("[data-x]");if(!b)return;
  if(b.dataset.x==="copia")await exportarCopia(false);else store.set("bib.copia-pospuesta",Date.now()+7*864e5);
  renderBiblio()});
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
    <button class="btn block" data-x="cols">Colecciones${(m.colecciones||[]).length?" ("+esc(m.colecciones.join(", "))+")":""}</button>
    <button class="btn block peligro" data-x="quitar">Quitar de la biblioteca</button></div>`,null);
  ultimoFoco=btn;
  h.addEventListener("click",async e=>{
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="leer"){cerrarHoja(true);location.hash="#leer/"+id}
    else if(x.dataset.x==="resumen"){cerrarHoja(true);location.hash="#resumen/"+id}
    else if(x.dataset.x==="cols")editarColecciones(id);
    else if(x.dataset.x==="quitar"){
      const h2=abrirHoja("¿Quitar este libro?",`<p>Se quitará <b>«${esc(m.titulo)}»</b> de este móvil. El archivo original no se toca.</p>${n?`<p>Tiene <b>${n}</b> subrayado${n===1?"":"s"}. Si los guardas, volverán solos cuando añadas otra vez este mismo libro.</p>`:""}`,
        (n?`<button class="btn block primario" data-borrar="libro">Quitar y guardar los subrayados</button><button class="btn block peligro" data-borrar="todo" style="margin-top:8px">Quitar el libro y sus subrayados</button>`:`<button class="btn block peligro" data-borrar="todo">Sí, quitar el libro</button>`)+`<button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h2.addEventListener("click",async e2=>{const b=e2.target.closest("[data-borrar]");if(!b)return;const todo=b.dataset.borrar==="todo";
        const q=store.get("bib.quitados",{});
        if(todo)delete q[id];else q[id]={titulo:m.titulo,pos:m.pos,prog:m.prog,resumen:m.resumen,marcadores:m.marcadores||[],colecciones:m.colecciones||[],fecha:Date.now()};
        store.set("bib.quitados",q);
        await DB.borrarLibro(id,todo);portadas.delete(id);cerrarHoja(true);await renderBiblio();toast(todo||!n?"Libro quitado":"Libro quitado; sus subrayados quedan guardados")});
    }
  });
}
async function editarColecciones(id){
  const m=await DB.get("libros",id);if(!m)return;
  const lista=[...new Set([...coleccionesDe(),...(m.colecciones||[])])];
  const h=abrirHoja("Colecciones",`<p class="hint">«${esc(m.titulo)}»</p><div class="col-l" id="col-l"></div>
    <label class="lab" for="col-n">Nueva colección</label><div class="busca-f"><input type="text" id="col-n" maxlength="40" placeholder="Por ejemplo: Derecho, Novela…" autocomplete="off"><button class="btn" data-x="nueva">Añadir</button></div>`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`);
  const pinta=()=>{h.querySelector("#col-l").innerHTML=lista.length?lista.map(c=>`<label><input type="checkbox" data-c="${esc(c)}" ${(m.colecciones||[]).includes(c)?"checked":""}> ${esc(c)}</label>`).join(""):`<p class="hint">Todavía no hay colecciones. Crea la primera aquí abajo.</p>`};
  const guarda=async()=>{await DB.put("libros",m);LIBROS=LIBROS.map(x=>x.id===m.id?{...x,colecciones:m.colecciones}:x);pintaEstante()};
  pinta();
  h.addEventListener("change",e=>{const c=e.target.dataset&&e.target.dataset.c;if(c==null)return;const st=new Set(m.colecciones||[]);if(e.target.checked)st.add(c);else st.delete(c);m.colecciones=[...st];guarda()});
  const nueva=()=>{const i=h.querySelector("#col-n"),v=i.value.trim().replace(/\s+/g," ");if(!v)return;if(!lista.includes(v))lista.push(v);m.colecciones=[...new Set([...(m.colecciones||[]),v])];i.value="";pinta();guarda();toast("Añadido a «"+v+"»")};
  h.querySelector("[data-x=nueva]").addEventListener("click",nueva);
  h.querySelector("#col-n").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();nueva()}});
}
$("#f-libro").addEventListener("change",async e=>{
  const fs=[...e.target.files];e.target.value="";
  for(const f of fs)await anadirLibro(f);
});
document.addEventListener("dragover",e=>{if($("#biblio").hidden)return;e.preventDefault()});
document.addEventListener("drop",async e=>{if($("#biblio").hidden)return;e.preventDefault();for(const f of [...(e.dataTransfer&&e.dataTransfer.files||[])])if(/\.epub$/i.test(f.name))await anadirLibro(f)});
async function anadirLibro(file,o={}){
  const h=abrirHoja("Preparando el libro",`<p id="imp-t">Leyendo «${esc(file.name)}»…</p><div class="barra-p" style="height:8px"><i id="imp-b" style="width:3%"></i></div>`,null);
  try{
    const buf=await file.arrayBuffer();
    const id=await hashDe(buf);
    if(await DB.get("libros",id)){cerrarHoja(true);if(!o.silencio)toast("Ese libro ya estaba en la biblioteca");return id}
    const r=await EPUB.importar(buf,(i,n)=>{const b=$("#imp-b");if(b){b.style.width=Math.round(5+90*i/n)+"%";$("#imp-t").textContent=`Preparando el libro… capítulo ${i} de ${n}`}});
    const por=await EPUB.portada(r.libro);
    const cum=[];let t=0;r.longs.forEach(n=>{cum.push(t);t+=n});
    const rec={id,titulo:r.meta.titulo,autor:r.meta.autor,idioma:r.meta.idioma,nCap:r.longs.length,longs:r.longs,total:t,toc:r.toc,portada:por,limpieza:r.limpieza,
      anadido:Date.now(),ultimo:Date.now(),pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true},marcadores:[],colecciones:[]};
    const q=store.get("bib.quitados",{}),prev=q[id]; // se había quitado guardando los subrayados
    if(prev){Object.assign(rec,{pos:prev.pos||rec.pos,prog:prev.prog||0,resumen:prev.resumen||rec.resumen,marcadores:prev.marcadores||[],colecciones:prev.colecciones||[]});delete q[id];store.set("bib.quitados",q)}
    await DB.put("archivos",new Blob([buf],{type:"application/epub+zip"}),id);
    await DB.put("libros",rec);
    const nm=(await DB.marcasDe(id)).length;
    cerrarHoja(true);await renderBiblio();
    if(!o.silencio)toast("«"+rec.titulo+"» añadido"+(nm?`, con ${nm} subrayado${nm===1?"":"s"} recuperado${nm===1?"":"s"}`:""));
    return id;
  }catch(err){
    cerrarHoja(true);
    abrirHoja("No se ha podido añadir",`<p>${esc(file.name)}: ${esc(err&&err.message||"Error desconocido")}</p><p class="hint">Solo se pueden abrir libros EPUB sin protección (sin DRM). Los libros comprados en tiendas con protección no se pueden abrir.</p>`);
  }
}

/* ===================== LECTOR ===================== */
let L=null,LIB=null,MARC=new Map(),lector=null,ruta0=0;
const cumDe=(m)=>{const c=[];let t=0;m.longs.forEach(n=>{c.push(t);t+=n});return c};
function colorInfo(id){return COLORES.find(c=>c.id===id)||COLORES[0]}
function etiquetaPos(cap,off){let r=null;for(const t of L.toc){if(t.cap<cap||(t.cap===cap&&t.off<=off))r=t;else if(t.cap>cap)break}return r?r.label:L.titulo}
let guardaT=null;
function guardarPos(ya){clearTimeout(guardaT);const f=()=>{if(L)DB.put("libros",L).catch(()=>{})};if(ya)f();else guardaT=setTimeout(f,700)}
const pctDe=(cap,off)=>Math.min(100,Math.round(100*((L.cum[cap]||0)+off)/Math.max(1,L.total)));
const PROG={mov:false};
function alPagina(p){
  if(!L)return;
  L.pos={cap:p.cap,off:p.off};L.ultimo=Date.now();
  const fin=p.cap===L.nCap-1&&p.pag===p.npag-1;
  const pct=fin?100:Math.min(99,pctDe(p.cap,p.off));
  L.prog=pct;
  const lab=etiquetaPos(p.cap,p.off),q=p.npag-1-p.pag;
  $("#lt-run-top").textContent=lab;
  $("#lt-run-bot").textContent=`${pct} % · ${q>1?`quedan ${q} páginas en el capítulo`:q===1?"queda 1 página en el capítulo":(fin?"fin del libro":"última página del capítulo")}`;
  $("#lt-titulo").textContent=L.titulo;
  if(!PROG.mov){const r=$("#lt-prog");r.value=fin?1000:Math.round(1000*(L.cum[p.cap]+p.off)/Math.max(1,L.total));r.setAttribute("aria-valuetext",`${pct} %, ${lab}`);$("#lt-prog-t").textContent=pct+" %"}
  pintaCinta();
  anuncia(`Página ${p.pag+1} de ${p.npag}. ${lab}`);
  guardarPos();
}
/* ---- deslizador: moverse por todo el libro ---- */
function posDeValor(v){
  const g=Math.max(0,Math.min(1,v/1000))*L.total;let c=0;
  for(let i=0;i<L.nCap;i++){if(L.cum[i]<=g&&(L.longs[i]>0||c===0))c=i}
  return {cap:c,off:Math.max(0,Math.min(L.longs[c],Math.round(g-L.cum[c])))};
}
$("#lt-prog").addEventListener("input",e=>{if(!L)return;PROG.mov=true;const v=+e.target.value,p=posDeValor(v),lab=etiquetaPos(p.cap,p.off);
  $("#lt-prog-t").textContent=Math.round(v/10)+" %";$("#lt-titulo").textContent=lab;e.target.setAttribute("aria-valuetext",`${Math.round(v/10)} %, ${lab}`)});
$("#lt-prog").addEventListener("change",async e=>{if(!L)return;const p=posDeValor(+e.target.value);PROG.mov=false;await irA(p.cap,p.off)});
/* ---- saltos con vuelta: índice, búsqueda, marcapáginas, enlaces, deslizador ---- */
let VOLVER=null;
function setVolver(){if(!lector||lector.cap<0)return;VOLVER={cap:lector.cap,off:lector.offActual()};$("#lt-volver").hidden=false}
function quitaVolver(){VOLVER=null;$("#lt-volver").hidden=true}
async function irA(cap,off,sinVolver){
  if(!sinVolver)setVolver();
  if(cap===lector.cap)lector.irAOff(off);else await lector.irACap(cap,{off});
}
async function volver(){const v=VOLVER;quitaVolver();if(!v)return;await irA(v.cap,v.off,true)}
$("#lt-volver").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;if(b.dataset.a==="volver")volver();else quitaVolver()});
/* ---- marcapáginas ---- */
function marcaAqui(){if(!L||!lector||lector.cap<0||!lector.tok)return null;return (L.marcadores||[]).find(x=>x.cap===lector.cap&&lector.paginaDe(x.off)===lector.pag)||null}
function pintaCinta(){const m=!!marcaAqui();$("#lt-cinta").hidden=!m;$("#lt-top [data-a=marcador]").setAttribute("aria-pressed",String(m))}
function alternarMarcador(){
  const x=marcaAqui();
  if(x){L.marcadores=L.marcadores.filter(y=>y!==x);toast("Marcapáginas quitado")}
  else{L.marcadores=[...(L.marcadores||[]),{id:nuevoId(),cap:lector.cap,off:lector.offActual(),fecha:Date.now()}];toast("Página marcada")}
  pintaCinta();guardarPos(true);
}
/* ---- enlaces y notas al pie ---- */
const esLlamadaNota=a=>a.dataset.nota==="1"||!!a.closest("sup")||!!a.querySelector("sup")||/^[\[(]?(\d{1,4}|[*†‡]{1,3}|[a-z])[\])]?$/i.test(a.textContent.trim());
async function textoNota(ruta,frag){
  if(!frag)return null;
  const i=LIB.spine.findIndex(m=>m.href===ruta);if(i<0)return null;
  const raiz=i===lector.cap?lector.raiz:(await EPUB.capitulo(LIB,i,false)).raiz;
  let el=null;try{el=raiz.querySelector('[id="'+String(frag).replace(/(["\\])/g,"\\$1")+'"]')}catch(_){}
  if(!el)return null;
  const bl=/^(P|LI|DD|BLOCKQUOTE|TD|DIV)$/.test(el.tagName)?el:(el.closest("p,li,dd,blockquote,td,div")||el);
  const t=bl.textContent.replace(/\s+/g," ").trim();
  return t&&t.length<=1500?t:null;
}
async function seguirEnlace(a){
  if(a.dataset.ext){toast("Este enlace sale del libro y no se abre");return}
  const ruta=a.dataset.ruta,frag=a.dataset.frag;
  if(esLlamadaNota(a)){
    const t=await textoNota(ruta,frag).catch(()=>null);
    if(t){const h=abrirHoja("Nota",`<div class="nota-t">${esc(t)}</div>`,`<div class="fila"><button class="btn" data-x="ir">Ir a la nota</button><button class="btn primario" data-cerrar="1" style="margin-left:auto">Seguir leyendo</button></div>`);
      h.querySelector("[data-x=ir]").addEventListener("click",async()=>{cerrarHoja(true);setVolver();if(!(await lector.irRuta(ruta,frag)))quitaVolver()});return}
  }
  setVolver();
  if(!(await lector.irRuta(ruta,frag)))quitaVolver();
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
      enlace:seguirEnlace,fin:()=>toast("Has llegado al final del libro"),
      aviso:(partes,borrar)=>toast(borrar?"Subrayado borrado":"Subrayado guardado",{label:"Deshacer",fn:()=>restaurar(partes)})}});
  pintaColores();
}
async function abrirLector(id){
  const meta=await DB.get("libros",id);
  if(!meta){toast("No encuentro ese libro");location.hash="";return false}
  const blob=await DB.get("archivos",id);
  if(!blob){toast("El archivo del libro ya no está en este móvil");location.hash="";return false}
  try{LIB=await EPUB.abrir(await blob.arrayBuffer())}catch(e){toast(e.message||"No se puede abrir el libro");location.hash="";return false}
  L=meta;L.cum=cumDe(L);L.marcadores=L.marcadores||[];
  TXT=new Map();BUSQ={q:"",res:[]};quitaVolver();
  MARC=new Map();(await DB.marcasDe(id)).forEach(m=>{if(!MARC.has(m.cap))MARC.set(m.cap,[]);MARC.get(m.cap).push(m)});
  MARC.forEach(l=>l.sort((a,b)=>a.ini-b.ini));
  crearLector();
  $("#biblio").hidden=true;$("#resumen").hidden=true;$("#lector").hidden=false;document.body.classList.add("en-lector");
  $("#lector").classList.remove("chrome","marcando");lector.modo="off";lector.color=PREF.lector.color||"amarillo";
  await lector.abrir(LIB,L.idioma);
  aplicaPrefLector(false);
  const p=L.pos||{cap:0,off:0};
  await lector.irACap(Math.min(p.cap,L.nCap-1),{off:p.off});
  if(!store.get("bib.visto-ayuda",0)){store.set("bib.visto-ayuda",1);toast("Toca el centro de la página para ver las opciones. Para subrayar, mantén el dedo sobre una palabra y arrastra.")}
  $("#lector").focus&&$("#lector").setAttribute("tabindex","-1");
  return true;
}
function cerrarLector(){
  if(!lector||$("#lector").hidden)return;
  guardarPos(true);quitaVolver();clearTimeout(buscaR);lector.busca=null;lector.limpiarPintura();lector.liberar();lector.raiz=null;$("#lt-cols").replaceChildren();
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
    if(izq){const [a,b]=rec(m.ini,ini);out.push({...m,ini:a,fin:b,texto:sacar(a,b),textoRes:""})}
    if(der){const [a,b]=rec(fin,m.fin);out.push({...m,id:izq?nuevoId():m.id,ini:a,fin:b,nota:izq?"":m.nota,texto:sacar(a,b),textoRes:""})}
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
// o.silencio: sin aviso (trozo de un subrayado que sigue en otro capítulo); o.antes: trozos anteriores, para deshacerlo todo junto
async function aplicarMarca(cap,ini,fin,color,o={}){
  const vieja=(MARC.get(cap)||[]).map(m=>({...m}));
  const nueva=fusionar(vieja,L.id,cap,ini,fin,color,(a,b)=>lector.sacar(a,b),(a,b)=>lector.recortar(a,b));
  try{await fijarMarcas(cap,nueva)}catch(e){toast("No se ha podido guardar el subrayado");return null}
  if(lector.cap===cap)lector.setMarcas(nueva);
  const parte={cap,vieja};
  if(o.silencio)return parte;
  const todas=[...(o.antes||[]),parte];
  let msg=color?"Subrayado guardado":"Subrayado borrado";
  if(o.largo&&color&&!store.get("bib.visto-largo",0)){store.set("bib.visto-largo",1);msg=`Subrayado como «${colorInfo(color).nombre}». Para otro color, toca el centro y luego Subrayar.`}
  toast(msg,{label:"Deshacer",fn:()=>restaurar(todas)});
  return parte;
}
async function restaurar(partes){
  for(const p of [...partes].reverse()){await fijarMarcas(p.cap,p.vieja);if(lector&&lector.cap===p.cap)lector.setMarcas(p.vieja)}
}
function urlDic(w){const l=String(L&&L.idioma||"es").slice(0,2).toLowerCase();w=encodeURIComponent(w.toLowerCase());return l==="es"||!/^[a-z]{2}$/.test(l)?`https://dle.rae.es/${w}`:`https://${l}.wiktionary.org/wiki/${w}`}
function editarMarca(m){
  const cap=lector.cap;
  const real=(MARC.get(cap)||[]).find(x=>x.id===m.id);if(!real)return;
  const trozos=real.texto.split(/\s+/).filter(Boolean),pal=[...new Set(trozos.map(w=>w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"")).filter(w=>w.length>1))];
  const dic=trozos.length<=3&&pal.length?`<div class="dic fila">${pal.map(w=>`<a class="btn" href="${urlDic(w)}" target="_blank" rel="noopener">📖 «${esc(w)}» en el diccionario</a>`).join("")}</div>`:"";
  const cols=COLORES.map(c=>`<button class="col" role="radio" aria-checked="${c.id===real.color}" data-c="${c.id}"><i class="${c.id==="linea"?"linea":""}" style="${c.id==="linea"?"":"background:"+c.css}"></i>${c.nombre}</button>`).join("");
  const h=abrirHoja("Subrayado",`<p class="cita-t" style="--c:${colorInfo(real.color).css};font-family:inherit">«${esc(real.texto)}»</p>
    <div class="colores" role="radiogroup" aria-label="Color del subrayado" style="margin:.6rem 0">${cols}</div>
    <label class="lab" for="nota-m">Nota (opcional)</label><textarea id="nota-m" rows="3" placeholder="Escribe aquí lo que quieras recordar…">${esc(real.nota||"")}</textarea>${dic}`,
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
      toast("Subrayado borrado",{label:"Deshacer",fn:()=>restaurar([{cap,vieja}])})}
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
  if(col){if(col.dataset.modo==="borrar")lector.modo="borrar";else{lector.modo="sub";lector.color=col.dataset.c;PREF.lector.color=lector.color;guardaPref()}refrescaColores();return}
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
  if(a==="buscar")return abrirBuscar();
  if(a==="marcador")return alternarMarcador();
}
function abrirIndice(tab){
  tab=tab||store.get("bib.tab-idx","indice");
  const h=abrirHoja("Contenido",`<div class="tab-s"><div class="seg" role="group" aria-label="Qué mostrar"><button data-tab="indice" aria-pressed="${tab==="indice"}">Índice</button><button data-tab="marcas" aria-pressed="${tab==="marcas"}">Subrayados</button><button data-tab="marcadores" aria-pressed="${tab==="marcadores"}">Marcapáginas</button></div></div><div id="idx-c"></div>`,
    `<button class="btn block" data-cerrar="1">Cerrar</button>`);
  const pinta=t=>{
    store.set("bib.tab-idx",t);
    h.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===t));
    const c=h.querySelector("#idx-c");
    if(t==="indice"){
      c.innerHTML=L.toc.length?`<ul class="lista-m">${L.toc.map((x,i)=>`<li class="nivel${Math.min(x.nivel,2)}"><button class="fila-m" data-ir="${i}">${esc(x.label)}</button></li>`).join("")}</ul>`:`<p class="hint">Este libro no trae índice. Puedes seguir leyendo pasando de página.</p>`;
    }else if(t==="marcadores"){
      const l=(L.marcadores||[]).slice().sort((a,b)=>a.cap-b.cap||a.off-b.off);
      c.innerHTML=l.length?`<ul class="lista-m">${l.map(x=>{const lab=etiquetaPos(x.cap,x.off);return `<li class="acc"><button class="fila-m" data-mp="${esc(x.id)}"><span>${esc(lab)}<small>${pctDe(x.cap,x.off)} % del libro · marcado el ${new Date(x.fecha).toLocaleDateString("es-ES",{day:"numeric",month:"long"})}</small></span></button><button class="btn icono" data-mpx="${esc(x.id)}" aria-label="Quitar el marcapáginas de «${esc(lab)}»">✕</button></li>`}).join("")}</ul>`:`<p class="hint">No hay marcapáginas. Para marcar una página, toca el centro de la página y luego el marcapáginas de arriba a la derecha.</p>`;
    }else{
      const todas=[];MARC.forEach(l=>l.forEach(m=>todas.push(m)));todas.sort((a,b)=>a.cap-b.cap||a.ini-b.ini);
      c.innerHTML=todas.length?`<ul class="lista-m">${todas.map(m=>`<li><button class="fila-m" data-m="${esc(m.id)}"><span class="chip ${m.color==="linea"?"linea":""}" style="${m.color==="linea"?"":"background:"+colorInfo(m.color).css}"></span><span>${esc(m.texto.length>160?m.texto.slice(0,160)+"…":m.texto)}<small>${esc(colorInfo(m.color).nombre)} · ${esc(etiquetaPos(m.cap,m.ini))}${m.nota?" · con nota":""}</small></span></button></li>`).join("")}</ul>`:`<p class="hint">Todavía no has subrayado nada en este libro.</p>`;
    }
  };
  pinta(tab);
  h.addEventListener("click",async e=>{
    const t=e.target.closest("[data-tab]");if(t){pinta(t.dataset.tab);return}
    const i=e.target.closest("[data-ir]");if(i){const x=L.toc[+i.dataset.ir];cerrarHoja(true);$("#lector").classList.remove("chrome");await irA(x.cap,x.off);return}
    const m=e.target.closest("[data-m]");if(m){let r=null;MARC.forEach(l=>l.forEach(y=>{if(y.id===m.dataset.m)r=y}));if(r){cerrarHoja(true);$("#lector").classList.remove("chrome");await irA(r.cap,r.ini)}return}
    const mp=e.target.closest("[data-mp]");if(mp){const x=(L.marcadores||[]).find(y=>y.id===mp.dataset.mp);if(x){cerrarHoja(true);$("#lector").classList.remove("chrome");await irA(x.cap,x.off)}return}
    const mx=e.target.closest("[data-mpx]");if(mx){L.marcadores=(L.marcadores||[]).filter(y=>y.id!==mx.dataset.mpx);guardarPos(true);pintaCinta();pinta("marcadores");toast("Marcapáginas quitado")}
  });
}
/* ---- buscar en el libro ---- */
let TXT=new Map(),BUSQ={q:"",res:[]},buscaT=0,buscaR=null;
async function textoCap(i){if(!TXT.has(i)){const {raiz}=await EPUB.capitulo(LIB,i,false);const t=EPUB.textoNodos(raiz).texto();TXT.set(i,{t,p:plano(t)})}return TXT.get(i)}
function abrirBuscar(){
  const h=abrirHoja("Buscar en el libro",`<div class="busca-f"><input type="search" id="bq" aria-label="Qué buscar en el libro" placeholder="Palabra o frase" value="${esc(BUSQ.q)}" autocomplete="off" enterkeyhint="search"></div>
    <p class="hint" id="bq-e" role="status"></p><ul class="lista-m" id="bq-r"></ul>`,`<button class="btn block" data-cerrar="1">Cerrar</button>`);
  const inp=h.querySelector("#bq");let t=null;
  inp.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(()=>buscar(h,inp.value),350)});
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(t);buscar(h,inp.value);inp.blur()}});
  h.querySelector("#bq-r").addEventListener("click",async e=>{const b=e.target.closest("[data-k]");if(!b)return;const r=BUSQ.res[+b.dataset.k];cerrarHoja(true);$("#lector").classList.remove("chrome");
    await irA(r.cap,r.ini);clearTimeout(buscaR);lector.busca={cap:r.cap,ini:r.ini,fin:r.fin};lector.pintar();
    buscaR=setTimeout(()=>{if(lector){lector.busca=null;lector.pintar()}},6000)});
  if(BUSQ.res.length)pintaRes(h);
  setTimeout(()=>inp.focus({preventScroll:true}),80);
}
async function buscar(h,q){
  const tok=++buscaT;q=q.trim();BUSQ.q=q;BUSQ.res=[];
  const est=h.querySelector("#bq-e"),ul=h.querySelector("#bq-r");
  if(q.length<2){est.textContent=q?"Escribe al menos dos letras.":"";ul.innerHTML="";return}
  const re=new RegExp(plano(q).split(/\s+/).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+"),"g");
  for(let i=0;i<L.nCap;i++){
    if(!TXT.has(i))est.textContent=`Buscando… capítulo ${i+1} de ${L.nCap}`;
    const c=await textoCap(i);if(tok!==buscaT||!h.isConnected)return;
    re.lastIndex=0;let m;
    while((m=re.exec(c.p))){BUSQ.res.push({cap:i,ini:m.index,fin:m.index+m[0].length});if(BUSQ.res.length>=300)break}
    if(BUSQ.res.length>=300)break;
  }
  pintaRes(h);
}
function pintaRes(h){
  const est=h.querySelector("#bq-e"),ul=h.querySelector("#bq-r"),n=BUSQ.res.length,sp=x=>x.replace(/\s+/g," ");
  est.textContent=n?(n>=300?"Más de 300 resultados (se muestran los 300 primeros).":n===1?"1 resultado.":n+" resultados."):"No aparece en el libro.";
  ul.innerHTML=BUSQ.res.map((r,k)=>{const t=TXT.get(r.cap).t,a=Math.max(0,r.ini-60),b=Math.min(t.length,r.fin+80);
    return `<li><button class="fila-m" data-k="${k}"><span>${a>0?"…":""}${esc(sp(t.slice(a,r.ini)))}<mark>${esc(t.slice(r.ini,r.fin))}</mark>${esc(sp(t.slice(r.fin,b)))}${b<t.length?"…":""}<small>${esc(etiquetaPos(r.cap,r.ini))} · ${pctDe(r.cap,r.ini)} %</small></span></button></li>`}).join("");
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
  R={meta,marcas,tab:"editar",ret:null};
  R.meta.resumen=Object.assign({intro:"",agrupar:"capitulos",notas:true,ubicacion:false,excluir:[]},R.meta.resumen||{});
  $("#biblio").hidden=true;$("#lector").hidden=true;$("#resumen").hidden=false;
  pintaResumen();$("#resumen").scrollTop=0;return true;
}
const modeloR=(todos)=>{const r=R.meta.resumen;return RESUMEN.modelo(R.meta,R.marcas,{agrupar:r.agrupar,notas:r.notas,intro:r.intro,ubicacion:r.ubicacion,excluir:r.excluir,todos})};
const cuentaR=()=>{const ex=R.meta.resumen.excluir||[],incl=R.marcas.filter(m=>m.incluir!==false&&!ex.includes(m.color)).length;return `${incl} de ${R.marcas.length} subrayados en el resumen. Quita la marca a los que no quieras incluir.`};
let guardaRT=null;
const guardaResumen=()=>{clearTimeout(guardaRT);const m=R.meta;guardaRT=setTimeout(()=>DB.put("libros",m).catch(()=>{}),500)};
function pintaResumen(){
  const r=R.meta.resumen,total=R.marcas.length;
  const el=$("#resumen");
  let cuerpo="";
  if(!total){
    cuerpo=`<div class="vacio"><div class="grande" aria-hidden="true">✍️</div><h2>Todavía no hay subrayados</h2><p>Abre el libro, toca el centro de la página y elige <b>Subrayar</b>. Después pasa el dedo sobre el texto.</p><button class="btn primario" data-r="leer">Abrir el libro</button></div>`;
  }else if(R.tab==="editar"){
    const M=modeloR(true);
    cuerpo=`<div class="opc">
      <div><div class="hint" id="l-ag">Ordenar por</div><div class="seg" role="group" aria-labelledby="l-ag"><button data-ag="capitulos" aria-pressed="${r.agrupar==="capitulos"}">Capítulos</button><button data-ag="colores" aria-pressed="${r.agrupar==="colores"}">Tipo de subrayado</button></div></div>
      <label class="cita-f"><input type="checkbox" id="o-notas" ${r.notas?"checked":""}> Incluir mis notas en el resumen</label>
      <label class="cita-f"><input type="checkbox" id="o-ubic" ${r.ubicacion?"checked":""}> Indicar dónde está cada cita (apartado y %)</label>
      ${(()=>{const us=COLORES.filter(c=>R.marcas.some(m=>m.color===c.id));return us.length>1?`<div><div class="hint" id="l-tip">Tipos de subrayado que entran</div><div class="tipos" role="group" aria-labelledby="l-tip">${us.map(c=>`<label><input type="checkbox" data-tipo="${c.id}" ${r.excluir.includes(c.id)?"":"checked"}><span class="chip ${c.id==="linea"?"linea":""}" style="${c.id==="linea"?"":"background:"+c.css}"></span>${esc(c.nombre)}</label>`).join("")}</div></div>`:""})()}
      <div class="fila"><button class="btn" data-r="todos-si">Incluir todos</button><button class="btn" data-r="todos-no">Quitar todos</button></div>
      <div><label class="lab" for="o-intro" style="margin-top:0">Introducción o idea general (opcional)</label><textarea id="o-intro" rows="3" placeholder="Unas líneas sobre qué trata el libro o qué te llevas de él…">${esc(r.intro)}</textarea></div>
    </div>
    <p class="hint" id="r-cuenta">${cuentaR()}</p>`+
    M.secciones.map(s=>s.cabeceras.map(h=>`<h2 class="res-sec n${Math.min(h.nivel,2)}">${esc(h.texto)}</h2>`).join("")+s.items.map(it=>{
      const c=colorInfo(it.color);
      const ed=R.ret===it.id;
      return `<div class="cita ${it.incl?"":"fuera"}" data-id="${esc(it.id)}">${ed?`<textarea class="ret" data-ret="${esc(it.id)}" rows="3" style="--c:${c.css}" aria-label="Texto de la cita en el resumen">${esc(it.texto)}</textarea>`:`<div class="cita-t${it.retocado?" retocado":""}" style="--c:${c.css}">«${esc(it.texto)}»</div>`}
        <div class="cita-f"><label><input type="checkbox" data-inc="${esc(it.id)}" ${it.marcado?"checked":""}> Incluir</label><button class="btn" data-ret-b="${esc(it.id)}">${ed?"Hecho":"Retocar texto"}</button>${it.retocado?`<button class="btn" data-orig="${esc(it.id)}">Volver al original</button>`:""}<span class="etq">${esc(c.nombre)}${it.ubic?" · "+esc(it.ubic):""}${it.tipoFuera?" · tipo no incluido":""}${it.retocado?" · retocado":""}</span></div>
        <textarea data-nota="${esc(it.id)}" rows="1" placeholder="Añadir nota…" aria-label="Nota del subrayado">${esc(R.marcas.find(m=>m.id===it.id).nota||"")}</textarea></div>`}).join("")).join("");
  }else{
    cuerpo=`<div class="doc">${RESUMEN.aHtml(modeloR(false))}</div>`;
  }
  const exp=total?`<div class="exportar"><button class="btn primario" data-r="docx">Word (.docx)</button><button class="btn" data-r="md">Markdown (.md)</button><button class="btn" data-r="copiar">Copiar texto</button><button class="btn" data-r="imprimir">Imprimir o PDF</button></div>`:"";
  el.innerHTML=`<div class="res-cab"><button class="btn icono" data-r="atras" aria-label="Volver"><span data-i="atras"></span></button><h1>Resumen · ${esc(R.meta.titulo)}</h1></div>
    <div class="res-c">${total?`<div class="tab-s"><div class="seg" role="group" aria-label="Vista"><button data-tab="editar" aria-pressed="${R.tab==="editar"}">Editar</button><button data-tab="ver" aria-pressed="${R.tab==="ver"}">Vista previa</button></div></div>`:""}${exp}${cuerpo}</div>`;
  iconos(el);el.querySelectorAll("textarea[data-nota],textarea.ret").forEach(autosize);
  const tr=el.querySelector("textarea.ret");if(tr)tr.focus({preventScroll:true});
}
function autosize(t){t.style.height="auto";t.style.height=Math.max(44,t.scrollHeight+2)+"px"}
$("#resumen").addEventListener("input",e=>{
  const t=e.target;
  if(t.matches("textarea[data-nota]")){autosize(t);const m=R.marcas.find(x=>x.id===t.dataset.nota);m.nota=t.value;clearTimeout(t._g);t._g=setTimeout(()=>DB.cambiarMarcas([{...m}],[]),400)}
  else if(t.id==="o-intro"){autosize(t);R.meta.resumen.intro=t.value;guardaResumen()}
  else if(t.matches("textarea[data-ret]")){autosize(t);const m=R.marcas.find(x=>x.id===t.dataset.ret);const v=t.value.replace(/\s+/g," ").trim();m.textoRes=v&&v!==m.texto?v:"";clearTimeout(t._g);t._g=setTimeout(()=>DB.cambiarMarcas([{...m}],[]),400)}
});
$("#resumen").addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.inc){const m=R.marcas.find(x=>x.id===t.dataset.inc);m.incluir=t.checked;DB.cambiarMarcas([{...m}],[]);t.closest(".cita").classList.toggle("fuera",!t.checked||(R.meta.resumen.excluir||[]).includes(m.color));
    const c=$("#r-cuenta");if(c)c.textContent=cuentaR()}
  else if(t.id==="o-notas"){R.meta.resumen.notas=t.checked;guardaResumen()}
  else if(t.id==="o-ubic"){R.meta.resumen.ubicacion=t.checked;guardaResumen();pintaResumen()}
  else if(t.dataset.tipo){const ex=new Set(R.meta.resumen.excluir||[]);if(t.checked)ex.delete(t.dataset.tipo);else ex.add(t.dataset.tipo);R.meta.resumen.excluir=[...ex];guardaResumen();pintaResumen()}
});
$("#resumen").addEventListener("click",async e=>{
  const ag=e.target.closest("[data-ag]");if(ag){R.meta.resumen.agrupar=ag.dataset.ag;guardaResumen();pintaResumen();return}
  const tab=e.target.closest("[data-tab]");if(tab){R.tab=tab.dataset.tab;pintaResumen();$("#resumen").scrollTop=0;return}
  const rb=e.target.closest("[data-ret-b]");if(rb){const ya=R.ret===rb.dataset.retB;if(ya){const t=$("#resumen textarea.ret");if(t){const m=R.marcas.find(x=>x.id===rb.dataset.retB);await DB.cambiarMarcas([{...m}],[])}}R.ret=ya?null:rb.dataset.retB;pintaResumen();return}
  const ob=e.target.closest("[data-orig]");if(ob){const m=R.marcas.find(x=>x.id===ob.dataset.orig);m.textoRes="";await DB.cambiarMarcas([{...m}],[]);R.ret=null;pintaResumen();toast("Cita con el texto original");return}
  const b=e.target.closest("[data-r]");if(!b)return;
  const a=b.dataset.r;
  if(a==="atras"){history.back();return}
  if(a==="todos-si"||a==="todos-no"){R.marcas.forEach(m=>{m.incluir=a==="todos-si"});await DB.cambiarMarcas(R.marcas.map(m=>({...m})),[]);pintaResumen();return}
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
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:nombre});return true}catch(e){if(e&&e.name==="AbortError")return false}}
  const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=nombre;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
  toast("Archivo guardado: "+nombre);return true;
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
    <p class="hint">Los libros y los subrayados se guardan solo en este móvil. ${(()=>{const u=store.get("bib.ultima-copia",0);return u?"Última copia: "+new Date(u).toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"})+".":"Aún no has hecho ninguna copia."})()}</p>
    <div class="lista-b"><button class="btn block" data-x="exportar">Guardar copia de subrayados y notas (.json)</button>
    <button class="btn block" data-x="exportar-todo">Guardar copia completa, con los libros (.zip)</button>
    <label class="btn block">Recuperar una copia<input type="file" id="f-copia" accept=".json,.zip,application/json,application/zip" hidden></label></div>
    ${HUERF?`<p class="hint">Hay ${HUERF} subrayado${HUERF===1?"":"s"} guardado${HUERF===1?"":"s"} de libros que quitaste. Vuelven solos si añades otra vez el mismo libro.</p><button class="btn block peligro" data-x="huerfanos">Borrar esos subrayados</button>`:""}
    <h3>Acerca de</h3>
    <div class="about"><img src="icon-192.png" alt="" width="56" height="56"><div><b>Biblioteca</b><div class="hint" style="margin:0">Versión ${esc(VERSION)}</div></div></div>
    <p class="hint">Autor: Carlos Moreno Otto.<br>© 2026 Carlos Moreno Otto. Todos los derechos reservados. Uso personal y educativo gratuito.</p>
    <div class="fila"><a class="btn" href="https://github.com/indalo-apps/biblioteca/issues" target="_blank" rel="noopener">✉️ Contacto y sugerencias</a><button class="btn" data-x="privacidad">🔒 Privacidad</button></div>
    <h3>Fuentes</h3>
    <p class="hint">Lectura de archivos .zip: JSZip 3.10 (licencia MIT). Los libros son tuyos: la app no incluye ni descarga ninguno. El botón de diccionario abre el <i>Diccionario de la lengua española</i> de la RAE (dle.rae.es), o Wiktionary en libros de otros idiomas.</p>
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
    else if(x==="exportar")exportarCopia(false);
    else if(x==="exportar-todo")exportarCopia(true);
    else if(x==="huerfanos"){const h2=abrirHoja("¿Borrar esos subrayados?",`<p>Se borrarán para siempre los ${HUERF} subrayados de libros que ya no están en la biblioteca.</p>`,`<button class="btn block peligro" data-hb="1">Sí, borrarlos</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h2.querySelector("[data-hb]").addEventListener("click",async()=>{const ids=new Set((await DB.todos("libros")).map(l=>l.id));await DB.cambiarMarcas([],(await DB.todos("marcas")).filter(m=>!ids.has(m.libro)).map(m=>m.id));store.set("bib.quitados",{});cerrarHoja(true);await renderBiblio();toast("Subrayados borrados")})}
    else if(x==="privacidad")abrirHoja("Privacidad",`<p>Esta app <b>no recoge ningún dato</b> ni los envía a ningún sitio. No hay cuentas, ni publicidad, ni rastreo.</p><p>Tus libros, subrayados, notas y ajustes se guardan solo en este dispositivo, dentro del navegador o de la app instalada. Si borras los datos del navegador o desinstalas la app, se pierden: por eso conviene guardar de vez en cuando una copia de seguridad.</p><p>El botón «en el diccionario» abre la web de la RAE (o de Wiktionary) en el navegador: solo se envía la palabra que buscas.</p>`);
    else if(x==="buscar"){const v=await buscarVersion(true);$("#a-act").textContent=!v?"No se ha podido comprobar (¿sin conexión?).":(verCmp(v,VERSION)>0?"Hay una versión nueva ("+v+"): se está instalando…":"✓ Tienes la última versión ("+VERSION+")")}
    else if(x==="novedades")verNovedades();
  });
  h.querySelector("#f-copia").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(f)importarCopia(f)});
}
async function datosCopia(){
  const libros=(await DB.todos("libros")).map(m=>({id:m.id,titulo:m.titulo,autor:m.autor,pos:m.pos,prog:m.prog,resumen:m.resumen,ultimo:m.ultimo,marcadores:m.marcadores||[],colecciones:m.colecciones||[]}));
  return {app:"biblioteca",version:2,fecha:new Date().toISOString(),libros,marcas:await DB.todos("marcas"),quitados:store.get("bib.quitados",{})};
}
async function exportarCopia(completa){
  const j=await datosCopia(),f=new Date().toISOString().slice(0,10);let ok=false;
  if(completa){
    abrirHoja("Preparando la copia",`<p>Juntando ${j.libros.length} libro${j.libros.length===1?"":"s"} y sus subrayados…</p>`,null);
    try{
      const z=new JSZip();z.file("biblioteca.json",JSON.stringify(j));
      for(const l of j.libros){const b=await DB.get("archivos",l.id);if(b)z.file("libros/"+l.id+".epub",b)}
      const blob=await z.generateAsync({type:"blob",mimeType:"application/zip",compression:"STORE"});
      cerrarHoja(true);ok=await entregar(blob,"Biblioteca copia completa "+f+".zip");
    }catch(e){cerrarHoja(true);toast("No se ha podido hacer la copia");return}
  }else ok=await entregar(new Blob([JSON.stringify(j)],{type:"application/json"}),"Biblioteca copia "+f+".json");
  if(ok){store.set("bib.ultima-copia",Date.now());store.set("bib.copia-pospuesta",0)}
}
async function importarCopia(f){
  try{
    let j,nl=0;
    if(/\.zip$/i.test(f.name)||/zip/.test(f.type)){
      const z=await JSZip.loadAsync(await f.arrayBuffer()),jf=z.file("biblioteca.json");
      if(!jf)throw new Error("Este archivo no es una copia de Biblioteca.");
      j=JSON.parse(await jf.async("string"));
      if(j.app!=="biblioteca")throw new Error("Este archivo no es una copia de Biblioteca.");
      const ya=new Set((await DB.todos("libros")).map(l=>l.id));
      for(const ruta of Object.keys(z.files).filter(r=>/^libros\/[^/]+\.epub$/.test(r))){
        const id=ruta.slice(7,-5);if(ya.has(id))continue;
        const l=(j.libros||[]).find(x=>x.id===id),b=await z.file(ruta).async("blob");
        if(await anadirLibro(new File([b],((l&&l.titulo)||id)+".epub",{type:"application/epub+zip"}),{silencio:true}))nl++;
      }
    }else j=JSON.parse(await f.text());
    if(j.app!=="biblioteca"||!Array.isArray(j.marcas))throw new Error("Este archivo no es una copia de Biblioteca.");
    const ya=new Set((await DB.todos("marcas")).map(m=>m.id));
    const nuevas=j.marcas.filter(m=>m&&m.id&&m.libro&&!ya.has(m.id));
    await DB.cambiarMarcas(nuevas,[]);
    for(const l of j.libros||[]){const m=await DB.get("libros",l.id);if(!m)continue;
      m.resumen=Object.assign({},l.resumen,m.resumen&&m.resumen.intro?m.resumen:{});
      if(!m.prog){m.pos=l.pos;m.prog=l.prog}
      const ids=new Set((m.marcadores||[]).map(x=>x.id));m.marcadores=[...(m.marcadores||[]),...(l.marcadores||[]).filter(x=>x&&!ids.has(x.id))];
      m.colecciones=[...new Set([...(m.colecciones||[]),...(l.colecciones||[])])];
      await DB.put("libros",m)}
    if(j.quitados&&typeof j.quitados==="object")store.set("bib.quitados",Object.assign({},j.quitados,store.get("bib.quitados",{})));
    cerrarHoja(true);await renderBiblio();
    toast((nl?`Recuperados ${nl} libro${nl===1?"":"s"} y `:"Recuperados ")+`${nuevas.length} subrayado${nuevas.length===1?"":"s"}`);
  }catch(e){cerrarHoja(true);toast(e.message||"No se ha podido leer la copia")}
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
  c.innerHTML=`<div class="inst"><img src="icon-192.png" alt=""><div><b>📲 Instálala en tu móvil</b><br>Tenla en la pantalla de inicio, como una app. Así el iPhone no borrará tus libros aunque pases días sin abrirla.</div><button class="btn" id="ib-how">${diferido?"Instalar":"Ver cómo"}</button><button class="x" id="ib-x" aria-label="No mostrar más el aviso de instalar">×</button></div>`;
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
  avisoInstalar();
  const vista=store.get("bib.version",null);store.set("bib.version",VERSION);
  await ruta();
  if(vista&&verCmp(VERSION,vista)>0)setTimeout(()=>verNovedades(vista),600);
  buscarVersion();
})();
