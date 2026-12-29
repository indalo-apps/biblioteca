/* Biblioteca · 2.21 (y 2.22, letras con varias caras): al leer (pantalla encendida, más oscuro, hora discreta, ampliar imágenes, aviso de otro dispositivo),
   tu propia letra y abrir directamente donde ibas.
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Va después de app.js y paneles.js: usa PREF, L, lector, store, toast… solo cuando se le llama. */
"use strict";

/* ---------- ajustes nuevos ---------- */
(()=>{const P=PREF.lector;
  if(P.despierta===undefined)P.despierta=true;     // pantalla encendida mientras se lee
  if(!(+P.atenua>=0&&+P.atenua<=.8))P.atenua=0;     // más oscuro que el brillo mínimo (0 = nada)
  if(P.calido===undefined)P.calido=false;          // tono cálido en esa capa
  if(P.hora===undefined)P.hora=false;              // hora discreta con las barras escondidas
  if(P.completa===undefined)P.completa=false;      // 3.18: leer a pantalla completa (sin la barra del sistema: hora, batería…)
  if(P.flechasCap===undefined)P.flechasCap=true;   // 2.29: flechas « » para saltar de capítulo, junto al número de página
  if(!PREF.alAbrir)PREF.alAbrir="biblioteca";      // al abrir la app: «biblioteca» o «libro» (el último)
})();

/* ---------- este dispositivo (para el aviso «ibas por… en el iPad») ---------- */
const DISP_ID=(()=>{let i=store.get("bib.disp-id","");if(!i){i=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);store.set("bib.disp-id",i)}return i})();
const DISP=(()=>{const u=navigator.userAgent||"",ipad=/iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);
  return ipad?"iPad":/iPhone|iPod/.test(u)?"iPhone":/Android/.test(u)?"móvil":/Macintosh|Mac OS X/.test(u)?"Mac":"ordenador"})();
const dispTexto=n=>!n?"otro dispositivo":(n===DISP?"otro "+n:"el "+n);

/* ---------- pantalla siempre encendida (Screen Wake Lock) ---------- */
const DESP={lock:null,t:null,pidiendo:false};
const DESP_MIN=10;   // minutos sin tocar nada: se suelta para no gastar batería si el libro se queda abierto
const despiertaPuede=()=>"wakeLock" in navigator;
// 3.2: hay un libro a la vista (EPUB o PDF)
const leyendo=()=>(!!L&&!$("#lector").hidden)||(typeof VP!=="undefined"&&!!VP.doc&&!!document.getElementById("visor-pdf")&&!document.getElementById("visor-pdf").hidden);
async function despiertaPide(){
  if(!PREF.lector.despierta||!despiertaPuede()||document.hidden||!leyendo()||DESP.lock||DESP.pidiendo)return;
  DESP.pidiendo=true;
  try{const l=await navigator.wakeLock.request("screen");DESP.lock=l;l.addEventListener("release",()=>{if(DESP.lock===l)DESP.lock=null})}catch(e){}
  finally{DESP.pidiendo=false}
}
function despiertaSuelta(){clearTimeout(DESP.t);const l=DESP.lock;DESP.lock=null;if(l)l.release().catch(()=>{})}
function despiertaToque(){if(!leyendo())return;clearTimeout(DESP.t);despiertaPide();DESP.t=setTimeout(despiertaSuelta,DESP_MIN*60000)}
["pointerdown","keydown","wheel"].forEach(n=>$("#lector").addEventListener(n,()=>despiertaToque(),{passive:true}));
document.addEventListener("visibilitychange",()=>{if(document.hidden)despiertaSuelta();else despiertaToque()});

/* ---------- más oscuro y hora ---------- */
function pintaPantalla(){
  const P=PREF.lector;
  // 3.2: lo mismo en el lector de EPUB (#lt-…) y en el de PDF (#vp-…)
  for(const [ia,ih,ic] of [["#lt-atenua","#lt-hora","#lector"],["#vp-atenua","#vp-hora","#visor-pdf"]]){const a=$(ia),h=$(ih);
    if(a){a.hidden=!(+P.atenua>0||P.calido);a.style.setProperty("--atenua",String(+P.atenua||0));a.classList.toggle("calido",!!P.calido)}
    if(h){const ver=!!P.hora&&!P.completa;h.hidden=!ver;$(ic).classList.toggle("con-hora",ver)}
    const c=$(ic);if(c)c.classList.toggle("completa",!!P.completa)}   // 3.18.1: sin capítulo arriba ni página abajo (también en el iPhone)   // 3.18: a pantalla completa, sin hora
  ponHora();
}
function ponHora(){const t=new Date().toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
  for(const s of ["#lt-hora","#vp-hora"]){const h=$(s);if(h&&!h.hidden&&h.textContent!==t)h.textContent=t}}
