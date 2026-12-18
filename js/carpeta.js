/* Biblioteca · carpeta conectada (2.10). © 2026 Carlos Moreno Otto. Todos los derechos reservados.

   Solo en Chrome y Edge de ordenador (File System Access): se conecta una vez la carpeta de los libros (por ejemplo,
   iCloud Drive › Biblioteca, con Libros y Revistas dentro) y la app:
   · une solos a su ficha los libros sin archivo que encuentre en ella. Para no descargar de iCloud todos los libros, solo
     lee (y comprueba la huella de) los archivos que se llaman como el del libro o que pesan lo mismo;
   · deja ver lo que hay en la carpeta y añadir libros desde ahí;
   · escribe en «_subrayados» (dentro de la carpeta) un .md legible y un .json con todo por cada libro con subrayados,
     notas o marcadores, al conectar, al abrir la app y poco después de cada cambio. Solo reescribe lo que ha cambiado;
     no borra nada que no haya escrito ella.
   El permiso lo da el navegador: Edge y Chrome pueden pedirlo otra vez al volver a abrir la app (aviso con «Dar permiso»).
   Este archivo solo usa DB, LIBROS, RESUMEN, anadirLibro, etc. cuando se le llama. */
"use strict";
const CARP={h:null,db:null,lista:null,listaT:0,t:null,escribiendo:null,permiso:"",nombre:""};
const carpSoporta=()=>typeof window.showDirectoryPicker==="function";
const CARP_SUB="_subrayados";

/* ---- dónde se guarda la carpeta elegida (base de datos aparte, para no tocar la de los libros) ---- */
function carpAbreDB(){
  if(CARP.db)return Promise.resolve(CARP.db);
  return new Promise((ok,no)=>{const r=indexedDB.open("biblioteca-carpeta",1);
    r.onupgradeneeded=()=>r.result.createObjectStore("h");r.onsuccess=()=>{CARP.db=r.result;ok(CARP.db)};r.onerror=()=>no(r.error)});
}
async function carpGuardaH(h){const d=await carpAbreDB();await new Promise((ok,no)=>{const t=d.transaction("h","readwrite");h?t.objectStore("h").put(h,"raiz"):t.objectStore("h").delete("raiz");t.oncomplete=ok;t.onerror=()=>no(t.error)})}
async function carpLeeH(){const d=await carpAbreDB();return new Promise((ok,no)=>{const r=d.transaction("h").objectStore("h").get("raiz");r.onsuccess=()=>ok(r.result||null);r.onerror=()=>no(r.error)})}

async function carpPermiso(pedir){
  const h=CARP.h;if(!h)return false;
  if(typeof h.queryPermission!=="function"){CARP.permiso="granted";return true}
  const o={mode:"readwrite"},antes=CARP.permiso;
  try{CARP.permiso=await h.queryPermission(o);if(CARP.permiso!=="granted"&&pedir)CARP.permiso=await h.requestPermission(o)}catch(e){CARP.permiso="denied"}
  // 3.15.1: se ha recuperado el permiso (por el botón, por «Ver los libros de la carpeta» o porque el navegador lo ha dado solo):
  // se vuelve a repasar la carpeta, para unir los libros que faltan y subirlos a tu nube
  if(antes&&antes!=="granted"&&CARP.permiso==="granted")setTimeout(()=>{if(!CARP.repasando)carpRepasar(false)},0);
  return CARP.permiso==="granted";
}
// 3.15.1: al volver a la app se mira si el navegador ya deja usar la carpeta (sin pedir nada)
function carpMiraPermiso(){if(CARP.h&&CARP.permiso&&CARP.permiso!=="granted"&&document.visibilityState==="visible")carpPermiso(false).then(si=>{if(si&&typeof avisoSinArchivo==="function")avisoSinArchivo()})}
document.addEventListener("visibilitychange",carpMiraPermiso);window.addEventListener("focus",carpMiraPermiso);

