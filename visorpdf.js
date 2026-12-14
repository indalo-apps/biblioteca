/* Biblioteca · libros en PDF (3.0). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Primera entrega: añadir PDF a la biblioteca (con su portada, título y autor), leerlos página a página, recordar dónde ibas
   (también en tus otros dispositivos), índice del PDF y miniaturas de las páginas, marcadores y buscar en el texto.
   Subrayar en PDF llega en una segunda entrega.
   Usa PDF.js de Mozilla (carpeta pdfjs/, licencia Apache 2.0), que solo se carga al abrir o añadir un PDF.
   En la ficha del libro: tipo "pdf", nPag (páginas) y pos = {cap:0, off: página empezando en 0}, para que la copia,
   la sincronización y «Seguir leyendo» los traten igual que a los EPUB. Se carga después de arranque.js. */
"use strict";
const PDFJS_DIR="pdfjs/";
let PDFJS_P=null;
function pdfjs(){
  if(!PDFJS_P)PDFJS_P=import("./"+PDFJS_DIR+"pdf.min.mjs").then(m=>{m.GlobalWorkerOptions.workerSrc=PDFJS_DIR+"pdf.worker.min.mjs";return m})
    .catch(e=>{PDFJS_P=null;throw new Error("No se ha podido cargar el lector de PDF. Comprueba la conexión y vuelve a probar.")});
  return PDFJS_P;
}
// ¿es un PDF? («%PDF» al principio, como mucho tras 1 KB de basura)
function esPDF(buf){const u=new Uint8Array(buf,0,Math.min(1024,buf.byteLength));
  for(let i=0;i+3<u.length;i++)if(u[i]===37&&u[i+1]===80&&u[i+2]===68&&u[i+3]===70)return true;return false}
const esLibroPDF=m=>!!m&&m.tipo==="pdf";
async function docPDF(buf){
  const P=await pdfjs();
  // copia: PDF.js se queda con los bytes (los pasa al worker)
  const t=P.getDocument({data:new Uint8Array(buf.slice(0)),cMapUrl:PDFJS_DIR+"cmaps/",cMapPacked:true,standardFontDataUrl:PDFJS_DIR+"standard_fonts/",
    wasmUrl:PDFJS_DIR+"wasm/",isEvalSupported:false,enableXfa:false});
  const d=await t.promise;d.__tarea=t;return d;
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
  const archivo=String(nombre||"").replace(/\.pdf$/i,"").replace(/[_]+/g," ").trim();
  // muchos PDF traen de título el nombre del programa o del archivo («Microsoft Word - x.docx»): entonces vale más el nombre del archivo
  if(!t||/^(untitled|sin título|microsoft word|documento\d*|\S+\.(docx?|pdf|indd|tex))/i.test(t))t=archivo||"PDF sin título";
  return {titulo:t.slice(0,300),autor:limpiaAutor(a.slice(0,300))};
}
// añadir un PDF (lo llama anadirLibro y anadirLibroFondo al ver que el archivo es un PDF)
async function anadirPDF(file,buf,o={}){
  const fondo=!!o.fondo;
  const h=fondo?null:abrirHoja("Preparando el PDF",`<p id="imp-t">Leyendo «${esc(file.name)}»…</p><div class="barra-p" style="height:8px"><i id="imp-b" style="width:10%"></i></div>`,null);
  try{
    const id=await hashDe(buf),ya=await DB.get("libros",id);
    if(ya&&!ya.sinArchivo){if(h)cerrarHoja(true);if(!o.silencio&&!fondo)toast("Ese libro ya estaba en la biblioteca");return id}
    const doc=await docPDF(buf);const b=$("#imp-b");if(b)b.style.width="50%";
    const meta=await metaPDF(doc,file.name),por=await portadaPDF(doc),nPag=doc.numPages;
    cierraDoc(doc);
    const rec={id,tipo:"pdf",titulo:meta.titulo,autor:meta.autor,idioma:"",...metaOrden({}),nPag,nCap:0,longs:[],total:0,toc:[],portada:por||undefined,pl:[],
      anadido:Date.now(),alta:Date.now(),ultimo:fondo?0:Date.now(),pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true},marcadores:[],colecciones:[]};
    quitaFuera(id);
    const q=store.get("bib.quitados",{}),prev=q[id];
    if(prev){Object.assign(rec,{pos:prev.pos||rec.pos,prog:prev.prog||0,marcadores:prev.marcadores||[],colecciones:prev.colecciones||[],paraLeer:!!prev.paraLeer,terminado:prev.terminado||0,estT:prev.estT||0,cua:normCua(prev.cua)||undefined});delete q[id];store.set("bib.quitados",q)}
    rec.archivo=file.name||"";rec.tam=buf.byteLength;
    if(ya)Object.assign(rec,usuarioDe(ya));aplicaEd(rec);
    await DB.put("archivos",new Blob([buf],{type:"application/pdf"}),id);
    await DB.put("libros",rec);
    if(h)cerrarHoja(true);
    if(!fondo){await renderBiblio();if(!o.silencio)toast(ya?"«"+rec.titulo+"» ya está en este dispositivo. Sigues donde lo dejaste.":"«"+rec.titulo+"» añadido")}
    return id;
  }catch(err){
    if(h)cerrarHoja(true);
    if(!fondo)abrirHoja("No se ha podido añadir",`<p>${esc(file.name)}: ${esc(/password/i.test(err&&err.name||"")?"el PDF tiene contraseña. Quítasela y vuelve a probar.":err&&err.message||"Error desconocido")}</p>`,null);
    return null;
  }
}