setInterval(()=>{if(leyendo()&&!document.hidden)ponHora()},15000);

/* ---------- 3.18: pantalla completa (Fullscreen API) ----------
   Al abrir un libro con «Leer a pantalla completa» se pide la pantalla completa: desaparece la barra del sistema (hora,
   batería, cobertura) y la del navegador. Hace falta un toque, así que se pide al abrir el libro (el toque en la portada) y,
   si no ha podido ser (por ejemplo, al abrirse solo el último libro), con el primer toque en la página. Al cerrar el libro
   se sale. En el iPhone Safari no deja a ninguna web ponerse a pantalla completa (solo los vídeos). */
const compPuede=()=>!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
const compActiva=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
const COMP={pendiente:false};
function compPide(){
  if(!PREF.lector.completa||!compPuede()||compActiva())return;
  const d=document.documentElement,f=d.requestFullscreen||d.webkitRequestFullscreen;
  try{const r=f.call(d,{navigationUI:"hide"});COMP.pendiente=false;if(r&&r.catch)r.catch(()=>{COMP.pendiente=true})}catch(e){COMP.pendiente=true}
}
function compSal(){if(!compActiva())return;const f=document.exitFullscreen||document.webkitExitFullscreen;try{const r=f.call(document);if(r&&r.catch)r.catch(()=>{})}catch(e){}}
const enLector=()=>/^#(leer|pdf)\//.test(location.hash);
addEventListener("hashchange",()=>{if(enLector()){COMP.pendiente=!!PREF.lector.completa;compPide()}else compSal()});
// si no se ha podido al abrir, con el primer toque en la página (una vez por libro: si sales tú, no se vuelve a pedir)
addEventListener("pointerup",()=>{if(COMP.pendiente&&enLector()&&leyendo()){COMP.pendiente=false;compPide()}},true);
["fullscreenchange","webkitfullscreenchange"].forEach(n=>document.addEventListener(n,()=>{pintaPantalla()}));

/* ---------- al abrir y cerrar un libro (lo llama app.js) ---------- */
function extrasAbrir(){pintaPantalla();despiertaToque();letraAvisoFalta();if(PREF.lector.completa&&!compActiva()){COMP.pendiente=true;compPide()}}
function extrasCerrar(){despiertaSuelta();cierraOtro();cierraZoom();if(!enLector())compSal()}

/* ---------- aviso de otro dispositivo ---------- */
// La posición de cada libro lleva de qué dispositivo viene (posD, posN). Al fusionar, si llega una posición de otro
// dispositivo, la de este se guarda aparte («posAqui», solo aquí) y al abrir el libro se pregunta, en vez de saltar.
const absDe=(cap,off)=>(L.cum[cap]||0)+(off||0);
function lejos(a,b){return !!(a&&b)&&Math.abs(absDe(a.cap,a.off)-absDe(b.cap,b.off))>cpp()}
// Devuelve dónde abrir y, si hace falta, el aviso
function posInicial(m){
  const otra=m.pos,pa=m.posAqui,aqui=pa&&pa.pos;
  delete m.posAqui;
  if(!aqui||!otra||!m.posD||m.posD===DISP_ID||!lejos(aqui,otra))return {pos:otra||aqui||{cap:0,off:0},aviso:null};
  const aviso={pos:otra,prog:m.prog,n:m.posN||""};
  m.pos=aqui;if(pa.prog!=null)m.prog=pa.prog;
  return {pos:aqui,aviso};
}
let OTRO=null;
function textoPag(p){const imp=impresaDe(p.cap,p.off);return "la p. "+(imp||Math.min(pagTotal(),pagDe(p.cap,p.off)))}
function muestraOtro(av){
  if(!L||!lector||!av||!av.pos)return;
  OTRO=av;const b=$("#lt-otro");
  const pct=Math.min(100,Math.round(100*absDe(av.pos.cap,av.pos.off)/Math.max(1,L.total)));
  const delante=absDe(av.pos.cap,av.pos.off)>absDe(lector.cap,lector.offActual());
  $("#lt-otro-t").textContent=`Ibas por ${textoPag(av.pos)} (${pct} %) en ${dispTexto(av.n)}${delante?"":", más atrás"}. ¿Quieres ir?`;
  b.hidden=false;
}
function cierraOtro(){OTRO=null;const b=$("#lt-otro");if(b)b.hidden=true}
$("#lt-otro").addEventListener("click",async e=>{
  const x=e.target.closest("[data-a]");if(!x)return;
  const av=OTRO;cierraOtro();
  if(x.dataset.a==="otro-ir"&&av&&lector)await irA(Math.min(av.pos.cap,L.nCap-1),av.pos.off);   // deja «Volver a donde estaba»
});
// Mientras el libro está abierto: lo llama la fusión cuando llega otra posición más reciente de otro dispositivo
function otroEnVivo(l){
  if(!L||!lector||lector.cap<0||!l||!l.pos||!l.posD||l.posD===DISP_ID)return;
  const aqui={cap:lector.cap,off:lector.offActual()};
  if(lejos(aqui,l.pos))muestraOtro({pos:l.pos,prog:l.prog,n:l.posN||""});
}

