/* Biblioteca · biblioteca, Inicio, ordenar y colecciones. © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Parte de lo que era app.js (2.39): se carga justo después del anterior y comparte con él las variables globales. */
"use strict";
/* ===================== BIBLIOTECA ===================== */
const portadas=new Map();
function urlPortada(m){const pp=portadaPropia(m);if(pp!==null)return pp;if(!m.portada)return "";if(!portadas.has(m.id))portadas.set(m.id,URL.createObjectURL(m.portada));return portadas.get(m.id)}
const COLS_PORTADA=["#7b2d26","#2d5a4a","#2f4a7a","#6b4a2a","#4a3a6b","#8a5a1e","#1f5f6b","#5a2d4a"];
function colorDe(id){let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return COLS_PORTADA[h%COLS_PORTADA.length]}
const esNuevo=m=>!m.abierto&&!(m.prog>0)&&!(m.pos&&(m.pos.cap>0||m.pos.off>0));
function textoProgreso(m){return m.terminado?"Terminado":esNuevo(m)?"Sin empezar":(m.prog||0)+" %"}
let LIBROS=[],NMARC=new Map(),NNOTA=new Map(),ULTMARC=new Map(),HUERF=0;
// datos para ordenar que se sacan del EPUB (2.6); metaV marca que el libro ya los tiene
const metaOrden=x=>({autorOrden:x.autorOrden||"",editorial:x.editorial||"",anio:x.anio||0,serie:x.serie||"",serieN:x.serieN||0,metaV:1});
// 3.8: la cuadrícula enseña ya el título y el autor bajo la portada («Con títulos»); quien la tenía pasa a ella una vez
if(!store.get("bib.como38",0)){if(store.get("bib.como","titulos")==="rejilla")store.set("bib.como","titulos");store.set("bib.como38",1)}
const FILTRO={q:"",orden:ORDEN.de(store.get("bib.orden","ultimo")).k,orden2:store.get("bib.orden2",""),col:store.get("bib.col",""),vista:store.get("bib.vista","inicio"),como:store.get("bib.como","titulos"),f:normF(store.get("bib.filtro",null))};
if(!ORDEN.POR[FILTRO.orden2]||FILTRO.orden2===FILTRO.orden)FILTRO.orden2="";
if(FILTRO.col&&!CON_CLAVE.includes(FILTRO.vista))FILTRO.vista="col";
if(FILTRO.vista==="vg"){const g=vistaDe(FILTRO.col);FILTRO.f=normF(g&&g.f)}
const VISTAS={inicio:"Inicio",notas:"Notas",todo:"Biblioteca","para-leer":"Para leer",terminados:"Terminados","sin-col":"Sin colección",buscar:"Buscar",autores:"Autores",series:"Series"};
const coleccionesDe=()=>ordenaCols([...new Set([...store.get("bib.colecciones",[]),...LIBROS.flatMap(m=>m.colecciones||[])])].filter(colViva));
async function renderBiblio(){
  LIBROS=await DB.todos("libros");
  const ms=await DB.todos("marcas"),ids=new Set(LIBROS.map(l=>l.id));let ant=Infinity,n=0;
  NMARC=new Map();NNOTA=new Map();ULTMARC=new Map();HUERF=0;
  ms.forEach(m=>{if(ids.has(m.libro)){n++;NMARC.set(m.libro,(NMARC.get(m.libro)||0)+1);if(m.nota)NNOTA.set(m.libro,(NNOTA.get(m.libro)||0)+1);
    const t=m.mod||m.fecha||0;if(t>(ULTMARC.get(m.libro)||0))ULTMARC.set(m.libro,t);if(m.fecha)ant=Math.min(ant,m.fecha)}else HUERF++});
  avisoCopia(n,ant);avisoSinArchivo();if(typeof nubeAvisoBiblio==="function")nubeAvisoBiblio();
  pintaEstante();
}
/* 3.23: cada lista recuerda por dónde ibas. Al cerrar un libro, un PDF o el resumen se vuelve al mismo sitio, y también al
   cambiar de sección (barra de abajo o lateral) y volver. Tocar la sección en la que ya estás lleva arriba.
   Lo que se pinta después (Notas e Inicio se terminan de pintar con datos de la base) no lo mueve: se comprueba durante un
   segundo, y se deja en cuanto tocas la pantalla, la rueda o una tecla. */
