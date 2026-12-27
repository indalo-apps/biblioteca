/* Biblioteca · libros en PDF (3.0). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Primera entrega: añadir PDF a la biblioteca (con su portada, título y autor), leerlos página a página, recordar dónde ibas
   (también en tus otros dispositivos), índice del PDF y miniaturas de las páginas, marcadores y buscar en el texto.
   3.1: subrayar. 3.2: dos páginas y desplazamiento continuo, «Volver a donde estaba», flechas de capítulo y tiempo que queda,
   pantalla encendida, más oscuro y hora, diccionario y vocabulario, etiquetas, tarjeta y notas del libro, PDF escaneados,
   «Buscar en todo» dentro de los PDF y PDF.js guardado para leer sin conexión también después de actualizar.
   Usa PDF.js de Mozilla (carpeta pdfjs/, licencia Apache 2.0), que solo se carga al abrir o añadir un PDF.
   En la ficha del libro: tipo "pdf", nPag (páginas) y pos = {cap:0, off: página empezando en 0}, para que la copia,
   la sincronización y «Seguir leyendo» los traten igual que a los EPUB. Se carga después de arranque.js. */
"use strict";
const PDFJS_DIR="pdfjs/";
let PDFJS_P=null;
function pdfjs(){
  if(!PDFJS_P)PDFJS_P=import(new URL(PDFJS_DIR+"pdf.min.mjs",document.baseURI).href).then(m=>{m.GlobalWorkerOptions.workerSrc=PDFJS_DIR+"pdf.worker.min.mjs";return m})
    .catch(e=>{PDFJS_P=null;throw new Error("No se ha podido cargar el lector de PDF. Comprueba la conexión y vuelve a probar.")});
  return PDFJS_P;
}
// ¿es un PDF? («%PDF» al principio, como mucho tras 1 KB de basura)
function esPDF(buf){const u=new Uint8Array(buf,0,Math.min(1024,buf.byteLength));
  for(let i=0;i+3<u.length;i++)if(u[i]===37&&u[i+1]===80&&u[i+2]===68&&u[i+3]===70)return true;return false}
const esLibroPDF=m=>!!m&&m.tipo==="pdf";
// 3.27: los avisos de PDF.js vienen en inglés
function errorPDF(e){const n=e&&e.name||"",t=n==="PasswordException"?"El PDF tiene contraseña. Quítasela y vuelve a probar.":n==="InvalidPDFException"||/invalid pdf|missing pdf/i.test(e&&e.message||"")?"El PDF está dañado o incompleto. Prueba a descargarlo otra vez.":"No se puede leer este PDF.";return Object.assign(new Error(t),{name:n||"Error",causa:e})}
async function docPDF(buf){
  if(typeof bytesPDF==="function")buf=await bytesPDF(buf);   // 3.4: un cómic CBZ se pasa a PDF
  const P=await pdfjs();
  // copia: PDF.js se queda con los bytes (los pasa al worker)
  const t=P.getDocument({data:new Uint8Array(buf.slice(0)),cMapUrl:PDFJS_DIR+"cmaps/",cMapPacked:true,standardFontDataUrl:PDFJS_DIR+"standard_fonts/",
    wasmUrl:PDFJS_DIR+"wasm/",isEvalSupported:false,enableXfa:false});
  let d;try{d=await t.promise}catch(e){throw errorPDF(e)}d.__tarea=t;return d;
}
// cierra el documento y su worker
function cierraDoc(d){try{if(d&&d.__tarea)d.__tarea.destroy();else if(d&&d.destroy)d.destroy()}catch(e){}}
// portada: la primera página en pequeño (JPEG)
async function portadaPDF(doc){
  try{const pg=await doc.getPage(1),v0=pg.getViewport({scale:1}),k=Math.min(420/v0.width,630/v0.height),v=pg.getViewport({scale:k});
    const c=document.createElement("canvas");c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
    await pg.render({canvasContext:x,canvas:c,viewport:v}).promise;pg.cleanup();
    return await new Promise(ok=>c.toBlob(ok,"image/jpeg",.82))}catch(e){return null}
}
async function metaPDF(doc,nombre){
  let t="",a="";try{const md=await doc.getMetadata(),i=md&&md.info||{};t=String(i.Title||"").trim();a=String(i.Author||"").trim()}catch(e){}
  const archivo=String(nombre||"").replace(/\.(pdf|cbz)$/i,"").replace(/[_]+/g," ").trim();
  // muchos PDF traen de título el nombre del programa o del archivo («Microsoft Word - x.docx»): entonces vale más el nombre del archivo
  if(!t||/^(untitled|sin título|microsoft word|documento\d*|\S+\.(docx?|pdf|indd|tex))/i.test(t))t=archivo||"PDF sin título";
  return {titulo:t.slice(0,300),autor:limpiaAutor(a.slice(0,300))};
}
// añadir un PDF (lo llama anadirLibro y anadirLibroFondo al ver que el archivo es un PDF)
async function anadirPDF(file,buf,o={}){
  const lote=o.lote||null,fondo=!!o.fondo||!!lote;   // 3.27: lote, como en anadirLibro
  const h=fondo?null:abrirHoja("Preparando el PDF",`<p id="imp-t">Leyendo «${esc(file.name)}»…</p><div class="barra-p" style="height:8px"><i id="imp-b" style="width:10%"></i></div>`,null);
  try{
    const id=await hashDe(buf),ya=await DB.get("libros",id);
    if(ya&&!ya.sinArchivo&&await DB.get("archivos",id)){if(lote){lote.estado="ya";lote.titulo=ya.titulo}if(h)cerrarHoja(true);if(!o.silencio&&!fondo)toast("Ese libro ya estaba en la biblioteca");return id}
    const doc=await docPDF(buf);const b=$("#imp-b");if(b)b.style.width="50%";
    const meta=await metaPDF(doc,file.name),por=await portadaPDF(doc),nPag=doc.numPages;
    cierraDoc(doc);
    const rec={id,tipo:"pdf",titulo:meta.titulo,autor:meta.autor,idioma:"",...metaOrden({}),nPag,nCap:0,longs:[],total:0,toc:[],portada:por||undefined,pl:[],
      anadido:Date.now(),alta:Date.now(),ultimo:fondo&&!lote?0:Date.now(),pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true},marcadores:[],colecciones:[]};
    quitaFuera(id);
    const q=store.get("bib.quitados",{}),prev=q[id];
    if(prev){Object.assign(rec,{pos:prev.pos||rec.pos,prog:prev.prog||0,marcadores:prev.marcadores||[],colecciones:prev.colecciones||[],paraLeer:!!prev.paraLeer,terminado:prev.terminado||0,estT:prev.estT||0,cua:normCua(prev.cua)||undefined});delete q[id];store.set("bib.quitados",q)}
    rec.archivo=file.name||"";rec.tam=buf.byteLength;if(!esPDF(buf))rec.fmt="cbz";
    if(ya)Object.assign(rec,usuarioDe(ya));aplicaEd(rec);
    await DB.put("archivos",new Blob([buf],{type:"application/pdf"}),id);
    await DB.put("libros",rec);
    if(lote){lote.estado=ya?"unido":"nuevo";lote.titulo=rec.titulo}
    if(h)cerrarHoja(true);
    if(!fondo){await renderBiblio();if(!o.silencio)toast(ya?"«"+rec.titulo+"» ya está en este dispositivo. Sigues donde lo dejaste.":"«"+rec.titulo+"» añadido")}
    return id;
  }catch(err){
    if(h)cerrarHoja(true);
    if(lote)lote.motivo=motivoNo(err,file.name);
    if(!fondo)abrirHoja("No se ha podido añadir",`<p>${esc(file.name)}: ${esc(motivoNo(err,file.name))}</p>`,null);
    return null;
  }
}


/* ===================== EL VISOR =====================
   3.2: puede enseñar una página, dos (en horizontal) o todas seguidas (desplazamiento continuo). Cada página es un
   .vp-pg (data-p = página desde 0) con su lienzo y dos capas: .vp-marcas (lo buscado) y .vp-sub (los subrayados).
   VP.els guarda esos elementos; VP.vistas, las páginas ya dibujadas ({c, css}). */
const VP={doc:null,m:null,id:"",pag:0,n:0,tok:0,vistas:new Map(),els:new Map(),pags:[0],tarea:null,txt:new Map(),toc:null,busca:null,act:0,ultBusca:"",
  vista:"pag",volver:null,senal:null,tam:new Map(),tam0:null,io:null,escaneado:false};
const vpPref=()=>Object.assign({ajuste:"pagina",zoom:1,noche:false,dos:true,portadaSola:true,cont:false,recorte:true,texto:false,fs:0},store.get("bib.pdf-vista",{}));
function vpGuardaPref(p){store.set("bib.pdf-vista",p)}
// qué se enseña ahora: «cont» (todas seguidas), «dos» (dos páginas, con la pantalla apaisada y ancha) o «pag»
function vpCalculaVista(){const p=vpPref(),z=$("#vp-z");if(p.texto&&!vpEsComic())return "texto";if(p.cont)return "cont";
  return p.dos&&z&&z.clientWidth>z.clientHeight&&z.clientWidth>=700?"dos":"pag"}
// las páginas que van juntas en la vista de dos: la primera sola (la portada) y luego de dos en dos, o de dos en dos desde la primera
function vpGrupo(i){i=Math.max(0,Math.min(VP.n-1,i|0));if(VP.vista!=="dos")return [i];
  const sola=vpPref().portadaSola!==false;
  const a=sola?(i===0?0:(i%2===1?i:i-1)):i-(i%2);
  if(sola&&a===0)return [0];
  return a+1<VP.n?[a,a+1]:[a];
}
function vpHTML(){
  if(document.getElementById("visor-pdf"))return;
  const s=document.createElement("section");s.id="visor-pdf";s.hidden=true;s.setAttribute("aria-label","Lector de PDF");
  s.innerHTML=`<div id="vp-z" tabindex="0" role="region" aria-label="Páginas del PDF"><div id="vp-hoja"></div></div>
    <div id="vp-atenua" aria-hidden="true" hidden></div>
    <div id="vp-hora" aria-hidden="true" hidden></div>
    <header id="vp-top">
      <button class="btn icono" data-v="salir" aria-label="Volver a la biblioteca"><span data-i="cerrar"></span></button>
      <div class="pill" role="group" aria-label="Paneles del PDF">
        <button class="btn icono" data-v="indice" aria-label="Contenido y páginas"><span data-i="lista"></span></button>
        <button class="btn icono" data-v="marcadores" aria-label="Subrayados y marcadores"><span data-i="notas"></span></button>
      </div>
      <div id="vp-titulo"></div>
      <div class="pill" role="group" aria-label="Herramientas">
        <button class="btn icono" data-v="buscar" aria-label="Buscar en el PDF"><span data-i="lupa"></span></button>
        <button class="btn icono" data-v="subrayar" aria-label="Subrayar" aria-pressed="false"><span data-i="lapiz"></span></button>
        <button class="btn icono" data-v="ver" aria-label="Aa · tamaño, vista y pantalla"><span data-i="aa"></span></button>
        <button class="btn icono solo-ancho" data-v="resumen" aria-label="Resumen y exportar"><span data-i="compartir"></span></button>
        <button class="btn icono" data-v="marcador" aria-label="Marcador en esta página" aria-pressed="false"><span data-i="marcador"></span></button>
      </div>
    </header>
    <div id="vp-volver" hidden><button class="btn" data-v="volver"><span data-i="atras"></span><span class="vv-t">Volver a donde estaba</span></button><span class="vv-b" role="group" aria-label="Resultados de la búsqueda" hidden><button class="btn icono" data-v="res-ant" aria-label="Resultado anterior"><span data-i="atras"></span></button><span class="vv-n"></span><button class="btn icono" data-v="res-sig" aria-label="Resultado siguiente"><span data-i="adelante"></span></button></span><button class="btn icono" data-v="volver-x" aria-label="Quitar «Volver a donde estaba»"><span data-i="cerrar"></span></button></div>
    <div id="vp-pie">
      <button class="btn icono vp-cap" id="vp-capant" data-v="capant" hidden><span aria-hidden="true">«</span></button>
      <span id="vp-pt" aria-hidden="true"></span>
      <button class="btn icono vp-cap" id="vp-capsig" data-v="capsig" hidden><span aria-hidden="true">»</span></button>
    </div>
    <footer id="vp-bot">
      <div class="prog-fila">
        <div class="prog-cab" aria-hidden="true"><b id="vp-cap-n"></b><span id="vp-cap-i"></span></div>
        <div class="prog-w"><div id="vp-mapa" aria-hidden="true" hidden></div><div id="vp-segs" aria-hidden="true"></div><input type="range" id="vp-r" min="1" max="1" step="1" value="1" aria-label="Página"><div id="vp-globo" aria-hidden="true" hidden></div></div>
        <div class="prog-pie" aria-hidden="true"><span id="vp-cap-q"></span><span id="vp-t"></span></div>
      </div>
    </footer>
    <div id="vp-anuncio" class="sr" role="status" aria-live="polite"></div>`;
  $("#toast").before(s);iconos(s);vpEnlaza(s);vpEnlazaSub(s);if(typeof vpMasEnlaza==="function")vpMasEnlaza(s);
  // pantalla siempre encendida: cada toque cuenta como «estoy leyendo» (extras.js)
  ["pointerdown","keydown","wheel"].forEach(n=>s.addEventListener(n,()=>{if(typeof despiertaToque==="function")despiertaToque()},{passive:true}));
}
async function abrirVisorPDF(id){
  vpHTML();
  const tok=++VP.tok,m=await DB.get("libros",id),antesUlt=m?m.ultimo||0:0;   // 3.4: para «La última vez…»
  if(!m){toast("Ese libro ya no está en la biblioteca");location.hash="";return false}
  if(m.sinArchivo){location.hash="";TRAS_RUTA=id;return false}
  const blob=await DB.get("archivos",id);if(!blob){await DB.parche(id,r=>{r.sinArchivo=true}).catch(()=>{});TRAS_RUTA=id;location.hash="";return false}   // 3.24: la hoja para bajarlo o elegirlo
  $("#biblio").hidden=true;$("#resumen").hidden=true;
  const s=$("#visor-pdf");s.hidden=false;document.body.classList.add("en-lector","en-pdf");s.classList.add("chrome");
  $("#vp-titulo").textContent=m.titulo;$("#vp-t").textContent="Abriendo…";$("#vp-pt").textContent="";
  let doc;try{doc=await docPDF(await blob.arrayBuffer())}catch(e){if(tok===VP.tok){toast(e.message||"No se puede abrir este PDF");location.hash=""}return false}
  if(tok!==VP.tok){cierraDoc(doc);return false}
  Object.assign(VP,{doc,m,id,n:doc.numPages,txt:new Map(),toc:null,busca:null,vistas:new Map(),els:new Map(),tam:new Map(),tam0:null,act:Date.now(),volver:null,volN:0,res:[],rk:-1,rUlt:-1,resQ:"",senal:null,escaneado:false,rit:null,rec:null,elsDe:""});
  if(typeof vpRecGuardado==="function")VP.rec=vpRecGuardado(id);
  if(m.nPag!==doc.numPages){m.nPag=doc.numPages}
  const r=$("#vp-r");r.max=VP.n;
  vpAplicaNoche();vpPintaVolver();
  if(typeof pintaPantalla==="function")pintaPantalla();
  let p0=Math.max(0,Math.min(VP.n-1,(m.pos&&+m.pos.off)||0));
  if(!m.abierto){m.abierto=true}
  VP.modo="off";s.classList.remove("marcando");vpBarraSub();
  await vpCargaMarcas();if(tok!==VP.tok)return false;
  // 3.1: desde Notas, Inicio o la papelera se llega con SALTO: a su página, con el subrayado señalado
  // 3.2: también desde «Buscar en todo» y el vocabulario (lo encontrado, señalado aunque no sea un subrayado)
  let sal=null;if(typeof SALTO!=="undefined"&&SALTO&&SALTO.libro===id){sal=SALTO;SALTO=null;p0=Math.max(0,Math.min(VP.n-1,+sal.cap||0))}
  if(sal){const mk=(VP.marcas.get(p0)||[]).find(x=>x.ini===sal.ini);
    if(mk){VP.flash=mk.id;setTimeout(()=>{if(VP.flash===mk.id){VP.flash=null;vpPintaSubs(p0)}},2500)}
    else if(sal.fin>sal.ini){VP.senal={i:p0,ini:+sal.ini,fin:+sal.fin};setTimeout(()=>{if(VP.senal&&VP.senal.i===p0){VP.senal=null;vpPintaSubs(p0)}},3500)}}
  try{const p1=await doc.getPage(1),v1=p1.getViewport({scale:1});VP.tam.set(0,{width:v1.width,height:v1.height});VP.tam0=VP.tam.get(0)}catch(e){}
  if(tok!==VP.tok)return false;
  VP.vista=vpCalculaVista();vpMontaVista();
  const anc=!sal&&m.pos&&m.pos.ap!=null&&(VP.vista==="cont"||VP.vista==="texto")?{p:Math.max(0,Math.min(VP.n-1,+m.pos.ap||0)),fr:Math.max(0,Math.min(1,+m.pos.fr||0))}:null;   // 3.22
  await vpIr(anc?anc.p:p0,{sinGuardar:!m.ultimo&&!sal,primera:true,ancla:anc});
  setTimeout(()=>{if(VP.tok===tok&&VP.modo==="off"&&$("#sheet").hidden)s.classList.remove("chrome")},1800);
  $("#vp-z").focus({preventScroll:true});
  vpCargaToc();vpMideTamanos(tok);
  if(typeof despiertaToque==="function")despiertaToque();
  // «Ver todas en el libro» desde «Buscar en todo»: se abre «Buscar en el PDF» con lo buscado
  if(typeof BUSCA_EN!=="undefined"&&BUSCA_EN&&BUSCA_EN.libro===id){const q=BUSCA_EN.q;BUSCA_EN=null;VP.ultBusca=q;setTimeout(()=>{if(VP.tok===tok)vpHojaBuscar($("#visor-pdf [data-v=buscar]"))},300)}
  vpMiraEscaneado(tok);
  if(typeof vpRecCalcula==="function")vpRecCalcula(tok);
  if(!sal&&typeof ultimaVezPDF==="function")ultimaVezPDF(m,antesUlt,p0);
  return true;
}
function cerrarVisorPDF(){
  if(typeof uvQuita==="function")uvQuita();
  const s=document.getElementById("visor-pdf");if(!s||s.hidden)return;
  vpGuardaPos(true);VP.tok++;
  if(VP.tarea)try{VP.tarea.cancel()}catch(e){}
  if(VP.io){VP.io.disconnect();VP.io=null}
  cierraDoc(VP.doc);
  for(const r of VP.vistas.values()){r.c.width=0;r.c.height=0}
  Object.assign(VP,{doc:null,m:null,id:"",vistas:new Map(),els:new Map(),txt:new Map(),toc:null,busca:null,marcas:new Map(),modo:"off",volver:null,senal:null});
  $("#vp-hoja").replaceChildren();
  s.hidden=true;s.classList.remove("chrome","vp-cont","vp-dos");document.body.classList.remove("en-lector","en-pdf");
  if(typeof despiertaSuelta==="function")despiertaSuelta();
}
/* --- dibujar --- */
function vpZona(){const z=$("#vp-z"),cs=getComputedStyle(z),pw=parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight),ph=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom);
  return {W:Math.max(100,z.clientWidth-pw),H:Math.max(100,z.clientHeight-ph)}}