/* ---------- ampliar imágenes ---------- */
const ZM={s:1,x:0,y:0,p:new Map(),d0:0,s0:1,x0:0,y0:0,t:0,foco:null};
function abrirZoom(src,alt){
  const z=$("#zoom");ZM.foco=document.activeElement;
  const im=z.querySelector("img");im.src=src;im.alt=alt||"Imagen del libro";
  ZM.s=1;ZM.x=0;ZM.y=0;ZM.p.clear();zoomPinta();
  z.hidden=false;document.body.classList.add("con-zoom");
  setTimeout(()=>z.querySelector(".xbtn").focus({preventScroll:true}),30);
}
function cierraZoom(){const z=$("#zoom");if(!z||z.hidden)return;z.hidden=true;document.body.classList.remove("con-zoom");z.querySelector("img").removeAttribute("src");
  if(ZM.foco&&document.contains(ZM.foco))try{ZM.foco.focus({preventScroll:true})}catch(_){}}
function zoomPinta(){const im=$("#zoom img");im.style.transform=`translate(${ZM.x}px,${ZM.y}px) scale(${ZM.s})`;$("#zoom").classList.toggle("ampliada",ZM.s>1.01)}
function zoomA(s,cx,cy){   // amplía manteniendo quieto el punto (cx,cy) de la pantalla
  const z=$("#zoom").getBoundingClientRect(),ox=cx-(z.left+z.width/2),oy=cy-(z.top+z.height/2);
  s=Math.max(1,Math.min(6,s));const k=s/ZM.s;
  ZM.x=ox-(ox-ZM.x)*k;ZM.y=oy-(oy-ZM.y)*k;ZM.s=s;if(s<=1.01){ZM.s=1;ZM.x=0;ZM.y=0}zoomPinta();
}
(()=>{
  const z=$("#zoom");
  z.addEventListener("click",e=>{if(e.target.closest(".xbtn"))cierraZoom()});
  z.addEventListener("keydown",e=>{
    e.stopPropagation();   // las teclas no llegan al lector (Escape cerraría el libro; las flechas pasarían la página)
    if(e.key==="Escape"){e.preventDefault();cierraZoom()}
    else if(e.key==="+"||e.key==="="){const r=z.getBoundingClientRect();zoomA(ZM.s*1.4,r.left+r.width/2,r.top+r.height/2)}
    else if(e.key==="-"){const r=z.getBoundingClientRect();zoomA(ZM.s/1.4,r.left+r.width/2,r.top+r.height/2)}
    else if(e.key==="Tab"){e.preventDefault();z.querySelector(".xbtn").focus()}
  });
  z.addEventListener("wheel",e=>{e.preventDefault();zoomA(ZM.s*(e.deltaY<0?1.15:1/1.15),e.clientX,e.clientY)},{passive:false});
  z.addEventListener("pointerdown",e=>{
    if(e.target.closest(".xbtn"))return;
    z.setPointerCapture&&z.setPointerCapture(e.pointerId);
    ZM.p.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY});
    if(ZM.p.size===2){const [a,b]=[...ZM.p.values()];ZM.d0=Math.hypot(a.x-b.x,a.y-b.y);ZM.s0=ZM.s}
    ZM.x0=ZM.x;ZM.y0=ZM.y;
  });
  z.addEventListener("pointermove",e=>{
    const p=ZM.p.get(e.pointerId);if(!p)return;const px=p.x,py=p.y;p.x=e.clientX;p.y=e.clientY;
    if(ZM.p.size>=2){const [a,b]=[...ZM.p.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(ZM.d0>0)zoomA(ZM.s0*d/ZM.d0,(a.x+b.x)/2,(a.y+b.y)/2);return}
    if(ZM.s>1){ZM.x+=p.x-px;ZM.y+=p.y-py;zoomPinta()}
    else{const dy=p.y-p.y0;$("#zoom img").style.transform=`translateY(${Math.max(0,dy)}px)`;z.style.setProperty("--fuera",String(Math.min(1,Math.max(0,dy)/240)))}
  });
  const fin=e=>{
    const p=ZM.p.get(e.pointerId);if(!p)return;ZM.p.delete(e.pointerId);
    if(ZM.p.size===1){const q=[...ZM.p.values()][0];q.x0=q.x;q.y0=q.y}
    z.style.setProperty("--fuera","0");
    if(ZM.s<=1&&ZM.p.size===0){
      const dy=p.y-p.y0,dx=p.x-p.x0;
      if(dy>110&&Math.abs(dx)<dy){cierraZoom();return}   // deslizar hacia abajo: cerrar
      zoomPinta();
    }
    if(Math.hypot(p.x-p.x0,p.y-p.y0)<8&&ZM.p.size===0){   // doble toque: ampliar o volver
      const ahora=Date.now();if(ahora-ZM.t<320){zoomA(ZM.s>1?1:2.5,p.x,p.y);ZM.t=0}else ZM.t=ahora}
  };
  z.addEventListener("pointerup",fin);z.addEventListener("pointercancel",fin);
})();
function tocaImagen(im){
  if(!im||!im.currentSrc&&!im.src)return false;
  abrirZoom(im.currentSrc||im.src,im.alt);return true;
}