const SITIO=new Map();let sitioTok=0;
const sitioK=()=>FILTRO.vista+"|"+FILTRO.col+(FILTRO.vista==="notas"?"|"+(NG.pest||"res"):"");
function sitioGuarda(){if(!$("#biblio").hidden)SITIO.set(sitioK(),Math.round(scrollY))}
function sitioVuelve(y){
  const tok=++sitioTok;let n=0;if(!y)return;
  const paso=()=>{if(tok!==sitioTok||$("#biblio").hidden)return;if(Math.abs(scrollY-y)>2)scrollTo(0,y);if(++n<12)setTimeout(paso,80)};paso();
}
["pointerdown","touchstart","wheel","keydown"].forEach(t=>addEventListener(t,()=>{sitioTok++},{capture:true,passive:true}));
function irVista(v,col,o){
  sitioGuarda();const antes=sitioK();
  if(SEL.on){SEL.on=false;SEL.ids.clear();document.body.classList.remove("eligiendo");$("#barra-sel").hidden=true}
  const deVg=FILTRO.vista==="vg";
  FILTRO.vista=v;FILTRO.col=CON_CLAVE.includes(v)?(col||""):"";
  // el filtro se queda al cambiar de colección; una vista guardada trae el suyo y, al salir de ella, se quita
  if(v==="vg"){const g=vistaDe(FILTRO.col);FILTRO.f=normF(g&&g.f)}else if(deVg)FILTRO.f=F0();
  store.set("bib.filtro",v==="vg"?F0():FILTRO.f);
  if(v!=="buscar"){FILTRO.q="";$("#b-buscar").value=""}
  store.set("bib.vista",v);store.set("bib.col",FILTRO.col);
  pintaEstante();scrollTo(0,0);sitioVuelve(o&&o.sitio&&sitioK()!==antes?SITIO.get(sitioK()):0);
  if(v==="buscar")setTimeout(()=>$("#b-buscar").focus({preventScroll:true}),60);
}
function pintaNav(){
  const v=FILTRO.vista,cols=coleccionesDe(),carps=carpetas(),vgs=vistas();
  if((v==="aut"||v==="ser")&&!grupoDe(v,FILTRO.col)){FILTRO.vista=v==="aut"?"autores":"series";FILTRO.col="";store.set("bib.vista",FILTRO.vista);store.set("bib.col","")}
  if((v==="col"&&!cols.includes(FILTRO.col))||(v==="carp"&&!carps.includes(FILTRO.col))||(v==="vg"&&!vistaDe(FILTRO.col))){FILTRO.vista="todo";FILTRO.col="";store.set("bib.vista","todo");store.set("bib.col","")}
  const dentro=c=>COL.nivel(c)?`<span class="sr">, dentro de ${esc(COL.padre(c))}</span>`:"";
  const item=(nav,c,ic,txt,niv,extra)=>`<button class="lat-i" data-nav="${nav}" data-ncol="${esc(c)}" style="--niv:${niv||0}"><span data-i="${ic}"></span><span>${esc(txt)}${extra||""}</span></button>`;
  // 3.12: grupos plegables; las «Leídos en AAAA» van juntas en «Por año»; Tus vistas y Carpeta de libros, al final
  const anio=cols.filter(esColAnio),propias=cols.filter(c=>!esColAnio(c));
  $("#lat-cols").innerHTML=propias.map(c=>item("col",c,"coleccion",COL.nombre(c),COL.nivel(c),dentro(c))).join("");
  $("#lat-cols").querySelectorAll(".lat-i").forEach(b=>{b.draggable=true;b.title="Arrastra para cambiar el orden"});
  $("#lat-extra").innerHTML=latGrupo("anio","Por año",anio.map(c=>item("col",c,"coleccion",COL.nombre(c),COL.nivel(c),dentro(c))).join(""))+
    latGrupo("vistas","Tus vistas",vgs.map(g=>item("vg",g.id,"filtro",g.n,0)).join(""))+
    latGrupo("carp","Carpeta de libros",carps.map(c=>item("carp",c,"carpeta",COL.nombre(c),COL.nivel(c),dentro(c))).join(""));
  // 3.31: «Sin colección» solo sale si hay colecciones y algún libro fuera de ellas
  const nSin=propias.length?LIBROS.filter(sinCol).length:0;$("#lat-sin").hidden=!nSin&&v!=="sin-col";$("#lat-sin-n").textContent=nSin||"";$("#lat-ord").hidden=!cols.length;
  document.querySelectorAll("[data-nav]").forEach(b=>{
    const n=b.dataset.nav,enTab=!!b.closest("#pestanas");
    const on=["col","carp","vg"].includes(n)?(FILTRO.vista===n&&b.dataset.ncol===FILTRO.col):(n===FILTRO.vista||(n==="autores"&&v==="aut")||(n==="series"&&v==="ser")||(enTab&&n==="todo"&&["para-leer","terminados","sin-col","col","carp","vg","autores","series","aut","ser"].includes(FILTRO.vista)));
    b.classList.toggle("on",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
  });
  const bc=$("#b-cols"),lib=["todo","para-leer","terminados","sin-col","col","carp","vg","autores","series","aut","ser"].includes(FILTRO.vista);
  bc.hidden=!lib||!LIBROS.length||SEL.on;
  const bcX=bc.scrollLeft;
  // 3.32: las colecciones, los años y las carpetas ya no van uno a uno en la fila: un botón abre la lista, y lleva el nombre de la abierta
  const enColes=FILTRO.vista==="col"||FILTRO.vista==="carp",hayColes=cols.length||carps.length;
  bc.innerHTML=[`<button data-col="" aria-pressed="${FILTRO.vista==="todo"}">Todo</button>`,...(hayColes?[`<button data-cols="1" aria-haspopup="dialog" aria-pressed="${enColes}"><span class="ch-t">${enColes?`<span class="sr">Colecciones: </span>${esc(COL.nombre(FILTRO.col))}`:"Colecciones"}</span><span aria-hidden="true"> ▾</span></button>`]:[]),`<button data-v="para-leer" aria-pressed="${FILTRO.vista==="para-leer"}">Para leer</button>`,`<button data-v="terminados" aria-pressed="${FILTRO.vista==="terminados"}">Terminados</button>`,...(nSin||v==="sin-col"?[`<button data-v="sin-col" aria-pressed="${v==="sin-col"}">Sin colección</button>`]:[]),`<button data-v="autores" aria-pressed="${v==="autores"||v==="aut"}"><span data-i="persona"></span>Autores</button>`,...(LIBROS.some(m=>m.serie)?[`<button data-v="series" aria-pressed="${v==="series"||v==="ser"}"><span data-i="serie"></span>Series</button>`]:[]),
    ...vgs.map(g=>`<button data-vg="${esc(g.id)}" aria-pressed="${FILTRO.vista==="vg"&&FILTRO.col===g.id}"><span data-i="filtro"></span>${esc(g.n)}</button>`)].join("");
  latPliega();
  iconos($("#lateral"));iconos(bc);
  // 3.23: la fila se queda donde estaba y el elegido se ve entero
  bc.scrollLeft=bcX;const be=bc.querySelector("[aria-pressed=true]");
  if(be&&!bc.hidden){const r=be.getBoundingClientRect(),c=bc.getBoundingClientRect(),m=36;if(c.width&&r.right>c.right-m)bc.scrollLeft+=r.right-c.right+m;else if(c.width&&r.left<c.left+m)bc.scrollLeft+=r.left-c.left-m}
}
/* 3.12: grupos de la barra lateral que se pliegan (solo en este dispositivo, «bib.lat-pleg»). Por año y Carpeta de libros
   empiezan plegados. Un grupo con lo que estás viendo dentro se enseña abierto aunque esté plegado. */
const esColAnio=c=>/^Leídos en \d{4}$/.test(c);
const colHermanas=c=>coleccionesDe().filter(x=>COL.padre(x)===COL.padre(c)&&esColAnio(x)===esColAnio(c));
/* 3.13: arrastrar las colecciones de «Tus colecciones» para ordenarlas, como en Libros del Mac (ratón o, en el iPad, mantener el dedo).
   Solo entre hermanas (las del mismo nivel dentro de la misma colección); la raya azul marca dónde quedará. */
let COL_ARR=null;
$("#lat-cols").addEventListener("dragstart",e=>{const b=e.target.closest(".lat-i[data-ncol]");if(!b)return;
  COL_ARR=b.dataset.ncol;b.classList.add("arrastrando");e.dataTransfer.effectAllowed="move";try{e.dataTransfer.setData("text/plain",COL.nombre(COL_ARR))}catch(x){}});
const colDropLimpia=()=>document.querySelectorAll("#lat-cols .drop-antes,#lat-cols .drop-despues,#lat-cols .arrastrando").forEach(x=>x.classList.remove("drop-antes","drop-despues","arrastrando"));
const colDestino=e=>{const b=e.target.closest(".lat-i[data-ncol]");if(!b||!COL_ARR||b.dataset.ncol===COL_ARR||COL.padre(b.dataset.ncol)!==COL.padre(COL_ARR))return null;
  const r=b.getBoundingClientRect();return {b,antes:e.clientY<r.top+r.height/2}};
$("#lat-cols").addEventListener("dragover",e=>{const d=colDestino(e);document.querySelectorAll("#lat-cols .drop-antes,#lat-cols .drop-despues").forEach(x=>x.classList.remove("drop-antes","drop-despues"));
  if(!d)return;e.preventDefault();e.dataTransfer.dropEffect="move";d.b.classList.add(d.antes?"drop-antes":"drop-despues")});
$("#lat-cols").addEventListener("dragend",()=>{COL_ARR=null;colDropLimpia()});
$("#lat-cols").addEventListener("drop",async e=>{const d=colDestino(e),c=COL_ARR;colDropLimpia();COL_ARR=null;if(!d)return;e.preventDefault();
  const her=colHermanas(c).filter(x=>x!==c),i=her.indexOf(d.b.dataset.ncol),ante=d.antes?her[i]:(her[i+1]||"");
  if(colMueve(c,ante)){avisaCambio();await renderBiblio()}});
/* 3.29: arrastrar un libro (o los elegidos) hasta una colección: de la barra lateral o de las de dentro que salen arriba.
   Solo donde se ve la barra lateral. Se añade, sin quitarlo de las demás. En el iPad, manteniendo el dedo. */
let LIB_ARR=null,libAbreT=0,libEn=null;
const latVisible=()=>{const l=$("#lateral");return !!l&&l.offsetWidth>0};
// La portada es una imagen, que el navegador arrastraría por su cuenta (y como si fuera un archivo): se arrastra el botón entero
document.addEventListener("pointerdown",e=>{const b=e.target.closest&&e.target.closest(".lib-p[data-abrir]");if(!b)return;
  b.draggable=latVisible();b.querySelectorAll("img").forEach(i=>{i.draggable=false})},true);
document.addEventListener("dragstart",e=>{LIB_ARR=null;const b=e.target.closest&&e.target.closest(".lib-p[data-abrir]");if(!b||!b.draggable)return;
  const id=b.dataset.abrir,m=LIBROS.find(x=>x.id===id);if(!m)return;
  LIB_ARR=SEL.on&&SEL.ids.has(id)?[...SEL.ids]:[id];const n=LIB_ARR.length;
  e.dataTransfer.effectAllowed="copy";try{e.dataTransfer.setData("text/plain",n>1?`${n} libros`:m.titulo)}catch(x){}
  if(n>1){const g=document.createElement("div");g.className="arr-n";g.textContent=`${n} libros`;document.body.append(g);e.dataTransfer.setDragImage(g,-12,-8);setTimeout(()=>g.remove(),0)}
  document.body.classList.add("arr-libro")});
const libDestino=e=>{if(!LIB_ARR||!e.target.closest)return null;const b=e.target.closest("#lateral .lat-i[data-nav=col]");if(b)return {b,c:b.dataset.ncol};
  const s=FILTRO.vista==="col"&&e.target.closest("#b-sub .sub-b[data-sub]");return s?{b:s,c:s.dataset.sub}:null};
function libMarca(b){if(libEn===b)return;if(libEn)libEn.classList.remove("suelta-lib");libEn=b;if(b)b.classList.add("suelta-lib")}
function libFin(){clearTimeout(libAbreT);libAbreT=0;libMarca(null);if(LIB_ARR){LIB_ARR=null;latPliega()}document.body.classList.remove("arr-libro")}
document.addEventListener("dragover",e=>{if(!LIB_ARR)return;const d=libDestino(e);libMarca(d?d.b:null);
  if(d){e.preventDefault();e.dataTransfer.dropEffect="copy"}
  // un grupo plegado se abre al quedarse encima, mientras dura el arrastre
  const g=e.target.closest&&e.target.closest("#lateral [data-lg=cols],#lateral [data-lg=anio]");
  if(!g){clearTimeout(libAbreT);libAbreT=0}
  else if(!libAbreT)libAbreT=setTimeout(()=>{const c=document.getElementById("lat-g-"+g.dataset.lg);if(LIB_ARR&&c){c.hidden=false;g.setAttribute("aria-expanded","true")}},500)});
document.addEventListener("dragend",libFin);
document.addEventListener("drop",async e=>{const d=libDestino(e),ids=LIB_ARR;if(!ids)return;e.preventDefault();libFin();if(d)await colMete(ids,d.c)});
async function colMete(ids,c){
  const puestos=new Set(),n=ids.length,nom=COL.nombre(c),pinta=async()=>{await renderBiblio();selPinta()};
  try{for(const id of ids)await DB.parche(id,r=>{const l=r.colecciones||[];if(l.includes(c))return;r.colecciones=[...l,c];puestos.add(id)})}
  catch(x){await pinta();toast("No se ha podido guardar en la colección");return}
  const k=puestos.size;if(!k){toast(n>1?`Los ${n} libros ya estaban en «${nom}»`:`Ya estaba en «${nom}»`);return}
  await pinta();
  const uno=k===1&&LIBROS.find(m=>puestos.has(m.id));
  toast(uno?`«${uno.titulo}», en «${nom}»`:`${k} libros añadidos a «${nom}»`+(k<n?` (${n-k} ya ${n-k===1?"estaba":"estaban"})`:""),{label:"Deshacer",fn:async()=>{
    for(const id of puestos)await DB.parche(id,r=>{r.colecciones=(r.colecciones||[]).filter(x=>x!==c)});await pinta();toast(k>1?`Quitados de «${nom}»`:`Quitado de «${nom}»`)}});
}
const LAT_PLEG0={cols:false,anio:true,vistas:false,carp:true};
const latPlegado=g=>{const p=store.get("bib.lat-pleg",{})||{};return g in p?!!p[g]:!!LAT_PLEG0[g]};
function latGrupo(g,titulo,items){
  if(!items)return "";
  return `<h2 class="lat-h"><button class="lat-gb" data-lg="${g}" aria-expanded="true" aria-controls="lat-g-${g}">${titulo}</button></h2><div id="lat-g-${g}" class="lat-g">${items}</div>`;
}
function latPliega(){
  document.querySelectorAll("#lateral [data-lg]").forEach(b=>{
    const g=b.dataset.lg,caja=document.getElementById("lat-g-"+g);if(!caja)return;
    const abierto=!latPlegado(g)||!!caja.querySelector(".lat-i.on");
    b.setAttribute("aria-expanded",abierto);caja.hidden=!abierto;
  });
}
$("#lateral").addEventListener("click",e=>{const b=e.target.closest("[data-lg]");if(!b)return;
  const p=store.get("bib.lat-pleg",{})||{};p[b.dataset.lg]=b.getAttribute("aria-expanded")==="true";store.set("bib.lat-pleg",p);
  const caja=document.getElementById("lat-g-"+b.dataset.lg);
  if(p[b.dataset.lg]&&caja&&caja.querySelector(".lat-i.on")){b.setAttribute("aria-expanded","true");caja.hidden=false;toast("Se queda abierto mientras estés en una de sus colecciones");return}
  latPliega()});
const VACIO=()=>`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="libros"></span></div><h2>Tu biblioteca está vacía</h2>
  <p>Añade tus libros desde la app Archivos de tu móvil (o arrástralos aquí en el ordenador). Valen <b>EPUB, PDF, TXT, Markdown y cómics CBZ</b>, y se quedan guardados solo en este dispositivo.</p>
  <ol><li>Toca <b>Añadir libro</b>.</li><li>Elige el archivo.</li><li>Ábrelo y, para subrayar, <b>mantén el dedo sobre una palabra y arrastra</b>. Para elegir el color, toca el centro de la página y luego <b>Subrayar</b>.</li></ol></div>`;
// 2.38: el autor va como contenido de CSS: así lo que se lee en la portada coincide con el nombre del botón («Abrir «título», de autor»)
const portadaFalsa=m=>`<div class="falsa" aria-hidden="true" style="background:${colorDe(m.id)}"><b>${esc(m.titulo)}</b><span data-a="${esc(m.autor||"")}"></span></div>`;
/* 2.38: con cientos de libros, crear todas las portadas a la vez tardaba más de medio segundo en el iPhone. En la biblioteca,
   a partir de la ficha PORT_YA, la portada se pone cuando la ficha se acerca a la pantalla (PORT_OBS) y se pinta sin parar la app. */
const PORT_YA=24;let fichaN=-1e9;   // fichaN solo cuenta mientras se pinta la biblioteca (fuera, nunca se difiere)
const PORT_OBS=typeof IntersectionObserver==="function"?new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;const i=e.target;PORT_OBS.unobserve(i);
  const m=LIBROS.find(x=>x.id===i.dataset.dif);const u=m?urlPortada(m):"";i.removeAttribute("data-dif");if(u)i.src=u;else if(m)i.outerHTML=portadaFalsa(m)}},{rootMargin:"800px 0px"}):null;
function diferirPortadas(cont){if(!PORT_OBS){cont.querySelectorAll("img[data-dif]").forEach(i=>{const m=LIBROS.find(x=>x.id===i.dataset.dif);i.removeAttribute("data-dif");if(m)i.src=urlPortada(m)});return}
  cont.querySelectorAll("img[data-dif]").forEach(i=>PORT_OBS.observe(i))}
/* 3.8: un PDF cuya primera página es solo texto (un artículo, unos apuntes) no tiene portada de verdad: la miniatura de esa
   página no deja saber qué libro es. Se mira una vez la miniatura (casi todo blanco y sin color) y, si es así, se pone la portada
   de título y autor de la app. Lo mirado se guarda en este dispositivo (bib.por-txt: id → 1 texto, 0 portada de verdad).
   Una portada elegida a mano (Datos del libro) manda siempre. */