// escala CSS de una página: en la vista de dos, cada página tiene medio ancho
function vpEscala(page){
  const pr=vpPref(),v=page.getViewport?page.getViewport({scale:1}):page,{W,H}=vpZona(),w=VP.vista==="dos"?(W-4)/2:W,q=vpRec();
  const vw=v.width*(q.x1-q.x0),vh=v.height*(q.y1-q.y0);   // 3.3: con los márgenes blancos recortados
  const base=pr.ajuste==="ancho"?w/vw:Math.min(w/vw,H/vh);
  return base*(pr.zoom||1);
}
// el elemento de una página (con sus capas); se crea la primera vez
function vpEl(i){
  let el=VP.els.get(i);if(el)return el;
  el=document.createElement("div");el.className="vp-pg";el.dataset.p=i;
  el.innerHTML=`<div class="vp-marcas" aria-hidden="true"></div><div class="vp-sub" aria-hidden="true"></div>`;
  VP.els.set(i,el);vpTamEl(i);return el;
}
// tamaño en pantalla de una página: el suyo si ya se sabe; si no, el de la primera
function vpTamEl(i){if(VP.vista==="texto")return;const el=VP.els.get(i);if(!el)return;const t=VP.tam.get(i)||VP.tam0;if(!t)return;const k=vpEscala(t),q=vpRec();
  el.style.setProperty("--ox",(q.x0*t.width*k).toFixed(2)+"px");el.style.setProperty("--oy",(q.y0*t.height*k).toFixed(2)+"px");
  const w=Math.floor(t.width*k*(q.x1-q.x0)),h=Math.floor(t.height*k*(q.y1-q.y0));if(el.style.width===w+"px"&&el.style.height===h+"px")return;
  const z=$("#vp-z"),arriba=VP.vista==="cont"&&el.isConnected&&el.offsetTop+el.offsetHeight<=z.scrollTop,antes=el.offsetHeight;
  el.style.width=w+"px";el.style.height=h+"px";
  if(arriba&&antes)z.scrollTop+=h-antes;   // una página de arriba cambia de alto: lo que se ve no se mueve
}
const vpCanvas=i=>{const el=VP.els.get(i);return el?el.querySelector("canvas"):null};
async function vpPinta(i){
  const tok=VP.tok,doc=VP.doc;if(!doc)return;
  const page=await doc.getPage(i+1);if(tok!==VP.tok)return;
  if(!VP.tam.has(i)){const v1=page.getViewport({scale:1});VP.tam.set(i,{width:v1.width,height:v1.height});if(!VP.tam0)VP.tam0=VP.tam.get(i);vpTamEl(i)}
  const s=vpEscala(page),dpr=Math.min(window.devicePixelRatio||1,3);
  let v=page.getViewport({scale:s*dpr});
  const max=4096;if(v.width>max||v.height>max){const k=Math.min(max/v.width,max/v.height);v=page.getViewport({scale:s*dpr*k})}
  const css=page.getViewport({scale:s}),q=vpRec();
  // 3.3: solo se dibuja lo que queda tras recortar los márgenes blancos (el resto de la página se desplaza fuera del lienzo)
  const c=document.createElement("canvas");c.width=Math.floor(v.width*(q.x1-q.x0));c.height=Math.floor(v.height*(q.y1-q.y0));
  c.style.width=Math.floor(css.width*(q.x1-q.x0))+"px";c.style.height=Math.floor(css.height*(q.y1-q.y0))+"px";c.className="vp-c";
  c.setAttribute("role","img");c.setAttribute("aria-label",`Página ${i+1} de ${VP.n}`);
  const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
  const rp={canvasContext:x,canvas:c,viewport:v};if(q.x0||q.y0)rp.transform=[1,0,0,1,-q.x0*v.width,-q.y0*v.height];
  const t=page.render(rp);t.pag=i;VP.tarea=t;
  try{await t.promise}catch(e){if(e&&e.name==="RenderingCancelledException")return null;throw e}
  if(VP.tarea===t)VP.tarea=null;
  return {c,css,page};
}
// pone el lienzo de una página en su elemento (dibujándola si hace falta) y pinta sus capas
async function vpPon(i){
  const tok=VP.tok;let r=VP.vistas.get(i);
  if(!r){r=await vpPinta(i);if(!r||tok!==VP.tok){if(r){r.c.width=0;r.c.height=0}return false}
    if(VP.vistas.has(i)){r.c.width=0;r.c.height=0;r=VP.vistas.get(i)}else VP.vistas.set(i,r)}
  const el=vpEl(i);vpTamEl(i);if(r.c.parentNode!==el){el.querySelectorAll("canvas").forEach(c=>{c.width=0;c.height=0;c.remove()});el.prepend(r.c)}
  el.style.width=r.c.style.width;el.style.height=r.c.style.height;
  vpPintaResaltes(i);vpPintaSubs(i);return true;
}
function vpSuelta(i){const r=VP.vistas.get(i);if(!r)return;r.c.width=0;r.c.height=0;r.c.remove();VP.vistas.delete(i)}
// monta #vp-hoja para la vista de ahora
function vpMontaVista(){
  const s=$("#visor-pdf"),hoja=$("#vp-hoja");
  s.classList.toggle("vp-cont",VP.vista==="cont");s.classList.toggle("vp-dos",VP.vista==="dos");s.classList.toggle("vp-texto",VP.vista==="texto");
  if(VP.io){VP.io.disconnect();VP.io=null}
  hoja.replaceChildren();
  // 3.3: en «Leer como texto» cada página es un apartado de texto (vtEl), no un lienzo: se empieza de cero al entrar o salir
  const de=VP.vista==="texto"?"texto":"pag";if(VP.elsDe!==de){for(const k of [...VP.vistas.keys()])vpSuelta(k);VP.els=new Map();VP.elsDe=de}
  if(VP.vista==="texto"){vtMonta(hoja);return}
  if(VP.vista!=="cont")return;
  const f=document.createDocumentFragment();for(let i=0;i<VP.n;i++)f.appendChild(vpEl(i));hoja.appendChild(f);
  VP.io=new IntersectionObserver(es=>{for(const e of es){const i=+e.target.dataset.p;if(e.isIntersecting)vpPon(i).catch(()=>{});
      else if(Math.abs(i-VP.pag)>3)vpSuelta(i)}},
    {root:$("#vp-z"),rootMargin:"120% 0px"});
  VP.els.forEach(el=>VP.io.observe(el));
}
async function vpMuestra(i){
  if(VP.vista==="cont"||VP.vista==="texto")return;
  const tok=VP.tok,g=vpGrupo(i);VP.pags=g;
  for(const k of g){const ok=await vpPon(k);if(tok!==VP.tok||VP.pags!==g)return;if(!ok)return}
  $("#vp-hoja").replaceChildren(...g.map(vpEl));
  vpTouch();
  // guarda como mucho las de al lado; prepara las siguientes
  for(const k of [...VP.vistas.keys()])if(k<g[0]-2||k>g[g.length-1]+2)vpSuelta(k);
  const sig=vpGrupo(g[g.length-1]+1).filter(k=>k>g[g.length-1]);
  if(sig.length)setTimeout(async()=>{for(const k of sig){if(tok!==VP.tok||VP.pags!==g||VP.vistas.has(k))continue;try{const s2=await vpPinta(k);if(s2&&tok===VP.tok&&!VP.vistas.has(k))VP.vistas.set(k,s2);else if(s2){s2.c.width=0}}catch(e){}}},250);
}
// vuelve a dibujar todo (al cambiar el tamaño, la vista o la pantalla)
function vpRepinta(o={}){
  // lo dibujado se queda a la vista hasta que esté lo nuevo (sin parpadeo); lo que no se ve se suelta ya
  const viejas=[...VP.vistas.values()];VP.vistas=new Map();
  for(const r of viejas)if(!r.c.isConnected){r.c.width=0;r.c.height=0}
  if(!VP.doc)return;
  const an=o.scroll?null:(VP.anc&&VP.anc.v===VP.vista?VP.anc:vpAncla());   // 3.22: el sitio exacto de antes de cambiar de tamaño
  const antes=VP.vista;VP.vista=vpCalculaVista();
  VP.els.forEach((el,i)=>vpTamEl(i));
  if(antes!==VP.vista)vpMontaVista();
  if(VP.vista==="texto"&&typeof vtAplica==="function")vtAplica();
  vpIr(an&&antes===VP.vista?an.p:VP.pag,{sinGuardar:true,repinta:true,scroll:o.scroll,ancla:an&&antes===VP.vista?an:null});
}
/* 3.27: como en los EPUB desde la 3.26: al pasar página o desplazar se quitan las barras (menos en el modo Subrayar) */
function vpSinBarras(){if(VP.modo==="off")$("#visor-pdf").classList.remove("chrome")}
// páginas que avanza un paso (adelante o atrás)
function vpPaso(d){
  vpSinBarras();
  if(VP.vista==="cont"||VP.vista==="texto"){const z=$("#vp-z"),b=VP.dY!=null&&Date.now()-VP.dYt<600?VP.dY:z.scrollTop;   // 3.22: las teclas seguidas no se pisan
    VP.dY=Math.max(0,Math.min(z.scrollHeight-z.clientHeight,b+d*z.clientHeight*.88));VP.dYt=Date.now();
    z.scrollTo({top:VP.dY,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});return}
  const g=vpGrupo(VP.pag);vpIr(d>0?g[g.length-1]+1:vpGrupo(g[0]-1)[0]);
}
async function vpIr(i,o={}){
  if(!VP.doc)return;i=Math.max(0,Math.min(VP.n-1,i|0));
  if(VP.vista==="dos")i=vpGrupo(i)[0];
  const antes=VP.pag;
  if(o.salto&&antes!==i&&VP.volver==null&&!o.primera){VP.volver=antes;VP.volN=0;vpPintaVolver()}
  if(!o.salto&&!o.repinta&&!o.primera)vpRitmo(antes,i);
  if(antes!==i&&!o.primera){quitaAvisoSub();if(!o.salto&&!o.repinta)vpCuentaVolver()}
  VP.pag=i;VP.act=Date.now();if(typeof uvAlPasar==="function")uvAlPasar("p"+i);
  if(VP.vista==="cont"||VP.vista==="texto"){
    const tx=VP.vista==="texto",el=tx?vtEl(i):vpEl(i),z=$("#vp-z"),pt=parseFloat(getComputedStyle(z).paddingTop)||0;
    VP.ignoraScroll=Date.now();vpTouch();
    const an=o.ancla&&o.ancla.p>=0&&o.ancla.p<VP.n?o.ancla:null;
    if(o.scroll){z.scrollLeft=o.scroll[0];z.scrollTop=o.scroll[1]}else{if(!(an&&vpPonAncla(an)))z.scrollTop=Math.max(0,el.offsetTop-pt);z.scrollLeft=0}
    vpEstado();try{await (tx?vtPon(i):vpPon(i))}catch(e){}
    if(an&&!o.scroll){try{if(an.p!==i)await (tx?vtPon(an.p):vpPon(an.p))}catch(e){}vpPonAncla(an)}
    else if(tx&&!o.scroll&&el.isConnected){VP.ignoraScroll=Date.now();z.scrollTop=Math.max(0,el.offsetTop-pt)}
    VP.anc=vpAncla();
    if(!o.sinGuardar)vpGuardaPos();return;
  }
  if(!o.mantenerScroll){const z=$("#vp-z");z.scrollTop=0;z.scrollLeft=0}
  vpEstado();
  try{await vpMuestra(i)}catch(e){toast("No se ha podido dibujar esta página")}
  if(o.scroll){const z=$("#vp-z");z.scrollLeft=o.scroll[0];z.scrollTop=o.scroll[1]}
  if(!o.sinGuardar)vpGuardaPos();
}
// en la vista continua, la página de ahora es la que ocupa el centro de la pantalla
function vpScrollCont(){
  if((VP.vista!=="cont"&&VP.vista!=="texto")||!VP.doc||Date.now()-(VP.ignoraScroll||0)<120)return;
  if(Date.now()-(VP.rzT||0)>500)VP.anc=vpAncla();   // 3.22
  const z=$("#vp-z"),y=z.scrollTop+z.clientHeight*.35;
  let lo=0,hi=VP.n-1;while(lo<hi){const m=(lo+hi+1)>>1;const el=VP.els.get(m);if(el&&el.offsetTop<=y)lo=m;else hi=m-1}
  if(lo!==VP.pag){const a=VP.pag;vpRitmo(a,lo);quitaAvisoSub();vpCuentaVolver();VP.pag=lo;if(typeof uvAlPasar==="function")uvAlPasar("p"+lo);VP.act=Date.now();vpEstado();vpGuardaPos()}
}
function vpSeccion(i){if(!VP.toc)return "";let s="";for(const t of VP.toc)if(t.pag>=0&&t.pag<=i&&t.nivel===0)s=t.label;return s}
function vpEstado(){
  if(VP.asas&&VP.asas._p!==VP.pag)vpQuitaAsas();
  const i=VP.pag,n=VP.n,g=VP.vista==="dos"?vpGrupo(i):[i],ult=g[g.length-1],sec=vpSeccion(i);
  const nom=g.length>1?`Páginas ${g[0]+1} y ${ult+1} de ${n}`:`Página ${i+1} de ${n}`;
  const r=$("#vp-r");r.value=i+1;r.setAttribute("aria-valuetext",`${nom}${sec?", "+sec:""}`);
  $("#vp-t").textContent=`${g.length>1?(g[0]+1)+"-"+(ult+1):i+1} de ${n}${innerWidth>=520&&sec?" · "+corto(sec,40):""}`;
  const mb=$("#visor-pdf [data-v=marcador]"),ya=(VP.m&&VP.m.marcadores||[]).some(x=>+x.off===i);
  mb.setAttribute("aria-pressed",String(ya));mb.setAttribute("aria-label",ya?"Quitar el marcador de esta página":"Marcador en esta página");
  $("#vp-anuncio").textContent=nom;
  vpPie();vpBarra();
}
let vpGT=0;
/* 3.22: en la vista continua y en «Leer como texto» se guarda también el sitio exacto: la página que está arriba de la pantalla
   y cuánto se ha bajado dentro de ella (ap, fr). Antes solo se guardaba la página y se volvía a su principio (al abrir, al girar). */