/* 3.24: una tabla más ancha que la página se corta; al tocarla (o con Intro) se ve entera, y se desliza de lado */
function verTabla(t){
  const h=abrirHoja("Tabla",`<div class="tabla-v" tabindex="0" role="region" aria-label="Tabla entera: se desliza de lado"></div>`,null,null,{clase:"h-tabla"}),c=t.cloneNode(true);
  c.classList.remove("ancha");c.removeAttribute("tabindex");c.removeAttribute("id");c.querySelectorAll("[id]").forEach(x=>x.removeAttribute("id"));h.querySelector(".tabla-v").appendChild(c);
}

/* ---------- tu propia letra ---------- */
// Cada letra que eliges (.ttf, .otf, .woff, .woff2) se guarda en este dispositivo (IndexedDB «biblioteca-letras») y se añade
// a FUENTES como «u-<familia>». Desde la 2.22 una letra es una familia con varias caras: se pueden elegir a la vez varios
// archivos (Regular, Italic, Bold, BoldItalic… o los «VariableFont») y cada uno se registra con su grosor y su estilo,
// así la cursiva y la negrita del libro son las de verdad y no imitadas. La familia, el grosor y el estilo salen del
// nombre del archivo («Literata-BoldItalic.ttf» → Literata, 700, cursiva), así la misma letra tiene el mismo nombre en
// todos tus dispositivos. Lo que viaja con la sincronización es la letra elegida, no los archivos.
const LETRAS=(()=>{
  const abre=()=>idbAbre("biblioteca-letras",1,d=>d.createObjectStore("l",{keyPath:"id"}));
  const tx=async(modo,f)=>{const d=await abre();return new Promise((ok,no)=>{const t=d.transaction("l",modo),s=t.objectStore("l");const r=f(s);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})};
  return {todas:()=>tx("readonly",s=>s.getAll()).then(l=>l||[]).catch(()=>[]),
    pon:v=>tx("readwrite",s=>s.put(v)),quita:id=>tx("readwrite",s=>s.delete(id)),listas:null};
})();
const PESOS={thin:100,hairline:100,extralight:200,ultralight:200,light:300,regular:400,normal:400,book:400,roman:400,medium:500,semibold:600,demibold:600,bold:700,extrabold:800,ultrabold:800,black:900,heavy:900};
const RX_CARA=/^(.*?)[-_ ]+((?:thin|hairline|extra ?light|ultra ?light|light|regular|normal|book|roman|medium|semi ?bold|demi ?bold|bold|extra ?bold|ultra ?bold|black|heavy)?\s*(?:italic|oblique)?)$/i;
// «Literata_18pt-BoldItalic.ttf» → {familia:"Literata", peso:"700", estilo:"italic"}; las «VariableFont» llevan todos los grosores
function caraDe(archivo){
  let n=String(archivo||"").replace(/\.(ttf|otf|woff2?)$/i,"").trim();
  const variable=/variable|\[[^\]]*wght[^\]]*\]|[-_]VF$/i.test(n);
  n=n.replace(/[-_ ]?VariableFont.*$/i,"").replace(/\[[^\]]*\]/g,"").replace(/[-_]VF$/i,"").trim();
  let fam=n,pt="",ital=false;
  const m=n.match(RX_CARA);
  if(m&&m[2]){fam=m[1];const t=m[2].toLowerCase().replace(/\s+/g,"");ital=/italic|oblique/.test(t);pt=t.replace(/italic|oblique/,"")}
  fam=fam.replace(/[-_ ]\d+pt$/i,"").replace(/[_]+/g," ").replace(/\s+/g," ").trim().slice(0,40)||"Mi letra";
  return {familia:fam,peso:variable?"100 900":String(PESOS[pt]||400),estilo:ital?"italic":"normal"};
}
const nombreLetra=n=>caraDe(n).familia;
const idLetra=fam=>"u-"+(plano(String(fam||"")).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"letra");
const NOM_PESO={100:"Finísima",200:"Muy fina",300:"Fina",400:"Regular",500:"Media",600:"Seminegrita",700:"Negrita",800:"Muy negrita",900:"Negra"};
const nombreCara=c=>c.peso==="100 900"?(c.estilo==="italic"?"Cursiva (todos los grosores)":"Todos los grosores"):
  (c.estilo==="italic"?(c.peso==="400"?"Cursiva":(NOM_PESO[c.peso]||c.peso)+" cursiva"):(NOM_PESO[c.peso]||c.peso));