const PORTXT=store.get("bib.por-txt",{});let portxtCola=null;
const pdfDeTexto=m=>fmtDe(m)==="pdf"&&PORTXT[m.id]===1&&portadaPropia(m)===null;
async function miraPortadaTexto(m){
  try{const bm=await createImageBitmap(m.portada),W=36,H=54,c=document.createElement("canvas");c.width=W;c.height=H;
    const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(bm,0,0,W,H);bm.close&&bm.close();
    // el fondo es el color más repetido (blanco o papel); una página de texto es casi toda fondo claro y sin color
    const d=g.getImageData(0,0,W,H).data,n=W*H,cuenta=new Map();
    for(let i=0;i<d.length;i+=4){const k=(d[i]>>4)<<8|(d[i+1]>>4)<<4|(d[i+2]>>4);cuenta.set(k,(cuenta.get(k)||0)+1)}
    const kf=[...cuenta.entries()].sort((x,y)=>y[1]-x[1])[0][0],fr=((kf>>8)&15)*16+8,fg=((kf>>4)&15)*16+8,fb=(kf&15)*16+8;
    if(Math.min(fr,fg,fb)<175||Math.max(fr,fg,fb)-Math.min(fr,fg,fb)>50)return 0;
    let fondo=0,color=0;
    for(let i=0;i<d.length;i+=4){const r=d[i],gg=d[i+1],bb=d[i+2];if(Math.abs(r-fr)+Math.abs(gg-fg)+Math.abs(bb-fb)<=48)fondo++;else if(Math.max(r,gg,bb)-Math.min(r,gg,bb)>60)color++}
    return fondo/n>=.78&&color/n<.03?1:0}catch(e){return null}
}
function revisaPortadasPDF(){
  if(portxtCola)return;
  const l=LIBROS.filter(m=>fmtDe(m)==="pdf"&&m.portada&&!(m.id in PORTXT)&&portadaPropia(m)===null);if(!l.length)return;
  portxtCola=(async()=>{let cambia=false;
    for(const m of l){const r=await miraPortadaTexto(m);if(r===null)continue;PORTXT[m.id]=r;if(r)cambia=true;await new Promise(ok=>setTimeout(ok,0))}
    store.set("bib.por-txt",PORTXT);portxtCola=null;
    if(cambia){try{if(!$("#estante").hidden)pintaEstante()}catch(e){}try{if(!$("#inicio").hidden)pintaInicio()}catch(e){}}})();
}
function portadaHtml(m,dif){if(pdfDeTexto(m))return portadaFalsa(m)+`<span class="lib-pdf" aria-hidden="true" data-f="PDF"></span>`+lnBadge(m);if(dif&&!portadaPropia(m)&&m.portada&&!portadas.has(m.id))return `<img alt="" decoding="async" data-por="${esc(m.id)}" data-dif="${esc(m.id)}">`+(ETQ_FMT[fmtDe(m)]?`<span class="lib-pdf" aria-hidden="true" data-f="${ETQ_FMT[fmtDe(m)]}"></span>`:"")+lnBadge(m);
  const u=urlPortada(m);return (u?`<img src="${u}" alt="" decoding="async" data-por="${esc(m.id)}">`:portadaFalsa(m))+(ETQ_FMT[fmtDe(m)]?`<span class="lib-pdf" aria-hidden="true" data-f="${ETQ_FMT[fmtDe(m)]}"></span>`:"")+lnBadge(m)}
/* Si una portada no se puede pintar, se pone la portada de título y autor y se intenta rehacer desde el propio EPUB */
document.addEventListener("error",e=>{const i=e.target;if(!(i instanceof HTMLImageElement)||!i.dataset.por)return;
  const id=i.dataset.por,m=LIBROS.find(x=>x.id===id);if(m)i.outerHTML=portadaFalsa(m);rehacerPortada(id)},true);
const PORT_INTENTO=new Set();
async function rehacerPortada(id){
  if(PORT_INTENTO.has(id))return;PORT_INTENTO.add(id);
  try{const f=await DB.get("archivos",id);if(!f)return;const lib=await EPUB.abrir(await f.arrayBuffer()),p=await EPUB.portada(lib);if(!p)return;
    const r=await DB.get("libros",id);if(!r)return;delete r.portadaB;r.portada=new Blob([await p.arrayBuffer()],{type:p.type});await DB.put("libros",r);
    const u=portadas.get(id);if(u){URL.revokeObjectURL(u);portadas.delete(id)}await renderBiblio()}catch(e){}
}
// Libros añadidos antes de la 2.6: se leen del EPUB la editorial, el año, la serie y el autor para ordenar
async function migrarMeta(){
  let n=0;
  for(const r of await DB.crudo("libros")){if(r.metaV)continue;
    let x=null;try{const f=await DB.get("archivos",r.id);if(f)x=await EPUB.soloMeta(await f.arrayBuffer())}catch(e){}
    if(!x)continue;   // sin EPUB todavía (llega con la sincronización): se intenta en la próxima apertura
    const g=await DB.get("libros",r.id);if(!g)continue;
    Object.assign(g,metaOrden(x));aplicaEd(g);if(L&&L.id===g.id){Object.assign(L,metaOrden(x));aplicaEd(L)}   // el libro abierto también, o lo pisaría al guardar
    await DB.put("libros",g);n++}
  if(n)await renderBiblio();
}
/* 2.36: quita el año pegado al autor en los libros que ya estaban (salvo si el autor se cambió a mano en «Datos del libro») */
// 3.24: los subrayados hechos hasta ahora en libros con guiones blandos los llevaban dentro del texto (y de las citas y el resumen)
async function migrarBlandos(){
  if(store.get("bib.blandos-v",0)>=1)return;
  const l=(await DB.crudo("marcas")).filter(m=>/\u00ad/.test((m.texto||"")+(m.textoRes||""))).map(m=>({...m,texto:sinBlandos(m.texto),...(m.textoRes?{textoRes:sinBlandos(m.textoRes)}:{})}));
  if(l.length){await DB.cambiarMarcas(l,[],true);avisaCambio()}
  store.set("bib.blandos-v",1);
}
async function migrarAutores(){
  if(store.get("bib.autores-v",0)>=1)return;
  let n=0;
  for(const r of await DB.crudo("libros")){
    if(r.ed&&r.ed.f&&r.ed.f.autor!==undefined)continue;
    const c=limpiaAutor(r.autor||"");if(c===(r.autor||""))continue;
    const g=await DB.get("libros",r.id);if(!g)continue;g.autor=c;if(L&&L.id===g.id)L.autor=c;
    await DB.putCallado(g);n++}
  store.set("bib.autores-v",1);
  if(n){store.set("bib.nube-sucio",1);avisaCambio();await renderBiblio()}
}
/* Saca las portadas de las fichas y las pasa a miniaturas (2.23). También las guardadas como Blob (hasta la 2.4); si el
   Blob está roto, la rehace desde el EPUB. Se hace de una en una, sin avisar a la sincronización (las portadas no viajan).
   Si se corta a medias, la siguiente vez sigue: las fichas que ya no llevan portada se saltan. Después, cada vez que se abre
   la app, se quitan las miniaturas de libros que ya no están. */