function vpAncla(){
  if((VP.vista!=="cont"&&VP.vista!=="texto")||!VP.doc)return null;
  const z=$("#vp-z");if(!z)return null;const pt=parseFloat(getComputedStyle(z).paddingTop)||0,y=z.scrollTop+pt;
  let p=-1;VP.els.forEach((el,i)=>{if(el.isConnected&&el.offsetHeight&&el.offsetTop<=y+1&&i>p)p=i});
  const el=VP.els.get(p);if(!el)return null;
  return {p,v:VP.vista,fr:Math.max(0,Math.min(1,+((y-el.offsetTop)/el.offsetHeight).toFixed(4)))};
}
function vpPonAncla(a){
  const tx=VP.vista==="texto",el=tx?vtEl(a.p):vpEl(a.p),z=$("#vp-z");if(!el||!el.isConnected)return false;
  const pt=parseFloat(getComputedStyle(z).paddingTop)||0;VP.ignoraScroll=Date.now();
  z.scrollTop=Math.max(0,el.offsetTop+a.fr*el.offsetHeight-pt);return true;
}
function vpGuardaPos(ya){clearTimeout(vpGT);const id=VP.id,i=VP.pag,n=VP.n,g=VP.vista==="dos"?vpGrupo(i):[i],ult=g[g.length-1];if(!id||!n)return;
  const an=vpAncla();
  const f=async()=>{let fin=false;const x=await DB.get("libros",id);if(!x)return;   // 3.24: se guarda solo la página, sobre la ficha del momento
    x.pos=an?{cap:0,off:i,ap:an.p,fr:an.fr}:{cap:0,off:i};x.prog=ult>=n-1?100:Math.min(99,Math.round(100*(ult+1)/n));x.ultimo=Date.now();x.abierto=true;x.nPag=n;
    if(typeof DISP_ID!=="undefined"){x.posD=DISP_ID;x.posN=DISP}
    fin=ult>=n-1&&n>1&&!x.terminado;if(fin){x.terminado=Date.now();x.paraLeer=false;x.estT=x.terminado}
    await DB.parche(id,r=>{for(const k of ["pos","prog","ultimo","abierto","nPag","posD","posN","terminado","paraLeer","estT"])if(x[k]!==undefined)r[k]=x[k]},!ya&&!fin);if(VP.m&&VP.id===id)Object.assign(VP.m,{pos:x.pos,prog:x.prog,terminado:x.terminado,paraLeer:x.paraLeer});
    if(fin)setTimeout(()=>ofreceCierre(id,"Has terminado el libro. Ahora está en «Terminados»."),600)};
  if(ya)f().catch(()=>{});else vpGT=setTimeout(()=>f().catch(()=>{}),600)}
// minutos de lectura, como en los EPUB
setInterval(()=>{const s=document.getElementById("visor-pdf");if(!s||s.hidden||!VP.id||document.visibilityState!=="visible"||Date.now()-VP.act>180000)return;
  const l=LECT.dias(),k=hoyK();l[k]=(l[k]||0)+15;store.set("bib.lectura",l);
  DB.parche(VP.id,x=>{x.tiempo=(x.tiempo||0)+15},true).catch(()=>{})},15000);
function vpAplicaNoche(){const s=$("#visor-pdf");s.classList.toggle("noche",!!vpPref().noche);for(const i of VP.vistas.keys())vpPintaSubs(i)}
// el tamaño de todas las páginas (para la vista continua), poco a poco y sin dibujarlas
async function vpMideTamanos(tok){
  const doc=VP.doc;if(!doc||VP.n>3000)return;
  for(let i=0;i<VP.n;i++){if(tok!==VP.tok)return;if(VP.tam.has(i))continue;
    try{const p=await doc.getPage(i+1);if(tok!==VP.tok)return;const v=p.getViewport({scale:1});VP.tam.set(i,{width:v.width,height:v.height});if(!VP.tam0)VP.tam0=VP.tam.get(i);vpTamEl(i)}catch(e){}
    if(i%20===19)await new Promise(r=>setTimeout(r,0))}
}

/* --- 3.6: la barra de abajo del PDF, como la de los EPUB (3.5): nombre del capítulo y «N de M», la barra partida en los
   capítulos del índice del PDF y rellena hasta donde vas, una rayita de color por los subrayados, lo que queda y el globo --- */
function vpCapDe(i){const l=vpCaps();let k=-1;for(let j=0;j<l.length;j++){if(l[j].pag<=i)k=j;else break}return k>=0?{...l[k],i:k,n:l.length}:null}
function vpBarra(){
  const el=$("#vp-segs");if(!el||!VP.doc)return;
  const n=Math.max(1,VP.n),l=vpCaps(),g=VP.vista==="dos"?vpGrupo(VP.pag):[VP.pag],u=g[g.length-1];
  const k=VP.id+":"+n+":"+l.length;
  if(el._k!==k){el._k=k;const una=l.length<2||l.length>160;
    const ini=una?[0]:l.map((c,j)=>j===0?0:c.pag),fin=ini.map((x,j)=>j+1<ini.length?ini[j+1]:n);
    el.classList.toggle("una",una);el.style.setProperty("--hueco",l.length>90?"1px":l.length>40?"2px":"3px");
    el.innerHTML=ini.map((a,j)=>`<span style="flex:${Math.max(.0001,(fin[j]-a)/n).toFixed(5)}"><i></i></span>`).join("");el._ini=ini;el._fin=fin}
  const pos=u+1;const sp=el.children;
  for(let j=0;j<sp.length;j++){const a=el._ini[j],b=el._fin[j],f=Math.max(0,Math.min(1,(pos-a)/Math.max(1,b-a)));sp[j].firstChild.style.width=(f*100).toFixed(2)+"%";sp[j].classList.toggle("aqui",VP.pag>=a&&VP.pag<b)}
  const c=vpCapDe(VP.pag);
  $("#vp-cap-n").textContent=c?c.label:(VP.m?VP.m.titulo:"");
  $("#vp-cap-i").textContent=c&&l.length>=2?`Índice: ${c.i+1} de ${l.length}`:"";
  const d=vpDestinosCap(),spg=vpSegPag(),qc=Math.max(0,d.fin-u),ql=Math.max(0,n-1-u),hayCap=l.length>=2&&qc<ql;
  $("#vp-cap-q").textContent=hayCap?(qc?`Quedan ${qc} pág. en el capítulo${spg?" · "+vpDura(qc*spg):""}`:"Última página del capítulo"):(ql?`Quedan ${ql} pág.${spg?" · "+vpDura(ql*spg):""}`:"Última página");
  $("#vp-t").textContent=`Pág. ${g.length>1?(g[0]+1)+"-"+(u+1):u+1} de ${n} · ${Math.round(100*(u+1)/n)} %`;
  vpMapa();
}
function vpMapa(){
  const el=$("#vp-mapa");if(!el||!VP.doc)return;
  const ms=vpTodas(),n=Math.max(1,VP.n),k=ms.length+":"+ms.reduce((a,m)=>a+m.cap*7919+m.ini+(m.color||"").length,0)+":"+n;if(el._k===k)return;el._k=k;
  const N=Math.min(120,n),b=new Array(N).fill(0),cs=new Array(N).fill(null).map(()=>({}));
  ms.forEach(m=>{const i=Math.min(N-1,Math.floor(N*m.cap/n));b[i]++;cs[i][m.color]=(cs[i][m.color]||0)+1});
  const col=i=>{const c=Object.entries(cs[i]).sort((a,b)=>b[1]-a[1])[0];if(!c)return "";try{return colorInfo(c[0]).css}catch(e){return ""}};
  el.innerHTML=b.map((x,i)=>x?`<i style="left:${(100*(i+.5)/N).toFixed(2)}%;--c:${col(i)}"></i>`:"").join("");
  el.hidden=!ms.length;
}
function vpGlobo(i){
  const g=$("#vp-globo"),r=$("#vp-r");if(!g||!r)return;const c=vpCapDe(i);
  g.textContent=(c?corto(c.label,40)+" · ":"")+"pág. "+(i+1);g.hidden=false;
  const f=VP.n>1?i/(VP.n-1):0,w=r.clientWidth;g.style.left=(11+f*(w-22))+"px";
}
// 3.6: en el iPhone en vertical, la página de un PDF con texto se ve pequeña: la primera vez se ofrece «Leer como texto»
function vpOfreceTexto(){
  if(VP.escaneado||vpEsComic()||vpPref().texto||innerWidth>=600||innerHeight<innerWidth)return;
  if(store.get("bib.pdf-oferta-texto",0))return;store.set("bib.pdf-oferta-texto",Date.now());
  toast("¿Letra pequeña? Lee este PDF como texto, con tu letra y tu tamaño.",{label:"Probar",fn:()=>{const p=vpPref();p.texto=true;vpGuardaPref(p);vpRepinta()}});
}
/* --- 3.2: «Volver a donde estaba», capítulos, tiempo que queda y pie --- */
/* 3.27: en el renglón del número de página (que se esconde mientras tanto); se quita solo tras cinco páginas. Al venir de Buscar
   lleva además el resultado anterior y el siguiente */
function vpPintaVolver(){
  const v=$("#vp-volver");if(!v)return;const on=VP.volver!=null,r=on&&VP.rk>=0&&!!(VP.res&&VP.res.length);
  v.hidden=!on;$("#visor-pdf").classList.toggle("con-volver",on);v.classList.toggle("busca",r);v.querySelector(".vv-t").textContent=r?"Volver":"Volver a donde estaba";v.querySelector(".vv-b").hidden=!r;
  if(r){v.querySelector(".vv-n").textContent=(VP.rk+1)+"/"+VP.res.length;v.querySelector("[data-v=res-ant]").disabled=VP.rk<=0;v.querySelector("[data-v=res-sig]").disabled=VP.rk>=VP.res.length-1}
}
function vpCuentaVolver(){if(VP.volver!=null&&++VP.volN>5){VP.volver=null;VP.rk=-1;vpPintaVolver()}}
// ir a un resultado de la búsqueda y señalarlo
async function vpIrRes(k){
  const x=(VP.res||[])[k];if(!x)return;const desde=VP.volver==null?VP.pag:VP.volver;VP.rk=VP.rUlt=k;
  const r=await vpTexto(x.i),pm=vpMapaP(r),n=VP.busca?VP.busca.length:1,ini=pm[x.k],fin=(pm[x.k+n-1]??ini)+1;
  VP.senal={i:x.i,ini,fin};clearTimeout(VP.senT);VP.senT=setTimeout(()=>{if(VP.senal&&VP.senal.ini===ini&&VP.senal.i===x.i){VP.senal=null;vpPintaSubs(x.i)}},6000);
  await vpIr(x.i);await vpPintaSubs(x.i);if(VP.vista==="texto")vtCentra(x.i,ini);else if(true)vpCentraSenal();
  VP.volver=desde;VP.volN=0;vpPintaVolver();$("#vp-anuncio").textContent=`Resultado ${k+1} de ${VP.res.length}`;
}
// si la página no cabe entera, se baja hasta lo señalado
function vpCentraSenal(){const s=$("#vp-hoja .senal"),z=$("#vp-z");if(!s)return;const a=s.getBoundingClientRect(),b=z.getBoundingClientRect();if(a.top<b.top+60||a.bottom>b.bottom-80){VP.ignoraScroll=Date.now();z.scrollTop+=a.top-b.top-b.height*.35}}
// de una posición en r.p (el texto con los espacios seguidos juntos) a la del texto de la página
function vpMapaP(r){if(!r.pmap){const pm=[],t=r.t;let ant=false;for(let k=0;k<t.length;k++){const w=/\s/.test(t[k]);if(w&&ant)continue;pm.push(k);ant=w}r.pmap=pm}return r.pmap}
// capítulos: entradas del nivel de arriba del índice del PDF (con su página), sin repetir página
function vpCaps(){
  if(!VP.toc||!VP.toc.length)return [];
  const n0=Math.min(...VP.toc.map(t=>t.nivel)),vistas=new Set();
  return VP.toc.filter(t=>t.nivel===n0&&t.pag>=0).sort((a,b)=>a.pag-b.pag).filter(t=>!vistas.has(t.pag)&&vistas.add(t.pag));
}
function vpDestinosCap(){
  const l=vpCaps();if(l.length<2)return {ant:null,sig:null,fin:VP.n-1};
  const i=VP.pag;let k=-1;for(let j=0;j<l.length;j++){if(l[j].pag<=i)k=j;else break}
  const cur=k>=0?l[k]:null;let ant=null;
  if(cur&&cur.pag<vpGrupo(i)[0])ant={...cur,mismo:true};else if(k>0)ant=l[k-1];
  const sig=k+1<l.length?l[k+1]:null;
  return {ant,sig,fin:sig?sig.pag-1:VP.n-1};
}
// ritmo de lectura en los PDF: segundos por página (los saltos y las pausas largas no cuentan)
function vpRitmo(a,b){
  const ahora=Date.now(),r=VP.rit;VP.rit={p:b,t:ahora};
  if(!r||r.p!==a||b<=a||b-a>2)return;
  const dt=(ahora-r.t)/1000/(b-a);if(dt<4||dt>360)return;
  const R=store.get("bib.ritmo-pdf",{s:0,n:0});if(R.n>=100){R.s*=99/R.n;R.n=99}R.s+=dt;R.n++;store.set("bib.ritmo-pdf",R);
}
function vpSegPag(){const R=store.get("bib.ritmo-pdf",{s:0,n:0});return R.n>=5?R.s/R.n:0}
const vpDura=s=>{const m=Math.max(1,Math.round(s/60));return m<60?m+" min":Math.floor(m/60)+" h"+(m%60?" "+(m%60)+" min":"")};
// lo que queda: del capítulo (si el PDF trae índice) y del libro
function vpQueda(){
  const g=VP.vista==="dos"?vpGrupo(VP.pag):[VP.pag],u=g[g.length-1],d=vpDestinosCap(),sp=vpSegPag();
  const qc=Math.max(0,d.fin-u),ql=Math.max(0,VP.n-1-u),hayCap=vpCaps().length>=2;
  if(sp){if(hayCap&&qc<ql)return `${qc?vpDura(qc*sp)+" en el capítulo":"última página del capítulo"} · ${vpDura(ql*sp)} en el libro`;return ql?vpDura(ql*sp)+" para acabar":"última página"}
  if(hayCap&&qc<ql)return qc?`quedan ${qc} pág. en el capítulo`:"última página del capítulo";
  return ql?`quedan ${ql} pág.`:"última página";
}
function vpPie(){
  const s=$("#visor-pdf");if(!s||!VP.doc)return;
  const g=VP.vista==="dos"?vpGrupo(VP.pag):[VP.pag];
  $("#vp-pt").textContent=`${g.length>1?(g[0]+1)+"-"+(g[1]+1):g[0]+1} de ${VP.n} · ${vpQueda()}`;
  const on=PREF.lector.flechasCap!==false,d=on?vpDestinosCap():{ant:null,sig:null},a=$("#vp-capant"),b=$("#vp-capsig");
  VP.capD=d;a.hidden=!d.ant;b.hidden=!d.sig;
  if(d.ant){const l=d.ant.mismo?`Al principio de este capítulo: «${d.ant.label}»`:`Capítulo anterior: «${d.ant.label}»`;a.setAttribute("aria-label",l);a.title=l}
  if(d.sig){const l=`Capítulo siguiente: «${d.sig.label}»`;b.setAttribute("aria-label",l);b.title=l}
}
async function vpSaltaCap(cual){const d=vpDestinosCap(),t=d[cual];if(!t)return;await vpIr(t.pag,{salto:true});
  $("#vp-anuncio").textContent=(cual==="sig"?"Capítulo siguiente: ":t.mismo?"Principio del capítulo: ":"Capítulo anterior: ")+t.label}