const ordenCaras=l=>l.slice().sort((a,b)=>(a.estilo==="italic")-(b.estilo==="italic")||parseInt(a.peso)-parseInt(b.peso));
const LETRA_CARGADA=new Map();   // id → [FontFace]
async function cargaLetra(r){
  const fam="BibL-"+r.id.slice(2),caras=[];
  for(const c of r.caras||[]){const ff=new FontFace(fam,await c.blob.arrayBuffer(),{weight:c.peso||"400",style:c.estilo||"normal"});await ff.load();caras.push(ff)}
  if(!caras.length)throw new Error("sin caras");
  for(const ff of LETRA_CARGADA.get(r.id)||[])try{document.fonts.delete(ff)}catch(_){}
  caras.forEach(ff=>document.fonts.add(ff));LETRA_CARGADA.set(r.id,caras);
  FUENTES[r.id]={nombre:r.nombre,css:`"${fam}",Georgia,serif`,propia:true,caras:ordenCaras(r.caras).map(nombreCara)};
}
// Letras guardadas antes de la 2.22: un solo archivo, con el nombre entero («Literata-Regular») como letra.
// Pasan a familia («Literata») con una cara; si era la elegida, se cambia y se recuerda el nombre viejo para la sincronización.
const LETRA_ALIAS=store.get("bib.letras-alias",{});
async function migraLetra(r){
  if(Array.isArray(r.caras))return r;
  const c=caraDe(r.nombre+".ttf"),id=idLetra(c.familia);
  const n={id,nombre:c.familia,caras:[{peso:c.peso,estilo:c.estilo,blob:r.blob,archivo:r.nombre}],fecha:r.fecha||Date.now()};
  try{await LETRAS.pon(n);if(id!==r.id)await LETRAS.quita(r.id)}catch(e){}
  if(id!==r.id){LETRA_ALIAS[r.id]=id;store.set("bib.letras-alias",LETRA_ALIAS);
    const P=PREF.lector;if(P.fuente===r.id){P.fuente=id;P.fuenteN=c.familia;P.fuenteT=Date.now();guardaPref()}}
  return n;
}
// 2.25: Literata va dentro de la app; se cargan sus cuatro caras antes de maquetar si es la elegida, y si se elige luego,
// se vuelve a maquetar en cuanto llegan (para que las páginas se cuenten con su medida y no con la de Georgia)
const LITERATA=Promise.all(["400 16px","italic 400 16px","700 16px","italic 700 16px"].map(f=>document.fonts.load(f+' "Literata App"'))).catch(()=>[]);
LITERATA.then(()=>{if(PREF.lector.fuente==="literata"&&L&&lector)aplicaPrefLector(true)});
LETRAS.listas=(async()=>{
  if(PREF.lector.fuente==="literata")await LITERATA;
  const l=[];for(const r of await LETRAS.todas())l.push(await migraLetra(r));
  const porId=new Map();for(const r of l){const y=porId.get(r.id);if(y){for(const c of r.caras)if(!y.caras.some(x=>x.peso===c.peso&&x.estilo===c.estilo))y.caras.push(c)}else porId.set(r.id,r)}
  for(const r of porId.values()){try{await cargaLetra(r)}catch(e){}}
})();
const letraFalta=()=>{const f=PREF.lector.fuente;return /^u-/.test(f||"")&&!FUENTES[f]};
function letraAvisoFalta(){
  if(!letraFalta())return;
  toast(`La letra «${PREF.lector.fuenteN||"tuya"}» no está en este dispositivo`,{label:"Elegir archivos",fn:()=>eligeLetra()});
}
function eligeLetra(){
  const i=document.createElement("input");i.type="file";i.multiple=true;i.accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2";
  i.addEventListener("change",async()=>{const f=[...(i.files||[])];if(f.length)await anadeLetra(f)});
  i.click();
}
// Añade uno o varios archivos: se agrupan por familia y se juntan con las caras que ya tuviera esa letra
async function anadeLetra(archivos,sinElegir){
  archivos=(Array.isArray(archivos)?archivos:[archivos]).filter(Boolean);
  const malos=archivos.filter(f=>!/\.(ttf|otf|woff2?)$/i.test(f.name)),grandes=archivos.filter(f=>f.size>12*1024*1024);
  archivos=archivos.filter(f=>!malos.includes(f)&&!grandes.includes(f));
  if(!archivos.length){toast(grandes.length?"Ese archivo de letra es demasiado grande (más de 12 MB)":"Elige archivos de letra .ttf, .otf, .woff o .woff2");return false}
  const P=PREF.lector,fams=new Map();
  for(const f of archivos){const c=caraDe(f.name);if(!fams.has(c.familia))fams.set(c.familia,[]);fams.get(c.familia).push({...c,blob:f,archivo:f.name})}
  // si falta la letra elegida y se elige una sola familia, se reconoce como esa aunque los archivos se llamen distinto
  const falta=letraFalta()&&!sinElegir&&fams.size===1;
  const guardadas=await LETRAS.todas(),hechas=[];
  for(const [familia,caras] of fams){
    let id=idLetra(familia),nombre=familia;
    if(falta&&id!==P.fuente){id=P.fuente;nombre=P.fuenteN||familia}
    const ya=guardadas.find(r=>r.id===id),r={id,nombre,caras:Array.isArray(ya&&ya.caras)?ya.caras.slice():[],fecha:Date.now()};
    for(const c of caras){const {familia:_,...cara}=c;r.caras=r.caras.filter(x=>!(x.peso===cara.peso&&x.estilo===cara.estilo));r.caras.push(cara)}
    try{await cargaLetra(r)}catch(e){toast(`No he podido leer «${caras[0].archivo}»: puede que el archivo esté dañado`);continue}
    try{await LETRAS.pon(r)}catch(e){toast("No se ha podido guardar la letra en este dispositivo");continue}
    hechas.push({r,nuevas:caras})
  }
  if(!hechas.length)return false;
  const prim=hechas[0].r;
  if(!sinElegir){P.fuente=prim.id;P.fuenteN=prim.nombre;P.fuenteT=Date.now();guardaPref();avisaCambio()}
  if(L&&lector)aplicaPrefLector(true);
  const h=document.querySelector(".sheet.aa");if(h)abrirTexto();
  toast(hechas.map(x=>`«${x.r.nombre}»: ${ordenCaras(x.nuevas).map(nombreCara).join(", ").toLowerCase()}`).join(" · ")+(malos.length?` (${malos.length} archivo${malos.length>1?"s":""} no era${malos.length>1?"n":""} de letra)`:""));
  return true;
}
async function quitaLetra(id){
  const n=(FUENTES[id]||{}).nombre||"";
  await LETRAS.quita(id).catch(()=>{});
  for(const ff of LETRA_CARGADA.get(id)||[])try{document.fonts.delete(ff)}catch(_){}
  LETRA_CARGADA.delete(id);delete FUENTES[id];
  const P=PREF.lector;if(P.fuente===id){P.fuente="tema";P.fuenteN="";P.fuenteT=Date.now();guardaPref();avisaCambio()}
  if(L&&lector)aplicaPrefLector(true);
  abrirTexto();toast(`Letra «${n}» quitada de este dispositivo`);
}
// Aa › Personalizar texto: lo que va debajo de los tipos de letra
function letrasAaHTML(){
  const P=PREF.lector,propias=Object.entries(FUENTES).filter(([,f])=>f.propia);
  const falta=letraFalta()?`<button class="btn block aa-falta" data-lfalta="1">⚠ «${esc(P.fuenteN||"Tu letra")}» no está en este dispositivo · Elegir archivos</button>`:"";
  return `${falta}<div class="fila aa-letras"><button class="btn" data-lnueva="1"><span data-i="mas"></span><span>Añadir letra…</span></button></div>
    ${propias.length?`<div class="hint" id="aa-lp">Tus letras</div><ul class="aa-lp" aria-labelledby="aa-lp">${propias.map(([k,f])=>`<li><span><span style="font-family:${ffAttr(f.css)}">${esc(f.nombre)}</span>${f.caras&&f.caras.length?`<small class="aa-caras">${esc(f.caras.join(" · "))}</small>`:""}</span><button class="btn" data-lquita="${esc(k)}" aria-label="Quitar la letra ${esc(f.nombre)} de este dispositivo">Quitar</button></li>`).join("")}</ul>`:""}
    <details class="aa-ayuda"><summary>Cómo añadir bien una letra</summary>
    <p class="hint">Para que la cursiva y la negrita del libro sean las de la letra y no imitadas, elige a la vez sus archivos Regular, Italic, Bold y BoldItalic (o los dos «VariableFont»). Puedes añadir más archivos de la misma letra cuando quieras: se juntan.</p>
    <p class="hint">Tus letras (.ttf, .otf, .woff) se guardan en este dispositivo. La letra que elijas pasa a tus otros dispositivos; si allí no está, te lo dice para que elijas los archivos.</p></details>`;
}
function letrasAaEnlaza(h){
  h.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.dataset.lnueva||b.dataset.lfalta){e.stopPropagation();eligeLetra()}
    else if(b.dataset.lquita){e.stopPropagation();quitaLetra(b.dataset.lquita)}
  },true);
}
// La letra elegida viaja: datosCopia la manda y la fusión se queda con la más reciente
function letraParaCopia(){const P=PREF.lector;return P.fuenteT?{f:P.fuente,n:P.fuenteN||"",t:P.fuenteT}:null}
function letraFusiona(x){
  const P=PREF.lector;if(!x||typeof x!=="object"||typeof x.f!=="string"||!(+x.t>(P.fuenteT||0)))return;
  P.fuente=(LETRA_ALIAS[x.f]||x.f).slice(0,60);   // 2.22: nombre viejo de una letra de un solo archivo → su familia
  P.fuenteN=String(x.n||"").slice(0,40);P.fuenteT=+x.t;guardaPref();
  if(L&&lector){aplicaPrefLector(true);letraAvisoFalta()}
}