/* ===================== EL VISOR ===================== */
const VP={doc:null,m:null,id:"",pag:0,n:0,tok:0,vistas:new Map(),tarea:null,txt:new Map(),toc:null,busca:null,act:0,ultBusca:""};
const vpPref=()=>Object.assign({ajuste:"pagina",zoom:1,noche:false},store.get("bib.pdf-vista",{}));
function vpGuardaPref(p){store.set("bib.pdf-vista",p)}
function vpHTML(){
  if(document.getElementById("visor-pdf"))return;
  const s=document.createElement("section");s.id="visor-pdf";s.hidden=true;s.setAttribute("aria-label","Lector de PDF");
  s.innerHTML=`<div id="vp-z" tabindex="-1"><div id="vp-hoja"><div id="vp-marcas" aria-hidden="true"></div></div></div>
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
        <button class="btn icono" data-v="ver" aria-label="Tamaño y colores"><span data-i="aa"></span></button>
        <button class="btn icono" data-v="marcador" aria-label="Marcador en esta página" aria-pressed="false"><span data-i="marcador"></span></button>
      </div>
    </header>
    <footer id="vp-bot">
      <button class="btn icono" data-v="ant" aria-label="Página anterior"><span data-i="atras"></span></button>
      <div class="vp-prog"><input type="range" id="vp-r" min="1" max="1" step="1" value="1" aria-label="Página"><span id="vp-t" aria-hidden="true"></span></div>
      <button class="btn icono" data-v="sig" aria-label="Página siguiente"><span data-i="adelante"></span></button>
    </footer>
    <div id="vp-anuncio" class="sr" role="status" aria-live="polite"></div>`;
  document.body.appendChild(s);iconos(s);vpEnlaza(s);vpEnlazaSub(s);
}
async function abrirVisorPDF(id){
  vpHTML();
  const tok=++VP.tok,m=await DB.get("libros",id);
  if(!m){toast("Ese libro ya no está en la biblioteca");location.hash="";return false}
  if(m.sinArchivo){location.hash="";TRAS_RUTA=id;return false}
  const blob=await DB.get("archivos",id);if(!blob){toast("No está el archivo de este PDF");location.hash="";return false}
  $("#biblio").hidden=true;$("#resumen").hidden=true;
  const s=$("#visor-pdf");s.hidden=false;document.body.classList.add("en-lector","en-pdf");s.classList.add("chrome");
  $("#vp-titulo").textContent=m.titulo;$("#vp-t").textContent="Abriendo…";
  let doc;try{doc=await docPDF(await blob.arrayBuffer())}catch(e){if(tok===VP.tok){toast(e.message||"No se puede abrir este PDF");location.hash=""}return false}
  if(tok!==VP.tok){cierraDoc(doc);return false}
  Object.assign(VP,{doc,m,id,n:doc.numPages,txt:new Map(),toc:null,busca:null,vistas:new Map(),act:Date.now()});
  if(m.nPag!==doc.numPages){m.nPag=doc.numPages}
  const r=$("#vp-r");r.max=VP.n;
  vpAplicaNoche();
  let p0=Math.max(0,Math.min(VP.n-1,(m.pos&&+m.pos.off)||0));
  if(!m.abierto){m.abierto=true}
  VP.modo="off";s.classList.remove("marcando");vpBarraSub();
  await vpCargaMarcas();if(tok!==VP.tok)return false;
  // 3.1: desde Notas, Inicio o la papelera se llega con SALTO: a su página, con el subrayado señalado
  let sal=null;if(typeof SALTO!=="undefined"&&SALTO&&SALTO.libro===id){sal=SALTO;SALTO=null;p0=Math.max(0,Math.min(VP.n-1,+sal.cap||0))}
  if(sal){const mk=(VP.marcas.get(p0)||[]).find(x=>x.ini===sal.ini);if(mk){VP.flash=mk.id;setTimeout(()=>{if(VP.flash===mk.id){VP.flash=null;vpPintaSubs(VP.pag)}},2500)}}
  await vpIr(p0,{sinGuardar:!m.ultimo&&!sal});
  setTimeout(()=>{if(VP.tok===tok&&VP.modo==="off"&&$("#sheet").hidden)s.classList.remove("chrome")},1800);
  $("#vp-z").focus({preventScroll:true});
  vpCargaToc();
  return true;
}
function cerrarVisorPDF(){
  const s=document.getElementById("visor-pdf");if(!s||s.hidden)return;
  vpGuardaPos(true);VP.tok++;
  if(VP.tarea)try{VP.tarea.cancel()}catch(e){}
  cierraDoc(VP.doc);
  Object.assign(VP,{doc:null,m:null,id:"",vistas:new Map(),txt:new Map(),toc:null,busca:null,marcas:new Map(),modo:"off"});const vs=$("#vp-sub");if(vs)vs.innerHTML="";
  $("#vp-hoja").querySelectorAll("canvas").forEach(c=>{c.width=0;c.height=0;c.remove()});$("#vp-marcas").innerHTML="";
  s.hidden=true;s.classList.remove("chrome");document.body.classList.remove("en-lector","en-pdf");
}
/* --- dibujar --- */
function vpEscala(page){
  const z=$("#vp-z"),pr=vpPref(),v=page.getViewport({scale:1});
  const cs=getComputedStyle(z),pw=parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight),ph=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom);
  const W=Math.max(100,z.clientWidth-pw),H=Math.max(100,z.clientHeight-ph);
  const base=pr.ajuste==="ancho"?W/v.width:Math.min(W/v.width,H/v.height);
  return base*(pr.zoom||1);
}
async function vpPinta(i){
  const tok=VP.tok,doc=VP.doc;if(!doc)return;
  const page=await doc.getPage(i+1);if(tok!==VP.tok)return;
  const s=vpEscala(page),dpr=Math.min(window.devicePixelRatio||1,3);
  let v=page.getViewport({scale:s*dpr});
  const max=4096;if(v.width>max||v.height>max){const k=Math.min(max/v.width,max/v.height);v=page.getViewport({scale:s*dpr*k})}
  const css=page.getViewport({scale:s});
  const c=document.createElement("canvas");c.width=Math.floor(v.width);c.height=Math.floor(v.height);
  c.style.width=Math.floor(css.width)+"px";c.style.height=Math.floor(css.height)+"px";c.className="vp-c";
  c.setAttribute("role","img");c.setAttribute("aria-label",`Página ${i+1} de ${VP.n}`);
  const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
  if(VP.tarea&&VP.tarea.pag===i)try{VP.tarea.cancel()}catch(e){}
  const t=page.render({canvasContext:x,canvas:c,viewport:v});t.pag=i;VP.tarea=t;
  try{await t.promise}catch(e){if(e&&e.name==="RenderingCancelledException")return null;throw e}
  if(VP.tarea===t)VP.tarea=null;
  return {c,css,page};
}
async function vpMuestra(i){
  const tok=VP.tok;let r=VP.vistas.get(i);
  if(!r){r=await vpPinta(i);if(!r||tok!==VP.tok||VP.pag!==i)return;VP.vistas.set(i,r)}
  const hoja=$("#vp-hoja");hoja.querySelectorAll("canvas").forEach(c=>c.remove());hoja.prepend(r.c);
  hoja.style.width=r.c.style.width;hoja.style.height=r.c.style.height;
  vpPintaResaltes(i);vpPintaSubs(i);vpTouch();
  // guarda como mucho la anterior y la siguiente; prepara la siguiente
  for(const k of [...VP.vistas.keys()])if(Math.abs(k-i)>1){const c=VP.vistas.get(k).c;c.width=0;c.height=0;VP.vistas.delete(k)}
  const sig=i+1<VP.n?i+1:-1;
  if(sig>=0&&!VP.vistas.has(sig))setTimeout(async()=>{if(tok!==VP.tok||VP.pag!==i||VP.vistas.has(sig))return;try{const s2=await vpPinta(sig);if(s2&&tok===VP.tok)VP.vistas.set(sig,s2)}catch(e){}},250);
}
function vpRepinta(){for(const r of VP.vistas.values()){r.c.width=0;r.c.height=0}VP.vistas.clear();if(VP.doc)vpMuestra(VP.pag)}
async function vpIr(i,o={}){
  if(!VP.doc)return;i=Math.max(0,Math.min(VP.n-1,i|0));
  const antes=VP.pag;VP.pag=i;VP.act=Date.now();
  if(!o.mantenerScroll){const z=$("#vp-z");z.scrollTop=0;z.scrollLeft=0}
  if(o.salto&&antes!==i)VP.volver=antes;
  vpEstado();
  try{await vpMuestra(i)}catch(e){toast("No se ha podido dibujar esta página")}
  if(!o.sinGuardar)vpGuardaPos();
}
function vpSeccion(i){if(!VP.toc)return "";let s="";for(const t of VP.toc)if(t.pag>=0&&t.pag<=i&&t.nivel===0)s=t.label;return s}
function vpEstado(){
  const i=VP.pag,n=VP.n,pct=Math.round(100*(i+1)/Math.max(1,n)),sec=vpSeccion(i);
  const r=$("#vp-r");r.value=i+1;r.setAttribute("aria-valuetext",`Página ${i+1} de ${n}${sec?", "+sec:""}`);
  $("#vp-t").textContent=`${i+1} de ${n}${innerWidth>=520&&sec?" · "+corto(sec,40):""}`;
  const mb=$("#visor-pdf [data-v=marcador]"),ya=(VP.m&&VP.m.marcadores||[]).some(x=>+x.off===i);
  mb.setAttribute("aria-pressed",String(ya));mb.setAttribute("aria-label",ya?"Quitar el marcador de esta página":"Marcador en esta página");
  $("#vp-anuncio").textContent=`Página ${i+1} de ${n}`;
  $("#visor-pdf [data-v=ant]").disabled=i<=0;$("#visor-pdf [data-v=sig]").disabled=i>=n-1;
}
let vpGT=0;
function vpGuardaPos(ya){clearTimeout(vpGT);const id=VP.id,i=VP.pag,n=VP.n;if(!id||!n)return;
  const f=async()=>{const x=await DB.get("libros",id);if(!x)return;
    x.pos={cap:0,off:i};x.prog=i>=n-1?100:Math.min(99,Math.round(100*(i+1)/n));x.ultimo=Date.now();x.abierto=true;x.nPag=n;
    if(typeof DISP_ID!=="undefined"){x.posD=DISP_ID;x.posN=DISP}
    const fin=i>=n-1&&n>1&&!x.terminado;if(fin){x.terminado=Date.now();x.paraLeer=false;x.estT=x.terminado}
    await DB.put("libros",x);if(VP.m&&VP.id===id)Object.assign(VP.m,{pos:x.pos,prog:x.prog,terminado:x.terminado,paraLeer:x.paraLeer});
    if(fin)setTimeout(()=>ofreceCierre(id,"Has terminado el libro. Ahora está en «Terminados»."),600)};
  if(ya)f().catch(()=>{});else vpGT=setTimeout(()=>f().catch(()=>{}),600)}