/* --- índice del PDF --- */
async function vpCargaToc(){
  const doc=VP.doc,tok=VP.tok;if(!doc)return;const out=[];
  try{const ol=await doc.getOutline();
    const anda=async(l,nivel)=>{for(const it of l||[]){if(out.length>600)return;let pag=-1;
      try{let d=it.dest;if(typeof d==="string")d=await doc.getDestination(d);if(Array.isArray(d)&&d[0])pag=typeof d[0]==="number"?d[0]:await doc.getPageIndex(d[0])}catch(e){}
      out.push({label:String(it.title||"").trim()||"(sin título)",pag,nivel:Math.min(nivel,4)});await anda(it.items,nivel+1)}};
    await anda(ol,0)}catch(e){}
  if(tok===VP.tok){VP.toc=out;vpEstado()}
}
function vpHojaIndice(btn,pest){
  pest=pest||(VP.toc&&VP.toc.length?"toc":"pags");
  const tocH=()=>VP.toc&&VP.toc.length?`<ul class="lista-m vp-toc">${VP.toc.map((t,k)=>{const act=t.pag>=0&&t.pag<=VP.pag&&!VP.toc.slice(k+1).some(u=>u.pag>=0&&u.pag<=VP.pag);
      return `<li><button class="fila-m vp-ti" data-vir="${t.pag}" style="padding-left:${.7+t.nivel*1.1}rem"${t.pag<0?" disabled":""}${act?' aria-current="true"':""}><span>${esc(t.label)}</span>${t.pag>=0?`<small>${t.pag+1}</small>`:""}</button></li>`}).join("")}</ul>`
    :`<p class="hint">Este PDF no trae índice. Mira las páginas en «Páginas».</p>`;
  const pagsH=()=>`<ul class="vp-mini" aria-label="Páginas">${Array.from({length:VP.n},(_,k)=>`<li><button class="vp-mb" data-vir="${k}" data-mini="${k}" aria-label="Página ${k+1}"${k===VP.pag?' aria-current="page"':""}><span class="vp-mc"></span><small>${k+1}</small></button></li>`).join("")}</ul>`;
  const h=abrirHoja("Contenido",`<div class="seg" role="tablist" aria-label="Ver"><button role="tab" data-vpest="toc" aria-selected="${pest==="toc"}">Índice</button><button role="tab" data-vpest="pags" aria-selected="${pest==="pags"}">Páginas</button></div>
    <div id="vp-ic">${pest==="toc"?tocH():pagsH()}</div>`,null,null,{ancla:btn,clase:"vp-hoja-i"});
  const miniaturas=()=>{const io=new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;const b=e.target;io.unobserve(b);vpMiniatura(+b.dataset.mini,b.querySelector(".vp-mc"))}},{root:h,rootMargin:"300px 0px"});
    h.querySelectorAll("[data-mini]").forEach(b=>io.observe(b));const a=h.querySelector("[aria-current=page]");if(a)a.scrollIntoView({block:"center"})};
  if(pest==="pags")miniaturas();else{const a=h.querySelector(".vp-ti[aria-current]");if(a)a.scrollIntoView({block:"center"})}
  h.addEventListener("click",e=>{const t=e.target.closest("[data-vpest]");
    if(t){h.querySelectorAll("[data-vpest]").forEach(x=>x.setAttribute("aria-selected",String(x===t)));h.querySelector("#vp-ic").innerHTML=t.dataset.vpest==="toc"?tocH():pagsH();if(t.dataset.vpest==="pags")miniaturas();return}
    const b=e.target.closest("[data-vir]");if(b&&!b.disabled){cerrarHoja(true);vpIr(+b.dataset.vir,{salto:true})}});
}
async function vpMiniatura(i,el){
  const doc=VP.doc,tok=VP.tok;if(!doc||!el)return;
  try{const pg=await doc.getPage(i+1);if(tok!==VP.tok)return;const v0=pg.getViewport({scale:1}),k=Math.min(2,window.devicePixelRatio||1)*110/v0.width,v=pg.getViewport({scale:k});
    const c=document.createElement("canvas");c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
    await pg.render({canvasContext:x,canvas:c,viewport:v}).promise;if(tok===VP.tok&&el.isConnected){el.replaceChildren(c)}}catch(e){}
}
/* --- marcadores --- */
async function vpMarcador(){
  const x=await DB.get("libros",VP.id);if(!x)return;const i=VP.pag;const l=x.marcadores||[];
  const ya=l.find(b=>+b.off===i);
  if(ya){x.marcadores=l.filter(b=>b!==ya);const bl=store.get("bib.borradas",{});bl[ya.id]=Date.now();store.set("bib.borradas",bl);toast("Marcador quitado")}
  else{x.marcadores=[...l,{id:nuevoId(),cap:0,off:i,fecha:Date.now()}];toast("Página marcada")}
  await DB.put("libros",x);VP.m.marcadores=x.marcadores;vpEstado();
}
function vpHojaMarcadores(btn,pest){
  const todas=()=>[...VP.marcas.values()].flat().sort((a,b)=>a.cap-b.cap||a.ini-b.ini);
  pest=pest||(todas().length?"sub":"mar");
  const subH=()=>{const l=todas();return l.length?`<ul class="lista-m">${l.map(m=>{const c=colorInfo(m.color);return `<li><button class="fila-m vp-si" data-vsi="${esc(m.id)}"><span class="nt-t"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto,240))}</span>${(m.nota||"").trim()?`<span class="nt-n"><span class="sr">Nota: </span>${esc(corto(m.nota,200))}</span>`:""}<small>Pág. ${m.cap+1} · ${c.sim?c.sim+" ":""}${esc(c.nombre)}</small></span></button></li>`}).join("")}</ul>`
      :`<div class="vacio"><p>Aún no hay subrayados. Toca <b>Subrayar</b> (el lápiz de arriba) y arrastra el dedo sobre el texto, o mantén el dedo sobre una palabra y arrastra.</p></div>`};
  const marH=()=>{const l=(VP.m.marcadores||[]).slice().sort((a,b)=>a.off-b.off);return l.length?`<ul class="lista-m">${l.map(b=>`<li class="vp-mk"><button class="fila-m" data-vir="${+b.off}"><span><b>Página ${+b.off+1}</b>${vpSeccion(+b.off)?` · ${esc(corto(vpSeccion(+b.off),60))}`:""}</span><small>${esc(fechaCorta(b.fecha))}</small></button><button class="btn icono" data-vq="${esc(b.id)}" aria-label="Quitar el marcador de la página ${+b.off+1}">✕</button></li>`).join("")}</ul>`
      :`<div class="vacio"><p>Aún no hay marcadores. Toca <b>Marcador</b> (arriba a la derecha) para marcar la página en la que estás.</p></div>`};
  const n=todas().length,nm=(VP.m.marcadores||[]).length;
  const h=abrirHoja("Subrayados y marcadores",`<div class="seg" role="tablist" aria-label="Ver"><button role="tab" data-vmp="sub" aria-selected="${pest==="sub"}">Subrayados <small>${n}</small></button><button role="tab" data-vmp="mar" aria-selected="${pest==="mar"}">Marcadores <small>${nm}</small></button><button role="tab" data-vmp="glo" aria-selected="${pest==="glo"}">Glosario <small>${typeof wkDeLibro==="function"?wkDeLibro(VP.id).length:0}</small></button></div>
    <div id="vp-mc">${pest==="sub"?subH():pest==="glo"?glosarioHTML(VP.id):marH()}</div>
    <div class="fila vp-mx"><button class="btn" data-vcx="cua">Notas del libro</button><button class="btn" data-vcx="res">Resumen</button>${n?`<button class="btn" data-vcx="pdf" aria-describedby="vp-pdfx-h"><span data-i="compartir"></span>PDF con tus subrayados</button>`:""}</div>
    ${n?`<p class="hint" id="vp-pdfx-h">Una copia de este PDF con tus subrayados y tus notas dentro, para verlos en Vista Previa, GoodReader o Adobe, o para mandárselo a alguien.</p>`:""}`,null,null,{ancla:btn});
  iconos(h);
  h.addEventListener("click",async e=>{
    const t=e.target.closest("[data-vmp]");if(t){h.querySelectorAll("[data-vmp]").forEach(x=>x.setAttribute("aria-selected",String(x===t)));h.querySelector("#vp-mc").innerHTML=t.dataset.vmp==="sub"?subH():t.dataset.vmp==="glo"?glosarioHTML(VP.id):marH();iconos(h);return}
    const gl=e.target.closest("[data-gloir]");if(gl){const m=todas().find(x=>x.id===gl.dataset.gloir);if(!m){toast("Ese subrayado ya no existe");return}cerrarHoja(true);await vpVeMarca(m);return}   // 3.9
    const si=e.target.closest("[data-vsi]");if(si){const m=todas().find(x=>x.id===si.dataset.vsi);if(!m)return;cerrarHoja(true);await vpVeMarca(m);return}
    const cx=e.target.closest("[data-vcx]");if(cx){if(cx.dataset.vcx==="pdf"){vpExportaPDF(cx);return}if(cx.dataset.vcx==="cua"){cerrarHoja(true);abrirCuaderno(VP.id,$("#visor-pdf [data-v=marcadores]"))}else{cerrarHoja(true);location.hash="#resumen/"+VP.id}return}
    const q=e.target.closest("[data-vq]");
    if(q){const x=await DB.get("libros",VP.id);if(!x)return;const mk=(x.marcadores||[]).find(b=>b.id===q.dataset.vq);x.marcadores=(x.marcadores||[]).filter(b=>b.id!==q.dataset.vq);
      if(mk){const bl=store.get("bib.borradas",{});bl[mk.id]=Date.now();store.set("bib.borradas",bl)}
      await DB.put("libros",x);VP.m.marcadores=x.marcadores;vpEstado();q.closest("li").remove();toast("Marcador quitado");return}
    const b=e.target.closest("[data-vir]");if(b){cerrarHoja(true);vpIr(+b.dataset.vir,{salto:true})}});
}
// va a la página de un subrayado y lo señala un momento
async function vpVeMarca(m){VP.flash=m.id;await vpIr(m.cap,{salto:true});await vpPintaSubs(m.cap);if(VP.vista==="texto")vtCentra(m.cap,m.ini);setTimeout(()=>{if(VP.flash===m.id){VP.flash=null;vpPintaSubs(m.cap)}},2500)}
/* --- buscar --- */
// el texto de una página tal como se guarda y se busca (los trozos de PDF.js unidos con espacio o salto de línea);
// lo usan el lector, «Buscar en todo» y el vocabulario, así las posiciones son siempre las mismas
function textoPaginaPDF(tc){const items=tc.items.filter(it=>typeof it.str==="string");let t="";const pos=[];
  for(const it of items){pos.push([t.length,it]);t+=it.str+(it.hasEOL?"\n":" ")}return {t,pos}}