/* ---------- Aa › Pantalla ---------- */
function pantallaAaHTML(){
  const P=PREF.lector,v=Math.round((+P.atenua||0)*100);
  return `<label class="cita-f aa-neg"><input type="checkbox" id="aa-desp" ${P.despierta?"checked":""} ${despiertaPuede()?"":"disabled"} aria-describedby="aa-desp-h"> Mantener la pantalla encendida mientras lees</label>
    <p class="hint" id="aa-desp-h">${despiertaPuede()?`Se apaga sola si no tocas nada en ${DESP_MIN} minutos o al cerrar el libro.`:"Este navegador no lo permite (en el iPhone y el iPad hace falta iOS 16.4 o más)."}</p>
    <div class="hint" id="aa-at">Más oscuro que el brillo mínimo</div>
    <div class="aa-int"><span class="hint" aria-hidden="true">Nada</span><input type="range" id="aa-aten" min="0" max="70" step="5" value="${v}" aria-labelledby="aa-at" aria-valuetext="${v?v+" % más oscuro":"Sin oscurecer"}"><span class="hint" aria-hidden="true">Mucho</span></div>
    <label class="cita-f aa-neg"><input type="checkbox" id="aa-cal" ${P.calido?"checked":""}> Tono cálido (menos luz azul)</label>
    <label class="cita-f aa-neg"><input type="checkbox" id="aa-comp" ${P.completa?"checked":""} aria-describedby="aa-comp-h"> Leer a pantalla completa</label>
    <p class="hint" id="aa-comp-h">Solo el texto: sin el capítulo de arriba ni la página de abajo (salen al tocar en el centro). ${compPuede()?"También sin la hora, la batería ni las barras del sistema y del navegador; se sale al cerrar el libro (o con Esc en el ordenador).":"La hora y la batería del iPhone no se pueden esconder desde una app web; en horizontal se esconden solas."}</p>
    <label class="cita-f aa-neg"><input type="checkbox" id="aa-hora" ${P.hora?"checked":""} aria-describedby="aa-hora-h"> Ver la hora</label>
    <p class="hint" id="aa-hora-h">Pequeña, en una esquina, solo mientras las barras están escondidas (no a pantalla completa).</p>
    <label class="cita-f aa-neg"><input type="checkbox" id="aa-capnav" ${P.flechasCap!==false?"checked":""} aria-describedby="aa-capnav-h"> Flechas para saltar de capítulo</label>
    <p class="hint" id="aa-capnav-h">« y » a los lados del número de página. « vuelve al principio del capítulo y, si ya estás ahí, al anterior.</p>`;
}
function pantallaAaEnlaza(h){
  const P=PREF.lector,g=()=>{guardaPref();pintaPantalla()};
  const d=h.querySelector("#aa-desp");if(d)d.addEventListener("change",()=>{P.despierta=d.checked;guardaPref();if(d.checked)despiertaToque();else despiertaSuelta()});
  const r=h.querySelector("#aa-aten");if(r)r.addEventListener("input",()=>{P.atenua=+r.value/100;r.setAttribute("aria-valuetext",+r.value?r.value+" % más oscuro":"Sin oscurecer");g()});
  const c=h.querySelector("#aa-cal");if(c)c.addEventListener("change",()=>{P.calido=c.checked;g()});
  const fc=h.querySelector("#aa-comp");if(fc)fc.addEventListener("change",()=>{P.completa=fc.checked;guardaPref();pintaPantalla();if(L&&lector&&typeof aplicaPrefLector==="function")aplicaPrefLector(true);if(fc.checked)compPide();else compSal()});   // 3.18
  const o=h.querySelector("#aa-hora");if(o)o.addEventListener("change",()=>{P.hora=o.checked;g()});
  const cn=h.querySelector("#aa-capnav");if(cn)cn.addEventListener("change",()=>{P.flechasCap=cn.checked;guardaPref();pintaCapNav()});
}