// minutos de lectura, como en los EPUB
setInterval(()=>{const s=document.getElementById("visor-pdf");if(!s||s.hidden||!VP.id||document.visibilityState!=="visible"||Date.now()-VP.act>180000)return;
  const l=LECT.dias(),k=hoyK();l[k]=(l[k]||0)+15;store.set("bib.lectura",l);
  DB.get("libros",VP.id).then(x=>{if(!x)return;x.tiempo=(x.tiempo||0)+15;return DB.putCallado(x)}).catch(()=>{})},15000);
function vpAplicaNoche(){const s=$("#visor-pdf");s.classList.toggle("noche",!!vpPref().noche)}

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
  const h=abrirHoja("Subrayados y marcadores",`<div class="seg" role="tablist" aria-label="Ver"><button role="tab" data-vmp="sub" aria-selected="${pest==="sub"}">Subrayados <small>${n}</small></button><button role="tab" data-vmp="mar" aria-selected="${pest==="mar"}">Marcadores <small>${nm}</small></button></div>
    <div id="vp-mc">${pest==="sub"?subH():marH()}</div>`,null,null,{ancla:btn});
  h.addEventListener("click",async e=>{
    const t=e.target.closest("[data-vmp]");if(t){h.querySelectorAll("[data-vmp]").forEach(x=>x.setAttribute("aria-selected",String(x===t)));h.querySelector("#vp-mc").innerHTML=t.dataset.vmp==="sub"?subH():marH();return}
    const si=e.target.closest("[data-vsi]");if(si){const m=todas().find(x=>x.id===si.dataset.vsi);if(!m)return;cerrarHoja(true);VP.flash=m.id;await vpIr(m.cap,{salto:true});setTimeout(()=>{if(VP.flash===m.id){VP.flash=null;vpPintaSubs(VP.pag)}},2500);return}
    const q=e.target.closest("[data-vq]");
    if(q){const x=await DB.get("libros",VP.id);if(!x)return;const mk=(x.marcadores||[]).find(b=>b.id===q.dataset.vq);x.marcadores=(x.marcadores||[]).filter(b=>b.id!==q.dataset.vq);
      if(mk){const bl=store.get("bib.borradas",{});bl[mk.id]=Date.now();store.set("bib.borradas",bl)}
      await DB.put("libros",x);VP.m.marcadores=x.marcadores;vpEstado();q.closest("li").remove();toast("Marcador quitado");return}
    const b=e.target.closest("[data-vir]");if(b){cerrarHoja(true);vpIr(+b.dataset.vir,{salto:true})}});
}
/* --- buscar --- */
async function vpTexto(i){
  if(VP.txt.has(i))return VP.txt.get(i);
  const pg=await VP.doc.getPage(i+1),tc=await pg.getTextContent();
  const items=tc.items.filter(it=>typeof it.str==="string");let t="",pos=[];
  for(const it of items){pos.push([t.length,it]);t+=it.str+(it.hasEOL?"\n":" ")}
  const r={t,p:plano(t).replace(/\s+/g," "),items:pos,vp:pg.getViewport({scale:1})};
  // plano() conserva el largo; con los espacios juntos no: se guarda el texto «plano» con los espacios tal cual para situar
  r.p2=plano(t);VP.txt.set(i,r);return r;
}
function vpHojaBuscar(btn){
  const h=abrirHoja("Buscar en el PDF",`<div class="busca-f"><input type="search" id="vp-q" value="${esc(VP.ultBusca)}" placeholder="Palabra o frase" aria-label="Buscar en el PDF" autocomplete="off" enterkeyhint="search"><button class="btn" data-vb="ir">Buscar</button></div>
    <p class="hint" id="vp-be" role="status"></p><ul class="lista-m" id="vp-br"></ul>`,null,()=>{VP.parar=true},{ancla:btn});
  const q=h.querySelector("#vp-q"),est=h.querySelector("#vp-be"),ul=h.querySelector("#vp-br");
  const busca=async()=>{
    const v=plano(q.value.trim()).replace(/\s+/g," ");VP.ultBusca=q.value.trim();if(v.length<2){est.textContent="Escribe al menos dos letras.";return}
    VP.parar=false;const tok=VP.tok,res=[];ul.innerHTML="";
    for(let i=0;i<VP.n&&!VP.parar&&tok===VP.tok&&h.isConnected;i++){
      if(i%10===0)est.textContent=`Buscando… página ${i+1} de ${VP.n}${res.length?` · ${res.length} encontrado${res.length===1?"":"s"}`:""}`;
      let r;try{r=await vpTexto(i)}catch(e){continue}
      let k=r.p.indexOf(v);while(k>=0&&res.length<300){res.push({i,k});k=r.p.indexOf(v,k+v.length)}
      if(res.length>=300)break;
    }
    if(!h.isConnected||tok!==VP.tok)return;
    VP.busca=res.length?v:null;
    est.textContent=res.length?`${res.length>=300?"Más de 300":res.length} resultado${res.length===1?"":"s"}. Toca uno para ir a su página.`:`No aparece «${q.value.trim()}». Si el PDF es un escaneo sin texto, no se puede buscar en él.`;
    ul.innerHTML=res.map(x=>{const r=VP.txt.get(x.i),a=Math.max(0,x.k-50),b=Math.min(r.p.length,x.k+v.length+60),t=r.t.replace(/\s+/g," ");
      return `<li><button class="fila-m" data-vir="${x.i}"><span>${a>0?"…":""}${esc(t.slice(a,x.k))}<mark>${esc(t.slice(x.k,x.k+v.length))}</mark>${esc(t.slice(x.k+v.length,b))}${b<t.length?"…":""}</span><small>Pág. ${x.i+1}</small></button></li>`}).join("");
    vpPintaResaltes(VP.pag);
  };
  h.querySelector("[data-vb=ir]").addEventListener("click",busca);
  q.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();busca()}});
  h.addEventListener("click",e=>{const b=e.target.closest("[data-vir]");if(b){cerrarHoja(true);vpIr(+b.dataset.vir,{salto:true})}});
  setTimeout(()=>q.focus(),60);if(VP.ultBusca)busca();
}
// lo buscado, resaltado en la página (cajas de los trozos de texto que lo contienen)
async function vpPintaResaltes(i){
  const cont=$("#vp-marcas");if(!cont)return;cont.innerHTML="";if(!VP.busca||!VP.doc)return;
  let r;try{r=await vpTexto(i)}catch(e){return}if(VP.pag!==i)return;
  const v=VP.busca,c=$("#vp-hoja canvas");if(!c)return;
  const W=parseFloat(c.style.width),k=W/r.vp.width;
  const cajas=[];
  // los trozos de texto (items) que tocan alguna aparición: se compara en el texto plano con los espacios originales
  const plano1=r.p2.replace(/\s/g," ");
  const busc=v;const reS=new RegExp(busc.split(" ").map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+"),"g");let mt;
  while((mt=reS.exec(plano1))&&cajas.length<60){const a=mt.index,b=a+mt[0].length;
    for(const [ini,it] of r.items){const fin=ini+it.str.length;if(fin<=a||ini>=b||!it.str.trim())continue;
      const tr=it.transform,x=tr[4],yb=tr[5],h=Math.hypot(tr[2],tr[3])||Math.abs(tr[3])||10,w=it.width||0;
      const m=r.vp.transform,pt=(px,py)=>[m[0]*px+m[2]*py+m[4],m[1]*px+m[3]*py+m[5]],q1=pt(x,yb),q2=pt(x+w,yb+h),p=[q1[0],q1[1],q2[0],q2[1]];
      const L=Math.min(p[0],p[2])*k,T=Math.min(p[1],p[3])*k;cajas.push(`<i style="left:${L.toFixed(1)}px;top:${T.toFixed(1)}px;width:${(Math.abs(p[2]-p[0])*k).toFixed(1)}px;height:${(Math.abs(p[3]-p[1])*k+2).toFixed(1)}px"></i>`)}}
  cont.innerHTML=cajas.join("");
}
/* --- tamaño y colores --- */
function vpHojaVer(btn){
  const pr=vpPref();
  const h=abrirHoja("Tamaño y colores",`<div class="hint" id="vp-aj">Ajustar la página</div>
    <div class="seg" role="group" aria-labelledby="vp-aj"><button data-vaj="pagina" aria-pressed="${pr.ajuste!=="ancho"}">Página entera</button><button data-vaj="ancho" aria-pressed="${pr.ajuste==="ancho"}">Al ancho</button></div>
    <div class="hint" id="vp-zz" style="margin-top:.8rem">Tamaño</div>
    <div class="fila vp-zoom" role="group" aria-labelledby="vp-zz"><button class="btn" data-vz="-1" aria-label="Más pequeño">−</button><span id="vp-zp" aria-live="polite">${Math.round(pr.zoom*100)} %</span><button class="btn" data-vz="1" aria-label="Más grande">+</button><button class="btn" data-vz="0">100 %</button></div>
    <label class="vp-ck"><input type="checkbox" id="vp-noche"${pr.noche?" checked":""}> <span>Colores invertidos (para leer de noche)</span></label>
    <p class="hint">Con «Al ancho» o con más tamaño, la página se mueve con el dedo.</p>`,null,null,{ancla:btn});
  h.addEventListener("click",e=>{const p=vpPref();
    const a=e.target.closest("[data-vaj]");if(a){p.ajuste=a.dataset.vaj;vpGuardaPref(p);h.querySelectorAll("[data-vaj]").forEach(x=>x.setAttribute("aria-pressed",String(x===a)));vpRepinta();return}
    const z=e.target.closest("[data-vz]");if(z){const d=+z.dataset.vz;p.zoom=d===0?1:Math.max(.5,Math.min(4,Math.round((p.zoom*(d>0?1.25:.8))*100)/100));vpGuardaPref(p);h.querySelector("#vp-zp").textContent=Math.round(p.zoom*100)+" %";vpRepinta()}});
  h.querySelector("#vp-noche").addEventListener("change",e=>{const p=vpPref();p.noche=e.target.checked;vpGuardaPref(p);vpAplicaNoche()});
}
/* --- gestos y teclas --- */
function vpEnlaza(s){
  s.addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(!b)return;const a=b.dataset.v;VP.act=Date.now();
    if(a==="salir"){location.hash=""}
    else if(a==="ant")vpIr(VP.pag-1);else if(a==="sig")vpIr(VP.pag+1);
    else if(a==="indice")vpHojaIndice(b);else if(a==="marcadores")vpHojaMarcadores(b);
    else if(a==="buscar")vpHojaBuscar(b);else if(a==="ver")vpHojaVer(b);else if(a==="marcador")vpMarcador();
    else if(a==="subrayar")vpModo(VP.modo==="off"?"sub":"off");else if(a==="listo")vpModo("off");
  });
  const r=s.querySelector("#vp-r");
  r.addEventListener("input",()=>{$("#vp-t").textContent=`${r.value} de ${VP.n}`});
  r.addEventListener("change",()=>vpIr(+r.value-1,{salto:true}));
  const z=s.querySelector("#vp-z");let t0=null;
  z.addEventListener("pointerdown",e=>{t0={x:e.clientX,y:e.clientY,t:Date.now(),sl:z.scrollLeft,st:z.scrollTop}});
  z.addEventListener("pointerup",e=>{if(!t0)return;if(VP.supr||VP.modo!=="off"){t0=null;return}const dx=e.clientX-t0.x,dy=e.clientY-t0.y,dt=Date.now()-t0.t;const mov=z.scrollLeft!==t0.sl||z.scrollTop!==t0.st;t0=null;VP.act=Date.now();
    const desplaza=z.scrollWidth>z.clientWidth+2;
    if(!mov&&!desplaza&&Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5&&dt<800){vpIr(VP.pag+(dx<0?1:-1));return}
    if(mov||Math.abs(dx)>10||Math.abs(dy)>10)return;
    // un toque sobre un subrayado abre su nota
    const cv=$("#vp-hoja canvas"),rt=VP.txt.get(VP.pag);
    if(cv&&rt&&rt.geo&&e.target.closest("#vp-hoja")){const cr=cv.getBoundingClientRect(),mk=vpMarcaEn(rt,VP.pag,e.clientX-cr.left,e.clientY-cr.top);if(mk){vpHojaMarca(mk);return}}
    const w=z.clientWidth,x=e.clientX-z.getBoundingClientRect().left;
    if(x<w*.28)vpIr(VP.pag-1);else if(x>w*.72)vpIr(VP.pag+1);else s.classList.toggle("chrome")});
  z.addEventListener("pointercancel",()=>{t0=null});
  addEventListener("keydown",e=>{if(e.key==="Escape"&&!s.hidden&&$("#sheet").hidden&&VP.modo!=="off"){e.preventDefault();vpModo("off");return}if(s.hidden||!$("#sheet").hidden||/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||""))return;VP.act=Date.now();
    const k=e.key;
    if(k==="ArrowRight"||k==="PageDown"||(k===" "&&!e.shiftKey)){if(z.scrollHeight>z.clientHeight+2&&(k===" "||k==="PageDown")&&z.scrollTop+z.clientHeight<z.scrollHeight-2)return;e.preventDefault();vpIr(VP.pag+1)}
    else if(k==="ArrowLeft"||k==="PageUp"||(k===" "&&e.shiftKey)){e.preventDefault();vpIr(VP.pag-1)}
    else if(k==="Home"){e.preventDefault();vpIr(0,{salto:true})}else if(k==="End"){e.preventDefault();vpIr(VP.n-1,{salto:true})}
    else if(k==="Escape"){location.hash=""}});
  let rz=0;addEventListener("resize",()=>{if(s.hidden)return;clearTimeout(rz);rz=setTimeout(vpRepinta,200)});
}