/* ---- recorrer la carpeta ---- */
// Lista los EPUB y PDF (con su subcarpeta, nombre, tamaño y fecha) sin leer su contenido. Salta «_subrayados», «_escaneados originales» y lo oculto.
async function carpListar(){
  const out=[];
  async function anda(dir,ruta,n){
    if(n>8)return;
    for await(const [nombre,hh] of dir.entries()){
      if(nombre.startsWith(".")||nombre.startsWith("~$"))continue;
      if(hh.kind==="directory"){if(nombre!==CARP_SUB&&nombre!=="_escaneados originales")await anda(hh,ruta.concat(nombre),n+1);continue}   // 3.2: los originales que deja pdf_con_texto
      const tipo=/\.epub$/i.test(nombre)?"epub":/\.pdf$/i.test(nombre)?"pdf":/\.cbz$/i.test(nombre)?"cbz":/\.(txt|md|markdown)$/i.test(nombre)?"txt":"";if(!tipo)continue;
      let f=null;try{f=await hh.getFile()}catch(e){}
      out.push({ruta,nombre,tipo,h:hh,tam:f?f.size:0,fm:f?f.lastModified:0});
    }
  }
  await anda(CARP.h,[],0);
  out.sort((a,b)=>a.ruta.join("/").localeCompare(b.ruta.join("/"),"es")||a.nombre.localeCompare(b.nombre,"es"));
  CARP.lista=out;CARP.listaT=Date.now();
  return out;
}
// «12 libros EPUB, 3 PDF y 1 cómic» (3.4: también texto y cómics)
function carpCuenta(l){const n=t=>l.filter(x=>x.tipo===t).length,p=[];const ne=n("epub"),np=n("pdf"),nt=n("txt"),nc=n("cbz");
  if(ne||!l.length)p.push(`${ne} libro${ne===1?"":"s"} EPUB`);if(np)p.push(`${np} PDF`);if(nt)p.push(`${nt} de texto`);if(nc)p.push(`${nc} cómic${nc===1?"":"s"}`);
  return p.length>1?p.slice(0,-1).join(", ")+" y "+p[p.length-1]:p[0]}
// huellas ya calculadas: ruta|tamaño|fecha → id del libro (así no se vuelve a leer un archivo que no ha cambiado)
const carpClave=x=>x.ruta.concat(x.nombre).join("/")+"|"+x.tam+"|"+x.fm;
const carpIdx=()=>store.get("bib.carp-idx",{});
async function carpHuella(x){
  const k=carpClave(x),idx=carpIdx();if(idx[k])return idx[k];
  const f=await x.h.getFile(),id=await hashDe(await f.arrayBuffer());
  idx[k]=id;const ks=Object.keys(idx);if(ks.length>3000)ks.slice(0,ks.length-3000).forEach(c=>delete idx[c]);
  store.set("bib.carp-idx",idx);return id;
}
// Libros sin archivo: se buscan en la carpeta por nombre de archivo o por tamaño, y se comprueba la huella antes de unir
async function carpUnirFichas(){
  const fichas=(await DB.todos("libros")).filter(m=>m.sinArchivo);if(!fichas.length)return 0;
  const lista=CARP.lista||await carpListar();let n=0;
  for(const m of fichas){
    const cand=lista.filter(x=>(m.archivo&&x.nombre===m.archivo)||(m.tam&&x.tam===m.tam));
    for(const x of cand){
      let id=null;try{id=await carpHuella(x)}catch(e){continue}
      if(id!==m.id)continue;
      try{const f=await x.h.getFile();if(await anadirLibro(new File([f],x.nombre,{type:"application/epub+zip"}),{silencio:true,fondo:true})===m.id)n++}catch(e){}
      break;
    }
  }
  return n;
}

/* ---- Dónde está cada archivo (2.16): se apunta en la ficha del libro («ubic») y viaja a los demás dispositivos.
   Solo para libros cuya huella ya se conoce (o con el mismo nombre y tamaño); nunca pisa una nota escrita a mano. ---- */