async function vpTexto(i){
  if(VP.txt.has(i))return VP.txt.get(i);
  // 3.2: si ya se está sacando (dos pintados a la vez), se espera a ese: si no, el segundo pisaría al primero (y su geometría)
  const txt=VP.txt;if(!VP.txtP||VP.txtP.txt!==txt)VP.txtP={txt,m:new Map()};
  if(VP.txtP.m.has(i))return VP.txtP.m.get(i);
  const pr=(async()=>{const pg=await VP.doc.getPage(i+1),tc=await pg.getTextContent(),{t,pos}=textoPaginaPDF(tc);
    const r={t,p:plano(t).replace(/\s+/g," "),items:pos,vp:pg.getViewport({scale:1})};
    // plano() conserva el largo; con los espacios juntos no: se guarda el texto «plano» con los espacios tal cual para situar
    r.p2=plano(t);txt.set(i,r);return r})();
  VP.txtP.m.set(i,pr);pr.catch(()=>{}).finally(()=>{if(VP.txtP&&VP.txtP.txt===txt)VP.txtP.m.delete(i)});
  return pr;
}
// texto de todas las páginas de un PDF guardado (para «Buscar en todo»), sin abrirlo en el lector
async function textoPDF(blob,alAvanzar){
  const doc=await docPDF(await blob.arrayBuffer()),caps=[];
  try{for(let i=0;i<doc.numPages;i++){const pg=await doc.getPage(i+1),tc=await pg.getTextContent();caps.push(textoPaginaPDF(tc).t);pg.cleanup();
      if(alAvanzar&&i%25===24)alAvanzar(i+1,doc.numPages);if(i%10===9)await new Promise(r=>setTimeout(r,0))}}
  finally{cierraDoc(doc)}
  return caps;
}
function vpHojaBuscar(btn){
  const h=abrirHoja("Buscar en el PDF",`<div class="busca-f"><input type="search" id="vp-q" value="${esc(VP.ultBusca)}" placeholder="Palabra o frase" aria-label="Buscar en el PDF" autocomplete="off" enterkeyhint="search"><button class="btn" data-vb="ir">Buscar</button></div>
    <p class="hint" id="vp-be" role="status"></p><ul class="lista-m" id="vp-br"></ul>`,null,()=>{VP.parar=true},{ancla:btn});
  const q=h.querySelector("#vp-q"),est=h.querySelector("#vp-be"),ul=h.querySelector("#vp-br");
  const busca=async()=>{
    const v=plano(q.value.trim()).replace(/\s+/g," ");VP.ultBusca=q.value.trim();if(v.length<2){est.textContent="Escribe al menos dos letras.";return}
    if(VP.resQ===v&&VP.res.length){pinta();return}   // 3.27: ya buscado: la lista sale por el último visto
    VP.parar=false;const tok=VP.tok,res=[];ul.innerHTML="";
    for(let i=0;i<VP.n&&!VP.parar&&tok===VP.tok&&h.isConnected;i++){
      if(i%10===0)est.textContent=`Buscando… página ${i+1} de ${VP.n}${res.length?` · ${res.length} encontrado${res.length===1?"":"s"}`:""}`;
      let r;try{r=await vpTexto(i)}catch(e){continue}
      let k=r.p.indexOf(v);while(k>=0&&res.length<300){res.push({i,k});k=r.p.indexOf(v,k+v.length)}
      if(res.length>=300)break;
    }
    if(!h.isConnected||tok!==VP.tok)return;
    VP.busca=res.length?v:null;VP.res=res;VP.resQ=VP.parar?"":v;VP.rUlt=-1;VP.rk=-1;vpPintaVolver();pinta();
    for(const k of VP.vistas.keys())vpPintaResaltes(k);
    if(VP.vista==="texto"&&typeof vtPinta==="function")VP.els.forEach((el,k)=>vtPinta(k));   // 3.6: también en «Leer como texto»
  };
  const pinta=()=>{const res=VP.res,v=VP.busca||"";
    est.textContent=res.length?`${res.length>=300?"Más de 300":res.length} resultado${res.length===1?"":"s"}. Toca uno para ir a su página.`:`No aparece «${q.value.trim()}».${VP.escaneado?" Este PDF es un escaneo sin texto: no se puede buscar en él.":""}`;
    ul.innerHTML=res.map((x,n)=>{const r=VP.txt.get(x.i),a=Math.max(0,x.k-50),b=Math.min(r.p.length,x.k+v.length+60),t=r.t.replace(/\s+/g," ");
      return `<li><button class="fila-m" data-res="${n}"${n===VP.rUlt?' aria-current="true"':""}><span>${a>0?"…":""}${esc(t.slice(a,x.k))}<mark>${esc(t.slice(x.k,x.k+v.length))}</mark>${esc(t.slice(x.k+v.length,b))}${b<t.length?"…":""}</span><small>Pág. ${x.i+1}${n===VP.rUlt?" · último visto":""}</small></button></li>`}).join("");
    const b=ul.querySelector("[aria-current]");if(b)setTimeout(()=>{if(b.isConnected){b.scrollIntoView({block:"center"});b.focus({preventScroll:true})}},90);
  };
  h.querySelector("[data-vb=ir]").addEventListener("click",busca);
  q.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();busca()}});
  h.addEventListener("click",e=>{const b=e.target.closest("[data-res]");if(b){const k=+b.dataset.res;cerrarHoja(true);vpSinBarras();vpIrRes(k)}});
  if(!(VP.rUlt>=0))setTimeout(()=>q.focus(),60);if(VP.ultBusca)busca();
}
// lo buscado, resaltado en la página (cajas de los trozos de texto que lo contienen)
async function vpPintaResaltes(i){
  const el=VP.els.get(i),cont=el&&el.querySelector(".vp-marcas");if(!cont)return;if(!VP.busca||!VP.doc){cont.innerHTML="";return}
  let r;try{r=await vpGeo(i)}catch(e){return}if(!VP.busca){cont.innerHTML="";return}if(!r||!r.geo)return;
  const pm=vpMapaP(r),n=VP.busca.length,cajas=[];   // 3.27: solo las palabras buscadas, no el renglón entero
  for(let k=r.p.indexOf(VP.busca);k>=0&&cajas.length<300;k=r.p.indexOf(VP.busca,k+n)){const a=pm[k],b=pm[k+n-1];if(a==null||b==null)continue;
    for(const c of vpCajas(r,a,b+1))cajas.push(`<i style="left:${c.x.toFixed(1)}px;top:${c.y.toFixed(1)}px;width:${c.w.toFixed(1)}px;height:${c.h.toFixed(1)}px"></i>`)}
  cont.innerHTML=cajas.join("");
}
/* --- tamaño, vista y pantalla --- */
function vpHojaVer(btn){
  const pr=vpPref(),pant=typeof pantallaAaHTML==="function",tx=!!pr.texto&&!vpEsComic(),fs=vtFs();
  const com=vpEsComic();
  const h=abrirHoja("Tamaño, vista y pantalla",`${com?"":`<label class="vp-ck"><input type="checkbox" id="vp-texto"${tx?" checked":""} aria-describedby="vp-texto-h"> <span>Leer como texto</span></label>
    <p class="hint" id="vp-texto-h">El texto del PDF, sin las páginas, con tu letra, tu tamaño y tu tema, como un libro EPUB. Los subrayados son los mismos en las dos vistas. Las tablas, las columnas y las imágenes se ven mejor en la página: toca «Pág.» encima de cada una para verla.</p>`}
    ${tx&&!com?`<div class="hint" id="vp-zz" style="margin-top:.8rem">Tamaño de la letra</div>
    <div class="fila vp-zoom" role="group" aria-labelledby="vp-zz"><button class="btn" data-vz="-1" aria-label="Letra más pequeña">−</button><span id="vp-zp" aria-live="polite">${fs} px</span><button class="btn" data-vz="1" aria-label="Letra más grande">+</button></div>
    <p class="hint">La letra, el interlineado y el tema son los del lector de EPUB (Aa en un libro EPUB). También puedes pellizcar para cambiar el tamaño.</p>`
    :`<div class="hint" id="vp-aj" style="margin-top:.8rem">Ajustar la página</div>
    <div class="seg" role="group" aria-labelledby="vp-aj"><button data-vaj="pagina" aria-pressed="${pr.ajuste!=="ancho"}">Página entera</button><button data-vaj="ancho" aria-pressed="${pr.ajuste==="ancho"}">Al ancho</button></div>
    <label class="vp-ck"><input type="checkbox" id="vp-rec"${pr.recorte!==false?" checked":""} aria-describedby="vp-rec-h"> <span>Recortar los márgenes blancos</span></label>
    <p class="hint" id="vp-rec-h">Quita el blanco de alrededor del texto, igual en todas las páginas: en el iPhone la letra se ve más grande.${VP.rec===false?" Este PDF no tiene márgenes que recortar.":""}</p>
    <div class="hint" id="vp-zz" style="margin-top:.8rem">Tamaño</div>
    <div class="fila vp-zoom" role="group" aria-labelledby="vp-zz"><button class="btn" data-vz="-1" aria-label="Más pequeño">−</button><span id="vp-zp" aria-live="polite">${Math.round(pr.zoom*100)} %</span><button class="btn" data-vz="1" aria-label="Más grande">+</button><button class="btn" data-vz="0">100 %</button></div>
    <p class="hint">También puedes pellizcar la página con dos dedos.</p>
    <label class="vp-ck"><input type="checkbox" id="vp-noche"${pr.noche?" checked":""}> <span>Colores invertidos (para leer de noche)</span></label>`}
    <h3 class="vp-h3">Vista</h3>
    <label class="vp-ck"><input type="checkbox" id="vp-cont"${pr.cont?" checked":""}${tx?" disabled":""} aria-describedby="vp-cont-h"> <span>Desplazamiento continuo</span></label>
    <p class="hint" id="vp-cont-h">Todas las páginas seguidas, de arriba abajo, como en un documento.</p>
    <label class="vp-ck"><input type="checkbox" id="vp-dos"${pr.dos!==false?" checked":""}${pr.cont||tx?" disabled":""} aria-describedby="vp-dos-h"> <span>Dos páginas en horizontal</span></label>
    <label class="vp-ck vp-sub2"><input type="checkbox" id="vp-sola"${pr.portadaSola!==false?" checked":""}${pr.cont||tx||pr.dos===false?" disabled":""}> <span>Primera página sola (la portada)</span></label>
    <p class="hint" id="vp-dos-h">Con el iPad o el ordenador en horizontal, dos páginas una al lado de otra, como un libro abierto.</p>
    <p class="hint">Con «Al ancho» o con más tamaño, la página se mueve con el dedo.</p>
    ${pant?`<h3 class="vp-h3">Pantalla</h3>${pantallaAaHTML()}`:""}${teclasAaHTML()}`,null,null,{ancla:btn});
  h.addEventListener("click",e=>{const p=vpPref();
    const a=e.target.closest("[data-vaj]");if(a){p.ajuste=a.dataset.vaj;vpGuardaPref(p);h.querySelectorAll("[data-vaj]").forEach(x=>x.setAttribute("aria-pressed",String(x===a)));vpRepinta();return}
    const z=e.target.closest("[data-vz]");if(z){const d=+z.dataset.vz;
      if(p.texto){vtCambiaFs(d>0?2:-2);h.querySelector("#vp-zp").textContent=vtFs()+" px";return}
      p.zoom=d===0?1:Math.max(.5,Math.min(4,Math.round((p.zoom*(d>0?1.25:.8))*100)/100));vpGuardaPref(p);h.querySelector("#vp-zp").textContent=Math.round(p.zoom*100)+" %";vpRepinta()}});
  const noche=h.querySelector("#vp-noche");if(noche)noche.addEventListener("change",e=>{const p=vpPref();p.noche=e.target.checked;vpGuardaPref(p);vpAplicaNoche()});
  const rec=h.querySelector("#vp-rec");if(rec)rec.addEventListener("change",e=>{const p=vpPref();p.recorte=e.target.checked;vpGuardaPref(p);VP.vistas.forEach((r,k)=>vpSuelta(k));vpRepinta()});
  // 3.3: «Leer como texto»: se cambia la vista y se vuelve a abrir esta hoja con sus ajustes
  h.querySelector("#vp-texto")&&h.querySelector("#vp-texto").addEventListener("change",e=>{const p=vpPref();p.texto=e.target.checked;vpGuardaPref(p);cerrarHoja(true);vpRepinta();setTimeout(()=>vpHojaVer(btn),60)});
  const vista=()=>{const p=vpPref();p.cont=h.querySelector("#vp-cont").checked;p.dos=h.querySelector("#vp-dos").checked;p.portadaSola=h.querySelector("#vp-sola").checked;vpGuardaPref(p);
    h.querySelector("#vp-dos").disabled=p.cont||p.texto;h.querySelector("#vp-sola").disabled=p.cont||p.texto||!p.dos;vpRepinta()};
  ["#vp-cont","#vp-dos","#vp-sola"].forEach(s=>h.querySelector(s).addEventListener("change",vista));
  if(pant){pantallaAaEnlaza(h);h.addEventListener("change",e=>{if(e.target.id==="aa-capnav")vpPie()})}
}
/* --- gestos y teclas --- */
function vpEnlaza(s){
  s.addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(!b)return;const a=b.dataset.v;VP.act=Date.now();
    if(a==="salir"){location.hash=""}
    else if(a==="ant")vpPaso(-1);else if(a==="sig")vpPaso(1);
    else if(a==="indice")vpHojaIndice(b);else if(a==="marcadores")vpHojaMarcadores(b);
    else if(a==="buscar")vpHojaBuscar(b);else if(a==="ver")vpHojaVer(b);else if(a==="resumen")location.hash="#resumen/"+VP.id;else if(a==="marcador")vpMarcador();
    else if(a==="subrayar"){if(VP.modo==="off"&&VP.escaneado)vpHojaEscaneado(b);else vpModo(VP.modo==="off"?"sub":"off")}else if(a==="listo")vpModo("off");
    else if(a==="res-ant")vpIrRes(VP.rk-1);else if(a==="res-sig")vpIrRes(VP.rk+1);
    else if(a==="volver"){const v=VP.volver;VP.volver=null;VP.rk=-1;vpPintaVolver();if(v!=null)vpIr(v)}
    else if(a==="volver-x"){VP.volver=null;VP.rk=-1;vpPintaVolver()}
    else if(a==="capant")vpSaltaCap("ant");else if(a==="capsig")vpSaltaCap("sig");
  });
  const r=s.querySelector("#vp-r");
  r.addEventListener("input",()=>vpGlobo(+r.value-1));
  r.addEventListener("change",()=>{$("#vp-globo").hidden=true;vpIr(+r.value-1,{salto:true})});
  ["pointerup","pointercancel","blur"].forEach(n=>r.addEventListener(n,()=>setTimeout(()=>{$("#vp-globo").hidden=true},50)));
  const z=s.querySelector("#vp-z");let t0=null;
  z.addEventListener("scroll",()=>{if(VP.vista!=="cont"&&VP.vista!=="texto")return;clearTimeout(VP.scT);VP.scT=setTimeout(vpScrollCont,80)},{passive:true});
  // 3.27: al desplazar con el dedo o la rueda, las barras se quitan
  z.addEventListener("scroll",()=>{if(t0&&s.classList.contains("chrome")&&Math.abs(z.scrollTop-t0.st)>24)vpSinBarras()},{passive:true});
  z.addEventListener("wheel",e=>{if(Math.abs(e.deltaY)>4&&z.scrollHeight>z.clientHeight+2)vpSinBarras()},{passive:true});
  z.addEventListener("pointerdown",()=>quitaAvisoSub(),true);
  z.addEventListener("pointerdown",e=>{t0={x:e.clientX,y:e.clientY,t:Date.now(),sl:z.scrollLeft,st:z.scrollTop}});
  z.addEventListener("pointerup",e=>{if(!t0)return;if(VP.supr||VP.modo!=="off"){t0=null;return}const dx=e.clientX-t0.x,dy=e.clientY-t0.y,dt=Date.now()-t0.t;const mov=z.scrollLeft!==t0.sl||z.scrollTop!==t0.st;t0=null;VP.act=Date.now();
    const desplaza=z.scrollWidth>z.clientWidth+2;
    if(VP.vista!=="cont"&&VP.vista!=="texto"&&!mov&&!desplaza&&Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5&&dt<800){vpPaso(dx<0?1:-1);return}
    if(mov||Math.abs(dx)>10||Math.abs(dy)>10)return;
    // un toque sobre un subrayado abre su nota
    if(VP.vista==="texto"){const mk=vtMarcaDe(e);if(mk){vpHojaMarca(mk);return}const vb=e.target.closest&&e.target.closest("[data-vtver]");if(vb)return}
    const pg=vpPagDe(e);
    if(pg){const rt=VP.txt.get(pg.i);if(rt&&rt.geo){const [px,py]=vpPunto(e,pg),mk=vpMarcaEn(rt,pg.i,px,py);if(mk){vpHojaMarca(mk);return}}}
    const w=z.clientWidth,x=e.clientX-z.getBoundingClientRect().left;
    if(x<w*.28)vpPaso(-1);else if(x>w*.72)vpPaso(1);else s.classList.toggle("chrome")});
  z.addEventListener("pointercancel",()=>{t0=null});
  addEventListener("keydown",e=>{if(e.key==="Escape"&&!s.hidden&&$("#sheet").hidden&&VP.modo!=="off"){e.preventDefault();vpModo("off");return}if(s.hidden||!$("#sheet").hidden||/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||""))return;VP.act=Date.now();
    const k=e.key,cont=VP.vista==="cont"||VP.vista==="texto";
    if((cont||VP.vista==="texto")&&(k==="ArrowDown"||k==="ArrowUp"))return;   // en la vista continua, las flechas de arriba y abajo desplazan
    if(k==="ArrowRight"||k==="PageDown"||(k===" "&&!e.shiftKey)){if(!cont&&z.scrollHeight>z.clientHeight+2&&(k===" "||k==="PageDown")&&z.scrollTop+z.clientHeight<z.scrollHeight-2)return;e.preventDefault();vpPaso(1)}
    else if(k==="ArrowLeft"||k==="PageUp"||(k===" "&&e.shiftKey)){e.preventDefault();vpPaso(-1)}
    else if(k==="Home"){e.preventDefault();vpSinBarras();vpIr(0,{salto:true})}else if(k==="End"){e.preventDefault();vpIr(VP.n-1,{salto:true})}
    else if(k==="Escape"){location.hash=""}},true);   // 3.2: en captura, antes de que Escape cierre una hoja (si no, cerraba también el PDF)
  let rz=0;addEventListener("resize",()=>{if(s.hidden)return;VP.rzT=Date.now();clearTimeout(rz);rz=setTimeout(vpRepinta,200)});
}
// 3.3: el punto de un toque en px de la página entera (con los márgenes recortados, lo que queda fuera cuenta también)
function vpRec(){const q=VP.rec;return q&&vpPref().recorte!==false&&VP.vista!=="texto"?q:{x0:0,y0:0,x1:1,y1:1}}
function vpPunto(e,pg){const c=pg.el.getBoundingClientRect();return [e.clientX-c.left+(parseFloat(pg.el.style.getPropertyValue("--ox"))||0),e.clientY-c.top+(parseFloat(pg.el.style.getPropertyValue("--oy"))||0)]}
// la página bajo un toque o un puntero
function vpPagDe(e){let el=e.target&&e.target.closest?e.target.closest(".vp-pg"):null;
  if(!el){const x=document.elementFromPoint(e.clientX,e.clientY);el=x&&x.closest?x.closest(".vp-pg"):null}
  return el&&VP.els.get(+el.dataset.p)===el?{i:+el.dataset.p,el}:null}