// Si hay algún PDF en la biblioteca, se deja PDF.js guardado para poder abrirlos sin conexión
setTimeout(()=>{try{if(navigator.onLine!==false&&LIBROS.some(esLibroPDF))[PDFJS_DIR+"pdf.min.mjs",PDFJS_DIR+"pdf.worker.min.mjs"].forEach(u=>fetch(u).catch(()=>{}))}catch(e){}},9000);

/* ===================== SUBRAYAR EN PDF (3.1) =====================
   Cada subrayado es una «marca» como las de los EPUB (misma base de datos, Notas, resumen, papelera, copia y sincronización):
   cap = página (desde 0), ini/fin = posiciones en el texto de esa página tal como lo da PDF.js (los trozos unidos con espacio
   o salto de línea; vpTexto). Para situarlo en la página se reparte el ancho de cada trozo entre sus letras (aproximado). */
VP.marcas=new Map();VP.modo="off";VP.color="amarillo";
async function vpCargaMarcas(){const id=VP.id;VP.marcas=new Map();if(!id)return;
  for(const m of await DB.marcasDe(id)){if(!VP.marcas.has(m.cap))VP.marcas.set(m.cap,[]);VP.marcas.get(m.cap).push(m)}
  VP.marcas.forEach(l=>l.sort((a,b)=>a.ini-b.ini))}