async function carpApuntaUbic(){
  const lista=(CARP.lista||[]).filter(x=>x.tipo==="epub");if(!lista.length)return 0;
  const libros=await DB.todos("libros"),idx=carpIdx(),porId=new Map(libros.map(m=>[m.id,m]));
  const porNombre=new Map(libros.filter(m=>m.archivo&&m.tam).map(m=>[m.archivo+"|"+m.tam,m.id]));
  let n=0;const hechos=new Set();
  for(const x of lista){
    const id=idx[carpClave(x)]||porNombre.get(x.nombre+"|"+x.tam),m=id&&porId.get(id);if(!m||hechos.has(id))continue;hechos.add(id);
    if((m.ubic||"").trim()&&!m.ubicA)continue;   // nota escrita a mano: manda la persona
    const v=(CARP.nombre?[CARP.nombre]:[]).concat(x.ruta).join(" › ")||"la carpeta conectada";
    if(m.ubic===v&&m.archivo===x.nombre)continue;
    m.ubic=v;m.ubicA=true;m.ubicT=Date.now();if(!m.archivo)m.archivo=x.nombre;await DB.put("libros",m);
    if(typeof L!=="undefined"&&L&&L.id===m.id)Object.assign(L,{ubic:m.ubic,ubicA:true,ubicT:m.ubicT});n++;
  }
  if(n&&typeof nubeCambio==="function")nubeCambio();
  return n;
}

/* ---- _subrayados: un .md legible y un .json completo por libro ---- */
const carpNombre=t=>String(t||"Libro").replace(/[^\p{L}\p{N} ._-]/gu," ").replace(/\s+/g," ").trim().slice(0,80).replace(/[. ]+$/,"")||"Libro";
function carpFirma(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(36)+"-"+s.length}
async function carpEscribeArchivo(dir,nombre,texto){
  const fh=await dir.getFileHandle(nombre,{create:true}),w=await fh.createWritable();await w.write(new Blob([texto],{type:"text/plain"}));await w.close();
}
async function carpEscribir(){
  if(CARP.escribiendo)return CARP.escribiendo;
  CARP.escribiendo=(async()=>{
    if(!CARP.h||!(await carpPermiso(false)))return 0;
    const dir=await CARP.h.getDirectoryHandle(CARP_SUB,{create:true});
    const libros=await DB.todos("libros"),porLibro=new Map();
    for(const m of await DB.todos("marcas")){if(!porLibro.has(m.libro))porLibro.set(m.libro,[]);porLibro.get(m.libro).push(m)}
    const hechos=store.get("bib.carp-sub",{}),usados=new Set();let n=0;
    // primero los nombres ya usados por cada libro, para que no cambien de un día para otro
    const orden=libros.slice().sort((a,b)=>(hechos[a.id]?0:1)-(hechos[b.id]?0:1)||(a.anadido||0)-(b.anadido||0));
    for(const l of orden){
      const ms=(porLibro.get(l.id)||[]).slice().sort((a,b)=>a.cap-b.cap||a.ini-b.ini),r=l.resumen||{};
      if(!ms.length&&!(l.marcadores||[]).length&&!(r.intro||"").trim()&&cuaVacia(l))continue;
      let base=carpNombre(l.titulo);if(usados.has(base.toLowerCase()))base=base+" "+l.id.slice(0,6);usados.add(base.toLowerCase());
      const datos={app:"biblioteca",tipo:"subrayados",version:1,
        libro:{id:l.id,titulo:l.titulo,autor:l.autor||"",archivo:l.archivo||"",tam:l.tam||0},
        pos:l.pos||null,prog:l.prog||0,terminado:l.terminado||0,marcadores:l.marcadores||[],resumen:r,marcas:ms};
      if(!cuaVacia(l))datos.cua=l.cua;   // 2.28: notas del libro y valoración
      const firma=carpFirma(JSON.stringify(datos));
      const ya=hechos[l.id];if(ya&&ya.k===firma&&ya.f===base)continue;
      const md=RESUMEN.aMd(RESUMEN.modelo(l,ms,{agrupar:r.agrupar==="colores"?"colores":"capitulos",notas:true,intro:r.intro||"",ficha:cuaFicha(l),todos:true}));
      await carpEscribeArchivo(dir,base+".md",md);
      await carpEscribeArchivo(dir,base+".json",JSON.stringify({...datos,fecha:new Date().toISOString()},null,1));
      if(ya&&ya.f&&ya.f!==base){for(const e of [".md",".json"])try{await dir.removeEntry(ya.f+e)}catch(err){}}   // el título cambió: se quita el archivo viejo que escribió la app
      hechos[l.id]={f:base,k:firma,t:Date.now()};n++;
    }
    store.set("bib.carp-sub",hechos);store.set("bib.carp-ultima",Date.now());
    // 2.26: cuenta como copia de seguridad, también en los otros dispositivos (va en la sincronización; se apunta como mucho cada 6 horas para no subir sin necesidad)
    if(Date.now()-store.get("bib.copia-carp",0)>6*36e5){store.set("bib.copia-carp",Date.now());if(typeof renderBiblio==="function")renderBiblio();if(typeof nubeCambio==="function")nubeCambio()}
    return n;
  })().catch(()=>0).finally(()=>{CARP.escribiendo=null});
  return CARP.escribiendo;
}
// Después de cada cambio (subrayar, sincronizar…), los archivos se ponen al día al poco
function carpCambio(){if(!CARP.h)return;clearTimeout(CARP.t);CARP.t=setTimeout(()=>carpEscribir(),20000)}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&CARP.h&&CARP.permiso==="granted"){clearTimeout(CARP.t);carpEscribir()}});