// Si hay algún PDF en la biblioteca, se pide al service worker que deje PDF.js guardado entero (en su propia caché, que no se
// borra al actualizar la app): así se abren sin conexión también después de una versión nueva (3.2)
function pdfjsGuardar(){try{if(navigator.onLine===false||!navigator.serviceWorker)return;navigator.serviceWorker.ready.then(r=>{if(r.active)r.active.postMessage({tipo:"pdfjs-guardar"})}).catch(()=>{})}catch(e){}}
setTimeout(()=>{try{if(LIBROS.some(esLibroPDF))pdfjsGuardar()}catch(e){}},9000);

/* ===================== SUBRAYAR EN PDF (3.1) =====================
   Cada subrayado es una «marca» como las de los EPUB (misma base de datos, Notas, resumen, papelera, copia y sincronización):
   cap = página (desde 0), ini/fin = posiciones en el texto de esa página tal como lo da PDF.js (los trozos unidos con espacio
   o salto de línea; vpTexto). Para situarlo en la página se reparte el ancho de cada trozo entre sus letras (aproximado).
   3.2: cada página tiene sus capas (puede haber dos o muchas a la vista). */
VP.marcas=new Map();VP.modo="off";VP.color="amarillo";
async function vpCargaMarcas(){const id=VP.id;VP.marcas=new Map();if(!id)return;
  for(const m of await DB.marcasDe(id)){if(!VP.marcas.has(m.cap))VP.marcas.set(m.cap,[]);VP.marcas.get(m.cap).push(m)}
  VP.marcas.forEach(l=>l.sort((a,b)=>a.ini-b.ini))}