async function migrarPortadas(){
  let n=0;
  const conPor=(await DB.crudo("libros")).filter(r=>r.portadaB||r.portada instanceof Blob).map(r=>r.id);
  for(const id of conPor){
    const r=(await DB.crudo1(id));if(!r)continue;
    let b=null,t=r.portadaT||"image/jpeg";
    try{if(r.portadaB&&r.portadaB.byteLength)b=r.portadaB;else if(r.portada instanceof Blob){b=await r.portada.arrayBuffer();t=r.portada.type||t}}catch(e){}
    const bien=b&&b.byteLength?await PORT.poner(id,new Blob([b],{type:t})).catch(()=>null):null;
    delete r.portada;delete r.portadaB;delete r.portadaT;await DB.putCallado(r);n++;
    if(!bien){PORT_INTENTO.delete(id);await rehacerPortada(id)}
    if(L&&L.id===id){delete L.portadaB;delete L.portadaT;L.portada=PORT.mapa.get(id)}
  }
  store.set("bib.portadas-v",2);
  const vivos=new Set((await DB.crudo("libros")).map(r=>r.id));
  for(const id of await PORT.ids())if(!vivos.has(id))await PORT.quitar(id);
  if(n)await renderBiblio();
}
function etiquetaLibro(m,dt){const n=NMARC.get(m.id)||0;return `${m.sinArchivo?(lnEnNube(m.id)?"Bajar de tu nube y abrir":"Elegir el archivo de"):"Abrir"} «${m.titulo}»${m.autor?", de "+m.autor:""}. ${ETQ_FMT[fmtDe(m)]?(fmtDe(m)==="cbz"?"Cómic. ":ETQ_FMT[fmtDe(m)]+". "):""}${m.sinArchivo?(lnEnNube(m.id)?"Está en tu nube. ":"No está en este dispositivo. "):""}${textoProgreso(m)}${n?`. ${n} subrayado${n===1?"":"s"}`:""}${dt?". "+dt:""}`}
function estadoHtml(m){
  if(m.terminado)return `<span class="lib-e">✓ Terminado</span>`;
  if(esNuevo(m))return `<span class="nuevo">Nuevo</span>`;
  return `<span class="lib-e">${m.prog||0} %</span>`;
}
const TAM_P=()=>{const t=store.get("bib.tam","m");return t==="s"||t==="g"?t:"m"};   // tamaño de las portadas: pequeñas, medianas o grandes (2.27)
function pintaEstante(){
  pintaTok++;
  pintaNav();
  const v=FILTRO.vista,cont=$("#estante"),ini=$("#inicio"),g=v==="vg"?vistaDe(FILTRO.col):null;
  const gr=v==="aut"||v==="ser"?grupoDe(v,FILTRO.col):null;
  $("#v-titulo").textContent=v==="col"||v==="carp"?COL.nombre(FILTRO.col):g?g.n:gr?gr.n:VISTAS[v]||"Todo";
  document.title=(v==="inicio"?"":$("#v-titulo").textContent+" · ")+"Biblioteca";
  const sinBuscar=v==="buscar"&&!FILTRO.q.trim();   // 2.27: en Buscar, Elegir, Filtrar y Ordenar solo salen con algo buscado
  const lib=VISTAS_LIB.includes(v)&&LIBROS.length>0&&!sinBuscar,nf=nFiltro(FILTRO.f);
  $("#herr").hidden=v!=="buscar";$("#b-vista").hidden=v==="inicio"||v==="notas"||INDICES.includes(v)||SEL.on||sinBuscar;
  $("#b-anadir").hidden=v==="notas"||v==="buscar"||INDICES.includes(v)||SEL.on;   // 2.15: «Añadir libro» solo donde se ven los libros
  $("#b-elegir").hidden=!lib||SEL.on;$("#b-filtro").hidden=!lib||SEL.on;
  $("#b-filtro").classList.toggle("act",nf>0&&v!=="vg");$("#b-filtro-n").textContent=nf&&v!=="vg"?nf:"";
  $("#b-filtro").setAttribute("aria-label",nf&&v!=="vg"?`Filtrar, ${nf} filtro${nf===1?"":"s"} puesto${nf===1?"":"s"}`:"Filtrar");
  $("#filtro-res").innerHTML="";pintaSub();
  avisosUno();
  ini.hidden=v!=="inicio";cont.hidden=v==="inicio";
  if(v==="inicio"){cont.innerHTML="";pintaInicio();return}
  ini.innerHTML="";
  cont.classList.toggle("notas",v==="notas");
  if(v==="notas"){cont.classList.remove("lista");pintaNotasGlobal(cont);return}
  cont.classList.toggle("buscar",v==="buscar");
  if(INDICES.includes(v)){cont.classList.remove("lista");if(!LIBROS.length){cont.innerHTML=VACIO();iconos(cont);return}pintaIndiceGrupos(cont,v);return}
  cont.classList.toggle("lista",FILTRO.como==="lista");cont.classList.toggle("titulos",FILTRO.como==="titulos");cont.dataset.tam=TAM_P();
  if(!LIBROS.length){cont.innerHTML=VACIO();iconos(cont);return}
  const q=plano(FILTRO.q.trim()).replace(/\s+/g," ");
  const ord=v==="ser"?"serie":v==="terminados"&&FILTRO.orden==="ultimo"?"fin":FILTRO.orden;   // en una serie, los libros van en su orden
  const cmp=ORDEN.comparador(ord,FILTRO.orden2);
  const libros=LIBROS.filter(m=>pasaBase(m)&&pasaFiltro(m,FILTRO.f)&&(!q||plano(m.titulo+" "+(m.autor||"")).replace(/\s+/g," ").includes(q))).sort(cmp);
  pintaFiltroRes(libros.length);
  if(v==="buscar"){pintaBuscarTodo(cont,FILTRO.q,libros,l=>l.map(m=>fichaLibro(m,datoLibro(ord,m))).join(""));return}
  if(!libros.length){
    const vac={"para-leer":"Aún no hay libros en «Para leer». Añádelos desde el botón ··· de cada libro.",terminados:"Aún no has terminado ningún libro. Al llegar a la última página, el libro pasa aquí solo.",col:"Esta colección está vacía. Añade libros desde el botón ··· de cada libro o con «Elegir».","sin-col":"Todos tus libros están en alguna colección.",carp:"No hay libros en esta carpeta.",vg:"Ahora mismo ningún libro cumple el filtro de esta vista."}[v];
    cont.innerHTML=`<div class="vacio"><p>${q?`No hay ningún libro que coincida con «${esc(FILTRO.q)}».`:nf&&v!=="vg"&&LIBROS.some(pasaBase)?"Ningún libro cumple el filtro.":esc(vac||"No hay ningún libro.")}</p></div>`;return}
  // 3.24: con muchos libros, los primeros al momento y los demás a tandas, para que la pantalla no se pare
  const tok=++pintaTok,ficha=m=>fichaLibro(m,datoLibro(ord,m)),n0=SEL.on||libros.length<=TANDA_1*2?libros.length:TANDA_1;
  fichaN=0;cont.innerHTML=libros.slice(0,n0).map(ficha).join("");fichaN=-1e9;diferirPortadas(cont);setTimeout(revisaPortadasPDF,600);
  if(n0<libros.length){let i=n0;const sigue=()=>{if(tok!==pintaTok)return;
    let h="";for(let k=0;k<TANDA&&i<libros.length;k++){fichaN=PORT_YA+1;h+=ficha(libros[i++])}
    fichaN=-1e9;cont.insertAdjacentHTML("beforeend",h);diferirPortadas(cont);if(i<libros.length)luego(sigue)},luego=f=>requestAnimationFrame(()=>setTimeout(f,0));luego(sigue)}
  if(SEL.on)selPinta();
}
const TANDA_1=60,TANDA=48;let pintaTok=0;
const datoLibro=(ord,m)=>[ORDEN.dato(ord,m),FILTRO.orden2?ORDEN.dato(FILTRO.orden2,m):""].filter(Boolean).join(" · ");
function fichaLibro(m,dt){const n=NMARC.get(m.id)||0,el=SEL.on&&SEL.ids.has(m.id);
    const boton=SEL.on?`<button class="lib-p${lnClase(m)}" data-abrir="${esc(m.id)}" aria-pressed="${el}" aria-label="${esc("Elegir «"+m.titulo+"»"+(m.autor?", de "+m.autor:""))}">${portadaHtml(m,fichaN++>=PORT_YA)}<span class="chk" aria-hidden="true">✓</span></button>`
      :`<button class="lib-p${lnClase(m)}" data-abrir="${esc(m.id)}" aria-label="${esc(etiquetaLibro(m,dt))}">${portadaHtml(m,fichaN++>=PORT_YA)}</button>`;
    return `<div class="lib${el?" elegido":""}" data-id="${esc(m.id)}">${boton}
      <div class="lib-t"><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}</small>${dt?`<small class="lib-o">${esc(dt)}</small>`:""}</div>
      <div class="lib-i">${estadoHtml(m)}${n?`<span class="sr">, ${n} subrayado${n===1?"":"s"}</span>`:""}<span class="n-sub" aria-hidden="true"${n?` title="${n} subrayado${n===1?"":"s"}"`:""}>${n?icono("subrayador")+n:""}</span><button class="btn mas" data-mas="${esc(m.id)}" aria-label="Más opciones de «${esc(m.titulo)}»"${SEL.on?" hidden":""}>···</button></div>${dt?`<div class="lib-od" aria-hidden="true">${esc(dt)}</div>`:""}</div>`;
}
/* ---- Inicio: seguir leyendo, objetivos de lectura, para leer y añadidos ---- */
const hoyK=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const LECT={dias:()=>store.get("bib.lectura",{}),obj:()=>Object.assign({min:5,libros:5},store.get("bib.objetivo",{}))};
function racha(){const l=LECT.dias(),o=LECT.obj(),d=new Date();let n=0;if((l[hoyK(d)]||0)<o.min*60)d.setDate(d.getDate()-1);while((l[hoyK(d)]||0)>=o.min*60){n++;d.setDate(d.getDate()-1)}return n}
let actLect=0;
setInterval(()=>{ // minutos de lectura: cuenta mientras el libro está abierto y se usa (pasar página o tocar en los últimos 3 minutos)
  if(!L||$("#lector").hidden||document.visibilityState!=="visible"||Date.now()-actLect>180000)return;
  const l=LECT.dias(),k=hoyK();l[k]=(l[k]||0)+15;const ks=Object.keys(l).sort();while(ks.length>2300)delete l[ks.shift()];store.set("bib.lectura",l);
  L.tiempo=(L.tiempo||0)+15;guardarPos();   // 3.24: va por la vía lenta: antes, cada 15 s, ponía a cero la espera de la sincronización y lo subrayado no subía hasta pasados unos minutos   // tiempo de lectura de este libro (orden «Tiempo de lectura»)
},15000);
/* ---- ordenar, ver como, colecciones ---- */
function menuVista(btn){
  const enCol=FILTRO.vista==="col",g=FILTRO.vista==="vg"?vistaDe(FILTRO.col):null;
  const grupos=[...new Set(ORDEN.L.map(o=>o.g))];
  const sentido=(k,d)=>{const [a,z]=ORDEN.etiquetasSentido(k),up=ORDEN.asc(k);
    return `<button data-${d}="1" aria-pressed="${up}">${a}</button><button data-${d}="0" aria-pressed="${!up}">${z}</button>`};
  const ops2=()=>`<option value="">Nada más</option>`+grupos.map(gr=>`<optgroup label="${esc(gr)}">${ORDEN.L.filter(o=>o.g===gr&&o.k!==FILTRO.orden).map(o=>`<option value="${o.k}"${o.k===FILTRO.orden2?" selected":""}>${esc(o.t)}</option>`).join("")}</optgroup>`).join("");
  const hijas=enCol?COL.hijas(coleccionesDe(),FILTRO.col).length:0;
  const hayElegir=VISTAS_LIB.includes(FILTRO.vista)&&LIBROS.length>0;
  // 3.23: primero lo de ver; las acciones, en una fila aparte
  const enLib=VISTAS_LIB.includes(FILTRO.vista),bAcc=(k,ic,t,l)=>`<button class="btn" data-vx2="${k}" aria-label="${l}"><span data-i="${ic}"></span>${t}</button>`;
  const acc=(hayElegir?bAcc("elegir","terminado","Elegir varios","Elegir varios libros"):"")+(hayElegir&&typeof abrirLimpieza==="function"?bAcc("limpiar","escoba","Limpiar","Limpiar la biblioteca"):"")+(enLib&&coleccionesDe().length?bAcc("cols","coleccion","Colecciones","Colecciones: ordenarlas, unirlas o borrarlas"):"")+(enLib&&typeof abrirArticulo==="function"?bAcc("articulo","web","Artículo web","Artículo web: añadirlo como libro"):"")+(enLib&&puedeCarpeta()?bAcc("carpeta","carpeta","Añadir carpeta","Añadir carpeta: todos los libros de una carpeta"):"");
  const h=abrirHoja("Ordenar y ver",`<div class="hint" id="mv-c">Ver como</div><div class="seg mv-seg" role="group" aria-labelledby="mv-c"><button data-como="titulos" aria-pressed="${FILTRO.como==="titulos"}">Con títulos</button><button data-como="rejilla" aria-pressed="${FILTRO.como==="rejilla"}">Solo portadas</button><button data-como="lista" aria-pressed="${FILTRO.como==="lista"}">Lista</button></div>
    <div class="hint" id="mv-t" style="margin-top:.8rem">Tamaño de las portadas</div><div class="seg mv-seg" role="group" aria-labelledby="mv-t"><button data-tam="s" aria-pressed="${TAM_P()==="s"}">Pequeñas</button><button data-tam="m" aria-pressed="${TAM_P()==="m"}">Medianas</button><button data-tam="g" aria-pressed="${TAM_P()==="g"}">Grandes</button></div>
    ${acc?`<div class="hint" id="mv-a" style="margin-top:.8rem">Con tus libros</div><div class="acc4 mv-acc" role="group" aria-labelledby="mv-a">${acc}</div>`:""}
    <div class="hint" id="mv-s" style="margin-top:.8rem">Sentido</div><div class="seg mini" role="group" aria-labelledby="mv-s" id="mv-sen">${sentido(FILTRO.orden,"asc")}</div>
    <h3 id="mv-o">Ordenar por</h3>
    ${grupos.map((gr,i)=>`<div class="ord-g" role="group" aria-labelledby="mv-g${i}"><div class="hint" id="mv-g${i}">${esc(gr)}</div>${ORDEN.L.filter(o=>o.g===gr).map(o=>`<button class="ord-b" data-ord="${o.k}" aria-pressed="${FILTRO.orden===o.k}"><span class="ord-v" aria-hidden="true">✓</span>${esc(o.t)}</button>`).join("")}</div>`).join("")}
    <h3><label for="mv-o2">Después, por</label></h3>
    <p class="hint" id="mv-o2h">Cuando dos libros empatan en el primer orden (por ejemplo, el mismo autor), se ordenan por este.</p>
    <select id="mv-o2" aria-describedby="mv-o2h">${ops2()}</select>
    <div class="seg mini" role="group" aria-label="Sentido del segundo orden" id="mv-sen2" style="margin-top:.5rem"${FILTRO.orden2?"":" hidden"}>${FILTRO.orden2?sentido(FILTRO.orden2,"asc2"):""}</div>
    ${enCol?`<h3>Colección «${esc(COL.nombre(FILTRO.col))}»</h3><div class="lista-b"><button class="btn" data-cx="sub"><span data-i="mas"></span>Nueva colección dentro de esta</button><button class="btn" data-cx="renombrar">Cambiar el nombre o el lugar</button>${colHermanas(FILTRO.col).length>1?`<div class="fila"><button class="btn" data-cx="subir"${colHermanas(FILTRO.col)[0]===FILTRO.col?" disabled":""}><span data-i="arriba"></span>Subir</button><button class="btn" data-cx="bajar"${colHermanas(FILTRO.col).at(-1)===FILTRO.col?" disabled":""}><span data-i="abajo"></span>Bajar</button></div>`:""}<button class="btn peligro" data-cx="borrar">Borrar la colección</button></div><p class="hint">Al borrar la colección no se quita ningún libro${hijas?`; se borran también las ${hijas} colecciones de dentro`:""}.</p>`:""}
    ${g?`<h3>Vista «${esc(g.n)}»</h3><p class="hint">${esc(textoFiltro(g.f)||"Todos los libros")}</p><div class="lista-b"><button class="btn" data-vx="filtro"><span data-i="filtro"></span>Cambiar el filtro</button><button class="btn" data-vx="nombre">Cambiar el nombre</button><button class="btn peligro" data-vx="borrar">Borrar la vista</button></div><p class="hint">Al borrar la vista no se quita ningún libro.</p>`:""}`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`,null,{ancla:btn});
  const sen2=()=>{const d=h.querySelector("#mv-sen2");d.hidden=!FILTRO.orden2;d.innerHTML=FILTRO.orden2?sentido(FILTRO.orden2,"asc2"):""};
  h.addEventListener("change",e=>{if(e.target.id!=="mv-o2")return;FILTRO.orden2=e.target.value;store.set("bib.orden2",FILTRO.orden2);sen2();pintaEstante()});
  h.addEventListener("click",async e=>{
    const o=e.target.closest("[data-ord]");if(o){FILTRO.orden=o.dataset.ord;store.set("bib.orden",FILTRO.orden);if(FILTRO.orden2===FILTRO.orden){FILTRO.orden2="";store.set("bib.orden2","")}
      h.querySelectorAll("[data-ord]").forEach(x=>x.setAttribute("aria-pressed",x===o));h.querySelector("#mv-sen").innerHTML=sentido(FILTRO.orden,"asc");h.querySelector("#mv-o2").innerHTML=ops2();sen2();pintaEstante();return}
    const sb=e.target.closest("[data-asc]");if(sb){ORDEN.ponAsc(FILTRO.orden,sb.dataset.asc==="1");h.querySelector("#mv-sen").innerHTML=sentido(FILTRO.orden,"asc");pintaEstante();return}
    const s2=e.target.closest("[data-asc2]");if(s2){ORDEN.ponAsc(FILTRO.orden2,s2.dataset.asc2==="1");sen2();pintaEstante();return}
    const tp=e.target.closest("[data-tam]");if(tp){store.set("bib.tam",tp.dataset.tam);h.querySelectorAll("[data-tam]").forEach(x=>x.setAttribute("aria-pressed",x===tp));pintaEstante();return}
    const c=e.target.closest("[data-como]");if(c){FILTRO.como=c.dataset.como;store.set("bib.como",FILTRO.como);h.querySelectorAll("[data-como]").forEach(x=>x.setAttribute("aria-pressed",x===c));pintaEstante();return}
    if(e.target.closest("[data-vx2=elegir]")){cerrarHoja(true);selEmpieza();return}
    if(e.target.closest("[data-vx2=cols]")){cerrarHoja(true);abrirOrdenaCols();return}   // 3.31
    if(e.target.closest("[data-vx2=limpiar]")){cerrarHoja(true);abrirLimpieza();return}
    if(e.target.closest("[data-vx2=carpeta]")){cerrarHoja(true);eligeCarpeta();return}   // 3.27
    if(e.target.closest("[data-vx2=articulo]")){cerrarHoja(true);abrirArticulo();return}   // 3.14
    const vx=e.target.closest("[data-vx]");if(vx&&g){
      if(vx.dataset.vx==="filtro"){cerrarHoja(true);return menuFiltro($("#b-filtro"))}
      if(vx.dataset.vx==="borrar"){g.borr=true;guardaVista(g);cerrarHoja(true);irVista("todo");toast("Vista «"+g.n+"» borrada");return}
      const h2=abrirHoja("Cambiar el nombre",`<label class="lab" for="vg-r">Nombre de la vista</label><input type="text" id="vg-r" maxlength="40" value="${esc(g.n)}" autocomplete="off">`,`<button class="btn primario block" data-x="ok">Guardar</button>`);
      const ok=()=>{const n=h2.querySelector("#vg-r").value.trim().replace(/\s+/g," ");if(n&&n!==g.n){g.n=n;guardaVista(g)}cerrarHoja(true);pintaEstante()};
      h2.querySelector("[data-x=ok]").addEventListener("click",ok);h2.querySelector("#vg-r").addEventListener("keydown",e2=>{if(e2.key==="Enter"){e2.preventDefault();ok()}});return}
    const x=e.target.closest("[data-cx]");if(!x)return;
    if(x.dataset.cx==="borrar")return cambiaColeccion(FILTRO.col,null);
    if(x.dataset.cx==="sub")return nuevaColeccion(FILTRO.col);
    if(x.dataset.cx==="subir"||x.dataset.cx==="bajar"){   // 3.13: lo mismo que arrastrar en la barra lateral
      if(colMueve(FILTRO.col,x.dataset.cx==="subir"?-1:1)){avisaCambio();await renderBiblio();const her=colHermanas(FILTRO.col);
        h.querySelector("[data-cx=subir]").disabled=her[0]===FILTRO.col;h.querySelector("[data-cx=bajar]").disabled=her.at(-1)===FILTRO.col;
        toast(`«${COL.nombre(FILTRO.col)}» es ahora la ${her.indexOf(FILTRO.col)+1}.ª de ${her.length}`)}
      return}
    hojaMoverColeccion(FILTRO.col);
  });
}
// Cambiar el nombre de una colección o moverla dentro de otra (con todas las de dentro)
function hojaMoverColeccion(c){
  const sitios=coleccionesDe().filter(x=>!COL.dentro(x,c));
  const h=abrirHoja("Cambiar el nombre o el lugar",`<label class="lab" for="col-r">Nombre de la colección</label><input type="text" id="col-r" maxlength="40" value="${esc(COL.nombre(c))}" autocomplete="off">
    <label class="lab" for="col-p">Dentro de</label><select id="col-p">${opcionesArbol(sitios,COL.padre(c),"Ninguna (colección principal)")}</select>
    <p class="hint">Las colecciones que tenga dentro se mueven con ella.</p><p id="col-av" class="oc-r" role="alert"></p>`,`<button class="btn primario block" data-x="ok">Guardar</button>`);
  const ok=()=>{const n=COL.limpia(h.querySelector("#col-r").value);if(!n){h.querySelector("#col-r").focus();return}
    const nueva=COL.junta(h.querySelector("#col-p").value,n);if(nueva===c)return cerrarHoja();
    // 3.31: con el nombre de otra que ya existe se unen: se avisa antes
    const b=h.querySelector("[data-x=ok]"),av=h.querySelector("#col-av");
    if(coleccionesDe().includes(nueva)&&b.dataset.une!==nueva){b.dataset.une=nueva;b.textContent="Unirlas";av.textContent=`Ya tienes «${nueva}», con ${plLib(LIBROS.filter(m=>enCol(m,nueva)).length)}. Si sigues, se unen las dos.`;return}
    cambiaColeccion(c,nueva)};
  const otra=()=>{const b=h.querySelector("[data-x=ok]");if(b.dataset.une){delete b.dataset.une;b.textContent="Guardar";h.querySelector("#col-av").textContent=""}};
  h.querySelector("#col-r").addEventListener("input",otra);h.querySelector("#col-p").addEventListener("change",otra);
  h.querySelector("[data-x=ok]").addEventListener("click",ok);h.querySelector("#col-r").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();ok()}});
}
async function cambiaColeccion(vieja,nueva){ // nueva = null: borrar (con las de dentro). 3.31: por colCambia, con «Deshacer»
  cerrarHoja(true);let r;
  try{r=await colCambia(c=>COL.dentro(c,vieja)?(nueva?nueva+c.slice(vieja.length):null):c)}catch(x){toast("No se ha podido guardar; las colecciones siguen como estaban");return}
  if(r)toast(nueva?"Colección cambiada":"Colección borrada; los libros siguen en la biblioteca",{label:"Deshacer",fn:async()=>{await r.deshaz();toast("Deshecho")}});
}
function nuevaColeccion(padre){
  const cols=coleccionesDe();
  const h=abrirHoja("Nueva colección",`<label class="lab" for="col-nn">Nombre</label><input type="text" id="col-nn" maxlength="40" placeholder="Por ejemplo: Derecho, Novela…" autocomplete="off">
    ${cols.length?`<label class="lab" for="col-np">Dentro de</label><select id="col-np">${opcionesArbol(cols,padre||"","Ninguna (colección principal)")}</select>`:""}
    ${LIBROS.length?`<h3>Libros que entran</h3><div class="col-l">${LIBROS.slice().sort((a,b)=>a.titulo.localeCompare(b.titulo,"es")).map(m=>`<label><input type="checkbox" data-lid="${esc(m.id)}"> ${esc(m.titulo)}</label>`).join("")}</div>`:""}`,
    `<button class="btn primario block" data-x="crear">Crear la colección</button>`);
  setTimeout(()=>h.querySelector("#col-nn").focus(),60);
  h.querySelector("[data-x=crear]").addEventListener("click",async()=>{
    const n=COL.limpia(h.querySelector("#col-nn").value);if(!n){h.querySelector("#col-nn").focus();return}
    const p=h.querySelector("#col-np"),v=COL.junta(p?p.value:"",n);colAlta(v);
    store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),v])]);
    for(const c of h.querySelectorAll("[data-lid]:checked")){const r=await DB.get("libros",c.dataset.lid);r.colecciones=[...new Set([...(r.colecciones||[]),v])];await DB.put("libros",r)}
    avisaCambio();cerrarHoja(true);await renderBiblio();irVista("col",v);toast("Colección «"+n+"» creada");
  });
}
document.querySelectorAll("#lateral,#pestanas").forEach(n=>n.addEventListener("click",e=>{const b=e.target.closest("[data-nav]");if(!b)return;
  if(b.dataset.nav==="nueva-col")return nuevaColeccion();if(b.dataset.nav==="ordena-cols")return abrirOrdenaCols();irVista(b.dataset.nav,b.dataset.ncol,{sitio:true})}));
$("#b-buscar").addEventListener("input",e=>{FILTRO.q=e.target.value;pintaEstante()});
$("#b-vista").addEventListener("click",e=>menuVista(e.currentTarget));
$("#b-filtro").addEventListener("click",e=>menuFiltro(e.currentTarget));
$("#b-elegir").addEventListener("click",()=>selEmpieza());
$("#b-cols").addEventListener("click",e=>{const b=e.target.closest("[data-col],[data-cols],[data-v],[data-vg]");if(!b)return;
  if(b.dataset.cols)abrirColecciones();else if(b.dataset.v)irVista(b.dataset.v);else if(b.dataset.vg)irVista("vg",b.dataset.vg);else irVista("todo")});
$("#inicio").addEventListener("click",e=>{
  if(e.target.closest("[data-ini=objetivo]"))return abrirObjetivos();
  if(e.target.closest("[data-ini=estadisticas]"))return abrirEstadisticas();   // 3.8
  if(e.target.closest("[data-ini=anio]"))return abrirEstadisticas(new Date().getFullYear()-1);   // 3.32
  if(e.target.closest("[data-ini=anio-x]")){store.set("bib.anio-visto",new Date().getFullYear()-1);e.target.closest(".ini-anio").remove();$("#biblio").focus({preventScroll:true});anuncia("Quitado de Inicio");return}
  {const v=e.target.closest("[data-ini-ver]");if(v)return iniVerTodos(v.dataset.iniVer)}
  if(e.target.closest("[data-ini=notas]"))return irVista("notas");
  if(e.target.closest("[data-ini=repasar]"))return typeof vocRepasar==="function"&&vocRepasar();
  if(e.target.closest("[data-ini=repaso]"))return typeof repasarHoy==="function"&&repasarHoy(INI_C.length&&INI_C.every(m=>repHechoHoy(m)));   // 3.17
  if(e.target.closest("[data-ini=repaso-mas]"))return typeof repOpciones==="function"&&repOpciones();
  if(e.target.closest("[data-ini=citas]")){const d=store.get("bib.citas-dia",{}),k=hoyK();store.set("bib.citas-dia",{k,n:(d.k===k?(+d.n||0):0)+1});
    return inicioExtras($("#inicio")).then(()=>{const b=$("#inicio [data-ini=citas]");if(b)b.focus({preventScroll:true})})}
  const ir=e.target.closest("[data-ini-ir]");if(ir){const m=INI_M.find(x=>x.id===ir.dataset.iniIr)||(typeof INI_C!=="undefined"?INI_C.find(x=>x.id===ir.dataset.iniIr):null);if(m&&typeof ngIr==="function")ngIr(m);return}
  const a=e.target.closest("[data-abrir]");if(a){abrirLibro(a.dataset.abrir);return}
  const m=e.target.closest("[data-mas]");if(m)opcionesLibro(m.dataset.mas,m);
});
/* Recordatorio de copia de seguridad: si hay subrayados y la última copia es vieja (o no hay ninguna y ya hay bastante que perder) */
function avisoCopia(n,ant){
  const c=$("#aviso-copia"),um=store.get("bib.ultima-copia",0),uc=store.get("bib.copia-carp",0),u=Math.max(um,uc),pos=store.get("bib.copia-pospuesta",0),D=864e5,ahora=Date.now();
  const toca=n>0&&ahora>pos&&(u?ahora-u>30*D:(n>=10||ahora-ant>7*D));
  if(!toca){c.innerHTML="";return}
  c.innerHTML=`<div class="aviso" role="note"><div><b>${icono("disco")}${!u?"Aún no has guardado ninguna copia de tus subrayados.":uc>um?`Tu carpeta «_subrayados» no se pone al día desde hace ${Math.floor((ahora-u)/D)} días.`:`Tu última copia de seguridad es de hace ${Math.floor((ahora-u)/D)} días.`}</b><br>${nubeConectada()?"Están en este dispositivo y en tu servidor de sincronización, pero no en un archivo tuyo.":"Ahora solo están en este dispositivo."}${uc>um?" Abre Biblioteca en el ordenador con la carpeta conectada, o haz una copia aquí.":""}</div><button class="btn" data-x="copia">Hacer copia</button><button class="x" data-x="luego" aria-label="Recordármelo más adelante">×</button></div>`;
}
/* 3.24: un solo aviso cada vez, el más importante; al quitarlo sale el siguiente. En Notas, Buscar, Autores y Series, solo el de que
   este dispositivo ha dejado de sincronizarse */
function avisosUno(){
  const nube=$("#aviso-nube"),arch=$("#aviso-arch"),orden=[nube,...(arch.querySelector("[data-carp]")?[arch]:[]),$("#aviso-inst"),$("#aviso-copia"),arch];
  const enLibros=FILTRO.vista==="inicio"||VISTAS_LIB.includes(FILTRO.vista)&&FILTRO.vista!=="buscar";let ya=false;
  for(const a of new Set(orden)){const si=!ya&&!!a.firstElementChild&&(enLibros||a===nube);if(a.hidden!==!si)a.hidden=!si;if(si)ya=true}
}
for(const id of ["aviso-nube","aviso-arch","aviso-inst","aviso-copia"])new MutationObserver(()=>avisosUno()).observe(document.getElementById(id),{childList:true});
function avisoSinArchivo(){
  const c=$("#aviso-arch");if(!c)return;const s=LIBROS.filter(m=>m.sinArchivo&&!lnPuedeBajar(m.id)).length;   // 3.15: los que se bajan solos de tu nube no cuentan
  // carpeta conectada (2.10) a la que el navegador quiere volver a dar permiso
  if(typeof CARP!=="undefined"&&CARP.h&&CARP.permiso&&CARP.permiso!=="granted"){c.innerHTML=`<div class="aviso" role="note"><div><b>${icono("carpeta")}Biblioteca necesita permiso para usar tu carpeta «${esc(CARP.nombre)}».</b><br>Con él une sola los libros que te faltan y pone al día tus subrayados en «_subrayados».</div><button class="btn" data-carp="permiso">Dar permiso</button></div>`;return}
  c.innerHTML=s>store.get("bib.aviso-arch-oculto",0)?`<div class="aviso" role="note"><div><b>${icono("carpeta")}${s===1?"Un libro de tu biblioteca no tiene":s+" libros de tu biblioteca no tienen"} el archivo en este dispositivo.</b><br>Aparecen en gris. Elige sus archivos (puedes elegir varios a la vez) y cada uno se une solo a su libro, con sus subrayados.${!nubeConectada()||LN.sinR2?"":LN.llave?" Tampoco están en tu nube.":" O actívalos en Ajustes › Libros en tu nube y se bajarán al tocarlos."}</div>
    <label class="btn">Elegir archivos<input type="file" accept="${ACEPTA}" multiple id="f-arch" class="f-oc"></label><button class="x" data-x="ocultar" aria-label="Ocultar este aviso">×</button></div>`:"";
}
$("#aviso-arch").addEventListener("change",async e=>{if(e.target.id!=="f-arch")return;const fs=[...e.target.files];e.target.value="";await unirVarios(fs)});
/* varios archivos elegidos a la vez: cada uno se une a su libro sin archivo (o entra como libro nuevo) */
async function unirVarios(fs){
  const antes=new Set(LIBROS.filter(m=>m.sinArchivo).map(m=>m.id));let unidos=0,otros=0;
  if(fs.length>1)return anadirVarios(fs.map(f=>({f})));   // 3.27: una sola ventana
  for(const f of fs){const id=await anadirLibro(f,{silencio:true});if(id&&antes.has(id))unidos++;else if(id)otros++}
  await renderBiblio();toast(unidos||otros?`${unidos?unidos+(unidos===1?" libro unido a su ficha":" libros unidos a sus fichas"):""}${unidos&&otros?" y ":""}${otros?otros+(otros===1?" libro nuevo":" libros nuevos"):""}`:"No se ha añadido ningún libro")}
$("#aviso-arch").addEventListener("click",e=>{const b=e.target.closest("[data-x=ocultar]");if(!b)return;store.set("bib.aviso-arch-oculto",LIBROS.filter(m=>m.sinArchivo&&!lnPuedeBajar(m.id)).length);avisoSinArchivo()});
$("#aviso-copia").addEventListener("click",async e=>{const b=e.target.closest("[data-x]");if(!b)return;
  if(b.dataset.x==="copia")await exportarCopia(false);else store.set("bib.copia-pospuesta",Date.now()+7*864e5);
  renderBiblio()});
$("#estante").addEventListener("click",e=>{
  const a=e.target.closest("[data-abrir]");if(a){if(SEL.on)selToca(a.dataset.abrir);else abrirLibro(a.dataset.abrir);return}
  const m=e.target.closest("[data-mas]");if(m)opcionesLibro(m.dataset.mas,m);
});
async function opcionesLibro(id,btn){
  const m=await DB.get("libros",id);if(!m)return;
  const n=(await DB.marcasDe(id)).length;
  const h=abrirHoja(esc(m.titulo),`<p class="hint">${esc(m.autor||"")}${m.autor?" · ":""}${esc(textoProgreso(m))}${!m.terminado&&!esNuevo(m)&&restoLibro(m)?" · quedan "+duracion(restoLibro(m)):""}</p>
    ${ubicHtml(m,true)}${lnDondeHtml(m)}
    <div class="lista-b"><button class="btn block primario" data-x="leer">${m.sinArchivo?(lnPuedeBajar(m.id)?"Bajar de tu nube y leer":"Elegir el archivo para leerlo"):esNuevo(m)?"Empezar a leer":"Seguir leyendo"}</button>
    <div class="acc4" role="group" aria-label="Acciones del libro">
    <button class="btn" data-x="resumen" aria-label="Resumen${n?` ${n} subrayado${n===1?"":"s"}`:" de subrayados"}"><span data-i="resumen"></span>Resumen${n?` <small>${n}</small>`:""}</button>
    ${m.terminado?"":`<button class="btn" data-x="paraleer" aria-pressed="${!!m.paraLeer}" aria-label="${m.paraLeer?"Para leer: quitar de «Para leer»":"Para leer: añadir a «Para leer»"}"><span data-i="paraleer"></span>Para leer</button>`}
    <button class="btn" data-x="terminado" aria-pressed="${!!m.terminado}" aria-label="${m.terminado?"Terminado: marcar como no terminado":"Terminado: marcar como terminado"}"><span data-i="terminado"></span>Terminado</button>
    <button class="btn" data-x="cols" aria-label="Colecciones${(m.colecciones||[]).length?": "+esc(m.colecciones.join(", ")):""}"><span data-i="coleccion"></span>Colecciones${(m.colecciones||[]).length?` <small>${m.colecciones.length}</small>`:""}</button></div>
    ${autoresDe(m).slice(0,2).map(a=>`<button class="btn block" data-x="autor" data-k="${esc(claveNombre(a))}"><span data-i="persona"></span>Libros de ${esc(a)}</button>`).join("")}
    ${m.serie?`<button class="btn block" data-x="serie" data-k="${esc(claveNombre(m.serie))}"><span data-i="serie"></span>Serie «${esc(m.serie)}»${m.serieN?" · nº "+esc(String(m.serieN).replace(".",",")):""}</button>`:""}
    <button class="btn block" data-x="cua" aria-label="Notas del libro y valoración${m.cua&&m.cua.v?": "+m.cua.v+" de 5":""}"><span data-i="notas"></span>Notas del libro y valoración${m.cua&&m.cua.v?` <small aria-hidden="true">${estrellas(m.cua.v)}</small>`:""}</button>
    <button class="btn block" data-x="datos"><span data-i="lapiz"></span>Datos del libro</button>
    <details class="quitar-d"><summary class="btn block peligro">Quitar…</summary>
    ${m.sinArchivo?"":`<button class="btn block" data-x="sin-arch">Quitar solo de este dispositivo</button>`}
    <button class="btn block peligro" data-x="quitar">Quitar de la biblioteca</button></details></div>`,null,null,{ancla:btn});
  ultimoFoco=btn;enlazaUbic(h,m);
  h.addEventListener("click",async e=>{
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="leer"){cerrarHoja(true);abrirLibro(id)}
    else if(x.dataset.x==="datos"){cerrarHoja(true);editarDatos(id,btn)}
    else if(x.dataset.x==="cua"){cerrarHoja(true);abrirCuaderno(id,btn)}
    else if(x.dataset.x==="autor"||x.dataset.x==="serie"){cerrarHoja(true);irVista(x.dataset.x==="autor"?"aut":"ser",x.dataset.k)}
    else if(x.dataset.x==="sin-arch"){quitarDeAqui(m)}
    else if(x.dataset.x==="resumen"){cerrarHoja(true);location.hash="#resumen/"+id}
    else if(x.dataset.x==="paraleer"){m.paraLeer=!m.paraLeer;m.estT=Date.now();await DB.parche(id,r=>{r.paraLeer=m.paraLeer;r.estT=m.estT});cerrarHoja(true);await renderBiblio();toast(m.paraLeer?"Añadido a «Para leer»":"Quitado de «Para leer»")}
    else if(x.dataset.x==="terminado"){m.terminado=m.terminado?0:Date.now();if(m.terminado)m.paraLeer=false;m.estT=Date.now();await DB.parche(id,r=>{r.terminado=m.terminado;r.paraLeer=m.paraLeer;r.estT=m.estT});cerrarHoja(true);await renderBiblio();if(m.terminado)ofreceCierre(id,"Marcado como terminado");else toast("Ya no está en «Terminados»")}
    else if(x.dataset.x==="cols")editarColecciones(id);
    else if(x.dataset.x==="quitar"){
      const h2=abrirHoja("¿Quitar este libro?",`<p>Se quitará <b>«${esc(m.titulo)}»</b> de tu biblioteca${nubeConectada()?", en este dispositivo y en los demás que tengas sincronizados":""}. El archivo original (en iCloud Drive o donde lo tengas) no se toca.</p>${m.sinArchivo?"":`<p class="hint">Si solo quieres liberar sitio aquí, usa mejor «Quitar solo de este dispositivo».</p>`}${n?`<p>Tiene <b>${n}</b> subrayado${n===1?"":"s"}. Si los guardas, volverán solos cuando añadas otra vez este mismo libro. Si los quitas, quedan ${PAPEL.DIAS} días en la Papelera.</p>`:""}`,
        (n?`<button class="btn block primario" data-borrar="libro">Quitar y guardar los subrayados</button><button class="btn block peligro" data-borrar="todo" style="margin-top:8px">Quitar el libro y sus subrayados</button>`:`<button class="btn block peligro" data-borrar="todo">Sí, quitar el libro</button>`)+`<button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h2.addEventListener("click",async e2=>{const b=e2.target.closest("[data-borrar]");if(!b)return;const todo=b.dataset.borrar==="todo";
        await quitarLibroYa(m,todo);cerrarHoja(true);await renderBiblio();toast(todo||!n?"Libro quitado":"Libro quitado; sus subrayados quedan guardados")});
    }
  });
}
/* quita un libro de la biblioteca (en todos los dispositivos); con todo=false sus subrayados quedan guardados y vuelven si se añade otra vez */
async function quitarLibroYa(m,todo){const id=m.id,q=store.get("bib.quitados",{});
  if(todo)delete q[id];else q[id]={titulo:m.titulo,pos:m.pos,prog:m.prog,resumen:m.resumen,marcadores:m.marcadores||[],colecciones:m.colecciones||[],paraLeer:!!m.paraLeer,terminado:m.terminado||0,estT:m.estT||0,cua:m.cua||null,fecha:Date.now(),quitado:1};
  store.set("bib.quitados",q);ponFuera(id);
  await DB.borrarLibro(id,todo);portadas.delete(id);if(todo&&PREF.lector.fsLibro[id]){delete PREF.lector.fsLibro[id];guardaPref()}}