/* ---- al abrir la app, al conectar y al volver a dar permiso ---- */
// 3.15.1: un solo repaso a la vez (si se pide otro mientras tanto, se espera al que está en marcha)
function carpRepasar(conAviso){
  if(CARP.repasando)return CARP.repasando;
  CARP.repasando=carpRepasa(conAviso).finally(()=>{CARP.repasando=null});
  return CARP.repasando;
}
async function carpRepasa(conAviso){
  if(!CARP.h||!(await carpPermiso(false))){if(typeof avisoSinArchivo==="function")avisoSinArchivo();return}
  try{
    await carpListar();
    const n=await carpUnirFichas();
    try{await carpApuntaUbic()}catch(e){}
    if(n){await renderBiblio()}else if(typeof avisoSinArchivo==="function")avisoSinArchivo();
    // 3.15.1: los libros recién unidos suben a tu nube en seguida (si ya está subiendo, en una tanda más al terminar)
    if(n&&typeof lnSubirTodo==="function"&&typeof lnSubirSolo==="function"&&lnSubirSolo())lnSubirTodo();
    const e=await carpEscribir();
    if(conAviso||n)toast([n?n+(n===1?" libro unido a su archivo de la carpeta":" libros unidos a sus archivos de la carpeta"):"",conAviso?"Carpeta lista"+(e?": "+e+(e===1?" resumen guardado":" resúmenes guardados")+" en «"+CARP_SUB+"»":""):""].filter(Boolean).join(". "));
  }catch(e){if(conAviso)toast("No se ha podido leer la carpeta: "+(e.message||e.name||"error"))}
}
async function carpInicio(){
  if(!carpSoporta()&&!CARP.prueba)return;
  try{CARP.h=await carpLeeH()}catch(e){CARP.h=null}
  if(!CARP.h)return;
  CARP.nombre=CARP.h.name||"";
  await carpRepasar(false);
}
// Usar una carpeta ya elegida (también lo usan las pruebas, con una carpeta del navegador)
async function carpUsar(h){CARP.h=h;CARP.nombre=h.name||"";CARP.lista=null;await carpGuardaH(h);await carpPermiso(true);await carpRepasar(true)}
async function carpConectar(){
  let h;try{h=await window.showDirectoryPicker({id:"biblioteca",mode:"readwrite",startIn:"documents"})}catch(e){if(e&&e.name!=="AbortError")toast("No se ha podido abrir la carpeta");return}
  await carpUsar(h);
}
async function carpDesconectar(){CARP.h=null;CARP.lista=null;CARP.permiso="";await carpGuardaH(null);store.set("bib.carp-sub",{});toast("Carpeta desconectada. Los archivos de «"+CARP_SUB+"» se quedan donde están.")}

