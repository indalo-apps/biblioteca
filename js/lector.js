/* Biblioteca · lector de páginas y subrayado con el dedo. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
let ANCHO_CV=null;   // 2.36: lienzo para medir el ancho de las letras
/* El texto del capítulo se pinta en columnas CSS dentro de la propia página (sin iframes), así que:
   - cada página es una columna; pasar de página es mover el bloque de columnas;
   - NO se usa la selección de texto del sistema (por eso no sale ningún menú): al subrayar, el dedo arrastra sobre las palabras,
     se busca la palabra más cercana al dedo con las cajas de cada palabra y se pinta con la API de resaltado de CSS (CSS.highlights);
   - cada subrayado se guarda como posición dentro del texto del capítulo (inicio y fin). */
const COLORES=[
  {id:"amarillo",nombre:"Importante",css:"#ffd54a",fondo:"rgba(255,213,74,.55)",fondoN:"rgba(255,213,74,.38)"},
  {id:"verde",nombre:"Idea",css:"#6cc07a",fondo:"rgba(108,192,122,.45)",fondoN:"rgba(108,192,122,.34)"},
  {id:"rosa",nombre:"Duda",css:"#ff8fb1",fondo:"rgba(255,143,177,.48)",fondoN:"rgba(255,143,177,.36)"},
  {id:"azul",nombre:"Dato",css:"#6fb1ff",fondo:"rgba(111,177,255,.45)",fondoN:"rgba(111,177,255,.34)"},
  {id:"linea",nombre:"Línea",css:"#d9534f",fondo:"",fondoN:""}
];
COLORES.forEach(c=>{c.css0=c.css});
// 2.15: cada tipo llevaba además una forma (★ ◆ ? #); 3.18: se quitan, a petición del autor, y quedan solo los colores
// (el nombre de cada tipo sigue escrito en la barra, en las listas y para el lector de pantalla)
const SIMBOLO={amarillo:"",verde:"",rosa:"",azul:"",linea:""};
COLORES.forEach(c=>{c.sim=SIMBOLO[c.id]||""});
const muestraCol=(c,cls="")=>`<i class="${cls}${c.id==="linea"?" linea":""}" style="${c.id==="linea"?"":"background:"+c.css}" aria-hidden="true"><b>${c.sim}</b></i>`;
const chipCol=c=>`<span class="chip ${c.id==="linea"?"linea":""}" style="${c.id==="linea"?"":"background:"+c.css}" aria-hidden="true"><b>${c.sim}</b></span>`;
/* Ajustes del subrayado (Aa › Subrayado): se guardan en PREF.lector.sub y se sincronizan entre dispositivos (gana el más reciente, «t») */
const SUB_DEF={int:2,forma:"franja",esq:"redonda",grosor:1,vel:"normal",lapiz:"sub",cols:{},t:0};
const SUB_INT=[.6,.8,1,1.2,1.45];            // intensidad: de «suave» a «fuerte»
const SUB_GROSOR=[.07,.12,.18];               // grosor de la línea, en em
// 3.7: al llegar al borde se pasa de página algo antes (con la barra que se llena para verlo venir); zona del borde más ancha
const SUB_VEL={rapida:{largo:250,borde:[320,620]},normal:{largo:380,borde:[430,820]},pausada:{largo:600,borde:[700,1150]}};
const BORDE_Z=34;
const SUB_ALFA={amarillo:[.55,.34],verde:[.45,.32],rosa:[.45,.32],azul:[.42,.32],borrar:[.3,.3],busca:[.4,.4]};
function normSub(s){
  const o=Object.assign({},SUB_DEF,s&&typeof s==="object"?s:{});
  o.int=Math.max(0,Math.min(4,Math.round(+o.int)||0));if(!(s&&s.int!=null))o.int=SUB_DEF.int;
  if(!["franja","media","linea"].includes(o.forma))o.forma="franja";
  if(!["redonda","recta"].includes(o.esq))o.esq="redonda";
  o.grosor=[0,1,2].includes(+o.grosor)?+o.grosor:1;
  if(!SUB_VEL[o.vel])o.vel="normal";
  if(!["sub","borrar","dedo"].includes(o.lapiz))o.lapiz="sub";   // 2.14: qué hace el Apple Pencil al arrastrar
  const c={};if(o.cols&&typeof o.cols==="object")Object.entries(o.cols).forEach(([k,v])=>{if(COLORES.some(x=>x.id===k)&&/^#[0-9a-f]{6}$/i.test(v))c[k]=v.toLowerCase()});o.cols=c;
  o.t=+o.t||0;return o;
}
/* 3.24: colores que se distinguen por su claridad, del más claro al más oscuro: Importante, Duda, Idea y Dato (Línea ya se distingue por su forma) */
const COLS_CLARIDAD={amarillo:"#ffe94d",rosa:"#ff9ec4",verde:"#3f9d57",azul:"#3a68c8"};
COLORES.forEach(c=>{c.fondo0=c.fondo;c.fondoN0=c.fondoN});
const alfaDe=f=>+((/,\s*([\d.]+)\)$/.exec(f)||[])[1]||.45);
function subColores(s){COLORES.forEach(c=>{c.css=s.cols[c.id]||c.css0;   // 3.24: también en los PDF, que usan «fondo» (antes se quedaban con los de siempre)
  c.fondo=s.cols[c.id]&&c.fondo0?rgbaHex(c.css,alfaDe(c.fondo0)):c.fondo0;c.fondoN=s.cols[c.id]&&c.fondoN0?rgbaHex(c.css,alfaDe(c.fondoN0)):c.fondoN0});document.documentElement.style.setProperty("--c-linea",COLORES.find(c=>c.id==="linea").css)}
function rgbaHex(h,a){const n=parseInt(h.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${Math.max(0,Math.min(1,a)).toFixed(3)})`}
// color de fondo de un subrayado (oscuro = tema oscuro o «Silencio»)
function subFondo(id,s,oscuro){
  const c=COLORES.find(x=>x.id===id),hex=c?c.css:(id==="borrar"?"#dc3c3c":"#ff9628"),m=SUB_INT[s.int];
  if(id==="linea"||(s.forma==="linea"&&c))return rgbaHex(hex,Math.min(1,.62+.1*s.int));
  const a=(SUB_ALFA[id]||[.5,.34])[oscuro?1:0];return rgbaHex(hex,Math.min(.92,a*(c?m:1)));
}
/* 3.26: en oscuro, cada subrayado se pinta para el fondo y la letra de su tema: el relleno, tan fuerte como deja leer la letra
   (4,5 de contraste con ella, hasta 3 con el fondo), y debajo un filo con el color fuerte, que siempre llega a 3. El filo va de más
   claro a más oscuro (Importante, Duda, Idea y Dato), para distinguirlos sin depender del color */
const FILO_OSC={amarillo:"#ffe27a",rosa:"#ff8fb1",verde:"#4aa35c",azul:"#3f78d8",linea:"#e8645f"};
const SUB_CONTR=[1.9,2.4,3,3.4,3.8];
const lumR=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const contr=(a,b)=>{const x=lumR(a),y=lumR(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const rgbHexa=h=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255]};
const mezcla=(a,b,k)=>a.map((v,i)=>v*k+b[i]*(1-k));
function rellenoOsc(hex,bg,fg,meta){const c=rgbHexa(hex);let a=0;for(let k=.04;k<=1;k+=.02){const m=mezcla(c,bg,k);if(contr(m,bg)>meta||contr(fg,m)<4.5)break;a=k}return rgbaHex(hex,a)}
function filoOsc(hex,bg){const c=rgbHexa(hex);let m=c;for(let k=0;k<=1&&contr(m,bg)<3.05;k+=.04)m=mezcla([255,255,255],c,k);return `rgb(${m.map(Math.round).join(",")})`}
function temasOscuros(){
  const out=[],e=document.createElement("div"),num=v=>{const m=(v||"").match(/[\d.]+/g);return m&&m.slice(0,3).map(Number)};e.hidden=true;
  e.style.cssText="background-color:var(--lbg);color:var(--lfg);transition:none";document.body.appendChild(e);
  ["original","silencio","papel","negrita","calma","enfocado"].forEach(t=>["oscuro","claro"].forEach(d=>{if(d==="claro"&&t!=="silencio")return;
    e.dataset.lt=t;e.dataset.ld=d;const cs=getComputedStyle(e),bg=num(cs.backgroundColor),fg=num(cs.color);
    if(bg&&fg&&lumR(bg)<lumR(fg))out.push({s:`#lector[data-lt=${t}]${d==="oscuro"?"[data-ld=oscuro]":":not([data-ld=oscuro])"} #lt-cols `,bg,fg})}));
  e.remove();return out;
}
function cssOscuro(s){
  let t="";temasOscuros().forEach(o=>COLORES.forEach(c=>{
    const filo=filoOsc(s.cols[c.id]||FILO_OSC[c.id],o.bg);
    t+=c.id==="linea"||s.forma==="linea"?`${o.s}.hm-${c.id}{background:${filo}}\n`
      :`${o.s}.hm-${c.id}{background:${rellenoOsc(c.css,o.bg,o.fg,SUB_CONTR[s.int])};box-shadow:inset 0 -.11em 0 ${filo}}\n`}));
  return t;
}
function cssSub(s){
  const sel=(k,dark)=>dark?`#lector[data-ld=oscuro] #lt-cols .hm-${k},#lector[data-lt=silencio] #lt-cols .hm-${k}`:`#lt-cols .hm-${k}`;
  const ids=[...COLORES.map(c=>c.id),"borrar","busca"];let t="";
  ids.forEach(k=>{t+=`${sel(k)}{background:${subFondo(k,s,false)}}\n${sel(k,1)}{background:${subFondo(k,s,true)}}\n`});
  const r=s.esq==="recta"?"1px":(s.forma==="media"?".18em":".24em");
  t+=`#lt-cols .hm{border-radius:${r}}\n#lt-cols .hm.hm-l{border-radius:${s.esq==="recta"?"0":"1em"}}\n`;
  try{t+=cssOscuro(s)}catch(_){}
  return t;
}
// muestra en Aa: el mismo aspecto sobre un texto suelto
function muestraSub(id,s,oscuro){
  const f=subFondo(id,s,oscuro),linea=id==="linea"||s.forma==="linea",g=SUB_GROSOR[s.grosor]+"em",r=linea?(s.esq==="recta"?"0":"1em"):(s.esq==="recta"?"1px":(s.forma==="media"?".18em":".24em"));
  if(linea)return `background:linear-gradient(${f},${f}) left bottom/100% ${g} no-repeat;padding-bottom:.08em`;
  if(s.forma==="media")return `background:linear-gradient(transparent 45%,${f} 45%);border-radius:${r};padding:0 .12em;-webkit-box-decoration-break:clone;box-decoration-break:clone`;
  return `background:${f};border-radius:${r};padding:.06em .12em;-webkit-box-decoration-break:clone;box-decoration-break:clone`;
}
// Tipos de letra: los del iPhone y el Mac (con otros parecidos si no están instalados)
const FUENTES={
  newyork:{nombre:"New York",css:'ui-serif,"New York","Iowan Old Style",Georgia,serif'},
  literata:{nombre:"Literata",css:'"Literata App",Georgia,serif'},   // 2.25: va dentro de la app (letras/), en todos los dispositivos
  athelas:{nombre:"Athelas",css:'Athelas,"Iowan Old Style",Georgia,serif'},
  charter:{nombre:"Charter",css:'Charter,"Bitstream Charter","Charis SIL",Georgia,serif'},
  georgia:{nombre:"Georgia",css:'Georgia,"Times New Roman",serif'},
  iowan:{nombre:"Iowan",css:'"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif'},
  palatino:{nombre:"Palatino",css:'Palatino,"Palatino Linotype","Book Antiqua",Georgia,serif'},
  sf:{nombre:"San Francisco",css:'system-ui,-apple-system,"Helvetica Neue","Segoe UI",Arial,sans-serif'}
};
// 2.15: en Windows y Android no están las letras de Apple; se ocultan las que no hay (salvo la elegida)
const APPLE=/Mac|iPhone|iPad|iPod/.test(navigator.platform||"")||/Mac OS X|iPhone|iPad/.test(navigator.userAgent||"");
const FUENTE_NOMBRE={newyork:"New York",athelas:"Athelas",charter:"Charter",georgia:"Georgia",iowan:"Iowan Old Style",palatino:["Palatino","Palatino Linotype","Book Antiqua"]};
function hayFuente(k){
  if(APPLE||!FUENTE_NOMBRE[k])return true;
  try{const cx=document.createElement("canvas").getContext("2d"),t="mmmmmmmmlli WQ@ 1234";
    return [].concat(FUENTE_NOMBRE[k]).some(n=>["monospace","sans-serif"].some(g=>{cx.font=`40px ${g}`;const a=cx.measureText(t).width;cx.font=`40px "${n}",${g}`;return cx.measureText(t).width!==a}));
  }catch(e){return true}
}
const norm=s=>String(s||"").replace(/\s+/g," ").trim();
const sinBlandos=s=>String(s==null?"":s).replace(/\u00ad/g,"");   // 3.24: sin los guiones blandos que traen algunos libros para partir palabras

const TZ_MIN=150000;   // letras de un capítulo a partir de las que se esconde lo que está lejos
class Lector{
  constructor(o){
    this.stage=o.stage;this.view=o.view;this.cols=o.cols;this.safe=o.safe;this.cb=o.cb||{};
    this.libro=null;this.cap=-1;this.raiz=null;this.T=null;this.tok=null;this.urls=[];
    this.pag=0;this.trans=0;this.npag=1;this.W=300;this.H=500;this.gap=40;this.stride=340;this.vl=0;
    this.modo="off";this.color="amarillo";this.marcas=[];this.pref={fs:20,fuente:"newyork",lh:1,margen:1,justificar:false,negrita:false,dos:true,estilo:"libro",ancho:0,continuo:false,le:0,pe:0,pistas:0};
    this.estiloEl=document.createElement("style");this.estiloEl.id="estilo-libro";document.head.appendChild(this.estiloEl);
    this.cc=null;this.pt=null;this.g=null;this.at=null;this.cargando=false;this.off=0;this.idioma="es";
    this.busca=null;this.salto=null;
    // Los subrayados se pintan siempre con cajas debajo del texto (no con la API de resaltado): Safari no dibuja ::highlight en texto
    // con user-select:none (lo que evita el menú del sistema) y las cajas permiten los ajustes de Aa › Subrayado (forma, esquinas, grosor…).
    this.simple=true;
    this.sub=normSub(null);this.subEl=document.createElement("style");this.subEl.id="estilo-subrayado";document.head.appendChild(this.subEl);this.subEl.textContent=cssSub(this.sub);
    const v=this.view;
    // 3.26: se escucha en toda la pantalla y no solo en la columna de texto: los márgenes también pasan página y sacan las barras
    const st=this.stage;
    st.addEventListener("pointerdown",e=>this.abajo(e));
    st.addEventListener("pointermove",e=>this.mueve(e));
    st.addEventListener("pointerup",e=>this.arriba(e));
    st.addEventListener("pointercancel",e=>this.cancela(e));
    // Desplazamiento continuo: el capítulo se lee bajando con el dedo; al moverse se actualiza la página
    // 3.22: al pararse no se repintan los subrayados (van dentro del texto y se mueven con él)
    v.addEventListener("scroll",()=>{if(!this.continuo)return;this.pt=null;clearTimeout(this.st);this.st=setTimeout(()=>{this.st=0;if(this.continuo&&this.tok){this.pag=this.pagScroll();this.emitir(true)}},140)},{passive:true});
    // Mientras se subraya con el dedo, la página no se desplaza
    // 3.7.2: solo se frena el desplazamiento si de verdad se está subrayando (hay una palabra de partida)
    /* 3.22.7: además, un gesto que empuja el texto contra el borde en el que ya está (tirar hacia abajo en el principio del capítulo,
       o hacia arriba en el final) se anula entero. En el iPad ese gesto se lo queda la página, que rebota, y mientras rebota
       la caja del texto no responde: «se queda bloqueado» unos segundos, y cada nuevo intento alarga el rebote (visto en el
       Registro de parones del iPad de Carlos; fallos 185614, 228907 y 222654 de WebKit). Se decide en el primer movimiento del dedo */
    v.addEventListener("touchmove",e=>{
      const d=this.dz;if(d){d.nm++;if(!e.cancelable)d.nc++}
      if(!this.continuo||(!e.cancelable&&!d))return;
      if(e.cancelable&&this.g&&this.g.m!=="off"&&this.g.a!=null){e.preventDefault();if(d)d.sub=true;return}
      if(!d||e.touches.length!==1)return;
      const y=e.touches[0].clientY,t=e.timeStamp||performance.now();
      if(!d.pasa&&!d.sub&&Math.abs(y-d.y)>24){d.pasa=true;if(this.cb.pasa)this.cb.pasa()}   // 3.26: al seguir leyendo, las barras se quitan
      if(d.tope==null){const dy=y-d.y;if(!dy)return;d.tope=dy>0?d.top<=1:d.top>=d.max-1;if(d.tope)this.llevaEmpieza(d,d.y,d.t)}
      /* 3.23.1: el gesto anulado ya no deja el texto quieto: lo lleva la app. Antes, un solo píxel hacia abajo al apoyar el dedo en el
         principio del capítulo anulaba el gesto entero y, aunque luego se subiera el dedo, el texto no se movía.
         Y si Safari no responde (el dedo ha recorrido más de 24 px en más de 80 ms y el texto sigue en el mismo sitio), también lo lleva la app */
      if(!d.lleva&&this.sinRespuesta(d,y,t)){d.resc=true;this.llevaEmpieza(d,y,t)}
      if(d.lleva){if(e.cancelable)e.preventDefault();this.llevaSigue(d,y,t)}
    },{passive:false});
    /* 3.22.6: se apunta en el Registro de parones (Ajustes › Mantenimiento) cada deslizamiento que no mueve el texto pudiendo moverlo.
       Solo mira (escuchas pasivas): no cambia nada de cómo responde el dedo.
       3.22.8: con más datos para saber quién se queda el gesto: si Safari llegó a empezar un desplazamiento («pan», por el
       pointercancel), qué otra cosa se movió mientras tanto (la página, otra caja), dónde está la página, sobre qué elemento
       cayó el dedo y cuánto hace de la última carga de capítulo. Después de un fallo se apunta también el primer deslizamiento
       que sí responde, para comparar */
    const vv=window.visualViewport,nom=t=>t===document||t===document.documentElement||t===document.body?"página":t.id?"#"+t.id:(String(t.className||"").split(" ")[0]?"."+String(t.className).split(" ")[0]:(t.tagName||"?").toLowerCase());
    const otro=n=>{this.scO={t:performance.now(),n};const d=this.dz;if(d&&!d.otros.includes(n))d.otros.push(n)};
    document.addEventListener("scroll",e=>{if(e.target!==v&&this.continuo&&this.activo())otro(nom(e.target))},{capture:true,passive:true});
    if(vv)vv.addEventListener("scroll",()=>{if(this.continuo&&this.activo())otro("vista")},{passive:true});
    v.addEventListener("pointercancel",()=>{if(this.dz)this.dz.pc=1},{passive:true});
    v.addEventListener("pointerup",()=>{if(this.dz)this.dz.pu=1},{passive:true});
    v.addEventListener("touchstart",e=>{const t=e.touches[0];this.llevaPara();
      this.dz=this.continuo&&e.touches.length===1?{y:t.clientY,top:v.scrollTop,max:v.scrollHeight-v.clientHeight,t:performance.now(),sub:this.modo!=="off",
        nm:0,nc:0,pc:0,pu:0,otros:[],wy:Math.round(window.scrollY),sobre:nom(e.target),lapiz:t.touchType==="stylus"}:null},{passive:true});
    v.addEventListener("touchcancel",()=>{this.dz=null},{passive:true});
    v.addEventListener("touchend",e=>{const d=this.dz;this.dz=null;if(d&&!d.sub&&this.continuo&&!e.touches.length&&e.changedTouches.length)this.llevaSuelta(d,e.changedTouches[0].clientY,e.timeStamp||performance.now());
      if(!d||d.sub||!this.continuo||e.touches.length||!e.changedTouches.length||typeof diagGuarda!=="function")return;
      const dy=e.changedTouches[0].clientY-d.y,mov=v.scrollTop-d.top,podia=dy<0?d.top<d.max-3:d.top>3;
      if(Math.abs(dy)<=60||!podia)return;
      if(d.lleva&&!d.resc)return;   // anulado por ser contra el borde y llevado por la app: no es un fallo
      const falla=!!d.resc||Math.abs(mov)<3;
      if(!falla&&!this.dzFallo)return;   // los que responden solo se apuntan una vez, justo después de un fallo
      this.dzFallo=falla;
      const ahora=performance.now(),seg=x=>x?((ahora-x)/1000).toFixed(1).replace(".",",")+" s":"nunca",doc=document.documentElement;
      let ta="";try{ta=getComputedStyle(v).touchAction+"/"+getComputedStyle(v).overflowY}catch(_){}
      const app=(navigator.standalone===true)||matchMedia("(display-mode: standalone)").matches;
      diagGuarda({t:Date.now(),tipo:falla?"dedo":"dedo-ok",ms:Math.round(ahora-d.t),en:"lector",
        que:`${d.resc?"lo mueve la app · ":""}dedo ${Math.round(dy)} px, texto ${Math.round(mov)} px · posición ${Math.round(d.top)} de ${Math.round(d.max)}${d.top<2?" (principio)":d.top>d.max-2?" (final)":""}${this.cargando?" · cargando capítulo":""}`+
          ` · ${d.pc?"pan":"sin pan"}${d.pu?"+up":""} · movs ${d.nm}${d.nc?" ("+d.nc+" no anulables)":""}${d.lapiz?" · lápiz":""} · sobre ${d.sobre}`+
          ` · página ${Math.round(window.scrollY)}${d.wy!==Math.round(window.scrollY)?" (antes "+d.wy+")":""} de ${doc.scrollHeight-window.innerHeight}${vv?" · vista "+Math.round(vv.offsetTop)+"/"+Math.round(vv.pageTop)+" "+Math.round(vv.height)+"de"+window.innerHeight:""}`+
          ` · se movió: ${d.otros.join(", ")||"nada"}${this.scO&&!d.otros.length?" (antes: "+this.scO.n+" hace "+seg(this.scO.t)+")":""} · capítulo cargado hace ${seg(this.tCap)} · ${app?"app":"Safari"} · ${ta} · ${document.getElementById("lector").className||"-"}`})},{passive:true});
    this.cols.addEventListener("click",e=>{if(e.detail!==0)return;if(e.target.closest(".lt-sigcap"))this.irACap(this.cap+1,"ini");else if(e.target.closest(".lt-antcap"))this.irACap(this.cap-1,"fin")}); // con el teclado
    this.cols.addEventListener("keydown",e=>{const t=e.target;if(e.key==="Enter"&&t.matches&&t.matches("table.ancha")&&this.cb.tabla){e.preventDefault();this.cb.tabla(t)}});
    ["selectstart","contextmenu","dragstart","gesturestart"].forEach(n=>st.addEventListener(n,e=>e.preventDefault()));
    // Si el sistema llegara a seleccionar algo, se quita al instante (así no hay manijas ni menú)
    document.addEventListener("selectionchange",()=>{if(!this.activo())return;const s=getSelection();if(s&&!s.isCollapsed)s.removeAllRanges()});
  }
  activo(){return !document.getElementById("lector").hidden}
  /* ---------- 3.23.1: la app lleva el texto cuando Safari no lo hace ----------
     d es el gesto (this.dz). «lleva»: posición que ha puesto la app; «ms»: últimos movimientos, para la inercia al soltar.
     Si el texto aparece en un sitio que la app no ha puesto, Safari ha vuelto a responder y se le devuelve el gesto. */
  sinRespuesta(d,y,t){
    const dy=y-d.y;if(d.sub||d.devuelto||Math.abs(dy)<24||t-d.t<80||Math.abs(this.view.scrollTop-d.top)>=1)return false;
    return dy<0?d.top<d.max-1:d.top>1;
  }
  llevaEmpieza(d,y,t){d.lleva=true;d.pos=this.view.scrollTop;d.yu=y;d.ms=[[t,y]]}
  llevaPon(d,p){const v=this.view,max=v.scrollHeight-v.clientHeight;d.pos=Math.max(0,Math.min(max,p));v.scrollTop=d.pos;d.puesto=v.scrollTop;return d.pos>0&&d.pos<max}
  llevaSigue(d,y,t){
    if(d.puesto!=null&&Math.abs(this.view.scrollTop-d.puesto)>2&&!d.tope){d.lleva=false;d.devuelto=true;return}
    this.llevaPon(d,d.pos-(y-d.yu));d.yu=y;d.ms.push([t,y]);while(d.ms.length>2&&t-d.ms[0][0]>100)d.ms.shift();
  }
  llevaSuelta(d,y,t){
    if(d.lleva){const a=d.ms[0],vel=t-d.ms[d.ms.length-1][0]<80&&t>a[0]?(a[1]-y)/Math.max(16,t-a[0]):0;this.inercia(vel);return}
    // un deslizamiento tan rápido que no dio tiempo a verlo: si un momento después el texto sigue quieto, sale con la velocidad del dedo
    const dy=y-d.y,ms=t-d.t;if(Math.abs(dy)<40||ms>400||d.devuelto||!(dy<0?d.top<d.max-1:d.top>1))return;
    this.llT=setTimeout(()=>{if(this.continuo&&this.activo()&&!this.cargando&&Math.abs(this.view.scrollTop-d.top)<1){const x={};x.pos=d.top;this.llevaPon(x,d.top-dy);this.inercia(-dy/Math.max(16,ms))}},130);
  }
  inercia(vel){
    if(Math.abs(vel)<.05)return;vel=Math.max(-5,Math.min(5,vel));
    const x={pos:this.view.scrollTop},cap=this.cap;let ant=performance.now();
    const paso=ahora=>{this.llR=0;const dt=Math.min(40,Math.max(1,ahora-ant));ant=ahora;
      if(!this.continuo||!this.activo()||this.cargando||this.cap!==cap||(x.puesto!=null&&Math.abs(this.view.scrollTop-x.puesto)>2))return;
      const sigue=this.llevaPon(x,x.pos+vel*dt);vel*=Math.pow(.998,dt);
      if(sigue&&Math.abs(vel)>.02)this.llR=requestAnimationFrame(paso)};
    this.llR=requestAnimationFrame(paso);
  }
  llevaPara(){clearTimeout(this.llT);if(this.llR){cancelAnimationFrame(this.llR);this.llR=0}}
  // 3.22: en desplazamiento continuo la posición se apunta 140 ms después de pararse; al cerrar o salir de la app se apunta ya
  alDia(){if(!this.continuo||!this.tok||this.cap<0)return;clearTimeout(this.st);this.st=0;this.pag=this.pagScroll();this.emitir(true)}

  setSub(x){this.sub=normSub(x);subColores(this.sub);this.subEl.textContent=cssSub(this.sub);this.pintar()}
  /* Barra de colores a la vista (modo Subrayar): la página se acorta y se vuelve a maquetar sin moverse de donde estás */
  setBarra(on){on=!!on;if(this.barra===on)return;this.barra=on;if(!this.raiz||this.cap<0)return;
    let off=this.tok?this.offActual():0;
    // 3.22: al salir de Subrayar sin haber pasado de página se vuelve al principio de página de antes (la página corta empieza antes
    // y, si no, se retrocedía una página al entrar y salir)
    if(on){this.offBarra={off,cap:this.cap,pag:this.pag}}
    else{const b=this.offBarra;if(b&&b.cap===this.cap&&b.pag===this.pag)off=b.off;this.offBarra=null}
    this.maqueta();
    if(this.continuo){this.scrollAOff(off);this.pag=this.pagScroll()}else{this.pag=this.paginaDe(off);this.mover(false)}
    if(on&&this.offBarra)this.offBarra.pag=this.pag;   // la página corta en la que se queda
    this.pintar();this.emitir()}
  /* ---------- ajustes y medidas ---------- */
  aplicarPref(p,mantener=true){
    const off=mantener&&this.tok?this.offActual():0,estiloAntes=this.pref.estilo;
    Object.assign(this.pref,p||{});
    const c=this.cols.style,q=this.pref;
    c.setProperty("--fs",q.fs+"px");
    // 3.14: con las pistas de palabras, más aire entre renglones para que quepan encima de cada palabra
    const lhv=([1.4,1.6,1.85,1.2][q.lh]||1.6)*(q.pistas?1.3:1);
    c.setProperty("--lh",lhv.toFixed(3));
    {const lr=document.getElementById("lector");if(lr)lr.style.setProperty("--lrh",(q.fs*lhv).toFixed(1)+"px")}   // 3.8: alto del renglón, para el velo de las barras
    // 3.14: espacio entre letras y entre palabras (Aa › Personalizar texto)
    c.setProperty("--le",["0",".04em",".08em"][q.le]||"0");c.setProperty("--pe",["0",".16em",".32em"][q.pe]||"0");
    this.cols.classList.toggle("esp-l",q.le>0);this.cols.classList.toggle("esp-p",q.pe>0);
    c.setProperty("--lf",(FUENTES[q.fuente]||FUENTES.newyork).css);
    c.setProperty("--lw",q.negrita?"600":"400");
    c.setProperty("--al",q.justificar?"justify":"left");
    this.cols.classList.toggle("sin-guiones",q.guiones===false);
    if(this.raiz&&this.cap>=0&&(q.estilo||"libro")!==(estiloAntes||"libro")){this.irACap(this.cap,{off});return} // cambiar de estilo vuelve a leer el capítulo
    if(this.raiz){this.maqueta();if(this.continuo){this.scrollAOff(off);this.pag=this.pagScroll()}else{this.pag=this.paginaDe(off);this.mover(false)}this.pintar();this.emitir()}
  }
  // ancho medio de una letra con la letra y el tamaño del lector (con una frase corriente); mientras la letra no ha cargado, no se guarda
  anchoLetra(){
    const css=(FUENTES[this.pref.fuente]||FUENTES.newyork).css,f=(this.pref.negrita?"700 ":"")+this.pref.fs+"px "+css;
    if(this._al&&this._al.f===f)return this._al.v;
    let v=this.pref.fs*0.45;
    try{const c=(ANCHO_CV||(ANCHO_CV=document.createElement("canvas"))).getContext("2d");c.font=f;
      const t="La lectura es a la mente lo que el ejercicio es al cuerpo, y conviene no olvidarlo nunca.";const m=c.measureText(t).width/t.length;
      if(m>0)v=m;if(!document.fonts||document.fonts.check(f))this._al={f,v}}catch(e){}
    return v;
  }
  medidas(){
    const r=this.stage.getBoundingClientRect(),s=this.safe();
    const mx=[16,28,44][this.pref.margen]||28;
    // Abajo, al leer, el texto llega hasta justo encima del número de página. En el modo Subrayar (barra de colores a la vista)
    // la página se acorta para que la barra no tape nunca texto que se pueda subrayar (2.8.1).
    // Desde la 2.21.1 se mide la barra de verdad (creció en la 2.17 y tapaba la última línea en el iPhone).
    const pie=this.barra?document.getElementById("lt-bot"):null,altoBarra=pie?pie.offsetHeight:0;
    // 3.18.2: a pantalla completa no hay capítulo arriba ni página abajo: el texto llega casi hasta los bordes
    const comp=!!this.pref.completa;
    const top=Math.max(s.t,10)+(comp?6:34),bot=this.barra?Math.max(Math.max(s.b,6)+112,altoBarra+6):Math.max(s.b,6)+(comp?8:42);
    const disp=Math.floor(r.width-2*mx-s.l-s.r);
    // dos páginas, como en Libros del Mac o del iPad en horizontal
    const dos=!this.pref.continuo&&!!this.pref.dos&&disp>=900&&r.width>r.height*1.05;
    const gap=dos?Math.max(4*mx,88):Math.max(2*mx,40);
    let W=dos?Math.floor((disp-gap)/2):disp;
    // 2.36: el ancho se mide en letras de la letra que se está usando: Cómoda ≈ 66 por línea (también con dos páginas),
    // Media ≈ 80 y Ancha ≈ 120, para pantallas grandes
    // 2.37: en un móvil en horizontal (pantalla baja) no se pone tope: caben pocas líneas y el texto usa todo el ancho
    const movilH=r.width>r.height&&r.height<=520;
    const maxW=Math.max(420,Math.round(this.anchoLetra()*(dos?66:([66,120,80][this.pref.ancho]||66))));if(W>maxW&&!movilH)W=maxW;
    const VW=dos?2*W+gap:W,izq=mx+s.l+Math.floor((disp-VW)/2);
    const H=Math.floor(r.height-top-bot);
    this.dos=dos;this.W=Math.max(120,W);this.H=Math.max(160,H);this.gap=gap;this.VW=dos?2*this.W+gap:this.W;
    this.stride=dos?2*(this.W+gap):this.W+gap;
    const v=this.view.style;v.top=top+"px";v.height=this.H+"px";
    // 3.26: en desplazamiento continuo la caja que se desplaza ocupa todo el ancho (el margen va por dentro): se baja con el dedo desde cualquier sitio
    if(this.pref.continuo){v.left="0px";v.width=Math.floor(r.width)+"px";this.izq=izq}else{v.left=izq+"px";v.width=this.VW+"px";this.izq=0}
    this.cols.style.marginLeft=this.izq+"px";
    this.stage.classList.toggle("dos",dos);
  }
  maqueta(){
    this.medidas();
    const c=this.cols.style;
    this.cols.querySelectorAll(".capa-m,.capa-b").forEach(c=>{c.innerHTML=""});this.capaK=null;
    this.continuo=!!this.pref.continuo;if(this.continuo)this.ventana();
    this.view.classList.toggle("continuo",this.continuo);
    if(this.continuo){c.transition="none";c.width=this.VW+"px";c.height="auto";c.columnWidth="auto";c.columnGap="normal";c.columns="auto";
      const cw=this.view.clientWidth-this.izq;if(cw>0&&cw<this.VW)c.width=cw+"px"}   // 3.22: clientWidth, sin la barra de desplazamiento
    else{c.columns="";c.transition="none";c.width=this.VW+"px";c.height=this.H+"px";c.columnWidth=this.W+"px";c.columnGap=this.gap+"px";this.view.scrollTop=0}
    c.setProperty("--vh",Math.floor(this.H*0.92)+"px");c.setProperty("--vw",this.W+"px");
    this.marcaAnchas();
    this.cols.style.transform="translateX(0)";this.trans=0;
    this.vl=this.view.getBoundingClientRect().left;
    if(this.continuo){this.ponFinCap();this.npag=Math.max(1,Math.ceil((this.cols.scrollHeight-4)/this.H))}
    else{this.cols.querySelectorAll(".lt-fincap,.lt-inicap").forEach(f=>f.remove());const sw=this.cols.scrollWidth;this.npag=Math.max(1,Math.round((sw+this.gap)/this.stride))}
    this.cc=new Int32Array(this.tok?this.tok.len:0).fill(-2);this.cy=new Float64Array(this.tok?this.tok.len:0).fill(NaN);this.pt=null;
    this.vista=null;
    if(typeof pintaPistas==="function")pintaPistas(this);   // 3.14: pistas de palabras (libros en inglés)
  }

  /* ---------- carga de capítulos ---------- */
  async abrir(libro,idioma){this.libro=libro;this.idioma=idioma||"es";this.cols.lang=this.idioma;this.cap=-1}
  liberar(){this.urls.forEach(u=>URL.revokeObjectURL(u));this.urls=[]}
  async irACap(i,dest){
    if(!this.libro||i<0||i>=this.libro.spine.length||this.cargando)return false;
    this.cargando=true;
    try{
      const {raiz,urls,css}=await EPUB.capitulo(this.libro,i,true,(this.pref.estilo||"libro")!=="app");
      this.liberar();this.urls=urls;this.estiloEl.textContent=css||"";
      this.cols.replaceChildren(raiz);this.raiz=raiz;this.cap=i;
      this.T=EPUB.textoNodos(raiz);this.Tt=null;this.tokenizar();this.trocea();
      const imgs=[...raiz.getElementsByTagName("img")];
      await Promise.all(imgs.map(im=>im.decode?im.decode().catch(()=>{}):Promise.resolve()));
      raiz.classList.toggle("solo-img",this.T.total<30&&imgs.length>0);
      this.maqueta();
      let p=0;
      if(dest==="fin")p=this.npag-1;
      else if(dest&&dest.frag!=null)p=this.paginaDe(EPUB.posicionDeId(this.T,raiz,dest.frag));
      else if(dest&&dest.off!=null)p=this.paginaDe(dest.off);
      if(this.continuo){
        let off=null;
        if(dest==="fin")this.view.scrollTop=this.view.scrollHeight;
        else if(dest&&dest.frag!=null)off=EPUB.posicionDeId(this.T,raiz,dest.frag);
        else if(dest&&dest.off!=null)off=dest.off;
        if(off!=null)this.scrollAOff(off);else if(dest!=="fin")this.view.scrollTop=0;
        this.pag=this.pagScroll();
      }else{
      this.pag=Math.max(0,Math.min(this.npag-1,p));
      this.mover(false);
      }
      this.setMarcas(this.cb.marcasDe?this.cb.marcasDe(i):[]);
      this.emitir();
    }finally{this.cargando=false;this.tCap=performance.now()}
    return true;
  }
  /* ---------- 3.27: capítulos enormes ----------
     Con todo el libro en un solo archivo (1 MB de texto son unas 900 columnas), el navegador volvía a dibujarlo entero en cada página:
     cerca de un segundo en un procesador lento. Partirlo en capítulos movería los subrayados ya hechos, así que se queda como está y
     lo que cae lejos de la página que se ve se esconde (visibility: hidden): sigue ocupando su sitio, se puede medir y no se dibuja.
     tz: trozos del capítulo en orden, con dónde empieza y acaba su texto. Solo pasando páginas; en continuo no hace falta. */
  trocea(){
    this.tz=null;this.tzV=null;if(this.T.total<TZ_MIN)return;
    const out=[],anda=(el,off)=>{const n=el.textContent.length;
      if(n<3000||!el.firstElementChild||[...el.childNodes].some(x=>x.nodeType===3&&/\S/.test(x.data))){out.push({el,ini:off,fin:off+n});return off+n}
      for(const x of el.childNodes)off=x.nodeType===1?anda(x,off):off+(x.nodeType===3?x.data.length:0);return off};
    anda(this.raiz,0);if(out.length>8)this.tz=out;
  }
  ventana(){
    if(!this.tz||!this.tok)return;
    if(this.continuo){if(this.tzV)this.tz.forEach(t=>t.el.classList.remove("lejos"));this.tzV=null;return}
    const a=this.primeroEn(Math.max(0,this.pag-2)),b=this.primeroEn(this.pag+3),A=a<this.tok.len?this.tok.s[a]:0,B=b<this.tok.len?this.tok.s[b]:this.T.total;
    const v=new Set(this.tz.filter(t=>t.fin>=A&&t.ini<=B));
    if(!this.tzV)this.tz.forEach(t=>t.el.classList.toggle("lejos",!v.has(t)));
    else{for(const t of this.tzV)if(!v.has(t))t.el.classList.add("lejos");for(const t of v)t.el.classList.remove("lejos")}
    this.tzV=v;
  }
  tokenizar(){
    const s=[],e=[],n=[],re=/\S+/g;
    this.T.nodos.forEach((nd,k)=>{const base=this.T.ini[k],d=nd.data;let m;re.lastIndex=0;while((m=re.exec(d))){s.push(base+m.index);e.push(base+m.index+m[0].length);n.push(k)}});
    this.tok={s,e,n,len:s.length};
    // «bloque» de cada nodo de texto: al unir texto de dos bloques (párrafo, título…) se pone un espacio
    const bk=new Int32Array(this.T.nodos.length),BLQ="P,DIV,LI,H1,H2,H3,H4,H5,H6,BLOCKQUOTE,TD,TH,DT,DD,PRE,FIGCAPTION,CAPTION,TR,UL,OL,TABLE,SECTION";
    const w=document.createTreeWalker(this.raiz,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    let k=0,x,b=0,ult=null;
    while((x=w.nextNode())){
      if(x.nodeType===1){if(x.tagName==="BR"||x.tagName==="HR"||x.tagName==="IMG")b++;continue}
      const bl=x.parentElement&&x.parentElement.closest(BLQ);if(bl!==ult){b++;ult=bl}
      bk[k++]=b;
    }
    this.bk=bk;
  }
  texto(){return this.Tt||(this.Tt=this.T.texto())}
  sacar(a,b){
    const T=this.T;let lo=0,hi=T.ini.length-1;
    while(lo<hi){const m=(lo+hi+1)>>1;if(T.ini[m]<=a)lo=m;else hi=m-1}
    let t="",prev=-1;
    for(let k=lo;k<T.nodos.length&&T.ini[k]<b;k++){
      const d=T.nodos[k].data,piece=d.slice(Math.max(0,a-T.ini[k]),Math.max(0,b-T.ini[k]));
      if(!piece)continue;
      if(prev>=0&&this.bk[k]!==prev)t+=" ";
      t+=piece;prev=this.bk[k];
    }
    return norm(sinBlandos(t));
  }
  // 2.30: el final de un subrayado no se queda con la coma, el punto y coma ni los dos puntos (sí con el punto, «?», «!»…)
  sinPuntFinal(a,b){const t=this.texto();while(b>a+1&&/[,;:]/.test(t[b-1]))b--;return b}
  recortar(a,b){const t=this.texto();while(a<b&&/\s/.test(t[a]))a++;while(b>a&&/\s/.test(t[b-1]))b--;return [a,b]}

  /* ---------- posiciones ---------- */
  /* 3.7: tiradores para alargar o acortar un subrayado recién hecho. Van en la capa de las columnas (se mueven con la página);
     se quitan al tocar fuera, al pasar de página o a los 12 s. */
  ponAsas(m){
    this.quitaAsas();if(!m||m._i==null||!this.cols||this.modo==="borrar")return;
    let r0,r1;try{const a=[...this.rangoOff(m._i,Math.min(m._f,m._i+1)).getClientRects()],b=[...this.rangoOff(Math.max(m._i,m._f-1),m._f).getClientRects()];r0=a[0];r1=b[b.length-1]}catch(_){return}
    if(!r0||!r1)return;
    const cb=this.cols.getBoundingClientRect(),c=document.createElement("div");c.className="asas";
    let col="#f5b400";try{col=colorInfo(m.color).css||col}catch(_){}
    c.style.setProperty("--c",col);
    const asa=(cual,x,y,h)=>{const b=document.createElement("button");b.type="button";b.className="asa asa-"+cual;b.dataset.asa=cual;b.tabIndex=-1;
      b.setAttribute("aria-label",cual==="ini"?"Mover el principio del subrayado":"Mover el final del subrayado");
      b.style.cssText=`left:${(x-cb.left).toFixed(1)}px;top:${(y-cb.top).toFixed(1)}px;--h:${h.toFixed(1)}px`;
      b.addEventListener("pointerdown",e=>this.cogeAsa(e,cual));c.appendChild(b)};
    asa("ini",r0.left,r0.top,r0.height);asa("fin",r1.right,r1.top,r1.height);
    this.cols.appendChild(c);this.asas={el:c,id:m.id,cap:this.cap,pag:this.pag};
    clearTimeout(this.asasT);this.asasT=setTimeout(()=>this.quitaAsas(),12000);
  }
  quitaAsas(){clearTimeout(this.asasT);if(this.asas){this.asas.el.remove();this.asas=null}}
  cogeAsa(e,cual){
    e.stopPropagation();e.preventDefault();
    const as=this.asas;if(!as||!this.tok)return;const m=this.marcas.find(x=>x.id===as.id);if(!m){this.quitaAsas();return}
    const tokDe=off=>{let lo=0,hi=this.tok.len-1;while(lo<hi){const k=(lo+hi+1)>>1;if(this.tok.s[k]<=off)lo=k;else hi=k-1}return lo};
    const t0=tokDe(m._i),t1=tokDe(Math.max(m._i,m._f-1));
    this.quitaAsas();clearTimeout(this.asasT);
    try{this.view.setPointerCapture(e.pointerId)}catch(_){}
    this.ocultaId=m.id;
    this.g={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,ty:dedoY(e),t0:Date.now(),mov:true,a:cual==="ini"?t1:t0,sel:[t0,t1],id:e.pointerId,m:"sub",partes:[],
      asa:cual,fijo:cual==="ini"?t1:t0,marca:m,color:m.color,tipo:e.pointerType};
    vibra();this.pintar();this.actualizaSel();
  }
  rangoOff(a,b){
    const T=this.T,f=x=>{let lo=0,hi=T.ini.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(T.ini[m]<=x)lo=m;else hi=m-1}return lo};
    const r=document.createRange(),k=f(a),k2=f(Math.max(a,b-1));
    r.setStart(T.nodos[k],Math.max(0,Math.min(T.nodos[k].data.length,a-T.ini[k])));
    r.setEnd(T.nodos[k2],Math.max(0,Math.min(T.nodos[k2].data.length,b-T.ini[k2])));
    return r;
  }
  rangoTok(i){const k=this.tok.n[i],base=this.T.ini[k],r=document.createRange();r.setStart(this.T.nodos[k],this.tok.s[i]-base);r.setEnd(this.T.nodos[k],this.tok.e[i]-base);return r}
  col(i){
    if(this.cc[i]!==-2)return this.cc[i];
    const rs=this.rangoTok(i).getClientRects();
    if(!rs.length){this.cc[i]=-1;return -1}
    // 3.24: en una tabla que se corta, lo que no cabe cuenta en la página de su fila (antes caía en las siguientes y se perdía el sitio)
    const fila=this.anchas&&this.filaAncha(i);if(fila)return (this.cc[i]=Math.max(0,Math.floor((fila.left-this.cols.getBoundingClientRect().left+1)/this.stride)));
    // 3.22: respecto al propio bloque de columnas, que se mueve con la animación de pasar página. Antes se medía respecto a la
    // pantalla y, medido con la animación en marcha (justo al pasar), la palabra caía una columna más allá: la posición se guardaba
    // una página atrás (se notaba al cerrar y abrir, al entrar en Subrayar, al girar…)
    return (this.cc[i]=Math.max(0,Math.floor((rs[0].left-this.cols.getBoundingClientRect().left+1)/this.stride)));
  }
  filaAncha(i){const p=this.T.nodos[this.tok.n[i]].parentElement,t=p&&p.closest("table.ancha");if(!t)return null;const f=p.closest("tr")||t,r=f.getClientRects()[0];return r?{left:r.left,right:r.left+t.clientWidth}:null}
  // 3.24: tablas más anchas que la página: se cortan con un aviso y se ven enteras al tocarlas
  marcaAnchas(){const ts=[...this.cols.querySelectorAll("table")];ts.forEach(t=>{t.classList.remove("ancha");t.removeAttribute("tabindex")});
    const l=ts.filter(t=>t.offsetWidth>this.W+4&&!(t.parentElement&&t.parentElement.closest("table")));l.forEach(t=>{t.classList.add("ancha");t.tabIndex=0});this.anchas=l.length}
  colFw(i){for(let k=i;k<Math.min(this.tok.len,i+60);k++){const c=this.col(k);if(c>=0)return c}return 1e9}
  primeroEn(p){
    let lo=0,hi=this.tok.len;
    while(lo<hi){const m=(lo+hi)>>1;if(this.colFw(m)>=p)hi=m;else lo=m+1}
    return lo;
  }
  /* ---------- desplazamiento continuo: posiciones verticales ---------- */
  y(i){ // altura de la palabra i desde el principio del capítulo (en px), o -1 si no se ve
    if(!isNaN(this.cy[i]))return this.cy[i];
    const rs=this.rangoTok(i).getClientRects();
    if(!rs.length)return (this.cy[i]=-1);
    return (this.cy[i]=rs[0].top-this.view.getBoundingClientRect().top+this.view.scrollTop);
  }
  yFw(i){for(let k=i;k<Math.min(this.tok.len,i+60);k++){const v=this.y(k);if(v>=0)return v}return 1e12}
  primeraBajo(px){let lo=0,hi=this.tok.len;while(lo<hi){const m=(lo+hi)>>1;if(this.yFw(m)>=px)hi=m;else lo=m+1}return lo}
  alFinal(y){const v=this.view;return (y==null?v.scrollTop:y)+v.clientHeight>=v.scrollHeight-4}
  pagScroll(){return this.alFinal()?this.npag-1:Math.max(0,Math.min(this.npag-1,Math.floor((this.view.scrollTop+4)/this.H)))}
  scrollAOff(off){
    if(!this.tok||!this.tok.len){this.view.scrollTop=0;return}
    let lo=0,hi=this.tok.len-1;while(lo<hi){const m=(lo+hi+1)>>1;if(this.tok.s[m]<=off)lo=m;else hi=m-1}
    const y=this.yFw(lo);this.view.scrollTop=y>=1e12?0:Math.max(0,y-16);   // 3.22: 16 px, por debajo del degradado de arriba
  }
  // Al final del capítulo, un botón para seguir con el siguiente (o el aviso de fin del libro)
  ponFinCap(){
    let f=this.cols.querySelector(".lt-fincap");
    if(!f){f=document.createElement("div");f.className="lt-fincap";this.cols.appendChild(f)}
    const ult=!this.libro||this.cap+1>=this.libro.spine.length;
    f.innerHTML=ult?'<span>Fin del libro</span>':'<button type="button" class="btn lt-sigcap">Capítulo siguiente ›</button>';
    // 3.22: y al principio, para volver con el dedo al final del anterior
    let a=this.cols.querySelector(".lt-inicap");
    if(this.cap>0){if(!a){a=document.createElement("div");a.className="lt-inicap";a.innerHTML='<button type="button" class="btn lt-antcap">‹ Capítulo anterior</button>';this.cols.prepend(a)}}
    else if(a)a.remove();
  }
  offActual(){
    if(!this.tok)return 0;
    if(this.continuo){const i=this.primeraBajo(this.view.scrollTop+4);return i<this.tok.len?this.tok.s[i]:(this.tok.len?this.tok.s[this.tok.len-1]:0)}   // 3.22: +4 (con scrollAOff a 16 px sale la misma palabra)
    const i=this.primeroEn(this.pag);
    return i<this.tok.len&&this.colFw(i)===this.pag?this.tok.s[i]:(this.off||0);
  }
  paginaDe(off){
    if(!this.tok||!this.tok.len)return 0;
    let lo=0,hi=this.tok.len-1;while(lo<hi){const m=(lo+hi+1)>>1;if(this.tok.s[m]<=off)lo=m;else hi=m-1}
    if(this.continuo){const y=this.yFw(lo);return Math.max(0,Math.min(this.npag-1,y>=1e12?0:Math.floor(y/this.H)))}
    const c=this.colFw(lo);return Math.max(0,Math.min(this.npag-1,c>=1e9?0:c));
  }
  porcentajeCap(){return this.npag>1?this.pag/(this.npag-1):1}

  /* ---------- páginas ---------- */
  mover(anima){
    if(this.asas&&(this.asas.pag!==this.pag||this.asas.cap!==this.cap))this.quitaAsas();
    this.ventana();
    if(this.continuo){this.pt=null;return}
    const c=this.cols.style;
    c.transition=anima&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"transform .2s ease":"none";
    c.transform="translateX("+(-this.pag*this.stride)+"px)";this.trans=this.pag;
    this.pt=null;this.vl=this.view.getBoundingClientRect().left;
    // 3.22: lo medido en pantalla mientras se mueve (las cajas de las palabras para el dedo) no vale al acabar
    clearTimeout(this.movT);if(c.transition!=="none")this.movT=setTimeout(()=>{this.pt=null;this.vl=this.view.getBoundingClientRect().left},230);
  }
  async sig(){
    if(this.continuo){
      if(!this.alFinal(this.destino())){this.desplaza(Math.round(this.H*0.9));return true}
      if(this.cap+1>=this.libro.spine.length){if(this.cb.fin)this.cb.fin();return false}
      return this.irACap(this.cap+1,"ini");
    }
    if(this.pag<this.npag-1){this.pag++;this.mover(true);this.emitir();return true}
    if(this.cap+1>=this.libro.spine.length){if(this.cb.fin)this.cb.fin();return false}
    return this.irACap(this.cap+1,"ini");
  }
  suave(){return matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}
  /* 3.22: con varias teclas seguidas (o la tecla mantenida), cada paso cuenta desde donde iba a acabar el anterior: antes,
     scrollBy partía de donde iba la animación y los pasos se pisaban (cuatro pulsaciones bajaban poco más de una) */
  destino(){return this.dY!=null&&Date.now()-this.dYt<600?this.dY:this.view.scrollTop}
  desplaza(d,abs){const v=this.view,max=Math.max(0,v.scrollHeight-v.clientHeight),y=Math.max(0,Math.min(max,abs?d:this.destino()+d));
    this.dY=y;this.dYt=Date.now();v.scrollTo({top:y,behavior:abs?"auto":this.suave()})}   // Inicio y Fin, de golpe
  async ant(){
    if(this.continuo){
      if(this.destino()>2){this.desplaza(-Math.round(this.H*0.9));return true}
      return this.irACap(this.cap-1,"fin");
    }
    if(this.pag>0){this.pag--;this.mover(true);this.emitir();return true}
    return this.irACap(this.cap-1,"fin");
  }
  irAOff(off){if(this.continuo){this.scrollAOff(off);this.pag=this.pagScroll();this.emitir();return}this.pag=this.paginaDe(off);this.mover(false);this.emitir()}
  async irRuta(ruta,frag){
    const i=this.libro.spine.findIndex(m=>m.href===ruta);if(i<0)return false;
    if(i===this.cap){this.irAOff(EPUB.posicionDeId(this.T,this.raiz,frag));return true}
    return this.irACap(i,{frag});
  }
  emitir(sinPintar){
    const off=this.offActual();this.off=off;if(!sinPintar)this.pintar();
    if(this.cb.pagina)this.cb.pagina({cap:this.cap,pag:this.pag,npag:this.npag,off});
  }

  /* ---------- subrayados ---------- */
  setMarcas(lista){
    const tx=this.texto();
    this.marcas=lista.map(m=>{
      const x=Object.assign({},m);
      if(this.sacar(m.ini,m.fin)===sinBlandos(m.texto)){x._i=m.ini;x._f=m.fin}
      else{ // el texto ya no está donde se guardó: se busca en el capítulo
        // 3.24: con guiones blandos por medio y, si se guardó con letras rotas (libros en Latin-1 leídos como UTF-8), con hueco en ellas
        const roto=/\uFFFD/.test(m.texto),esc1=c=>c.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),bl=tx.includes("\u00ad")?"\u00ad*":"";
        const pal=sinBlandos(m.texto).split(" ").filter(Boolean).map(w=>roto?w.replace(/[^\x20-\x7e]+/g,"\uFFFD").split("\uFFFD").map(esc1).join("[^\\x00-\\x7f][\\s\\S]{0,4}?"):[...w].map(esc1).join(bl));
        let best=null;
        if(pal.length){const re=new RegExp(pal.join("\\s+"),"g");let r;while((r=re.exec(tx))){if(!best||Math.abs(r.index-m.ini)<Math.abs(best.index-m.ini))best=r;if(r.index>m.ini+5e5)break}}
        if(best){x._i=best.index;x._f=best.index+best[0].length}else{x._i=null;x._f=null}
      }
      return x;
    });
    this.pintar();
  }
  pintar(borrador){
    if(!this.T)return;
    // 3.7: mientras el dedo arrastra solo se pinta lo nuevo, en su propia capa; los demás subrayados se quedan como están
    if(borrador&&this.simple&&this.capaK===this.cap+":"+this.marcasK){this.pintarBorrador(borrador);return}
    if(this.simple){this.marcasK=(this.marcasK||0);this.capaK=this.cap+":"+this.marcasK}
    const por={};COLORES.forEach(c=>{por[c.id]=[]});por.borrar=[];por.busca=[];
    this.marcas.forEach(m=>{if(m._i!=null&&m._f>m._i&&(!this.ocultaId||m.id!==this.ocultaId))(por[m.color]||por.amarillo).push(this.rangoOff(m._i,m._f))});
    if(!this.simple&&borrador&&borrador.fin>borrador.ini)(borrador.borrar?por.borrar:(por[borrador.color]||por.amarillo)).push(this.rangoOff(borrador.ini,borrador.fin));
    if(this.busca&&this.busca.cap===this.cap&&this.busca.fin>this.busca.ini)por.busca.push(this.rangoOff(this.busca.ini,this.busca.fin));
    if(this.simple){this.pintarSimple(por);this.pintarBorrador(borrador);return}
    Object.keys(por).forEach(k=>{if(por[k].length)CSS.highlights.set("m-"+k,new Highlight(...por[k]));else CSS.highlights.delete("m-"+k)});
  }
  pintarBorrador(b){
    const por={};if(b&&b.fin>b.ini)por[b.borrar?"borrar":(COLORES.some(c=>c.id===b.color)?b.color:"amarillo")]=[this.rangoOff(b.ini,b.fin)];
    this.pintarSimple(por,"capa-b");
  }
  pintarSimple(por,cl="capa-m"){ // cajas de color detrás del texto, en una capa dentro del propio bloque de columnas
    let capa=this.cols.querySelector("."+cl);
    if(!capa){capa=document.createElement("div");capa.className=cl;capa.setAttribute("aria-hidden","true");this.cols.appendChild(capa)}
    const b=this.cols.getBoundingClientRect(),fs=parseFloat(getComputedStyle(this.cols).fontSize)||20,pad=fs*0.14,cajas=[],sb=this.sub;
    // Una sola caja por renglón y por subrayado, como en Libros: se juntan los trozos de un mismo renglón
    // (palabras, guion de corte, cursivas…) para que no queden muescas ni zonas más oscuras donde se solapan.
    let nr=0;
    Object.keys(por).forEach(k=>por[k].forEach(r=>{
      const id=nr++;
      const rs=[...r.getClientRects()].filter(q=>q.width>=1&&q.height>=1).sort((x,y)=>x.top-y.top||x.left-y.left),lin=[];
      for(const q of rs){
        const u=lin.find(l=>Math.abs((l.t+l.b)/2-(q.top+q.bottom)/2)<fs*0.45&&q.left<=l.r+fs*0.6&&q.right>=l.l-fs*0.6);
        if(u){u.l=Math.min(u.l,q.left);u.r=Math.max(u.r,q.right);u.t=Math.min(u.t,q.top);u.b=Math.max(u.b,q.bottom)}
        else lin.push({l:q.left,r:q.right,t:q.top,b:q.bottom});
      }
      // un poco de aire a los lados, sin salirse de la página (si no, el borde redondeado se corta)
      lin.forEach(l=>{
        const x0=l.l-b.left,x1=l.r-b.left;let c0=0,c1=b.width;
        if(!this.continuo){const P=this.W+this.gap,c=Math.floor((x0+1)/P);c0=c*P;c1=c0+this.W}
        const L=Math.max(x0-pad,Math.min(x0,c0)),R=Math.min(x1+pad,Math.max(x1,c1));
        let t=l.t-b.top,h=l.b-l.t,cl="";
        if(k==="linea"||(sb.forma==="linea"&&!/^(borrar|busca)$/.test(k))){const g=Math.max(1.5,fs*SUB_GROSOR[sb.grosor]);t+=h-g;h=g;cl=" hm-l"}
        else if(sb.forma==="media"&&!/^(borrar|busca)$/.test(k)){t+=h*.42;h=h*.58+fs*.04}
        else{t-=fs*.06;h+=fs*.12}
        cajas.push({k,cl,l:L,t,w:R-L,h,x0,x1,id});
      });
    }));
    // 2.31: dos subrayados que se tocan en un renglón (por ejemplo, dos frases seguidas) no se funden en una sola franja:
    // el aire de los lados se reparte y entre los dos queda un hueco. Si se pisan (lo que se está arrastrando encima de otro), no se toca
    const G=Math.max(3,fs*.2),filas=new Map();
    cajas.forEach(c=>{const f=Math.round((c.t+c.h/2)/(fs*.5));(filas.get(f)||filas.set(f,[]).get(f)).push(c)});
    for(const fila of filas.values()){
      if(fila.length<2)continue;
      fila.sort((x,y)=>x.x0-y.x0);
      for(let i=1;i<fila.length;i++){
        const a=fila[i-1],c=fila[i];
        if(a.id===c.id||c.x0<a.x1-.5)continue;   // el mismo subrayado, o se pisan
        if(c.l-(a.l+a.w)>=G)continue;             // ya hay hueco
        const m=(a.x1+c.x0)/2,ra=Math.max(a.x1,Math.min(a.l+a.w,m-G/2)),lc=Math.min(c.x0,Math.max(c.l,m+G/2));
        a.w=ra-a.l;const r=c.l+c.w;c.l=lc;c.w=r-lc;
      }
    }
    // Se reutilizan las cajas que ya había: mientras el dedo arrastra, crecen con una transición corta en vez de parpadear
    const ya=[...capa.children];
    cajas.forEach((c,i)=>{
      let e=ya[i];
      const cn="hm hm-"+c.k+c.cl;
      if(!e||e.className!==cn){
        const n=document.createElement("i");n.className=cn;
        if(e)capa.replaceChild(n,e);else capa.appendChild(n);e=n;
      }
      e.style.cssText=`transform:translate(${c.l.toFixed(1)}px,${c.t.toFixed(1)}px);width:${c.w.toFixed(1)}px;height:${c.h.toFixed(1)}px`;
    });
    for(let i=ya.length-1;i>=cajas.length;i--)ya[i].remove();
  }
  limpiarPintura(){
    if(window.CSS&&CSS.highlights)["borrar","busca",...COLORES.map(c=>c.id)].forEach(k=>CSS.highlights.delete("m-"+k));
    this.cols.querySelectorAll(".capa-m,.capa-b").forEach(c=>c.remove());this.capaK=null;
  }
  marcaEn(off){return this.marcas.find(m=>m._i!=null&&off>=m._i&&off<m._f)||null}

  /* ---------- palabra más cercana al dedo ---------- */
  cajasTok(i){const rs=[...this.rangoTok(i).getClientRects()],f=this.anchas&&this.filaAncha(i);return f?rs.filter(r=>r.left<f.right-2):rs}
  fichas(){
    if(this.continuo){
      const top=this.view.scrollTop,k=this.cap+":s"+Math.round(top);
      if(this.pt&&this.pt.k===k)return this.pt.l;
      const l=[];let i=this.primeraBajo(top-40);
      while(i<this.tok.len){const y=this.y(i);if(y>top+this.H+40)break;
        if(y>=0){const rs=this.cajasTok(i);if(rs.length)l.push({i,r:rs})}i++}
      this.pt={k,l};return l;
    }
    if(this.pt&&this.pt.k===this.cap+":"+this.pag)return this.pt.l;
    const l=[];let i=this.primeroEn(this.pag);
    while(i<this.tok.len){const c=this.colFw(i);if(c!==this.pag)break;
      const rs=this.cajasTok(i);if(rs.length)l.push({i,r:rs});i++}
    this.pt={k:this.cap+":"+this.pag,l};return l;
  }
  cercano(x,y){
    let mejor=null,md=1e12;
    for(const f of this.fichas()){for(const r of f.r){
      const dx=Math.max(r.left-x,0,x-r.right),dy=Math.max(r.top-y,0,y-r.bottom),d=dx*dx+4*dy*dy;
      if(d<md){md=d;mejor=f.i}}}
    return mejor==null?null:{i:mejor,d:Math.sqrt(md)};
  }
  /* 3.23.3: la palabra hasta la que llega el dedo al arrastrar (desde la ficha «ancla»).
     · El blanco a la derecha del final de un renglón es de ese renglón (finRenglon, en fluido.js).
     · Para entrar en otro párrafo hay que meter el dedo en su renglón (un tercio de su alto): rozarlo, o quedarse en el hueco
       entre los dos, no cuenta. */
  hasta(x,y,ancla){
    const fs=this.fichas();if(!fs.length)return null;
    if(this.ptR!==fs){
      const cols=this.raiz?[...this.raiz.getClientRects()]:[];
      const der=r=>{const m=(r.left+r.right)/2,c=cols.find(q=>m>=q.left&&m<=q.right);return c?c.right:r.right};
      this.ptC=finRenglon(fs.flatMap(f=>f.r.map(r=>({i:f.i,r}))),der);this.ptR=fs;
    }
    const cs=this.ptC,c=cajaDe(cs,x,y);if(!c)return null;
    if(ancla==null)return {i:c.i};
    const bl=i=>this.bk[this.tok.n[i]],b=bl(c.i);
    if(b===bl(ancla)||c.i===ancla)return {i:c.i};
    const baja=c.i>ancla,r=c.r,alto=r.bottom-r.top;
    if((baja?y-r.top:r.bottom-y)>=alto/3)return {i:c.i};
    // solo en el primer renglón del párrafo (o en el último, si se sube): si no, el dedo ya está dentro
    const suyas=cs.filter(q=>bl(q.i)===b),borde=baja?suyas[0]:suyas[suyas.length-1];
    if(Math.abs(borde.r.top-r.top)>alto/2)return {i:c.i};
    const otras=cs.filter(q=>baja?q.i<borde.i&&q.i>=ancla:q.i>borde.i&&q.i<=ancla);
    const o=otras.length&&cajaDe(otras,x,y);return {i:o?o.i:c.i};
  }
  dentro(x,y,max=14){ // ¿hay una palabra justo bajo el dedo (a menos de 14 px)?
    const h=this.cercano(x,y);return h&&h.d<=max?h:null;
  }

  /* 3.26: qué hace un toque según dónde cae: -1 página anterior, 1 siguiente, 0 centro. Los lados son el 28 % de la pantalla y, si el
     texto va en una columna estrecha (iPad o Mac con una página), también el borde de la columna */
  zona(x){const s=this.stage.getBoundingClientRect(),v=this.view.getBoundingClientRect();
    return x<Math.max(s.left+.28*s.width,v.left+.22*v.width)?-1:x>Math.min(s.right-.28*s.width,v.right-.22*v.width)?1:0}
  /* 3.26: la llamada a una nota al pie mide unos 12 px: vale tocar cerca (hasta 16 px alrededor) */
  notaCerca(x,y){let m=null,md=16;
    for(const a of this.cols.querySelectorAll("a[data-nota],sup a"))for(const r of a.getClientRects()){
      const d=Math.max(r.left-x,x-r.right,r.top-y,y-r.bottom,0);if(d<=md){md=d;m=a}}
    return m}

  /* ---------- el dedo ---------- */
  /* Gestos:
     - modo lectura: toque a los lados = pasar; toque en el centro = barras; deslizar = la página sigue al dedo;
       mantener el dedo ~0,4 s sobre una palabra y arrastrar = subrayar con el último color (sin entrar en el modo);
     - modo Subrayar o Borrar: arrastrar marca palabra a palabra; en el borde se pasa de página (y de capítulo). */
  abajo(e){
    if(e.button>0||this.cargando||!this.tok)return;
    // 3.7.2: en desplazamiento continuo con el dedo, el dedo no se «captura» hasta que empieza a subrayar (Safari del iPhone)
    this.capturaTarde=this.continuo&&e.pointerType==="touch";
    if(!this.capturaTarde)try{this.view.setPointerCapture(e.pointerId)}catch(_){}
    this.vl=this.view.getBoundingClientRect().left;
    this.giros=0;
    const ty=dedoY(e);
    const g=this.g={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,ty,t0:Date.now(),mov:false,a:null,sel:null,id:e.pointerId,m:this.modo,partes:[],arr:false,vert:false,largo:false,tipo:e.pointerType};
    // 3.22.5: el dedo en desplazamiento continuo vuelve a ser exactamente el de la 3.21 (fuera el «toque que solo para el texto»
    // de la 3.22 y los cambios de la 3.22.1 a la 3.22.4: en el iPad dejaron sin verse los subrayados)
    // 3.7: con los tiradores a la vista, un toque fuera de ellos solo los quita
    if(this.asas){this.quitaAsas();g.nada=true}
    if(g.m!=="off"){const h=this.cercano(e.clientX,ty);if(h&&h.d<110){g.a=h.i;if(this.capturaTarde)try{this.view.setPointerCapture(e.pointerId)}catch(_){}}}
    else if(e.pointerType==="pen"&&this.sub.lapiz!=="dedo"){
      // Apple Pencil (2.14): arrastrar subraya (o borra) al momento, sin mantener ni entrar en el modo; un toque sigue siendo un toque
      const h=this.dentro(e.clientX,e.clientY,22),el=document.elementFromPoint(e.clientX,e.clientY);
      if(h&&!(el&&el.closest&&el.closest("a"))){g.m=this.sub.lapiz==="borrar"?"borrar":"sub";g.a=h.i;g.lapiz=true}
    }
    else{
      const h=this.dentro(e.clientX,ty,22);
      const el=document.elementFromPoint(e.clientX,e.clientY);
      const ms=SUB_VEL[this.sub.vel].largo;
      if(h&&!(el&&el.closest&&el.closest("a"))){
        // 3.7: mientras se mantiene, la palabra se va coloreando (un toque corto no llega a verse)
        // 3.7.2: no al poner el dedo, sino un poco después (nada cambia en la pantalla mientras Safari decide si es un desplazamiento)
        g.et=setTimeout(()=>{if(this.g===g&&!g.mov&&!this.cargando)try{ESPERA.muestra([...this.rangoTok(h.i).getClientRects()],this.color,ms-140)}catch(_){}},140);
        g.lt=setTimeout(()=>{
          ESPERA.quita();
          if(this.g!==g||g.mov||this.cargando)return;
          if(this.capturaTarde)try{this.view.setPointerCapture(g.id)}catch(_){}
          g.m="sub";g.largo=true;g.a=h.i;g.mov=true;this.actualizaSel();
          vibra();
          if(this.cb.largo)this.cb.largo();
        },ms)}
    }
    if(e.pointerType!=="mouse")e.preventDefault();
  }
  mueve(e){
    const g=this.g;if(!g||e.pointerId!==g.id)return;
    g.x=e.clientX;g.y=e.clientY;
    const dx=g.x-g.x0,dy=g.y-g.y0;
    g.ty=dedoY(e);
    if(!g.mov&&Math.hypot(dx,dy)>(g.lapiz?3:9)){g.mov=true;clearTimeout(g.lt);clearTimeout(g.et);ESPERA.quita()}
    if(this.cargando||this.salto)return;
    // 3.7: como mucho una vez por imagen (con muchos movimientos seguidos, solo cuenta el último)
    if(g.m!=="off"){if(g.mov&&g.a!=null&&!this.raf)this.raf=requestAnimationFrame(()=>{this.raf=0;if(this.g!==g)return;this.actualizaSel();this.vigilaBorde()});return}
    if(this.continuo)return; // el desplazamiento lo hace el propio navegador
    if(!g.mov||g.vert)return;
    if(!g.arr){if(Math.abs(dx)>Math.abs(dy)*1.1)g.arr=true;else{g.vert=true;return}}
    // la página sigue al dedo; en el principio y el final del libro, con resistencia
    let d=dx;const n=this.libro.spine.length;
    if((d>0&&this.pag===0)||(d<0&&this.pag>=this.npag-1))d*=(d>0?this.cap<=0:this.cap>=n-1)?0.25:0.5;
    const c=this.cols.style;c.transition="none";c.transform="translateX("+(-this.pag*this.stride+d)+"px)";
  }
  actualizaSel(){
    const g=this.g;if(!g||g.a==null||!this.tok||!this.tok.len)return;
    const h=this.hasta(g.x,g.ty!=null?g.ty:g.y,g.asa?g.fijo:g.a);if(!h)return;
    let i0,i1;
    if(g.asa){i0=g.asa==="ini"?Math.min(h.i,g.fijo):g.fijo;i1=g.asa==="ini"?g.fijo:Math.max(h.i,g.fijo)}
    else{i0=Math.min(g.a,h.i);i1=Math.max(g.a,h.i)}
    g.sel=[i0,i1];
    const a=this.tok.s[i0],b=this.tok.e[i1],fin=g.m==="borrar"?b:this.sinPuntFinal(a,b),color=g.asa?g.color:this.color;
    this.pintar({ini:a,fin,color,borrar:g.m==="borrar"});
  }
  vigilaBorde(){
    const g=this.g;if(!g)return;const r=this.view.getBoundingClientRect();
    if(this.continuo){ // subrayando cerca del borde de arriba o de abajo, el texto se desplaza poco a poco
      const d=g.y>r.bottom-40?1:(g.y<r.top+40?-1:0);
      if(!d){clearTimeout(this.at);this.at=null;return}
      if(this.at)return;
      this.at=setTimeout(()=>{this.at=null;const g2=this.g;if(!g2||g2.a==null)return;
        const antes=this.view.scrollTop;this.view.scrollTop+=d*16;this.pt=null;
        if(this.view.scrollTop!==antes){this.actualizaSel();this.vigilaBorde()}},40);
      return;
    }
    const Z=BORDE_Z,d=g.x>r.right-Z?1:(g.x<r.left+Z?-1:0);
    if(!d||g.asa){clearTimeout(this.at);this.at=null;BORDE.quita();return}
    if(this.at)return;
    const bv=SUB_VEL[this.sub.vel].borde,espera=this.giros?bv[1]:bv[0];
    BORDE.muestra(d,r,espera);   // 3.7: se ve que va a pasar de página
    this.at=setTimeout(async()=>{
      this.at=null;BORDE.quita();const g2=this.g;if(!g2||g2.a==null)return;
      const r2=this.view.getBoundingClientRect();const d2=g2.x>r2.right-Z?1:(g2.x<r2.left+Z?-1:0);
      if(d2!==d)return;
      let ok=false;
      if(d>0&&this.pag<this.npag-1){this.pag++;this.mover(true);ok=true}
      else if(d<0&&this.pag>0){this.pag--;this.mover(true);ok=true}
      else if(d>0?this.cap+1<this.libro.spine.length:this.cap>0)ok=await this.cruzarCap(d,g2);
      if(!ok)return;
      this.giros=(this.giros||0)+1;vibra();
      await new Promise(r=>setTimeout(r,230));
      this.emitir();if(this.g===g2){this.actualizaSel();this.vigilaBorde()}
    },espera);
  }
  // Subrayar a través del final (o el principio) del capítulo: se guarda lo marcado hasta el borde y se sigue en el capítulo de al lado
  async cruzarCap(d,g){
    const p=(async()=>{
      const n=this.tok.len;
      if(n&&g.a!=null&&this.cb.aplicar){
        const ini=d>0?this.tok.s[g.a]:this.tok.s[0],fin=d>0?this.tok.e[n-1]:this.tok.e[g.a];
        const r=await this.cb.aplicar(this.cap,ini,fin,g.m==="borrar"?null:this.color,{silencio:true});
        if(r)g.partes.push(r);
      }
      g.sel=null;
      if(!(await this.irACap(this.cap+d,d>0?"ini":"fin")))return false;
      if(!this.tok.len){g.a=null;return (d>0?this.cap+1<this.libro.spine.length:this.cap>0)?this.cruzarCap(d,g):true}
      g.a=d>0?0:this.tok.len-1;
      return true;
    })();
    this.salto=p;
    try{return await p}finally{this.salto=null}
  }
  cancela(){const g=this.g;if(g){clearTimeout(g.lt);clearTimeout(g.et)}clearTimeout(this.at);this.at=null;this.g=null;this.finGesto();if(g&&g.asa){this.ocultaId=null}if(g&&g.arr)this.mover(true);this.pintar()}
  finGesto(){if(this.raf){cancelAnimationFrame(this.raf);this.raf=0}ESPERA.quita();BORDE.quita()}
  async arriba(e){
    const g=this.g;if(!g||e.pointerId!==g.id)return;
    clearTimeout(this.at);this.at=null;clearTimeout(g.lt);clearTimeout(g.et);
    // 3.7: el último movimiento, aunque aún no se hubiera pintado
    if(this.raf){cancelAnimationFrame(this.raf);this.raf=0;if(g.m!=="off"&&g.mov&&g.a!=null&&!this.salto){g.x=e.clientX;g.y=e.clientY;g.ty=dedoY(e);this.actualizaSel()}}
    this.finGesto();
    if(this.salto){try{await this.salto}catch(_){}}
    if(this.g===g)this.g=null;
    try{this.view.releasePointerCapture(e.pointerId)}catch(_){}
    const x=e.clientX,y=e.clientY,dx=x-g.x0,dy=y-g.y0;
    // Subrayar o borrar con el dedo
    // 3.7: soltar un tirador: el subrayado se queda con su nuevo principio o final
    if(g.asa&&Math.hypot(e.clientX-g.x0,e.clientY-g.y0)<9){   // un toque en un tirador: como tocar el subrayado
      this.ocultaId=null;this.pintar();const m=this.marcas.find(x=>x.id===g.marca.id);if(m&&this.cb.toqueMarca)this.cb.toqueMarca(m);return}
    if(g.asa){const m=g.marca;this.ocultaId=null;
      if(g.sel&&this.cb.ajustar){const ini=this.tok.s[g.sel[0]],fin=this.sinPuntFinal(ini,this.tok.e[g.sel[1]]);await this.cb.ajustar(this.cap,m.id,ini,fin)}
      this.pintar();const n=this.marcas.find(x=>x.id===m.id)||this.marcaEn(this.tok.s[g.sel?g.sel[0]:0]);if(n)this.ponAsas(n);return}
    if(g.m!=="off"&&g.mov&&g.sel&&g.a!=null){
      const ini=this.tok.s[g.sel[0]],fin=this.tok.e[g.sel[1]];
      if(this.cb.aplicar)await this.cb.aplicar(this.cap,ini,fin,g.m==="borrar"?null:this.color,{antes:g.partes});
      this.pintar();
      // 3.7: tiradores en los dos extremos para corregirlo sin rehacerlo
      if(g.m!=="borrar"&&!g.partes.length){const m=this.marcaEn(ini);if(m)this.ponAsas(m)}
      return;
    }
    if(g.m!=="off"&&(g.mov||g.largo)){if(g.partes.length&&this.cb.aviso)this.cb.aviso(g.partes,g.m==="borrar");this.pintar();return}
    if(g.lapiz)this.pintar();   // un toque con el Pencil: se quita la muestra y sigue como un toque normal
    // La página iba detrás del dedo: se pasa si se ha deslizado lo bastante (o rápido)
    if(g.arr){
      const v=dx/Math.max(1,Date.now()-g.t0);
      if(Math.abs(dx)>42&&this.cb.pasa)this.cb.pasa();
      if(dx<-42||(dx<-14&&v<-0.35)){if(!(await this.sig()))this.mover(true)}
      else if(dx>42||(dx>14&&v>0.35)){if(!(await this.ant()))this.mover(true)}
      else this.mover(true);
      return;
    }
    if(g.mov)return;
    // toque
    const el=document.elementFromPoint(x,y),a=el&&el.closest&&el.closest("a");
    if(el&&el.closest&&el.closest(".lt-fincap")){if(el.closest(".lt-sigcap"))this.irACap(this.cap+1,"ini");return} // (con el dedo capturado, el clic no llega al botón)
    if(el&&el.closest&&el.closest(".lt-inicap")){if(el.closest(".lt-antcap"))this.irACap(this.cap-1,"fin");return}
    if(a&&this.cb.enlace){this.cb.enlace(a);return}
    // 2.21: tocar una imagen (en el centro de la página, o en cualquier sitio con desplazamiento continuo) la amplía
    const im=el&&el.closest&&el.closest("#lt-cols img");
    if(im&&this.modo==="off"&&this.cb.imagen&&im.getBoundingClientRect().width>=40){
      const st=this.stage.getBoundingClientRect(),cen=this.continuo||!this.zona(x),ir=im.getBoundingClientRect();
      // 3.8: una imagen que llena la página (la portada) no se amplía con un toque, que sacaría siempre «ampliar» en vez de
      // las barras: un toque abre las barras como en cualquier página y dos toques seguidos la amplían
      const grande=!this.continuo&&ir.width*ir.height>=.4*st.width*st.height;
      if(grande&&cen){
        const ahora=Date.now();
        if(this._imT&&ahora-this._imT.t<380&&this._imT.im===im){this._imT=null;if(this.cb.centro)this.cb.centro();this.cb.imagen(im);return}
        this._imT={t:ahora,im};if(this.cb.centro)this.cb.centro();return}
      if(cen&&this.cb.imagen(im))return}
    const tb=el&&el.closest&&el.closest("#lt-cols table.ancha");
    if(tb&&this.modo==="off"&&this.cb.tabla&&!g.nada){const q=this.dentro(x,y);
      if((this.continuo||!this.zona(x))&&!(q&&this.marcaEn(this.tok.s[q.i]))){this.cb.tabla(tb);return}}
    const h=this.dentro(x,y);
    if(h){const m=this.marcaEn(this.tok.s[h.i]);if(m){if(this.cb.toqueMarca)this.cb.toqueMarca(m);return}}
    if(this.modo==="off"&&g.tipo!=="mouse"&&this.cb.enlace){const n=this.notaCerca(x,y);if(n){this.cb.enlace(n);return}}   // 3.26
    const z=this.continuo?0:this.zona(x);
    if(g.nada&&!z)return;   // 3.7: el toque que quita los tiradores no abre las barras; 3.26: en los lados sí pasa página
    if(this.modo!=="off")return;
    if(this.continuo){if(this.cb.centro)this.cb.centro();return}
    if(z){if(this.cb.pasa)this.cb.pasa();if(z<0)this.ant();else this.sig()}
    else if(this.cb.centro)this.cb.centro();
  }
}