function abrirLibro(id){const m=LIBROS.find(x=>x.id===id);if(m&&m.sinArchivo&&lnPuedeBajar(id))return lnAbrir(id);if(m&&m.sinArchivo)return hojaSinArchivo(id);location.hash=(m&&m.tipo==="pdf"?"#pdf/":"#leer/")+id}
async function quitarDeAqui(m){
  const b=await DB.get("archivos",m.id),mb=b&&b.size?Math.max(1,Math.round(b.size/1048576)):0;
  const h=abrirHoja("¿Quitar solo de este dispositivo?",`<p>Se borra de aquí el archivo de <b>«${esc(m.titulo)}»</b>${mb?` (${mb} MB)`:""} para liberar sitio.</p>
    <p>El libro <b>sigue en tu biblioteca</b>, con sus subrayados, notas, marcadores y la página por la que vas${nubeConectada()?", y en tus otros dispositivos no cambia nada":""}. ${lnEnNube(m.id)?"Está en tu nube: para leerlo otra vez aquí, tócalo y se baja solo.":"Aparecerá en gris; para leerlo otra vez aquí, tócalo y elige su archivo."}</p>`,
    `<button class="btn block primario" data-x="si">Quitar de este dispositivo</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
  h.querySelector("[data-x=si]").addEventListener("click",async()=>{await quitarArchivo(m.id);portadas.delete(m.id);cerrarHoja(true);await renderBiblio();toast("Quitado de este dispositivo; sigue en tu biblioteca")});
}
/* Hoja de un libro sin archivo: elegir su archivo (se comprueba que es el mismo libro), bajarlo del servidor si aún está allí,
   ver el resumen o quitarlo de la biblioteca */
async function hojaSinArchivo(id){
  const m=await DB.get("libros",id);if(!m)return;
  const n=(await DB.marcasDe(id)).length;
  const h=abrirHoja(esc(m.titulo),`<p class="hint">${esc(m.autor||"")}${m.autor?" · ":""}${esc(textoProgreso(m))}</p>
    <p>Este libro está en tu biblioteca, pero <b>su archivo no está en este dispositivo</b>. ${n?`Sus ${n} subrayado${n===1?"":"s"}, las notas y la página por la que vas están guardados`:"La página por la que vas está guardada"}: al elegir el archivo, sigues donde lo dejaste.</p>
    ${ubicHtml(m,true)}${lnDondeHtml(m)}
    ${lnPuedeBajar(id)?`<button class="btn block primario" data-x="ln-bajar">${icono("nube")}Bajarlo de tu nube</button>`:""}
    <p class="hint">Búscalo ahí al tocar «Elegir el archivo» (en el selector también puedes escribir su nombre en la lupa). Tiene que ser el mismo archivo: otra edición del libro no vale.</p>
    <div class="lista-b"><label class="btn block primario">Elegir el archivo<input type="file" accept="${ACEPTA}" id="f-este" class="f-oc"></label>
    <div id="sa-srv"></div>
    ${n?`<button class="btn block" data-x="resumen">Resumen de subrayados (${n})</button>`:""}
    <button class="btn block" data-x="opciones">Más opciones</button></div>
    <p class="hint">Consejo: con <b>Añadir libro</b> puedes elegir varios archivos a la vez; cada uno se une solo a su libro.</p>`,
    `<button class="btn block" data-cerrar="1">Cerrar</button>`);
  // Mientras el servidor aún guarde libros (hasta que se limpie), se puede bajar de allí
  if(nubeConectada())nubePide("/info").then(r=>r.ok?r.json():null).then(j=>{const c=h.querySelector("#sa-srv");
    if(c&&j&&(j.libros||[]).some(x=>x.id===id))c.innerHTML=`<button class="btn block" data-x="srv">Bajarlo de tu servidor</button>`}).catch(()=>{});
  enlazaUbic(h,m);
  h.querySelector("#f-este").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(f)await unirArchivo(m,f)});
  h.addEventListener("click",async e=>{const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="resumen"){cerrarHoja(true);location.hash="#resumen/"+id}
    else if(x.dataset.x==="ln-bajar"){cerrarHoja(true);lnAbrir(id)}
    else if(x.dataset.x==="opciones"){cerrarHoja(true);opcionesLibro(id,x)}
    else if(x.dataset.x==="srv"){x.disabled=true;x.textContent="Bajando…";
      try{const r=await nubePide("/libro/"+id,{espera:900000});if(!r.ok)throw await nubeError(r);
        const blob=await r.blob();cerrarHoja(true);await unirArchivo(m,new File([blob],(m.archivo||m.titulo+".epub"),{type:"application/epub+zip"}))}
      catch(err){x.disabled=false;x.textContent="Bajarlo de tu servidor";toast(err.message||"No se ha podido bajar")}}
  });
}
async function unirArchivo(m,f){
  let id=null;try{id=await hashDe(await f.arrayBuffer())}catch(e){}
  if(id===m.id){const ok=await anadirLibro(f);if(ok===m.id)location.hash="#leer/"+m.id;return}
  const h=abrirHoja("Ese archivo no es este libro",`<p><b>«${esc(f.name)}»</b> no es exactamente el archivo de <b>«${esc(m.titulo)}»</b>: puede ser otra edición, o el mismo libro retocado.</p>
    <p class="hint">Los subrayados van unidos al archivo exacto, para que cada uno caiga en su sitio. Si eliges otro archivo, entra en la biblioteca como un libro aparte, sin estos subrayados.</p>`,
    `<label class="btn block primario">Elegir otro archivo<input type="file" accept="${ACEPTA}" id="f-otro" class="f-oc"></label>
     <button class="btn block" data-x="aparte" style="margin-top:8px">Añadirlo como libro aparte</button>
     <button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
  h.querySelector("#f-otro").addEventListener("change",async e=>{const g=e.target.files[0];e.target.value="";if(g){cerrarHoja(true);await unirArchivo(m,g)}});
  h.querySelector("[data-x=aparte]").addEventListener("click",async()=>{cerrarHoja(true);await anadirLibro(f)});
}
async function editarColecciones(id){
  const m=await DB.get("libros",id);if(!m)return;
  const lista=COL.arbol([...coleccionesDe(),...(m.colecciones||[])]);
  const h=abrirHoja("Colecciones",`<p class="hint">«${esc(m.titulo)}»</p><div class="col-l" id="col-l"></div>
    <label class="lab" for="col-n">Nueva colección</label><div class="busca-f"><input type="text" id="col-n" maxlength="40" placeholder="Por ejemplo: Derecho, Novela…" autocomplete="off"><button class="btn" data-x="nueva">Añadir</button></div>`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`);
  const pinta=()=>{h.querySelector("#col-l").innerHTML=lista.length?lista.map(c=>`<label style="--niv:${COL.nivel(c)}"><input type="checkbox" data-c="${esc(c)}" ${(m.colecciones||[]).includes(c)?"checked":""}> ${esc(COL.nombre(c))}${COL.nivel(c)?`<span class="sr">, dentro de ${esc(COL.padre(c))}</span>`:""}</label>`).join(""):`<p class="hint">Todavía no hay colecciones. Crea la primera aquí abajo.</p>`};
  let col0=new Set(m.colecciones||[]);
  const guarda=async()=>{const ahora=new Set(m.colecciones),mas=[...ahora].filter(c=>!col0.has(c)),menos=[...col0].filter(c=>!ahora.has(c));col0=ahora;   // 3.24: solo lo que cambia
    await DB.parche(id,r=>{const s=new Set(r.colecciones||[]);mas.forEach(c=>s.add(c));menos.forEach(c=>s.delete(c));r.colecciones=[...s]});LIBROS=LIBROS.map(x=>x.id===m.id?{...x,colecciones:m.colecciones}:x);pintaEstante()};
  pinta();
  h.addEventListener("change",e=>{const c=e.target.dataset&&e.target.dataset.c;if(c==null)return;const st=new Set(m.colecciones||[]);if(e.target.checked)st.add(c);else st.delete(c);m.colecciones=[...st];guarda()});
  const nueva=()=>{const i=h.querySelector("#col-n"),v=COL.limpia(i.value);if(!v)return;colAlta(v);store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),v])]);if(!lista.includes(v)){lista.push(v);lista.splice(0,lista.length,...COL.arbol(lista))}m.colecciones=[...new Set([...(m.colecciones||[]),v])];i.value="";pinta();guarda();toast("Añadido a «"+v+"»")};
  h.querySelector("[data-x=nueva]").addEventListener("click",nueva);
  h.querySelector("#col-n").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();nueva()}});
}
$("#f-libro").addEventListener("change",async e=>{
  const fs=[...e.target.files];e.target.value="";
  await anadirVarios(fs.map(f=>({f})),{col:colAbierta()});   // 3.27 (anadir.js)
});
// Por qué no se ha podido añadir un archivo, dicho de forma que se entienda (3.27)
function motivoNo(err,nombre){
  if(err&&(err.name==="QuotaExceededError"||/quota/i.test(err.message||"")))return "No queda sitio en este dispositivo para guardarlo.";
  const m=err&&err.message||"";
  if(/no es un libro EPUB/.test(m)&&/\.cbz$/i.test(nombre||""))return "Este cómic no tiene ninguna imagen que enseñar.";
  if(/^(Corrupted zip|End of data|Can't find end)/i.test(m)||/central directory/i.test(m))return "El archivo está dañado o incompleto. Prueba a descargarlo otra vez.";
  return m||"No se ha podido leer.";
}
/* o.lote (3.27): objeto donde apuntar qué ha pasado ({estado:"nuevo"|"ya"|"unido", titulo, motivo}); entonces no abre ventanas ni repinta */
async function anadirLibro(file,o={}){
  if(o.fondo)return anadirLibroFondo(file,o);
  const lote=o.lote||null,cierra=()=>{if(!lote)cerrarHoja(true)},apunta=(estado,titulo)=>{if(lote){lote.estado=estado;lote.titulo=titulo}};
  if(!lote)abrirHoja("Preparando el libro",`<p id="imp-t">Leyendo «${esc(file.name)}»…</p><div class="barra-p" style="height:8px"><i id="imp-b" style="width:3%"></i></div>`,null);
  try{
    const buf=await file.arrayBuffer(),fmt=typeof tipoArchivo==="function"?await tipoArchivo(buf):"";
    if(fmt==="pdf"||fmt==="cbz"||(!fmt&&typeof esPDF==="function"&&esPDF(buf))){cierra();return anadirPDF(file,buf,o)}   // 3.0: los PDF van por su camino; 3.4: los cómics CBZ también (se pasan a PDF al abrirlos)
    if(!fmt)throw new Error(/\.(epub|cbz)$/i.test(file.name)?"El archivo está dañado o incompleto. Prueba a descargarlo otra vez.":/\.(mobi|azw3?|kfx)$/i.test(file.name)?"Es un libro de Kindle (MOBI o AZW) y Biblioteca no sabe leerlo.":"Biblioteca no sabe leer este archivo.");
    const id=await hashDe(buf);
    const ya=await DB.get("libros",id);
    if(ya&&!ya.sinArchivo&&await DB.get("archivos",id)){cierra();apunta("ya",ya.titulo);if(!o.silencio)toast("Ese libro ya estaba en la biblioteca");return id}
    const r=await EPUB.importar(buf,(i,n)=>{const b=lote?null:$("#imp-b");if(b){b.style.width=Math.round(5+90*i/n)+"%";$("#imp-t").textContent=`Preparando el libro… capítulo ${i} de ${n}`}});
    if(r.vacio)throw new Error("Este EPUB no tiene texto ni imágenes: no hay nada que leer.");   // 3.27
    const por=await EPUB.portada(r.libro);
    const cum=[];let t=0;r.longs.forEach(n=>{cum.push(t);t+=n});
    const rec={id,titulo:r.meta.titulo,autor:r.meta.autor,idioma:r.meta.idioma,...metaOrden(r.meta),nCap:r.longs.length,longs:r.longs,total:t,toc:r.toc,portada:por,limpieza:r.limpieza,pl:r.pl||[],
      anadido:Date.now(),alta:Date.now(),ultimo:Date.now(),pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true},marcadores:[],colecciones:[]};
    quitaFuera(id);
    const q=store.get("bib.quitados",{}),prev=q[id]; // se había quitado guardando los subrayados
    if(prev){Object.assign(rec,{pos:prev.pos||rec.pos,prog:prev.prog||0,resumen:prev.resumen||rec.resumen,marcadores:prev.marcadores||[],colecciones:prev.colecciones||[],paraLeer:!!prev.paraLeer,terminado:prev.terminado||0,estT:prev.estT||0,cua:normCua(prev.cua)||undefined,abierto:true});delete q[id];store.set("bib.quitados",q)}
    rec.archivo=file.name||"";rec.tam=buf.byteLength;
    if(fmt==="txt"||fmt==="md"){rec.fmt=fmt;if(!r.meta.titulo||r.meta.titulo==="Sin título")rec.titulo=nombreSinExt(file.name)||"Sin título"}   // 3.4: TXT y Markdown
    if(ya)Object.assign(rec,usuarioDe(ya));aplicaEd(rec);   // tenía ficha sin archivo: sigue donde se dejó, con todo lo suyo
    await DB.put("archivos",new Blob([buf],{type:rec.fmt?"text/plain":"application/epub+zip"}),id);
    await DB.put("libros",rec);
    const nm=(await DB.marcasDe(id)).length;
    apunta(ya?"unido":"nuevo",rec.titulo);if(lote)return id;
    if(ya){cerrarHoja(true);await renderBiblio();if(!o.silencio)toast("«"+rec.titulo+"» ya está en este dispositivo"+(nm?`, con sus ${nm} subrayado${nm===1?"":"s"}`:"")+". Sigues donde lo dejaste.");return id}
    cerrarHoja(true);await renderBiblio();
    if(!o.silencio)toast("«"+rec.titulo+"» añadido"+(nm?`, con ${nm} subrayado${nm===1?"":"s"} recuperado${nm===1?"":"s"}`:""));
    return id;
  }catch(err){
    if(lote){lote.motivo=motivoNo(err,file.name);return null}
    cerrarHoja(true);
    abrirHoja("No se ha podido añadir",`<p>${esc(file.name)}: ${esc(motivoNo(err,file.name))}</p><p class="hint">${err&&(err.name==="QuotaExceededError"||/quota/i.test(err.message||""))?"No queda sitio en este dispositivo para guardar el libro. Libera espacio (por ejemplo, con «Quitar solo de este dispositivo» en libros que no estés leyendo) y vuelve a intentarlo.":"Se pueden abrir libros EPUB sin protección (sin DRM), PDF, texto (TXT y Markdown) y cómics CBZ. Los libros comprados en tiendas con protección, y los de Kindle (MOBI, AZW), no se pueden abrir."}</p>`);
  }
}

// Igual que anadirLibro, sin ventanas ni avisos: la usa la sincronización para traer libros de otro dispositivo
async function anadirLibroFondo(file){
  try{
    const buf=await file.arrayBuffer(),fmt=typeof tipoArchivo==="function"?await tipoArchivo(buf):"";
    if(fmt==="pdf"||fmt==="cbz"||(!fmt&&typeof esPDF==="function"&&esPDF(buf)))return anadirPDF(file,buf,{fondo:true,silencio:true});
    if(!fmt)return null;
    const id=await hashDe(buf);
    const ya=await DB.get("libros",id);
    if(ya&&!ya.sinArchivo&&await DB.get("archivos",id))return id;
    const r=await EPUB.importar(buf,()=>{}),por=await EPUB.portada(r.libro);
    let t=0;r.longs.forEach(n=>{t+=n});
    const rec={id,titulo:r.meta.titulo,autor:r.meta.autor,idioma:r.meta.idioma,...metaOrden(r.meta),nCap:r.longs.length,longs:r.longs,total:t,toc:r.toc,portada:por,limpieza:r.limpieza,pl:r.pl||[],
      anadido:Date.now(),alta:Date.now(),ultimo:0,pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true},marcadores:[],colecciones:[]};
    const q=store.get("bib.quitados",{}),prev=q[id];
    if(prev){Object.assign(rec,{pos:prev.pos||rec.pos,prog:prev.prog||0,resumen:prev.resumen||rec.resumen,marcadores:prev.marcadores||[],colecciones:prev.colecciones||[],paraLeer:!!prev.paraLeer,terminado:prev.terminado||0,estT:prev.estT||0,cua:normCua(prev.cua)||undefined,abierto:true});delete q[id];store.set("bib.quitados",q)}
    rec.archivo=file.name||"";rec.tam=buf.byteLength;
    if(fmt==="txt"||fmt==="md"){rec.fmt=fmt;if(!r.meta.titulo||r.meta.titulo==="Sin título")rec.titulo=nombreSinExt(file.name)||"Sin título"}
    if(ya)Object.assign(rec,usuarioDe(ya));aplicaEd(rec);
    await DB.put("archivos",new Blob([buf],{type:rec.fmt?"text/plain":"application/epub+zip"}),id);
    await DB.put("libros",rec);
    return id;
  }catch(e){return null}
}
/* LIBROS SIN ARCHIVO (2.9). Un libro de la biblioteca cuyo archivo no está en este dispositivo: su ficha (título, índice,
   página, marcadores, resumen, colecciones…) llega con la sincronización y se guarda en «libros» con «sinArchivo».
   No se suben ni se bajan libros: al elegir el archivo (de iCloud Drive, por ejemplo) se une solo a su ficha, porque
   el libro se reconoce por la huella de su contenido. Los subrayados están en «marcas», como los de cualquier libro. */
const USUARIO=["pos","prog","ultimo","anadido","resumen","marcadores","colecciones","paraLeer","terminado","estT","abierto","tiempo","ubic","ubicA","ubicT","ed","cua","xr","colM"];
/* Dónde está el archivo (2.16): nota de texto en la ficha del libro («ubic»). La rellena sola el ordenador con la carpeta
   conectada (ubicA: puesta por la app; no pisa nunca una nota escrita a mano) y se puede escribir en las opciones del libro.
   Viaja con la sincronización y las copias: gana la cambiada más tarde (ubicT). */
const ubicDe=l=>l&&typeof l.ubic==="string"&&l.ubic.trim()?{ubic:l.ubic.slice(0,300),ubicA:!!l.ubicA,ubicT:+l.ubicT||0}:{};
function ubicHtml(m,editar){
  const u=(m.ubic||"").trim();
  return `<div class="ubic"><p class="hint ubic-t">${icono("ubic")}<b>Dónde está el archivo:</b> ${u?esc(u):"sin apuntar"}${m.archivo?`<br>Se llama <b>«${esc(m.archivo)}»</b>`:""}${u&&m.ubicA?`<br><small>Lo apuntó el ordenador con la carpeta conectada (en el iPad o el iPhone, la misma carpeta de iCloud Drive).</small>`:""}</p>
    ${editar?`<details class="ubic-ed"><summary>${u?"Cambiar la nota":"Apuntar dónde está"}</summary><label class="lab" for="ubic-i">Dónde está el archivo</label><textarea id="ubic-i" rows="2" maxlength="300" placeholder="Por ejemplo: iCloud Drive › Biblioteca › Libros › Historia">${esc(m.ubic||"")}</textarea><button class="btn" data-ubic="guardar">Guardar la nota</button></details>`:""}</div>`;
}
function enlazaUbic(h,m,repinta){
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-ubic]");if(!b)return;
    const v=h.querySelector("#ubic-i").value.replace(/\s+/g," ").trim();
    const x=await DB.get("libros",m.id);if(!x)return;x.ubic=v;x.ubicA=false;x.ubicT=Date.now();await DB.put("libros",x);Object.assign(m,{ubic:v,ubicA:false,ubicT:x.ubicT});
    if(L&&L.id===m.id)Object.assign(L,{ubic:v,ubicA:false,ubicT:x.ubicT});
    const c=h.querySelector(".ubic");if(c)c.outerHTML=ubicHtml(m,true);
    toast(v?"Nota guardada":"Nota quitada");avisaCambio();if(repinta)repinta()});
}
const usuarioDe=m=>{const o={};USUARIO.forEach(k=>{if(m[k]!==undefined)o[k]=m[k]});return o};
const tocCorto=t=>(t||[]).slice(0,400).map(x=>({label:String(x.label||"").slice(0,120),cap:+x.cap||0,off:+x.off||0,nivel:+x.nivel||0}));
function fichaDe(l,bl){
  bl=bl||{};
  return aplicaEd({ed:normEd(l.ed)||undefined,id:l.id,titulo:l.titulo||"Libro sin título",autor:limpiaAutor(l.autor||""),idioma:l.idioma||"",archivo:l.archivo||"",tam:+l.tam||0,...metaOrden(l),
    nCap:+l.nCap||(l.longs||[]).length||0,longs:Array.isArray(l.longs)?l.longs:[],total:+l.total||0,toc:tocCorto(l.toc),pl:[],
    anadido:l.anadido||Date.now(),...(+l.alta?{alta:+l.alta}:{}),ultimo:l.ultimo||0,pos:l.pos||{cap:0,off:0},prog:l.prog||0,
    resumen:l.resumen||{intro:"",agrupar:"capitulos",notas:true},
    marcadores:(l.marcadores||[]).filter(x=>x&&!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0))),colecciones:l.colecciones||[],...(l.colM&&typeof l.colM==="object"?{colM:colMUne(l.colM)}:{}),
    paraLeer:!!l.paraLeer,terminado:l.terminado||0,estT:+l.estT||0,abierto:!!l.abierto,tiempo:+l.tiempo||0,...ubicDe(l),cua:normCua(l.cua)||undefined,...(l.tipo==="pdf"?{tipo:"pdf",nPag:+l.nPag||0}:{}),...(/^(txt|md|cbz)$/.test(l.fmt||"")?{fmt:l.fmt}:{}),sinArchivo:true});
}
// Quitar solo el archivo de este dispositivo (para liberar sitio): el libro sigue en la biblioteca con todo lo suyo
async function quitarArchivo(id){
  const m=await DB.get("libros",id);if(!m)return;
  await DB.del("archivos",id);m.sinArchivo=true;await DB.put("libros",m);
}
// Hasta la 2.8 la ficha de un libro que no estaba aquí se guardaba en «bib.quitados»: pasa a ser un libro sin archivo
// (también al fusionar: un dispositivo que aún tenga la 2.8 las sigue mandando así). Las de libros quitados a propósito, no.
async function fichasDeQuitados(callado){
  const q=store.get("bib.quitados",{}),fl=store.get("bib.fuera",{}),ya=new Set((await DB.crudo("libros")).map(x=>x.id));let n=0;
  for(const [id,prev] of Object.entries(q)){if(ya.has(id)||fl[id]||!prev||prev.quitado)continue;
    await DB.put("libros",{...fichaDe({...prev,id,ultimo:prev.fecha||0}),...(callado?{_fus:1}:{})});delete q[id];n++}
  if(n)store.set("bib.quitados",q);
  return n;
}
// 2.10: el tamaño de cada archivo, para encontrar el libro en la carpeta conectada sin leer todos los archivos
async function migrarTam(){
  if(store.get("bib.tam-v",0)>=1)return;let n=0;
  for(const r of await DB.crudo("libros")){if(r.tam||r.sinArchivo)continue;const b=await DB.get("archivos",r.id);if(!b||!b.size)continue;
    const g=await DB.get("libros",r.id);if(!g)continue;g.tam=b.size;if(L&&L.id===g.id)L.tam=b.size;await DB.put("libros",g);n++}
  store.set("bib.tam-v",1);
}
async function migrarFichas(){
  if(store.get("bib.fichas-v",0)>=1)return;
  const n=await fichasDeQuitados();store.set("bib.fichas-v",1);
  store.set("bib.nube-sucio",1);   // sube el estado con los datos nuevos de cada libro (índice, capítulos) para las fichas de los demás
  if(n)await renderBiblio();
}
/* Libros quitados a propósito («bib.fuera»: id → cuándo). Con la sincronización se quitan también en los demás
   dispositivos, salvo que allí se hayan añadido después. Si vuelves a añadir el libro, se borra la marca. */
/* 2.36.1: «alta» es cuándo entró el libro en la biblioteca (o volvió a entrar). No vale «anadido»: Importar de Libros de Apple
   lo pone en la fecha del primer subrayado, y un libro quitado antes y luego importado se volvía a quitar al sincronizar. */
const entroDespues=(m,ts)=>Math.max(+m.anadido||0,+m.alta||0)>ts;
function quitaFuera(id){const f=store.get("bib.fuera",{});if(f[id]){delete f[id];store.set("bib.fuera",f)}}
function ponFuera(id){const f=store.get("bib.fuera",{}),ahora=Date.now();f[id]=ahora;for(const k of Object.keys(f))if(ahora-f[k]>365*864e5)delete f[k];store.set("bib.fuera",f)}
// Vuelve a leer los subrayados del libro abierto (tras traer cambios de otro dispositivo)
async function recargaMarcasLector(){
  if(!L||!lector)return;
  MARC=new Map();(await DB.marcasDe(L.id)).forEach(m=>{if(!MARC.has(m.cap))MARC.set(m.cap,[]);MARC.get(m.cap).push(m)});
  MARC.forEach(l=>l.sort((a,b)=>a.ini-b.ini));
  // 3.24: también en el capítulo que se está viendo (antes lo que llegaba de otro dispositivo no salía hasta cambiar de capítulo)
  try{if(lector.cap>=0&&lector.T&&!lector.cargando){lector.setMarcas(MARC.get(lector.cap)||[]);if(lector.asas&&!lector.marcas.some(m=>m.id===lector.asas.id))lector.quitaAsas()}pintaMapa()}catch(e){}
}