/* ---- Ajustes ---- */
function carpAjustesHTML(){
  const t=`<h3>Carpeta de tus libros</h3>`;
  if(!carpSoporta()&&!CARP.h)return t+`<p class="hint">En el ordenador, con Chrome o Edge, puedes conectar tu carpeta de libros (por ejemplo, iCloud Drive › Biblioteca): la app une sola los libros que te falten y guarda tus subrayados en «${CARP_SUB}». En el iPhone y el iPad, elige los archivos con «Añadir libro».</p>`;
  if(!CARP.h)return t+`<p class="hint">Conecta la carpeta donde guardas los libros (por ejemplo, <b>iCloud Drive › Biblioteca</b>, con Libros y Revistas dentro). La app:</p>
    <ul class="hint carp-l"><li>une sola a su libro cada archivo que te falte aquí, con sus subrayados;</li><li>te deja ver lo que hay en la carpeta y añadir libros desde ahí;</li><li>guarda en <b>${CARP_SUB}</b>, dentro de la carpeta, un resumen legible (.md) y una copia (.json) de los subrayados de cada libro, y los pone al día sola.</li></ul>
    <button class="btn block" data-carp="conectar"><span data-i="carpeta"></span>Conectar la carpeta</button>`;
  const ok=CARP.permiso==="granted",u=store.get("bib.carp-ultima",0),L0=CARP.lista||[];
  return t+`<p class="hint">Conectada: <b>${esc(CARP.nombre||"tu carpeta")}</b>${CARP.lista?` · ${carpCuenta(L0)}`:""}${u?` · subrayados guardados en «${CARP_SUB}» ${new Date(u).toDateString()===new Date().toDateString()?"hoy a las "+new Date(u).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}):"el "+new Date(u).toLocaleDateString("es-ES",{day:"numeric",month:"long"})}`:""}.</p>
    ${ok?"":`<p class="hint">El navegador pide permiso otra vez para usar la carpeta.</p><button class="btn block primario" data-carp="permiso">Dar permiso a la carpeta</button>`}
    <div class="lista-b">${ok?`<button class="btn block" data-carp="ver">Ver los libros de la carpeta</button><button class="btn block" data-carp="escribir">Guardar ahora los subrayados en «${CARP_SUB}»</button>`:""}
    <button class="btn block" data-carp="cambiar">Elegir otra carpeta</button><button class="btn block" data-carp="quitar">Desconectar la carpeta</button></div>`;
}
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-carp]");if(!b)return;const a=b.dataset.carp;
  if(a==="conectar"||a==="cambiar"){cerrarHoja(true);await carpConectar()}
  else if(a==="permiso"){if(await carpPermiso(true)){cerrarHoja(true);await carpRepasar(true)}else toast("Sin permiso no se puede usar la carpeta")}
  else if(a==="escribir"){b.disabled=true;store.set("bib.carp-sub",{});const n=await carpEscribir();b.disabled=false;toast(n?n+(n===1?" resumen guardado":" resúmenes guardados")+" en «"+CARP_SUB+"»":"No hay subrayados que guardar")}
  else if(a==="quitar"){cerrarHoja(true);await carpDesconectar()}
  else if(a==="ver"){cerrarHoja(true);await carpVer()}
});