// cajas de cada trozo de texto de la página, en px de la página dibujada
async function vpGeo(i){
  const r=await vpTexto(i),c=$("#vp-hoja canvas");if(!c)return null;
  const W=parseFloat(c.style.width),k=W/r.vp.width,m=r.vp.transform,pt=(x,y)=>[(m[0]*x+m[2]*y+m[4])*k,(m[1]*x+m[3]*y+m[5])*k];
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
const vpLetraP=ch=>/[\p{L}\p{N}'’\-]/u.test(ch||"");
function vpAjusta(t,a,b){if(a>b)[a,b]=[b,a];
  while(a>0&&vpLetraP(t[a-1])&&vpLetraP(t[a]))a--;while(b<t.length&&vpLetraP(t[b-1])&&vpLetraP(t[b]))b++;
  if(a===b){while(a>0&&vpLetraP(t[a-1]))a--;while(b<t.length&&vpLetraP(t[b]))b++}
  while(a<b&&/\s/.test(t[a]))a++;while(b>a&&/[\s,;:]/.test(t[b-1]))b--;return [a,b]}
const vpSacar=t=>(a,b)=>t.slice(a,b).replace(/\s+/g," ").trim();
function vpCajas(r,a,b){const out=[];
  for(const g of r.geo){if(g.fin<=a||g.ini>=b)continue;const x0=vpXde(g,Math.max(a,g.ini)),x1=vpXde(g,Math.min(b,g.fin));if(x1-x0<.5)continue;out.push({x:x0,y:g.y0,w:x1-x0,h:g.y1-g.y0})}
  return out}
async function vpPintaSubs(i,prev){
  let cont=$("#vp-sub");if(!cont){cont=document.createElement("div");cont.id="vp-sub";cont.setAttribute("aria-hidden","true");$("#vp-hoja").appendChild(cont)}
  if(VP.pag!==i||!VP.doc){cont.innerHTML="";return}
  let r;try{r=await vpGeo(i)}catch(e){return}if(!r||VP.pag!==i)return;
  const l=(VP.marcas.get(i)||[]).slice();let h="";
  const caja=(b,cls,st)=>`<i class="${cls}" style="left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${b.h.toFixed(1)}px;${st}"></i>`;
  for(const m of l){const c=colorInfo(m.color),fl=VP.flash===m.id?" flash":"";
    for(const b of vpCajas(r,m.ini,m.fin))h+=m.color==="linea"?caja(b,"lin"+fl,`border-bottom-color:${c.css}`):caja(b,"fon"+fl,`background:${c.fondo}`)}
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
  toast(borrar?"Subrayado borrado":"Subrayado guardado",{label:"Deshacer",fn:async()=>{const ahora=VP.marcas.get(i)||[];await vpGuardaPagina(i,antes,ahora);vpPintaSubs(i)}});
}
// el subrayado bajo un punto
function vpMarcaEn(r,i,x,y){const l=VP.marcas.get(i)||[];
  for(const m of l)for(const b of vpCajas(r,m.ini,m.fin))if(x>=b.x-2&&x<=b.x+b.w+2&&y>=b.y-3&&y<=b.y+b.h+3)return m;return null}
function vpHojaMarca(m,btn){
  const i=m.cap;
  const h=abrirHoja("Subrayado",`<blockquote class="vp-cita"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${colorInfo(m.color).css}">${esc(corto(m.texto,600))}</span><small>Pág. ${i+1}</small></blockquote>
    <div class="colores mini" role="radiogroup" aria-label="Color del subrayado">${COLORES.map(k=>`<button class="col" role="radio" aria-checked="${k.id===m.color}" data-vmc="${k.id}">${muestraCol(k)}${k.nombre}</button>`).join("")}</div>
    <label class="lab" for="vp-nota">Nota</label><textarea id="vp-nota" rows="3" placeholder="Escribe aquí lo que quieras recordar…">${esc(m.nota||"")}</textarea>
    <div class="fila"><button class="btn" data-vm="copiar"><span data-i="copiar"></span>Copiar la cita</button><button class="btn peligro" data-vm="borrar">Borrar</button></div>`,null,async()=>{
      const t=(h.querySelector("#vp-nota")||{}).value;if(t!==undefined&&t!==(m.nota||"")){const l=(VP.marcas.get(i)||[]).map(x=>x.id===m.id?{...x,nota:t}:{...x});await vpGuardaPagina(i,l);vpPintaSubs(i)}},{ancla:btn});
  h.addEventListener("click",async e=>{
    const c=e.target.closest("[data-vmc]");
    if(c){const l=(VP.marcas.get(i)||[]).map(x=>x.id===m.id?{...x,color:c.dataset.vmc}:{...x});m.color=c.dataset.vmc;await vpGuardaPagina(i,l);vpPintaSubs(i);
      h.querySelectorAll("[data-vmc]").forEach(x=>x.setAttribute("aria-checked",String(x===c)));return}
    const b=e.target.closest("[data-vm]");if(!b)return;
    if(b.dataset.vm==="copiar"){const meta=await DB.get("libros",VP.id);toast(await copiarTexto(citaMeta({...m,nota:h.querySelector("#vp-nota").value},meta))?"Cita copiada":"No se ha podido copiar")}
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
  z.style.touchAction=VP.modo!=="off"?"none":desplaza?"pan-x pan-y pinch-zoom":"none"}
// gestos para subrayar: en modo Subrayar, arrastrar; fuera, mantener el dedo y arrastrar
function vpEnlazaSub(s){
  const z=s.querySelector("#vp-z");let g=null,lp=0;
  const punto=e=>{const c=$("#vp-hoja canvas").getBoundingClientRect();return [e.clientX-c.left,e.clientY-c.top]};
  const empieza=async(e,i)=>{const r=await vpGeo(i);if(!r)return;const [x,y]=punto(e);const k=vpLetra(r,x,y);if(k<0){g=null;return}
    g={i,r,a:k,b:k,id:e.pointerId,activo:true,borrar:VP.modo==="borrar"};try{z.setPointerCapture(e.pointerId)}catch(_){}
    if(navigator.vibrate&&VP.modo==="off")try{navigator.vibrate(8)}catch(_){}
    const [a,b]=vpAjusta(r.t,k,k);vpPintaSubs(i,{ini:a,fin:b,color:VP.color,borrar:g.borrar})};
  z.addEventListener("pointerdown",e=>{if(!VP.doc||!e.target.closest("#vp-hoja"))return;VP.supr=false;
    if(VP.modo!=="off"){e.preventDefault();VP.supr=true;empieza(e,VP.pag);return}
    const x0=e.clientX,y0=e.clientY;clearTimeout(lp);
    lp=setTimeout(()=>{VP.supr=true;VP.color=PREF.lector.color||VP.color;empieza(e,VP.pag)},480);
    const cancela=ev=>{if(Math.hypot(ev.clientX-x0,ev.clientY-y0)>10){clearTimeout(lp);z.removeEventListener("pointermove",cancela)}};
    z.addEventListener("pointermove",cancela);z.addEventListener("pointerup",()=>{clearTimeout(lp);z.removeEventListener("pointermove",cancela)},{once:true})},true);
  z.addEventListener("pointermove",e=>{if(!g||e.pointerId!==g.id)return;e.preventDefault();const [x,y]=punto(e);const k=vpLetra(g.r,x,y);if(k<0)return;g.b=k;
    const [a,b]=vpAjusta(g.r.t,g.a,g.b);vpPintaSubs(g.i,{ini:a,fin:b,color:VP.color,borrar:g.borrar})});
  const fin=async e=>{if(!g||e.pointerId!==g.id)return;const x=g;g=null;
    if(e.type==="pointercancel"){vpPintaSubs(x.i);return}
    if(x.a===x.b&&VP.modo!=="off"){   // un toque en modo Subrayar: si cae en un subrayado, se abre; si no, nada
      const [px,py]=punto(e),m=vpMarcaEn(x.r,x.i,px,py);vpPintaSubs(x.i);if(m)vpHojaMarca(m);return}
    await vpSubraya(x.i,x.a,x.b,x.borrar)};
  z.addEventListener("pointerup",fin);z.addEventListener("pointercancel",fin);
  z.addEventListener("contextmenu",e=>{if(e.target.closest("#vp-hoja"))e.preventDefault()});
  s.addEventListener("click",e=>{const c=e.target.closest("[data-vcol]");if(!c)return;
    if(c.dataset.vcol==="borrar")vpModo("borrar");else{VP.color=c.dataset.vcol;PREF.lector.color=VP.color;guardaPref();vpModo("sub")}});
}