// 3.24: ha llegado algo de otro dispositivo (o de otra ventana) con el PDF abierto
async function vpRecargaMarcas(){if(!VP.id||!VP.doc)return;await vpCargaMarcas();for(const i of [...VP.els.keys()])try{vpPintaSubs(i)}catch(e){}}
const vpTodas=()=>[...VP.marcas.values()].flat();
// cajas de cada trozo de texto de la página, en px de la página dibujada
async function vpGeo(i){
  const r=await vpTexto(i),el=VP.els.get(i);if(!el)return null;
  if(!(parseFloat(el.style.width)>0))return null;
  const k=vpEscala(r.vp),m=r.vp.transform,pt=(x,y)=>[(m[0]*x+m[2]*y+m[4])*k,(m[1]*x+m[3]*y+m[5])*k];
  if(r.geoK===k)return r;
  r.geo=r.items.filter(([,it])=>it.str.length).map(([ini,it])=>{const tr=it.transform,h=Math.hypot(tr[2],tr[3])||Math.abs(tr[3])||10,w=it.width||0;
    const a=pt(tr[4],tr[5]+h*.9),b=pt(tr[4]+w,tr[5]-h*.22);
    return {ini,fin:ini+it.str.length,x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),y0:Math.min(a[1],b[1]),y1:Math.max(a[1],b[1])}});
  r.geoK=k;return r;
}
const vpXde=(g,k)=>g.x0+(g.x1-g.x0)*((k-g.ini)/Math.max(1,g.fin-g.ini));
// letra más cercana a un punto (px de la página)
function vpLetra(r,x,y){
  let mejor=null,dm=1e9;
  for(const g of r.geo){const dy=y<g.y0?g.y0-y:y>g.y1?y-g.y1:0,dx=x<g.x0?g.x0-x:x>g.x1?x-g.x1:0,d=dy*4+dx;
    if(d<dm){dm=d;mejor=g}}
  if(!mejor||dm>60)return -1;
  const f=(x-mejor.x0)/Math.max(1,mejor.x1-mejor.x0);return mejor.ini+Math.max(0,Math.min(mejor.fin-mejor.ini,Math.round(f*(mejor.fin-mejor.ini))));
}
// 3.23.3: al arrastrar, la letra del renglón en el que está el dedo, también en el blanco de la derecha (ver finRenglon, en fluido.js)
function vpLetraFin(r,x,y){
  if(r.finK!==r.geo){
    const rs=r.geo.map(g=>({g,r:{left:g.x0,right:g.x1,top:g.y0,bottom:g.y1}}));
    // hasta dónde llega un renglón corto: lo que ocupan los de al lado que empiezan a su altura o antes (sin saltar a otra columna)
    finRenglon(rs,a=>{const h=a.bottom-a.top;let m=a.right;
      for(const {r:q} of rs)if(q.left<a.right&&q.right>a.left&&Math.abs(q.top-a.top)<h*4)m=Math.max(m,q.right);return m});
    r.finR=rs;r.finK=r.geo}
  const c=cajaDe(r.finR,x,y);if(!c)return -1;const g=c.g;
  if(Math.max(g.y0-y,0,y-g.y1)>60)return -1;
  return g.ini+Math.max(0,Math.min(g.fin-g.ini,Math.round((x-g.x0)/Math.max(1,g.x1-g.x0)*(g.fin-g.ini))));
}
const vpLetraP=ch=>/[\p{L}\p{N}'’\-]/u.test(ch||"");
function vpAjusta(t,a,b){if(a>b)[a,b]=[b,a];
  while(a>0&&vpLetraP(t[a-1])&&vpLetraP(t[a]))a--;while(b<t.length&&vpLetraP(t[b-1])&&vpLetraP(t[b]))b++;
  if(a===b){while(a>0&&vpLetraP(t[a-1]))a--;while(b<t.length&&vpLetraP(t[b]))b++}
  while(a<b&&/\s/.test(t[a]))a++;while(b>a&&/[\s,;:]/.test(t[b-1]))b--;return [a,b]}
// 3.3: una palabra partida con guion al final de la línea («pala-» + «bra») se guarda entera
const vpSacar=t=>(a,b)=>t.slice(a,b).replace(/(\p{L})[-‐\u00ad][ \t]*\n\s*(?=\p{Ll})/gu,"$1").replace(/\u00ad/g,"").replace(/\s+/g," ").trim();
function vpCajas(r,a,b){const out=[];
  for(const g of r.geo){if(g.fin<=a||g.ini>=b)continue;const x0=vpXde(g,Math.max(a,g.ini)),x1=vpXde(g,Math.min(b,g.fin));if(x1-x0<.5)continue;out.push({x:x0,y:g.y0,w:x1-x0,h:g.y1-g.y0})}
  return out}
/* 3.27: con los colores invertidos, los subrayados se pintan para el fondo negro, como en los EPUB: relleno que deja leer la letra y un
   filo de más claro a más oscuro (Importante, Duda, Idea y Dato). Su capa lleva la misma inversión que la página, para que las dos se anulen */
const vpFilo=(id,bg=[0,0,0],fg=[255,255,255])=>{const c=colorInfo(id),S=PREF.lector.sub;
  return `background:${rellenoOsc(c.css,bg,fg,SUB_CONTR[2])};box-shadow:inset 0 -2.5px 0 ${filoOsc(S.cols[c.id]||FILO_OSC[c.id]||c.css,bg)}`};
async function vpPintaSubs(i,prev){
  if(VP.vista==="texto")return vtPinta(i,prev);
  const el=VP.els.get(i),cont=el&&el.querySelector(".vp-sub");if(!cont)return;
  if(!VP.doc||!el.querySelector("canvas")){cont.innerHTML="";return}
  let r;try{r=await vpGeo(i)}catch(e){return}if(!r||!VP.doc)return;
  const l=(VP.marcas.get(i)||[]).filter(m=>!VP.oculta||m.id!==VP.oculta),noche=vpPref().noche;let h="";
  const caja=(b,cls,st)=>`<i class="${cls}" style="left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${b.h.toFixed(1)}px;${st}"></i>`;
  for(const m of l){const c=colorInfo(m.color),fl=VP.flash===m.id?" flash":"";
    for(const b of vpCajas(r,m.ini,m.fin))h+=m.color==="linea"?caja(b,"lin"+fl,`border-bottom-color:${noche?filoOsc(PREF.lector.sub.cols.linea||FILO_OSC.linea,[0,0,0]):c.css}`):caja(b,"fon"+fl,noche?vpFilo(c.id):`background:${c.fondo}`)}
  if(VP.senal&&VP.senal.i===i)for(const b of vpCajas(r,VP.senal.ini,VP.senal.fin))h+=caja(b,"senal","");
  if(prev){const c=colorInfo(prev.color);for(const b of vpCajas(r,prev.ini,prev.fin))h+=prev.borrar?caja(b,"bor",""):prev.color==="linea"?caja(b,"lin",`border-bottom-color:${c.css}`):caja(b,"fon",`background:${c.fondo}`)}
  cont.innerHTML=h;
}
async function vpGuardaPagina(i,nueva,antes){
  const vieja=antes||VP.marcas.get(i)||[],mapa=new Map(vieja.map(m=>[m.id,JSON.stringify(m)]));
  const puts=nueva.filter(m=>mapa.get(m.id)!==JSON.stringify(m)),ids=new Set(nueva.map(m=>m.id)),dels=vieja.filter(m=>!ids.has(m.id)).map(m=>m.id);
  const papel=vieja.filter(m=>dels.includes(m.id)&&!nueva.some(n=>n.ini<m.fin&&n.fin>m.ini&&(!(m.nota||"").trim()||(n.nota||"").includes(m.nota.trim())))).map(m=>m.id);
  VP.marcas.set(i,nueva.map(m=>({...m})));
  await DB.cambiarMarcas(puts,dels,false,papel);
  if(typeof NMARC!=="undefined")NMARC.set(VP.id,[...VP.marcas.values()].reduce((t,l)=>t+l.length,0));
}
async function vpSubraya(i,a,b,borrar){
  const r=await vpTexto(i);[a,b]=vpAjusta(r.t,a,b);if(b<=a)return;
  const antes=(VP.marcas.get(i)||[]).map(m=>({...m}));
  const nueva=fusionar(antes.map(m=>({...m})),VP.id,i,a,b,borrar?null:VP.color,vpSacar(r.t));
  await vpGuardaPagina(i,nueva,antes);vpPintaSubs(i);
  const nuevo=borrar?null:(VP.marcas.get(i)||[]).find(m=>m.color===VP.color&&m.ini<=a&&m.fin>=b)||null;
  // 3.18: con Wikipedia, RAE e inglés en el aviso, como en los EPUB
  const cons=nuevo&&typeof consultasSub==="function"?consultasSub(nuevo.texto,VP.m&&VP.m.idioma,{abrir:()=>{const x=(VP.marcas.get(i)||[]).find(y=>y.id===nuevo.id);if(x)vpHojaMarca(x)},vocab:w=>{if(typeof vocAnadir==="function")vocAnadir(w,nuevo,{meta:VP.m,frase:vpFrase(i,nuevo.ini,nuevo.fin)})},consulta:k=>vpConsApunta(i,nuevo.id,k)}):null;
  toast(borrar?"Subrayado borrado":"Subrayado guardado",{label:"Deshacer",fn:()=>vpDeshace(i,antes,nueva)},cons?(()=>{const x=document.createElement("div");x.className="toast-ext";x.append(cons);return x})():undefined);
  vpColocaAviso(nuevo||(borrar?null:{cap:i,ini:a,fin:b}));
  return nuevo;
}
/* 3.27: el aviso del subrayado, como en los EPUB: se quita al tocar el texto o pasar página, sale arriba si abajo taparía lo recién
   subrayado, y «Deshacer» se puede «Rehacer» */
function vpColocaAviso(m){$("#toast").classList.add("sub-av");avisoAlto(m?vpRects(m):[])}
async function vpDeshace(i,antes,nueva){
  vpQuitaAsas();const ahora=(VP.marcas.get(i)||[]).map(m=>({...m}));await vpGuardaPagina(i,deshaceLista(ahora,antes,nueva),ahora);vpPintaSubs(i);
  const tras=(VP.marcas.get(i)||[]).map(m=>({...m}));
  toast("Subrayado deshecho",{label:"Rehacer",fn:async()=>{const x=VP.marcas.get(i)||[];await vpGuardaPagina(i,deshaceLista(x,ahora,tras),x);vpPintaSubs(i)}});vpColocaAviso(null);
}
// las cajas de un subrayado en la pantalla (en la página o en «Leer como texto»)
function vpRects(m){
  const el=VP.els.get(m.cap);if(!el||!el.isConnected)return [];
  if(VP.vista==="texto")return [...el.querySelectorAll(".vt-c [data-o]")].filter(x=>+x.dataset.o>=m.ini&&+x.dataset.o<m.fin).flatMap(x=>[...x.getClientRects()]);
  const R=vpGeoListo(m.cap);if(!R)return [];const c=el.getBoundingClientRect(),ox=parseFloat(el.style.getPropertyValue("--ox"))||0,oy=parseFloat(el.style.getPropertyValue("--oy"))||0;
  return vpCajas(R,m.ini,m.fin).map(b=>({left:b.x+c.left-ox,right:b.x+b.w+c.left-ox,top:b.y+c.top-oy,bottom:b.y+b.h+c.top-oy,width:b.w}));
}
// cambia el color de un subrayado (atajos 1 a 5)
async function vpColorDe(id,color){const m=vpTodas().find(x=>x.id===id);if(!m)return;PREF.lector.color=VP.color=color;guardaPref();
  await vpGuardaPagina(m.cap,(VP.marcas.get(m.cap)||[]).map(x=>x.id===id?{...x,color}:{...x}));await vpPintaSubs(m.cap);const n=vpTodas().find(x=>x.id===id);if(n)vpAsas(n);
  toast("Subrayado · "+colorInfo(color).nombre);vpColocaAviso(n)}
/* 3.7: el subrayado en curso, en su propia capa (los demás no se vuelven a pintar en cada movimiento del dedo) */
function vpPrev(g,prev){
  if(!g)return;
  if(VP.vista==="texto"){const sec=VP.els.get(g.i);if(!sec)return;
    if(!g.sp||!g.sp[0]||!g.sp[0].isConnected)g.sp=[...sec.querySelectorAll(".vt-c [data-o]")];
    if(prev){let fondo="";try{fondo=prev.borrar?"rgba(220,60,60,.35)":prev.color==="linea"?"transparent":(lectorOscuro()?colorInfo(prev.color).fondoN:colorInfo(prev.color).fondo)}catch(_){}
      sec.style.setProperty("--pc",fondo);sec.classList.toggle("pr-lin",prev.color==="linea"&&!prev.borrar);sec.classList.toggle("pr-bor",!!prev.borrar)}
    for(const sp of g.sp){const o=+sp.dataset.o,on=!!prev&&o>=prev.ini&&o<prev.fin;if(sp.classList.contains("vt-pr")!==on)sp.classList.toggle("vt-pr",on)}
    return}
  const el=VP.els.get(g.i);if(!el)return;
  let c=el.querySelector(".vp-prev");if(!c){c=document.createElement("div");c.className="vp-sub vp-prev";c.setAttribute("aria-hidden","true");el.appendChild(c)}
  if(!prev||!g.r||!g.r.geo){c.innerHTML="";return}
  const k=colorInfo(prev.color);let h="";
  for(const b of vpCajas(g.r,prev.ini,prev.fin)){const st=`left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${b.h.toFixed(1)}px;`;
    h+=prev.borrar?`<i class="bor" style="${st}"></i>`:prev.color==="linea"?`<i class="lin" style="${st}border-bottom-color:${k.css}"></i>`:`<i class="fon" style="${st}background:${k.fondo}"></i>`}
  c.innerHTML=h;
}
/* 3.7: tiradores en los dos extremos del subrayado recién hecho (en la pantalla; se quitan al mover la página o tocar fuera) */
function vpAsas(m){
  vpQuitaAsas();const s=$("#visor-pdf");if(!s||!m)return;
  let r0=null,r1=null;
  if(VP.vista==="texto"){const sec=VP.els.get(m.cap);if(!sec)return;const sp=[...sec.querySelectorAll(`[data-mid="${CSS.escape(m.id)}"]`)].filter(x=>!x.classList.contains("vt-s"));
    if(!sp.length)return;const a=[...sp[0].getClientRects()],b=[...sp[sp.length-1].getClientRects()];r0=a[0];r1=b[b.length-1]}
  else{const el=VP.els.get(m.cap),R=vpGeoListo(m.cap);if(!R||!el)return;const c=el.getBoundingClientRect(),ox=parseFloat(el.style.getPropertyValue("--ox"))||0,oy=parseFloat(el.style.getPropertyValue("--oy"))||0;
    const l=vpCajas(R,m.ini,m.fin);if(!l.length)return;const f=l[0],u=l[l.length-1];
    r0={left:f.x+c.left-ox,top:f.y+c.top-oy,height:f.h};r1={right:u.x+u.w+c.left-ox,top:u.y+c.top-oy,height:u.h}}
  if(!r0||!r1)return;
  const box=document.createElement("div");box.className="asas fijas";let col="#f5b400";try{col=colorInfo(m.color).css||col}catch(_){}box.style.setProperty("--c",col);
  const asa=(cual,x,y,h)=>{const b=document.createElement("button");b.type="button";b.className="asa asa-"+cual;b.tabIndex=-1;
    b.setAttribute("aria-label",cual==="ini"?"Mover el principio del subrayado":"Mover el final del subrayado");
    b.style.cssText=`left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--h:${h.toFixed(1)}px`;
    b.addEventListener("pointerdown",e=>{const mm=vpTodas().find(y=>y.id===m.id);if(mm&&VP.cogeAsa)VP.cogeAsa(e,cual,mm)});box.appendChild(b)};
  asa("ini",r0.left,r0.top,r0.height);asa("fin",r1.right,r1.top,r1.height);
  box._p=VP.pag;box._id=m.id;s.appendChild(box);VP.asas=box;clearTimeout(VP.asasT);VP.asasT=setTimeout(vpQuitaAsas,12000);
}
function vpQuitaAsas(){clearTimeout(VP.asasT);if(VP.asas){VP.asas.remove();VP.asas=null}}
// la geometría de una página si ya está calculada (vpGeo la guarda en VP.txt)
function vpGeoListo(i){const r=VP.txt.get(i);return r&&r.geo?r:null}
// 3.7: cambia el principio o el final de un subrayado (tiradores); se queda con su id, color, nota y lo demás
async function vpAjustaMarca(i,m,x,y){
  const r=await vpTexto(i);let [a,b]=vpAjusta(r.t,x,y);if(b<=a)return null;
  const antes=(VP.marcas.get(i)||[]).map(z=>({...z}));if(m.ini===a&&m.fin===b){vpPintaSubs(i);return m}
  const resto=antes.filter(z=>z.id!==m.id).map(z=>({...z}));
  const nueva=fusionar(resto,VP.id,i,a,b,m.color,vpSacar(r.t));
  const n=nueva.find(z=>z.color===m.color&&z.ini<=a&&z.fin>=b);
  if(n){const nota=[m.nota,n.nota].filter(Boolean).join("\n"),extra={...m,...heredado(m,n)};delete extra.ini;delete extra.fin;delete extra.texto;delete extra.textoRes;Object.assign(n,extra,{id:m.id,nota,mod:Date.now()})}
  await vpGuardaPagina(i,nueva,antes);vpPintaSubs(i);
  toast("Subrayado cambiado",{label:"Deshacer",fn:()=>vpDeshace(i,antes,nueva)});vpColocaAviso(n);
  return n||null;
}
// el subrayado bajo un punto
function vpMarcaEn(r,i,x,y){const l=VP.marcas.get(i)||[];
  for(const m of l)for(const b of vpCajas(r,m.ini,m.fin))if(x>=b.x-2&&x<=b.x+b.w+2&&y>=b.y-3&&y<=b.y+b.h+3)return m;return null}
// 3.2: la frase de la página donde sale una palabra (para el vocabulario)
function vpFrase(i,ini,fin){const r=VP.txt.get(i);if(!r)return null;const t=r.t;
  let x=0;for(let k=ini-1;k>=0;k--){if(/[.!?…]/.test(t[k])&&/\s/.test(t[k+1]||" ")){x=k+1;break}}
  let y=t.length;for(let k=fin;k<t.length;k++){if(/[.!?…]/.test(t[k])){let j=k+1;while(/[.!?…»”")]/.test(t[j]||""))j++;if(j>=t.length||/\s/.test(t[j])){y=j;break}}}
  while(x<ini&&/\s/.test(t[x]))x++;
  const f=t.slice(x,y).replace(/\s+/g," ").trim();return f?{frase:f.length>400?corto(f,400):f,fi:x,ff:y}:null}
// 3.21: la consulta de la web se guarda con el subrayado del PDF
async function vpConsApunta(i,mid,k){if(typeof consAnota!=="function"||!CONS_WEB.includes(k))return null;const l=(VP.marcas.get(i)||[]).map(x=>x.id===mid?consAnota(x,k):{...x});const r=l.find(x=>x.id===mid);if(!r)return null;await vpGuardaPagina(i,l);return r}
function vpHojaMarca(m,btn){
  const i=m.cap,meta=VP.m;
  const extra=()=>{const x=vpTodas().find(y=>y.id===m.id)||m,todas=vpTodas();
    const rels=(x.rel||[]).map(id=>{const y=todas.find(z=>z.id===id);if(y)return {id:y.id,texto:y.texto,pag:y.cap+1};const o=typeof REL!=="undefined"&&REL.m.get(id);return o?relRef(o):null}).filter(Boolean);   // 3.11: también de otros libros
    if(typeof relCarga==="function"){const f=(x.rel||[]).filter(id=>!todas.some(z=>z.id===id)&&!REL.m.has(id));if(f.length)relCarga(f).then(c=>{if(c){const e=document.querySelector("#sheet .nt-ed");if(e)e.innerHTML=extra()}})}
    const otras=todas.filter(y=>y.id!==x.id&&!(x.rel||[]).includes(y.id)).sort((a,b)=>a.cap-b.cap||a.ini-b.ini).slice(0,300).map(y=>({id:y.id,texto:y.texto,pag:y.cap+1}));
    return editorExtra(x,{sug:etqDe(todas),rels,otras,sinAcc:true})};
  // 3.19: la misma hoja ligera que en los EPUB; esencial, etiquetas y enlaces, plegados debajo
  const h=abrirHoja(`Subrayado · pág. ${i+1}`,`${hsCita(m.texto,m.color)}${hsColores(m.color,"data-vmc")}${hsNota("vp-nota",m.nota)}
    ${hsConsultas(hsDic(m.texto,meta&&meta.idioma)+traduceHTML(m.texto,meta&&meta.idioma,true)+wikiHTML(m.texto,{libro:meta.id,mid:m.id},{fila:true})+consHojaHTML(m,meta&&meta.idioma,!!hsDic(m.texto,meta&&meta.idioma)))}
    <details class="hs-mas-d"><summary>${icono("esencial")}<span>Esencial, etiquetas y enlaces</span></summary><div class="nt-ed" data-id="${esc(m.id)}">${extra()}</div></details>`,
    hsPie([{a:'data-vm="copiar"',i:"copiar",t:"Copiar cita"},{a:'data-vm="tarjeta"',i:"imagen",t:"Tarjeta"},{a:'data-vm="cuaderno"',i:"cuaderno",t:"Cuaderno",al:"Cuaderno: añadir a un cuaderno"}],'data-vm="borrar"'),async()=>{
      const t=(h.querySelector("#vp-nota")||{}).value;if(t!==undefined&&t!==(m.nota||"")){const l=(VP.marcas.get(i)||[]).map(x=>x.id===m.id?{...x,nota:t}:{...x});await vpGuardaPagina(i,l);vpPintaSubs(i)}},{ancla:btn,clase:"h-sub"});
  hsNotaViva(h);
  iconos(h);
  // etiquetas, fijar, enlazar y tarjeta (notas.js), con las marcas de este PDF
  const ctx={marca:id=>vpTodas().find(x=>x.id===id),
    cambia:async(ids,fn)=>{for(const id of ids){const x=vpTodas().find(y=>y.id===id);if(!x)continue;const l=(VP.marcas.get(x.cap)||[]).map(y=>y.id===id?fn({...y}):{...y});await vpGuardaPagina(x.cap,l);if(id===m.id)Object.assign(m,l.find(y=>y.id===id)||{})}},
    repinta:()=>{const e=h.querySelector(".nt-ed");if(e)e.innerHTML=extra()},
    ir:async x=>{cerrarHoja(true);if(x.libro&&x.libro!==VP.id){ngIr(x);return}await vpVeMarca(x)},meta:()=>VP.m};
  h.addEventListener("keydown",e=>{teclaExtra(e,ctx)});h.addEventListener("change",e=>{cambioExtra(e,ctx)});
  h.addEventListener("click",async e=>{
    if(await clicExtra(e,ctx))return;
    if(await traduceClic(e,h,m.texto,meta&&meta.idioma,h.querySelector("#vp-nota")))return;   // 3.6
    if(await wikiClic(e,h,m.texto,meta&&meta.idioma,h.querySelector("#vp-nota"),{libro:meta.id,mid:m.id}))return;   // 3.8
    const cq=e.target.closest("a[data-cq]");if(cq){vpConsApunta(i,m.id,cq.dataset.cq).then(r=>{const v=h.querySelector(".cq");if(r&&v){m.cons=r.cons;v.outerHTML=consHojaHTML(r,meta&&meta.idioma,!!hsDic(r.texto,meta&&meta.idioma));iconos(h)}});return}   // 3.21
    const dw=e.target.closest(".dic a[data-w]");if(dw&&typeof vocAnadir==="function"){vocAnadir(dw.dataset.w,m,{meta,frase:vpFrase(i,m.ini,m.fin)});return}
    const c=e.target.closest("[data-vmc]");
    if(c){const l=(VP.marcas.get(i)||[]).map(x=>x.id===m.id?{...x,color:c.dataset.vmc}:{...x});m.color=c.dataset.vmc;await vpGuardaPagina(i,l);vpPintaSubs(i);
      h.querySelectorAll("[data-vmc]").forEach(x=>x.setAttribute("aria-checked",String(x===c)));hsPintaCita(h,m.color);return}
    const b=e.target.closest("[data-vm]");if(!b)return;
    if(b.dataset.vm==="copiar"){const md=await DB.get("libros",VP.id);toast(await copiarTexto(citaMeta({...m,nota:h.querySelector("#vp-nota").value},md))?"Cita copiada":"No se ha podido copiar")}
    else if(b.dataset.vm==="tarjeta"){const x=vpTodas().find(y=>y.id===m.id)||m;abrirTarjeta(datosTarjeta(x,VP.m))}
    else if(b.dataset.vm==="cuaderno"){const x=vpTodas().find(y=>y.id===m.id)||m;if(typeof cdAnadirMarca==="function")cdAnadirMarca(x)}
    else if(b.dataset.vm==="borrar"){const antes=(VP.marcas.get(i)||[]).map(x=>({...x}));await vpGuardaPagina(i,antes.filter(x=>x.id!==m.id),antes);h.querySelector("#vp-nota").value=m.nota||"";cerrarHoja(true);vpPintaSubs(i);
      toast("Subrayado borrado",{label:"Deshacer",fn:async()=>{await vpGuardaPagina(i,antes,VP.marcas.get(i)||[]);vpPintaSubs(i)}})}
  });
}
/* barra de colores del modo Subrayar */
function vpBarraSub(){
  let b=$("#vp-colores");
  if(!b){b=document.createElement("div");b.id="vp-colores";b.setAttribute("role","radiogroup");b.setAttribute("aria-label","Qué hace el dedo");$("#vp-bot").before(b)}
  b.innerHTML=COLORES.map(k=>`<button class="col" role="radio" aria-checked="${VP.modo==="sub"&&VP.color===k.id}" data-vcol="${k.id}">${muestraCol(k)}${k.nombre}</button>`).join("")
    +`<button class="col" role="radio" aria-checked="${VP.modo==="borrar"}" data-vcol="borrar"><i class="goma" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15.5 4.5l4 4-9 9H6.5l-2-2a1.4 1.4 0 0 1 0-2z"/><path d="M10.5 8.5l5 5M10.5 17.5H20"/></svg></i>Borrar</button><button class="btn primario vp-listo" data-v="listo">Listo</button>`;
  iconos(b);b.hidden=VP.modo==="off";
}
function vpModo(m){
  VP.modo=m;const s=$("#visor-pdf");s.classList.toggle("marcando",m!=="off");
  const b=s.querySelector("[data-v=subrayar]");if(b)b.setAttribute("aria-pressed",String(m!=="off"));
  if(m!=="off")s.classList.add("chrome");
  vpBarraSub();if(VP.doc)vpRepinta();
}
function vpTouch(){const z=$("#vp-z");if(!z)return;const desplaza=z.scrollWidth>z.clientWidth+2||z.scrollHeight>z.clientHeight+2;
  // 3.3: el pellizco lo lleva la app (pdfmas.js): el navegador solo desplaza
  z.style.touchAction=VP.modo!=="off"?"none":VP.vista==="cont"||VP.vista==="texto"?"pan-x pan-y":desplaza?"pan-x pan-y":"none"}
// gestos para subrayar: en modo Subrayar, arrastrar; fuera, mantener el dedo y arrastrar
function vpEnlazaSub(s){
  const z=s.querySelector("#vp-z");let g=null,lp=0,auto=0;
  // 3.3: en «Leer como texto» la letra se busca en las palabras del texto (vtLetra); en las páginas, en su geometría
  const tx=()=>VP.vista==="texto";
  const pagDe=e=>tx()?vtPagDe(e):vpPagDe(e);
  // 3.7: con el dedo, la letra se coge un poco por encima del punto de contacto (fluido.js)
  const pto=e=>({clientX:e.clientX,clientY:dedoY(e),target:e.target,pointerType:e.pointerType});
  const letra=(e,pg,r,arr)=>{e=pto(e);if(tx())return vtLetra(e,pg.i,arr);const [x,y]=vpPunto(e,pg);return (arr?vpLetraFin:vpLetra)(r,x,y)};
  let raf=0,lpN=0;
  // el pellizco (pdfmas.js) cancela lo que hubiera empezado un dedo
  VP.cancelaGesto=()=>{clearTimeout(lp);lpN++;ESPERA.quita();if(raf){cancelAnimationFrame(raf);raf=0}if(auto){clearInterval(auto);auto=0}
    if(g){const x=g;g=null;VP.subrayando=false;vpPrev(x,null);if(x.asa)VP.oculta=null;vpPintaSubs(x.i)}};
  const empieza=async(e,pg,o)=>{if(VP.pinza)return;const r=tx()?await vpTexto(pg.i):await vpGeo(pg.i);if(!r||VP.pinza)return;const k=letra(e,pg,r);if(k<0){g=null;return}
    g={i:pg.i,el:pg.el,pg,r,a:k,b:k,id:e.pointerId,activo:true,borrar:o?!!o.borrar:VP.modo==="borrar",y:e.clientY,x0:e.clientX,y0:e.clientY,color:VP.color,tipo:e.pointerType,lapiz:!!(o&&o.lapiz)};VP.subrayando=true;try{z.setPointerCapture(e.pointerId)}catch(_){}
    if(VP.modo==="off")vibra();
    const [a,b]=vpAjusta(r.t,k,k);vpPrev(g,{ini:a,fin:b,color:g.color,borrar:g.borrar})};
  // 3.7: tiradores del subrayado recién hecho: al cogerlos, el gesto sigue desde el otro extremo
  VP.cogeAsa=async(e,cual,m)=>{
    e.stopPropagation();e.preventDefault();vpQuitaAsas();
    const pg={i:m.cap,el:VP.els.get(m.cap)};if(!pg.el)return;
    const r=tx()?await vpTexto(m.cap):await vpGeo(m.cap);if(!r)return;
    const fijo=cual==="ini"?Math.max(m.ini,m.fin-1):m.ini;
    VP.oculta=m.id;vpPintaSubs(m.cap);
    g={i:m.cap,el:pg.el,pg,r,a:fijo,b:cual==="ini"?m.ini:m.fin-1,id:e.pointerId,activo:true,borrar:false,y:e.clientY,x0:e.clientX,y0:e.clientY,color:m.color,asa:cual,marca:m,tipo:e.pointerType};
    VP.subrayando=true;VP.supr=true;try{z.setPointerCapture(e.pointerId)}catch(_){}
    vibra();const [a,b]=vpAjusta(r.t,g.a,g.b);vpPrev(g,{ini:a,fin:b,color:g.color})};
  z.addEventListener("scroll",()=>{if(VP.asas&&!VP.subrayando)vpQuitaAsas()},{passive:true});
  z.addEventListener("pointerdown",e=>{if(VP.asas&&!(e.target.closest&&e.target.closest(".asa")))vpQuitaAsas();
    if(e.isPrimary===false||VP.pinza){VP.cancelaGesto();return}VP.supr=false;const pg=VP.doc&&pagDe(e);if(!pg)return;   // 3.27: también al tocar fuera de la página: si no, tras subrayar el margen no respondía

    if(VP.modo!=="off"){e.preventDefault();VP.supr=true;empieza(e,pg);return}
    // 3.11.1: el Apple Pencil y la velocidad de Aa › Subrayado valen también en los PDF
    const S=PREF.lector.sub||{},largo=(SUB_VEL[S.vel]||SUB_VEL.normal).largo;
    if(e.pointerType==="pen"&&S.lapiz&&S.lapiz!=="dedo"){e.preventDefault();VP.supr=true;VP.color=PREF.lector.color||VP.color;empieza(e,pg,{lapiz:true,borrar:S.lapiz==="borrar"});return}
    const x0=e.clientX,y0=e.clientY;clearTimeout(lp);const n=++lpN;
    lp=setTimeout(()=>{ESPERA.quita();VP.supr=true;VP.color=PREF.lector.color||VP.color;empieza(e,pg)},largo);
    // 3.7: mientras se mantiene, la palabra se va coloreando
    (async()=>{let rects=null;const p=pto(e);
      if(tx()){const x=document.elementFromPoint(p.clientX,p.clientY),sp=x&&x.closest?x.closest("[data-o]"):null;if(sp&&!sp.classList.contains("vt-s"))rects=[...sp.getClientRects()]}
      else{const r=await vpGeo(pg.i).catch(()=>null);if(!r||n!==lpN)return;const [x,y]=vpPunto(p,pg),k=vpLetra(r,x,y);if(k<0)return;const [a,b]=vpAjusta(r.t,k,k);
        const c=pg.el.getBoundingClientRect(),ox=parseFloat(pg.el.style.getPropertyValue("--ox"))||0,oy=parseFloat(pg.el.style.getPropertyValue("--oy"))||0;
        rects=vpCajas(r,a,b).map(q=>({left:q.x+c.left-ox,top:q.y+c.top-oy,width:q.w,height:q.h}))}
      if(rects&&n===lpN&&!g)ESPERA.muestra(rects,PREF.lector.color||VP.color,largo)})();
    const cancela=ev=>{if(Math.hypot(ev.clientX-x0,ev.clientY-y0)>10){clearTimeout(lp);lpN++;ESPERA.quita();z.removeEventListener("pointermove",cancela)}};
    z.addEventListener("pointermove",cancela);z.addEventListener("pointerup",()=>{clearTimeout(lp);lpN++;ESPERA.quita();z.removeEventListener("pointermove",cancela)},{once:true})},true);
  const mueve=e=>{if(!g)return;const k=letra(e,g.pg,g.r,true);if(k<0)return;g.b=k;
    const [a,b]=vpAjusta(g.r.t,g.a,g.b);vpPrev(g,{ini:a,fin:b,color:g.color,borrar:g.borrar});};
  // 3.7: como mucho una vez por imagen
  z.addEventListener("pointermove",e=>{if(!g||e.pointerId!==g.id)return;e.preventDefault();g.y=e.clientY;g.ult=e;
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(g&&g.ult)mueve(g.ult)});
    // en la vista continua, cerca del borde de arriba o de abajo la página se mueve sola
    if((VP.vista==="cont"||tx())&&!auto){auto=setInterval(()=>{if(!g){clearInterval(auto);auto=0;return}const R=z.getBoundingClientRect(),m=60;
      const d=g.y<R.top+m?-8:g.y>R.bottom-m?8:0;if(d){z.scrollTop+=d;mueve(g.ult)}},30)}});
  const fin=async e=>{if(!g||e.pointerId!==g.id)return;
    if(raf){cancelAnimationFrame(raf);raf=0;if(e.type!=="pointercancel")mueve(e)}
    const x=g;g=null;VP.subrayando=false;if(auto){clearInterval(auto);auto=0}
    vpPrev(x,null);
    if(e.type==="pointercancel"){if(x.asa)VP.oculta=null;vpPintaSubs(x.i);return}
    if(x.asa){VP.oculta=null;
      if(Math.hypot(e.clientX-x.x0,e.clientY-x.y0)<9){vpPintaSubs(x.i);const m=vpTodas().find(y=>y.id===x.marca.id);if(m)vpHojaMarca(m);return}
      const n=await vpAjustaMarca(x.i,x.marca,x.a,x.b);if(n)vpAsas(n);return}
    if(x.lapiz&&Math.hypot(e.clientX-x.x0,e.clientY-x.y0)<4){VP.supr=false;vpPintaSubs(x.i);return}   // un toque con el Pencil: como el dedo
    if(x.a===x.b&&VP.modo!=="off"){   // un toque en modo Subrayar: si cae en un subrayado, se abre; si no, nada
      const m=tx()?vtMarcaDe(e):(()=>{const [px,py]=vpPunto(e,x.pg);return vpMarcaEn(x.r,x.i,px,py)})();vpPintaSubs(x.i);if(m)vpHojaMarca(m);return}
    const n=await vpSubraya(x.i,x.a,x.b,x.borrar);if(n&&!x.borrar)vpAsas(n)};
  z.addEventListener("pointerup",fin);z.addEventListener("pointercancel",fin);
  z.addEventListener("contextmenu",e=>{if(e.target.closest("#vp-hoja"))e.preventDefault()});
  z.addEventListener("touchmove",e=>{if(VP.subrayando&&e.cancelable)e.preventDefault()},{passive:false});
  s.addEventListener("click",e=>{const c=e.target.closest("[data-vcol]");if(!c)return;
    if(c.dataset.vcol==="borrar")vpModo("borrar");else{VP.color=c.dataset.vcol;PREF.lector.color=VP.color;guardaPref();vpModo("sub")}});
}

/* ===================== PDF ESCANEADOS (3.2) =====================
   Un PDF hecho de fotos de las páginas no tiene texto: no se puede subrayar ni buscar. Se avisa una vez y se explica qué hacer:
   pasarle el reconocimiento de texto (OCR) en el ordenador (herramientas/pdf_con_texto.py) y cambiar aquí el archivo por el
   nuevo, que se queda con la página, los marcadores, las colecciones, las notas del libro y los datos. */
const vpEsComic=()=>!!(VP.m&&VP.m.fmt==="cbz");
async function vpMiraEscaneado(tok){
  if(vpEsComic()){VP.escaneado=true;return}   // 3.4: un cómic no tiene texto (ni hace falta avisar)
  const n=Math.min(VP.n,6);let letras=0;
  for(let i=0;i<n;i++){let r;try{r=await vpTexto(i)}catch(e){continue}if(tok!==VP.tok)return;letras+=r.t.replace(/\s+/g,"").length}
  VP.escaneado=letras<30;
  if(!VP.escaneado){vpOfreceTexto();return}
  const vistos=store.get("bib.pdf-escaneo",{});if(vistos[VP.id])return;vistos[VP.id]=Date.now();store.set("bib.pdf-escaneo",vistos);
  toast("Este PDF es un escaneo: no se puede subrayar ni buscar.",{label:"Qué hacer",fn:()=>vpHojaEscaneado()});
}
function vpHojaEscaneado(btn){
  if(vpEsComic()){toast("Un cómic no tiene texto: no se puede subrayar ni buscar en él.");return}
  const h=abrirHoja("PDF escaneado",`<p>«${esc(VP.m?VP.m.titulo:"Este PDF")}» está hecho de fotos de las páginas: no tiene texto, así que no se puede subrayar ni buscar en él. Se puede leer normalmente.</p>
    <p><b>Para poder subrayarlo:</b></p>
    <ol class="vp-pasos"><li>En el ordenador, pásale el reconocimiento de texto (OCR). Lo hace la herramienta <b>pdf_con_texto</b> de Biblioteca con todos los PDF escaneados de tu carpeta Biblioteca (también puedes pedírselo a Claude). Las páginas se ven igual; solo se les añade el texto.</li>
    <li>Toca aquí <b>Elegir el PDF con texto</b> y elige el archivo nuevo. Sigues en la misma página, con tus marcadores, colecciones y notas del libro.</li></ol>`,
    `<button class="btn block primario" data-vx="elegir">Elegir el PDF con texto…</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Ahora no</button>`,null,{ancla:btn});
  h.querySelector("[data-vx=elegir]").addEventListener("click",()=>{const f=document.createElement("input");f.type="file";f.accept="application/pdf,.pdf";
    f.addEventListener("change",()=>{const a=f.files&&f.files[0];if(a){cerrarHoja(true);vpCambiaArchivo(VP.id,a)}});f.click()});
}
// cambia el archivo de un PDF por otro (la versión con texto): el libro nuevo se queda con lo del usuario y el viejo se quita
async function vpCambiaArchivo(viejoId,file){
  const buf=await file.arrayBuffer();
  if(!esPDF(buf)){toast("Ese archivo no es un PDF");return null}
  const nuevoId=await hashDe(buf);if(nuevoId===viejoId){toast("Es el mismo archivo que ya tienes");return null}
  const viejo=await DB.get("libros",viejoId);if(!viejo){toast("Ese libro ya no está en la biblioteca");return null}
  const id=await anadirPDF(file,buf,{silencio:true,fondo:true});if(!id)return null;
  const nuevo=await DB.get("libros",id);if(!nuevo)return null;
  Object.assign(nuevo,usuarioDe(viejo));
  // los datos que se cambiaron a mano (título, autor…) y la fecha de alta, también
  for(const k of ["titulo","autor","alta","anadido"])if(viejo[k])nuevo[k]=viejo[k];
  nuevo.marcadores=(viejo.marcadores||[]).filter(b=>+b.off<(nuevo.nPag||1));
  if(nuevo.pos&&+nuevo.pos.off>=(nuevo.nPag||1))nuevo.pos={cap:0,off:0};
  if(viejo.portada&&!nuevo.portada)nuevo.portada=viejo.portada;
  aplicaEd(nuevo);await DB.put("libros",nuevo);
  await quitarLibroYa(viejo);if(typeof TXTDB!=="undefined")TXTDB.del(viejoId);
  const e=store.get("bib.pdf-escaneo",{});delete e[viejoId];store.set("bib.pdf-escaneo",e);
  if(typeof avisaCambio==="function")avisaCambio();
  await renderBiblio();
  toast("Archivo cambiado: ya se puede subrayar y buscar");
  location.hash="#pdf/"+id;return id;
}