/* ---- Ver lo que hay en la carpeta y añadir desde ahí ---- */
async function carpVer(){
  if(!(await carpPermiso(true)))return toast("Sin permiso no se puede usar la carpeta");
  const h=abrirHoja("Libros de la carpeta",`<p class="hint" role="status">Mirando la carpeta…</p>`,`<button class="btn block" data-cerrar="1">Cerrar</button>`);
  const lista=await carpListar();if(!h.isConnected)return;
  const libros=await DB.todos("libros"),idx=carpIdx();
  const ids=new Set(libros.filter(m=>!m.sinArchivo).map(m=>m.id)),fichas=new Set(libros.filter(m=>m.sinArchivo).map(m=>m.id));
  const porNombre=new Map(libros.filter(m=>m.archivo&&m.tam).map(m=>[m.archivo+"|"+m.tam,m.id]));
  const estado=x=>{const id=idx[carpClave(x)]||porNombre.get(x.nombre+"|"+x.tam);return id&&ids.has(id)?"esta":id&&fichas.has(id)?"ficha":""};
  const grupos=new Map();lista.forEach((x,i)=>{const k=x.ruta.join(" › ")||"(en la carpeta principal)";if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(i)});
  const mb=n=>n>=1048576?(n/1048576).toFixed(n>=10485760?0:1).replace(".",",")+" MB":Math.max(1,Math.round(n/1024))+" KB";
  const fila=i=>{const x=lista[i],s=estado(x);
    return `<li class="carp-f" data-n="${esc(plano(x.nombre))}"><div><b>${esc(x.nombre.replace(/\.(epub|pdf|txt|md|markdown|cbz)$/i,""))}</b><div class="hint">${x.tipo.toUpperCase()} · ${mb(x.tam)}</div></div>
      ${s==="esta"?`<span class="carp-e">✓ En tu biblioteca</span>`:`<button class="btn" data-cadd="${i}">${s==="ficha"?"Unir":"Añadir"}<span class="sr"> «${esc(x.nombre)}»</span></button>`}</li>`};
  const cuerpo=lista.length?`<p class="hint">${carpCuenta(lista)} en «${esc(CARP.nombre)}». Toca «Añadir» para tenerlo en la biblioteca.</p>
    <label class="lab" for="carp-q">Buscar en la carpeta</label><input type="search" id="carp-q" autocomplete="off" placeholder="Título o parte del nombre">
    ${[...grupos].map(([k,is])=>`<details class="carp-g"${grupos.size<=3?" open":""}><summary>${esc(k)} <span class="hint">(${is.length})</span></summary><ul class="carp-ul">${is.map(fila).join("")}</ul></details>`).join("")}`
    :`<p>No hay libros (EPUB, PDF, TXT, Markdown o CBZ) en «${esc(CARP.nombre)}».</p>`;
  const zona=h.querySelector("[role=status]");if(zona)zona.outerHTML=`<div id="carp-v">${cuerpo}</div>`;
  const q=h.querySelector("#carp-q");
  if(q)q.addEventListener("input",()=>{const v=plano(q.value.trim());h.querySelectorAll(".carp-g").forEach(g=>{let n=0;g.querySelectorAll(".carp-f").forEach(li=>{const si=!v||li.dataset.n.includes(v);li.hidden=!si;if(si)n++});g.hidden=!n;if(v)g.open=true})});
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-cadd]");if(!b)return;const x=lista[+b.dataset.cadd];b.disabled=true;
    try{const f=await x.h.getFile();const id=await anadirLibro(new File([f],x.nombre,{type:"application/epub+zip"}),{silencio:true,fondo:true});
      if(id){const idx2=carpIdx();idx2[carpClave(x)]=id;store.set("bib.carp-idx",idx2);b.outerHTML=`<span class="carp-e">✓ En tu biblioteca</span>`;try{await carpApuntaUbic()}catch(e){}await renderBiblio();carpCambio();toast("«"+x.nombre.replace(/\.(epub|pdf|txt|md|markdown|cbz)$/i,"")+"» en tu biblioteca")}
      else{b.disabled=false;toast("No se ha podido añadir ese libro")}}
    catch(err){b.disabled=false;toast("No se ha podido leer el archivo")}});
}