/* ---------- abrir directamente donde ibas ---------- */
function alAbrirAjustesHTML(){
  return `<h3>Al abrir la app</h3><div class="seg" role="group" aria-label="Al abrir la app"><button data-alabrir="biblioteca" aria-pressed="${PREF.alAbrir!=="libro"}">Ver la biblioteca</button><button data-alabrir="libro" aria-pressed="${PREF.alAbrir==="libro"}">Ir al último libro</button></div>
    <p class="hint">Con «Ir al último libro», la app se abre en el libro que leíste por última vez, por donde ibas. Si en este dispositivo no está su archivo, verás la biblioteca.</p>${typeof ultVezAjustesHTML==="function"?ultVezAjustesHTML():""}`;
}
function alAbrirEnlaza(h){
  h.addEventListener("click",e=>{const b=e.target.closest("[data-alabrir]");if(!b)return;PREF.alAbrir=b.dataset.alabrir;guardaPref();
    h.querySelectorAll("[data-alabrir]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
}
// En el arranque, antes de la primera ruta: si toca, se entra en el último libro
async function alAbrirApp(){
  if(PREF.alAbrir!=="libro"||location.hash)return;
  try{
    const l=(await DB.todos("libros")).filter(m=>m.ultimo).sort((a,b)=>(b.ultimo||0)-(a.ultimo||0))[0];   // 3.11.1: si al último le falta el archivo, se ve la biblioteca (como dice Ajustes)
    if(!l||l.sinArchivo||!(await DB.get("archivos",l.id)))return;
    history.replaceState(null,"","#leer/"+l.id);
  }catch(e){}
}
