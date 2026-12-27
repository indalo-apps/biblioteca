/* Biblioteca · el lector (página, subrayar, barras, buscar). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Parte de lo que era app.js (2.39): se carga justo después del anterior y comparte con él las variables globales. */
"use strict";
/* ===================== LECTOR ===================== */
let L=null,LIB=null,MARC=new Map(),lector=null,ruta0=0,SALTO=null; // SALTO: nota de «Notas» que hay que abrir en su libro
const cumDe=(m)=>{const c=[];let t=0;m.longs.forEach(n=>{c.push(t);t+=n});return c};
function colorInfo(id){return COLORES.find(c=>c.id===id)||COLORES[0]}
function etiquetaDe(m,cap,off){let r=null;for(const t of m.toc||[]){if(t.cap<cap||(t.cap===cap&&t.off<=off))r=t;else if(t.cap>cap)break}return r?r.label:m.titulo}
const etiquetaPos=(cap,off)=>etiquetaDe(L,cap,off);
// página aproximada y resto de lectura de un libro cualquiera (no solo el abierto)
const CUMS=new WeakMap();
function cumMeta(m){if(m.cum&&m.cum.length===m.nCap)return m.cum;let c=CUMS.get(m);if(!c){c=cumDe(m);CUMS.set(m,c)}return c}
const pagDeMeta=(m,cap,off)=>m&&m.tipo==="pdf"?(+cap||0)+1:Math.floor(((cumMeta(m)[cap]||0)+(off||0))/(m.cpp||1500))+1;
const restoLibro=m=>Math.max(0,(m.total||0)-((cumMeta(m)[(m.pos||{}).cap||0]||0)+((m.pos||{}).off||0)));
/* Ritmo de lectura: caracteres por segundo medidos al pasar página (solo pasos seguidos de 4 a 150 s, sin saltos).
   Mientras no hay 4 minutos medidos se usa un ritmo medio de unas 180 palabras por minuto. */
const RIT={prev:null},RITMO_BASE=1100/60;
const ritmoDatos=()=>Object.assign({c:0,s:0},store.get("bib.ritmo",{}));
const ritmoAfinado=()=>ritmoDatos().s>=240;
const cpsLectura=()=>{const r=ritmoDatos();return r.s>=240&&r.c>0?r.c/r.s:RITMO_BASE};
function sumaRitmo(abs){
  const t=Date.now(),p=RIT.prev;RIT.prev={t,abs};
  if(!p||ultSalto>=p.t)return;
  const dt=(t-p.t)/1000,dc=abs-p.abs;
  if(dt<4||dt>150||dc<=0||dc>cpp()*2.6)return;
  const r=ritmoDatos();r.c+=dc;r.s+=dt;if(r.s>36000){r.c/=2;r.s/=2}store.set("bib.ritmo",r);
}
function duracion(chars){
  let m=Math.round(chars/cpsLectura()/60);if(m<1)return "menos de 1 min";if(m<60)return m+" min";
  let h=Math.floor(m/60),r=Math.round((m%60)/5)*5;if(r===60){h++;r=0}return r?`${h} h ${r} min`:`${h} h`;
}
let guardaT=null;
function guardarPos(ya){if(ya&&L&&lector&&lector.continuo&&!$("#lector").hidden)lector.alDia();   // 3.22: con el texto aún moviéndose, la posición de ahora
  clearTimeout(guardaT);if(ya)guardaL(true);else guardaT=setTimeout(()=>guardaL(false),700)}
/* 3.24: del libro abierto se guarda solo lo que ha cambiado desde la última vez (L._f), sobre la ficha que haya en ese momento */
const CAMPOS_L=["pos","prog","ultimo","abierto","posD","posN","posAqui","tiempo","terminado","paraLeer","estT","cpp","cppK","cpps","marcadores"],CAMPOS_PRISA=["terminado","paraLeer","estT","marcadores"];
const fotoL=l=>{const f={};for(const k of CAMPOS_L)f[k]=JSON.stringify(l[k]);return f};
async function guardaL(ya){
  const l=L;if(!l)return;const antes=l._f||{},ahora=fotoL(l),ks=CAMPOS_L.filter(k=>ahora[k]!==antes[k]);if(!ks.length)return;
  l._f=ahora;
  try{
    const r=await DB.parche(l.id,x=>{for(const k of ks){
      if(k==="marcadores"){const v=new Set(JSON.parse(antes.marcadores||"[]").map(m=>m.id)),n=JSON.parse(ahora.marcadores||"[]"),ids=new Set(n.map(m=>m.id)),hay=new Set((x.marcadores||[]).map(m=>m.id));
        x.marcadores=[...(x.marcadores||[]).filter(m=>ids.has(m.id)||!v.has(m.id)),...n.filter(m=>!hay.has(m.id))]}
      else if(ahora[k]===undefined)delete x[k];else x[k]=JSON.parse(ahora[k])}},!ya&&!ks.some(k=>CAMPOS_PRISA.includes(k)));
    if(r&&ks.includes("marcadores")&&L===l){l.marcadores=r.marcadores.map(m=>({...m}));l._f.marcadores=JSON.stringify(l.marcadores);if(lector&&lector.tok)pintaCinta()}
    guardaL.falla=0;
  }catch(e){if(l._f===ahora)l._f=antes;   // se volverá a intentar con el próximo cambio; si sigue fallando, se dice
    if(++guardaL.falla===2)avisoNoGuarda("No se está guardando la página por la que vas. Cierra Biblioteca del todo y vuelve a abrirla.")}
}
guardaL.falla=0;
const pctDe=(cap,off)=>Math.min(100,Math.round(100*((L.cum[cap]||0)+off)/Math.max(1,L.total)));
const PROG={mov:false};
/* Número de página aproximado de todo el libro (como en Libros): caracteres por página medidos en un capítulo largo con la letra y el tamaño de ahora */
function midePaginas(){
  if(!L||!lector||!lector.tok||lector.barra)return;   // con la página acortada del modo Subrayar no se mide
  const P=PREF.lector,k=[fsActual(),P.guiones!==false,P.lh,P.margen,P.fuente,P.tema,P.negrita,lector.W,lector.H,!!P.continuo,P.le||0,P.pe||0,lector.pref.pistas||0].join(",");
  if(L.cppK===k)return;
  // 3.27: ya medido otras veces con estos ajustes (por ejemplo, con el iPad de pie y tumbado)
  if(L.cpps&&L.cpps[k]>0){L.cpp=L.cpps[k];L.cppK=k;return}
  mideLibro(k);
  // un libro sin capítulos que sirvan de muestra se mide, como antes, con el que se esté leyendo
  const np=lector.npag*(lector.dos?2:1);
  if(L.cppSin===k&&np>=3&&(L.longs[lector.cap]||0)>2500){L.cpp=L.longs[lector.cap]/np;L.cppK=k;return}
  // 3.26: en la portada o en un capítulo corto, por las letras que caben: así el total de páginas no salta al llegar al primer capítulo largo
  if(L.cppE!==k){const lh=parseFloat($("#lector").style.getPropertyValue("--lrh"))||32;L.cppE=k;L.cpp=Math.max(80,CPP_LLENO*lector.W/lector.anchoLetra()*lector.H/lh)}
}
/* 3.27: el total de páginas, estable. Se maquetan aparte, sin que se vean, hasta seis capítulos repartidos por el libro (siempre los
   mismos) y de ahí sale cuántas letras caben por página. Antes se medía con el capítulo largo en el que se estuviera y el total cambiaba
   según por dónde se abriera el libro. Se hace una vez por libro y ajustes de letra, a ratos cortos, y se guarda (cpps, hasta ocho). */
let MIDE=null;
async function mideLibro(k){
  if(MIDE&&MIDE.k===k&&MIDE.l===L)return;const l=L,yo=MIDE={k,l},vale=()=>MIDE===yo&&L===l&&LIB&&lector&&!$("#lector").hidden;
  const lib=LIB,ls=l.longs.map((n,i)=>({n,i})).filter(x=>x.n>2500&&x.n<TZ_MIN),m=Math.min(6,ls.length),sel=[];
  for(let j=0;j<m;j++)sel.push(ls[Math.floor((j+.5)*ls.length/m)]);
  if(!sel.length){l.cppSin=k;return}
  let letras=0,pags=0;
  try{
    if(document.fonts)await document.fonts.ready;await sleep(500);
    for(const x of sel){
      if(!vale())return;const {raiz,urls}=await EPUB.capitulo(lib,x.i,true,false);
      if(!vale()){urls.forEach(u=>URL.revokeObjectURL(u));return}
      const caja=document.createElement("div"),c=lector.cols.cloneNode(false),W=lector.W,g=lector.gap;caja.className="mide-caja";caja.setAttribute("aria-hidden","true");caja.inert=true;
      Object.assign(c.style,{width:W+"px",height:lector.H+"px",columns:"",columnWidth:W+"px",columnGap:g+"px",transform:"none",transition:"none",marginLeft:"0"});
      c.append(raiz);caja.append(c);$("#lt-stage").append(caja);
      try{await Promise.all([...raiz.getElementsByTagName("img")].map(im=>im.decode?im.decode().catch(()=>{}):0));
        if(vale()&&c.isConnected){pags+=Math.max(1,Math.round((c.scrollWidth+g)/(W+g)));letras+=x.n}}
      finally{caja.remove();urls.forEach(u=>URL.revokeObjectURL(u))}
      await sleep(30);
    }
    if(!vale()||lector.barra)return;if(!pags){l.cppSin=k;return}
    // lo que cabe en una página llena (cada capítulo acaba, de media, a media página) y, con eso, las páginas de cada capítulo
    const llena=letras/Math.max(sel.length*.5,pags-sel.length*.5),P=l.longs.reduce((a,n)=>a+Math.max(1,Math.ceil(n/llena)),0);
    l.cpp=Math.max(80,l.total/Math.max(1,P));l.cppK=k;const o=Object.entries(l.cpps||{}).filter(([q])=>q!==k).slice(-7);l.cpps=Object.fromEntries([...o,[k,l.cpp]]);
    const r=RIT.prev;lector.emitir(true);RIT.prev=r;   // se vuelve a escribir la página y el total, sin contarlo como pasar página
  }catch(e){l.cppSin=k}finally{if(MIDE===yo)MIDE=null}
}
const CPP_LLENO=.85;   // parte de la página que ocupan de verdad las letras (finales de párrafo, títulos…)
const cpp=()=>L&&L.cpp||1500;
const pagDe=(cap,off)=>Math.floor(((L.cum[cap]||0)+(off||0))/cpp())+1;
// Página de la edición impresa (si el EPUB trae «page-list»): la última marca que queda antes del punto en que estás
function impresaDe(cap,off){
  const pl=L&&L.pl;if(!pl||pl.length<5)return "";
  let lo=0,hi=pl.length-1,r=-1;
  while(lo<=hi){const m=(lo+hi)>>1,t=pl[m];if(t.cap<cap||(t.cap===cap&&t.off<=off)){r=m;lo=m+1}else hi=m-1}
  return r<0?"":pl[r].label;
}
function alPaginaImpresa(){if(!lector||lector.cap<0)return;const imp=impresaDe(lector.cap,lector.offActual());if(imp&&$("#lector").classList.contains("fija"))$("#lt-run-bot").textContent=imp}
const pagTotal=()=>Math.max(1,Math.ceil(L.total/cpp()));
function alPagina(p){
  if(!L)return;
  if(typeof uvAlPasar==="function")uvAlPasar(p.cap+":"+p.pag);
  const kp=p.cap+":"+p.pag;
  if(kp!==AVISO_PAG)quitaAvisoSub();   // 3.26: el aviso del subrayado no se queda en la página siguiente
  if(VOLVER&&VOLVER.k!==kp){VOLVER.k=kp;if(++VOLVER.n>5)quitaVolver()}   // 3.26: tras seguir leyendo cinco páginas, «Volver» se quita solo
  actLect=Date.now();
  L.pos={cap:p.cap,off:p.off};L.ultimo=Date.now();L.abierto=true;if(typeof DISP_ID!=="undefined"){L.posD=DISP_ID;L.posN=DISP}
  const fin=p.cap===L.nCap-1&&p.pag===p.npag-1;
  const pct=fin?100:Math.min(99,pctDe(p.cap,p.off));
  L.prog=pct;
  midePaginas();
  const abs=(L.cum[p.cap]||0)+p.off;sumaRitmo(abs);
  const lab=etiquetaPos(p.cap,p.off),q=(p.npag-1-p.pag)*(lector.dos?2:1),pg=Math.min(pagTotal(),pagDe(p.cap,p.off)),tot=pagTotal();
  const tCap=fin?"":duracion(Math.max(0,(L.longs[p.cap]||0)-p.off)),tLib=fin?"":duracion(Math.max(0,L.total-abs));
  const corto=innerWidth<520&&PREF.lector.flechasCap!==false;   // 2.29: con las flechas « » en el móvil, el texto de abajo más corto para que quepa
  const quedan=(q===0&&p.npag===1&&!fin)?"":(corto?(q>1?`quedan ${q} en el capítulo`:q===1?"queda 1 en el capítulo":(fin?"fin del libro":"última del capítulo")):(q>1?`quedan ${q} páginas en el capítulo`:q===1?"queda 1 página en el capítulo":(fin?"fin del libro":"última página del capítulo")))+(tCap&&innerWidth>=520?` (≈ ${tCap})`:"");
  const sobrio=$("#lector").classList.contains("fija");   // ordenador: como Libros, solo el título arriba y el número de página abajo
  $("#lt-run-top").textContent=sobrio?L.titulo:lab;
  const imp=impresaDe(p.cap,p.off);
  $("#lt-run-bot").textContent=sobrio?(imp||String(pg)):`${imp?"Pág. "+imp:pg+" de "+tot} · ${pct} %${quedan?" · "+quedan:""}`;
  $("#lt-titulo").textContent=L.titulo;
  if(!PROG.mov){const r=$("#lt-prog");r.value=fin?1000:Math.round(1000*(L.cum[p.cap]+p.off)/Math.max(1,L.total));r.setAttribute("aria-valuetext",`Página ${pg} de ${tot}, ${pct} %, ${lab}${tLib?`, quedan unos ${tLib} para acabar el libro`:""}`);
    // 3.5: barra por capítulos (nombre y número del capítulo arriba; lo que queda del capítulo y del libro abajo)
    $("#lt-prog-t").textContent=$("#lector").classList.contains("fija")?`${imp?"Página "+imp+" de la edición impresa":"Página "+pg+" de "+tot}${tLib?" · libro: "+tLib:""}`:`${pct} %${innerWidth<520&&tLib?"":" del libro"}${tLib?" · "+tLib:""}`;   // 3.26: más corto en el móvil, para que quepan los minutos del capítulo
    const ce=innerWidth<520,qc=fin?"Fin del libro":q>1?`Quedan ${q}${ce?"":" páginas"} en el capítulo`:q===1?`Queda 1${ce?"":" página"} en el capítulo`:ce?"Última del capítulo":"Última página del capítulo";
    $("#lt-cap-q").textContent=qc+(tCap&&!fin?` · ${tCap}`:"");
    pintaCapBarra(p.cap,p.off)}
  pintaCinta();pintaMapa();pintaCapNav();
  anuncia(`Página ${pg} de ${tot}. ${lab}`);
  if(fin&&!L.terminado&&Date.now()-ultSalto>1500){L.terminado=Date.now();L.paraLeer=false;L.estT=L.terminado;{const idF=L.id;setTimeout(()=>ofreceCierre(idF,"Has terminado el libro. Ahora está en «Terminados»."),900)}}
  guardarPos();
}
/* ---- deslizador: moverse por todo el libro ---- */
function posDeValor(v){
  const g=Math.max(0,Math.min(1,v/1000))*L.total;let c=0;
  for(let i=0;i<L.nCap;i++){if(L.cum[i]<=g&&(L.longs[i]>0||c===0))c=i}
  return {cap:c,off:Math.max(0,Math.min(L.longs[c],Math.round(g-L.cum[c])))};
}
$("#lt-prog").addEventListener("input",e=>{if(!L)return;PROG.mov=true;const v=+e.target.value,p=posDeValor(v),lab=etiquetaPos(p.cap,p.off),pg=Math.min(pagTotal(),pagDe(p.cap,p.off));
  $("#lt-prog-t").textContent=$("#lector").classList.contains("fija")?`Página ${pg} de ${pagTotal()}`:Math.round(v/10)+" % del libro";$("#lt-titulo").textContent=lab;e.target.setAttribute("aria-valuetext",`${Math.round(v/10)} %, ${lab}`);
  pintaCapBarra(p.cap,p.off);
  // 3.5: globo encima del dedo con el capítulo y la página
  const g=$("#lt-globo"),c=capActual(p.cap,p.off);g.textContent=(c&&c.label?corto(c.label,40)+" · ":"")+"pág. "+pg;g.hidden=false;
  const w=e.target.getBoundingClientRect().width,x=Math.max(0,Math.min(w,w*v/1000));g.style.left=x+"px"});
$("#lt-prog").addEventListener("change",async e=>{if(!L)return;const p=posDeValor(+e.target.value);PROG.mov=false;$("#lt-globo").hidden=true;await irA(p.cap,p.off)});
["pointerup","pointercancel","blur"].forEach(n=>$("#lt-prog").addEventListener(n,()=>{setTimeout(()=>{if(!PROG.mov)$("#lt-globo").hidden=true},50)}));
/* ---- saltos con vuelta: índice, búsqueda, marcapáginas, enlaces, deslizador ---- */
let VOLVER=null;
function setVolver(){if(!lector||lector.cap<0)return;VOLVER={cap:lector.cap,off:lector.offActual(),n:0,k:"",res:false};pintaVolver()}
function quitaVolver(){VOLVER=null;pintaVolver()}
/* 3.26: va en el renglón del número de página (que se esconde mientras tanto), sin pisar el texto. Al venir de Buscar lleva además
   el resultado anterior y el siguiente */
function pintaVolver(){
  const v=$("#lt-volver"),on=!!VOLVER,r=on&&VOLVER.res&&BUSQ.res.length>0&&BUSQ.k>=0;v.hidden=!on;$("#lector").classList.toggle("con-volver",on);
  v.classList.toggle("busca",r);v.querySelector(".vv-t").textContent=r?"Volver":"Volver a donde estaba";v.querySelector(".vv-b").hidden=!r;
  if(r){$("#vv-n").textContent=(BUSQ.k+1)+"/"+BUSQ.res.length;v.querySelector("[data-a=res-ant]").disabled=BUSQ.k<=0;v.querySelector("[data-a=res-sig]").disabled=BUSQ.k>=BUSQ.res.length-1}
}
let ultSalto=0; // un salto (índice, nota al pie, búsqueda…) a la última página no da el libro por terminado
async function irA(cap,off,sinVolver){
  ultSalto=Date.now();
  if(!sinVolver)setVolver();
  if(cap===lector.cap)lector.irAOff(off);else await lector.irACap(cap,{off});
  if(VOLVER){VOLVER.n=0;VOLVER.k=lector.cap+":"+lector.pag}
}
async function volver(){const v=VOLVER;quitaVolver();if(!v)return;await irA(v.cap,v.off,true)}
$("#lt-volver").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;if(a==="volver")volver();else if(a==="res-ant")irRes(BUSQ.k-1);else if(a==="res-sig")irRes(BUSQ.k+1);else quitaVolver()});
/* ---- marcapáginas ---- */
function marcaAqui(){if(!L||!lector||lector.cap<0||!lector.tok)return null;return (L.marcadores||[]).find(x=>x.cap===lector.cap&&lector.paginaDe(x.off)===lector.pag)||null}
/* Mapa en la barra de abajo (2.14): rayitas sobre el deslizador donde hay subrayados; más altas donde hay más.
   3.5: cada rayita lleva el color de sus subrayados (el que más hay en ese trozo; «Subrayado» en su color de línea) */
function pintaMapa(){
  const el=$("#lt-mapa");if(!el||!L||!L.cum)return;
  const ms=[];MARC.forEach(l=>l.forEach(m=>ms.push(m)));
  const k=ms.length+":"+ms.reduce((a,m)=>a+m.cap*7919+m.ini+(m.color||"").length,0)+":"+ms.map(m=>m.color).join("").length+":"+L.total;if(el._k===k)return;el._k=k;
  const N=120,b=new Array(N).fill(0),cs=new Array(N).fill(null).map(()=>({})),tot=Math.max(1,L.total);
  ms.forEach(m=>{const i=Math.min(N-1,Math.floor(N*((L.cum[m.cap]||0)+m.ini)/tot));b[i]++;cs[i][m.color]=(cs[i][m.color]||0)+1});
  const mx=Math.max(1,...b),col=i=>{const c=Object.entries(cs[i]).sort((a,b)=>b[1]-a[1])[0];if(!c)return "";try{return colorInfo(c[0]).css}catch(e){return ""}};
  el.innerHTML=b.map((n,i)=>n?`<i style="left:${(100*(i+.5)/N).toFixed(2)}%;height:${Math.round(45+55*n/mx)}%;--c:${col(i)}"></i>`:"").join("");
  el.hidden=!ms.length;
}
/* 3.5: la barra partida por capítulos (los de capitulosNav, los mismos de las flechas « »), cada trozo tan largo como su
   capítulo y relleno hasta donde vas; arriba el nombre del capítulo y «Capítulo N de M» */
function capActual(cap,off){const l=capitulosNav();let i=-1;for(let k=0;k<l.length;k++){if(antesDe(l[k],cap,off))i=k;else break}return i>=0?{...l[i],i,n:l.length}:null}
function pintaCapBarra(cap,off){
  const el=$("#lt-segs");if(!el||!L||!L.cum)return;
  const l=capitulosNav(),tot=Math.max(1,L.total),abs=(L.cum[cap]||0)+off;
  const ini=l.map(c=>(L.cum[c.cap]||0)+c.off);
  const k=L.id+":"+l.length+":"+tot;
  if(el._k!==k){el._k=k;
    const muchos=l.length>160||l.length<2;
    el.classList.toggle("una",muchos);el.style.setProperty("--hueco",l.length>90?"1px":l.length>40?"2px":"3px");
    el.innerHTML=muchos?`<span style="flex:1"><i></i></span>`:l.map((c,i)=>{const fin=i+1<ini.length?ini[i+1]:tot,w=Math.max(.0001,(fin-ini[i])/tot);return `<span style="flex:${w.toFixed(5)}"><i></i></span>`}).join("");
    el._ini=muchos?[0]:ini;el._fin=muchos?[tot]:ini.map((x,i)=>i+1<ini.length?ini[i+1]:tot)}
  const sp=el.children;for(let i=0;i<sp.length;i++){const a=el._ini[i],b=el._fin[i],f=b>a?Math.max(0,Math.min(1,(abs-a)/(b-a))):(abs>=b?1:0);sp[i].firstChild.style.width=(f*100).toFixed(2)+"%";sp[i].classList.toggle("aqui",abs>=a&&abs<b)}
  const c=capActual(cap,off);
  // 3.8: el mismo nombre que la cabecera: si el apartado de arriba es otro (la barra va por capítulos grandes, «Parte I»),
  // se ponen los dos, «Parte I › Capítulo primero»
  const sub=etiquetaPos(cap,off),gr=c&&c.label?c.label:"";
  $("#lt-cap-n").textContent=gr&&sub&&plano(sub)!==plano(gr)?gr+" › "+sub:(gr||sub);
  $("#lt-cap-i").textContent=c&&l.length>=2?`Índice: ${c.i+1} de ${l.length}`:"";   // 3.23: «Índice:», que no parezca la página · 3.6: sin «Capítulo», que no case con «Capítulo tercero» cuando el índice trae portada o prólogo
}
function pintaCinta(){const m=!!marcaAqui();$("#lt-cinta").hidden=!m;$("#lt-top [data-a=marcador]").setAttribute("aria-pressed",String(m))}
/* Un marcador quitado se apunta en «bib.borradas» (como los subrayados) para que una copia de otro dispositivo no lo devuelva */
function apuntaBorrado(id){if(!id)return;const b=store.get("bib.borradas",{});b[id]=Date.now();store.set("bib.borradas",b)}
function alternarMarcador(){
  const x=marcaAqui();
  if(x){L.marcadores=L.marcadores.filter(y=>y!==x);apuntaBorrado(x.id);toast("Marcapáginas quitado")}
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
// 3.26: un enlace a una web: se enseña a dónde va y se elige abrirlo o copiarlo (solo se abren http y https)
function hojaEnlace(dir){
  let u=null;try{u=new URL(dir)}catch(_){}
  const web=u&&/^https?:$/.test(u.protocol),ver=/^mailto:/i.test(dir)?dir.slice(7).split("?")[0]:dir;
  const h=abrirHoja("Enlace del libro",`${web?`<p><b>${esc(u.hostname)}</b></p>`:""}<p class="enl-d">${esc(ver)}</p>`,
    `<div class="fila"><button class="btn" data-x="cop">Copiar</button>${web?`<a class="btn primario" data-x="abrir" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer" style="margin-left:auto">Abrir en el navegador</a>`:""}</div>`);
  h.addEventListener("click",async e=>{const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="cop"){const ok=await copiarTexto(ver);cerrarHoja();toast(ok?"Enlace copiado":"No se ha podido copiar")}
    else setTimeout(()=>cerrarHoja(),0)});
}
async function seguirEnlace(a){
  ultSalto=Date.now();
  if(a.dataset.ext){hojaEnlace(a.dataset.ext);return}
  const ruta=a.dataset.ruta,frag=a.dataset.frag;
  if(esLlamadaNota(a)){
    const t=await textoNota(ruta,frag).catch(()=>null);
    if(t){const h=abrirHoja("Nota",`<div class="nota-t">${esc(t)}</div>`,`<div class="fila"><button class="btn" data-x="ir">Ir a la nota</button><button class="btn primario" data-cerrar="1" style="margin-left:auto">Seguir leyendo</button></div>`);
      h.querySelector("[data-x=ir]").addEventListener("click",async()=>{cerrarHoja(true);ultSalto=Date.now();setVolver();if(!(await lector.irRuta(ruta,frag)))quitaVolver()});return}
  }
  setVolver();
  if(!(await lector.irRuta(ruta,frag)))quitaVolver();
}
// 2.12: el libro abierto puede tener su propio tamaño de letra; si no, el general
const fsPropio=()=>{const m=PREF.lector.fsLibro;return L&&m&&+m[L.id]?+m[L.id]:0};
const fsActual=()=>fsPropio()||PREF.lector.fs;
function prefEfectiva(){const P=PREF.lector,t=temaDe(P.tema);return {completa:!!P.completa,guiones:P.guiones!==false,fs:fsActual(),fuente:P.fuente==="tema"?t.fuente:P.fuente,lh:P.lh,margen:P.margen,justificar:P.justificar,negrita:!!(P.negrita||t.negrita),dos:P.dos!==false,estilo:P.estilo==="app"?"app":"libro",ancho:[0,1,2].includes(P.ancho)?P.ancho:0,continuo:!!P.continuo,le:[0,1,2].includes(P.le)?P.le:0,pe:[0,1,2].includes(P.pe)?P.pe:0,pistas:typeof pistasNivel==="function"?pistasNivel():0}}
function aplicaPrefLector(mantener){
  aplicaTema();
  lector.aplicarPref(prefEfectiva(),mantener);
}
// En el ordenador (pantalla ancha y ratón) las barras salen al mover el ratón o al tabular y se esconden solas, como en Libros del Mac
const mqFija=matchMedia("(min-width: 900px) and (hover: hover) and (pointer: fine)");
function fijaLector(){$("#lector").classList.toggle("fija",mqFija.matches)}
let chromeT=0;
function chromeVer(){
  const l=$("#lector");if(l.hidden||!l.classList.contains("fija"))return;
  l.classList.add("chrome");clearTimeout(chromeT);chromeT=setTimeout(chromeOcultar,2600);
}
function chromeOcultar(){
  const l=$("#lector");if(!l.classList.contains("fija")||l.hidden)return;
  // no se esconden con el ratón encima, con el foco dentro, ni con una ventana abierta
  if($("#lt-top").matches(":hover,:focus-within")||$("#lt-bot").matches(":hover,:focus-within")||!$("#sheet").hidden){chromeT=setTimeout(chromeOcultar,1200);return}
  l.classList.remove("chrome");
}
$("#lector").addEventListener("pointermove",e=>{if(e.pointerType==="mouse"&&!(e.movementX===0&&e.movementY===0))chromeVer()});
$("#lector").addEventListener("focusin",e=>{if(e.target.closest&&e.target.closest("#lt-top,#lt-bot"))chromeVer()});
function crearLector(){
  if(lector)return;
  lector=new Lector({stage:$("#lt-stage"),view:$("#lt-view"),cols:$("#lt-cols"),
    safe:()=>{const cs=getComputedStyle($("#lt-safe"));return {t:(parseFloat(cs.paddingTop)||0),r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0}},
    cb:{pagina:alPagina,marcasDe:cap=>MARC.get(cap)||[],aplicar:aplicarMarca,ajustar:ajustarMarca,toqueMarca:editarMarca,centro:()=>{if(!$("#lector").classList.contains("fija"))$("#lector").classList.toggle("chrome")},
      pasa:()=>{if(!$("#lector").classList.contains("fija"))$("#lector").classList.remove("chrome")},   // 3.26: al pasar página se quitan las barras
      enlace:seguirEnlace,imagen:im=>typeof tocaImagen==="function"&&tocaImagen(im),tabla:verTabla,fin:()=>toast("Has llegado al final del libro"),
      aviso:(partes,borrar)=>borrar?toast("Subrayado borrado",{label:"Deshacer",fn:()=>restaurar(partes)}):avisoSub("Subrayado guardado",partes)}});
  lector.setSub(PREF.lector.sub);pintaColores();
  $("#lt-stage").addEventListener("pointerdown",()=>{actLect=Date.now()});
  $("#lt-stage").addEventListener("pointerdown",e=>{if(!(e.target.closest&&e.target.closest(".asa")))quitaAvisoSub()},true);   // 3.26: al volver al texto, el aviso se quita
}
let TRAS_RUTA=null;   // libro sin archivo al que se quería entrar (desde una nota, un enlace…): al volver a la biblioteca se abre su hoja
// 3.24: libro añadido cuando la app aún no sabía leer su juego de letras: se vuelven a contar sus capítulos con el texto bueno
async function arreglaCod(meta,blob){
  try{const r=await EPUB.importar(await blob.arrayBuffer()),n={longs:r.longs,nCap:r.longs.length,total:r.longs.reduce((a,x)=>a+x,0),toc:r.toc,codOk:1};
    for(const k of ["titulo","autor"])if(/\uFFFD/.test(meta[k]||"")&&r.meta[k])n[k]=r.meta[k];
    Object.assign(meta,n);await DB.parche(meta.id,x=>{Object.assign(x,n)});if(typeof TXTDB!=="undefined"){TXTDB.del(meta.id);BT.p.delete(meta.id)}}catch(e){}
}
async function abrirLector(id){
  const meta=await DB.get("libros",id),antesUlt=meta?meta.ultimo||0:0;   // 3.4: para «La última vez…»
  if(!meta){toast("No encuentro ese libro");location.hash="";return false}
  const blob=await DB.get("archivos",id);
  if(!blob){if(!meta.sinArchivo)await DB.parche(id,r=>{r.sinArchivo=true});TRAS_RUTA=id;location.hash="";return false}   // 3.24: si falta el archivo, la hoja para bajarlo o elegirlo
  try{LIB=await EPUB.abrir(await blob.arrayBuffer())}catch(e){toast(e.message||"No se puede abrir el libro");location.hash="";return false}
  if(meta.pl===undefined&&LIB.pl&&LIB.pl.length>=5){const m0=meta;EPUB.paginasImpresas(LIB).then(pl=>{m0.pl=pl;DB.parche(id,r=>{r.pl=pl},true).catch(()=>{});if(L===m0)alPaginaImpresa()}).catch(()=>{})}
  else if(meta.pl===undefined){meta.pl=[];DB.parche(id,r=>{r.pl=[]},true).catch(()=>{})}
  if(LIB.otraCod&&!meta.codOk)await arreglaCod(meta,blob);   // 3.24
  meta._f=fotoL(meta);L=meta;L.cum=cumDe(L);L.marcadores=L.marcadores||[];L.abierto=true;actLect=Date.now();
  TXT=new Map();BUSQ={q:"",res:[]};quitaVolver();RIT.prev=null;
  MARC=new Map();(await DB.marcasDe(id)).forEach(m=>{if(!MARC.has(m.cap))MARC.set(m.cap,[]);MARC.get(m.cap).push(m)});
  MARC.forEach(l=>l.sort((a,b)=>a.ini-b.ini));
  crearLector();
  $("#biblio").hidden=true;$("#resumen").hidden=true;$("#lector").hidden=false;document.body.classList.add("en-lector");
  $("#lector").classList.remove("chrome","marcando");lector.barra=false;fijaLector();chromeVer();lector.modo="off";lector.color=PREF.lector.color||"amarillo";
  if(typeof LETRAS!=="undefined")await LETRAS.listas;   // 2.21: tus letras, antes de maquetar
  await lector.abrir(LIB,L.idioma);
  aplicaPrefLector(false);
  const ini=typeof posInicial==="function"?posInicial(L):{pos:L.pos||{cap:0,off:0},aviso:null};   // 2.21: si otro dispositivo va por otro sitio, se pregunta
  const p=ini.pos;ultSalto=Date.now();
  await lector.irACap(Math.min(p.cap,L.nCap-1),{off:p.off});
  const saltoAqui=!!(SALTO&&SALTO.libro===id),buscaAqui=!!(BUSCA_EN&&BUSCA_EN.libro===id);
  if(SALTO&&SALTO.libro===id){const s=SALTO;SALTO=null;await irA(Math.min(s.cap,L.nCap-1),s.ini);senalaMarca(s.cap,s.ini,s.fin)}
  if(BUSCA_EN&&BUSCA_EN.libro===id){BUSQ={q:BUSCA_EN.q,res:[]};BUSCA_EN=null;abrirBuscar()}
  if(typeof ultimaVezEPUB==="function"&&!ini.aviso&&!saltoAqui&&!buscaAqui)ultimaVezEPUB(L,antesUlt);
  if(typeof extrasAbrir==="function"){extrasAbrir();if(ini.aviso)muestraOtro(ini.aviso)}
  if(!store.get("bib.visto-ayuda",0)){store.set("bib.visto-ayuda",1);toast(PREF.lector.continuo?"Toca la página para ver las opciones. Desliza hacia arriba para seguir leyendo. Para subrayar, mantén el dedo sobre una palabra y arrastra.":"Toca el centro de la página para ver las opciones. Desliza o toca los lados para pasar página. Para subrayar, mantén el dedo sobre una palabra y arrastra.");$("#toast").classList.add("arriba");toast.dura(8000)}   // 3.10: arriba, sin tapar la barra
  $("#lector").focus&&$("#lector").setAttribute("tabindex","-1");
  return true;
}
function cerrarLector(){
  if(!lector||$("#lector").hidden)return;
  if(typeof uvQuita==="function")uvQuita();
  guardarPos(true);quitaVolver();RIT.prev=null;if(typeof extrasCerrar==="function")extrasCerrar();clearTimeout(buscaR);lector.busca=null;lector.limpiarPintura();lector.liberar();lector.raiz=null;$("#lt-cols").replaceChildren();
  $("#lector").hidden=true;$("#lector").classList.remove("chrome","marcando");document.body.classList.remove("en-lector");
  L=null;LIB=null;
}
/* ---- subrayar ---- */
function fusionar(lista,libro,cap,ini,fin,color,sacar,rec){
  rec=rec||((a,b)=>[a,b]);
  const out=[];let nIni=ini,nFin=fin,idKeep=null,base=null,nJ=0,fMin=0;const notas=[],etq=[],rels=[],cq=[];let fij=false;
  for(const m of lista){
    if(m.fin<=ini||m.ini>=fin){out.push(m);continue}
    // 3.24: si lo nuevo cubre entero uno de otro color, es ese mismo subrayado con otro color: se queda con su nota, etiquetas, esencial y consultas
    if(color&&(m.color===color||(m.ini>=ini&&m.fin<=fin))){nIni=Math.min(nIni,m.ini);nFin=Math.max(nFin,m.fin);if(m.nota)notas.push(m.nota);etq.push(...(m.etiq||[]));cq.push(...(Array.isArray(m.cons)?m.cons:[]));rels.push(...(m.rel||[]));fij=fij||!!m.fija;idKeep=idKeep||m.id;
      base=base||m;nJ++;if(+m.fecha>0&&(!fMin||+m.fecha<fMin))fMin=+m.fecha;continue}
    const izq=m.ini<ini,der=m.fin>fin;
    if(izq){const [a,b]=rec(m.ini,ini);out.push({...m,ini:a,fin:b,texto:sacar(a,b),textoRes:""})}
    if(der){const [a,b]=rec(fin,m.fin);out.push({...m,id:izq?nuevoId():m.id,ini:a,fin:b,nota:izq?"":m.nota,texto:sacar(a,b),textoRes:""})}
  }
  if(color)out.push({id:idKeep||nuevoId(),libro,cap,ini:nIni,fin:nFin,texto:sacar(nIni,nFin),color,nota:notas.join("\n"),
    // 3.24.1: es el mismo subrayado, más largo o de otro color: sigue con su fecha, su orden y su sitio (o no) en el resumen;
    // la cita retocada, solo si el texto es el mismo
    fecha:fMin||Date.now(),incluir:!(base&&base.incluir===false),...(base&&base.ord!=null?{ord:base.ord}:{}),...(base&&nJ===1&&base.textoRes&&base.ini===nIni&&base.fin===nFin?{textoRes:base.textoRes}:{}),...(etq.length?{etiq:etqUnicas(etq)}:{}),...(rels.length?{rel:[...new Set(rels)]}:{}),...(cq.length?{cons:consUnir(cq)}:{}),...(fij?{fija:true}:{})});
  return out.filter(m=>m.texto&&/[\p{L}\p{N}]/u.test(m.texto)).sort((a,b)=>a.ini-b.ini);
}
// lo que un subrayado alargado se lleva de los que cubre
const heredado=(m,n)=>({...((n.etiq||[]).length?{etiq:etqUnicas([...(m.etiq||[]),...n.etiq])}:{}),...((n.rel||[]).length?{rel:[...new Set([...(m.rel||[]),...n.rel])]}:{}),...((n.cons||[]).length?{cons:consUnir([...(m.cons||[]),...n.cons])}:{}),...(n.fija?{fija:true}:{})});
async function fijarMarcas(cap,nueva){
  const vieja=MARC.get(cap)||[],mapa=new Map(vieja.map(m=>[m.id,JSON.stringify(m)]));
  const puts=nueva.filter(m=>mapa.get(m.id)!==JSON.stringify(m)),ids=new Set(nueva.map(m=>m.id)),dels=vieja.filter(m=>!ids.has(m.id)).map(m=>m.id);
  MARC.set(cap,nueva.map(m=>({...m})));pintaMapa();
  // a la papelera, lo que desaparece de verdad: no lo que se junta con otro subrayado o se queda recortado (salvo si se pierde su nota)
  const papel=vieja.filter(m=>dels.includes(m.id)&&!nueva.some(n=>n.ini<m.fin&&n.fin>m.ini&&(!(m.nota||"").trim()||(n.nota||"").includes(m.nota.trim())))).map(m=>m.id);
  await DB.cambiarMarcas(puts,dels,false,papel);
}
// o.silencio: sin aviso (trozo de un subrayado que sigue en otro capítulo); o.antes: trozos anteriores, para deshacerlo todo junto
async function aplicarMarca(cap,ini,fin,color,o={}){
  const vieja=(MARC.get(cap)||[]).map(m=>({...m}));
  if(color&&lector.cap===cap)fin=lector.sinPuntFinal(ini,fin);   // 2.30: sin coma, punto y coma ni dos puntos al final
  const nueva=fusionar(vieja,L.id,cap,ini,fin,color,(a,b)=>lector.sacar(a,b),(a,b)=>lector.recortar(a,b));
  // 2.30.1: se pinta al momento, sin esperar a la base de datos (en Safari puede tardar si está ocupada); si no se guarda, se quita
  const guarda=fijarMarcas(cap,nueva);
  if(lector.cap===cap)lector.setMarcas(nueva);
  try{await guarda}catch(e){MARC.set(cap,vieja);pintaMapa();if(lector.cap===cap)lector.setMarcas(vieja);toast("No se ha podido guardar el subrayado");return null}
  const parte={cap,vieja,nueva:nueva.map(m=>({...m}))};
  if(o.silencio)return parte;
  const todas=[...(o.antes||[]),parte];
  let msg=color?"Subrayado guardado":"Subrayado borrado";
  if(o.largo&&color&&!store.get("bib.visto-largo",0)){store.set("bib.visto-largo",1);msg=`Subrayado como «${colorInfo(color).nombre}». Toca otro color para cambiarlo.`}
  if(color)avisoSub(msg,todas);else toast(msg,{label:"Deshacer",fn:()=>restaurar(todas)});
  return parte;
}
/* 3.7: los tiradores cambian el principio o el final de un subrayado: se queda con su id, color, nota, etiquetas y enlaces.
   Si al alargarlo pisa otro subrayado, se junta (mismo color) o lo recorta (otro color), como al subrayar encima. */
async function ajustarMarca(cap,id,ini,fin){
  const vieja=(MARC.get(cap)||[]).map(m=>({...m})),m=vieja.find(x=>x.id===id);if(!m||fin<=ini)return null;
  if(m.ini===ini&&m.fin===fin)return null;
  const resto=vieja.filter(x=>x.id!==id).map(x=>({...x}));
  let nueva=fusionar(resto,L.id,cap,ini,fin,m.color,(a,b)=>lector.sacar(a,b),(a,b)=>lector.recortar(a,b));
  const n=nueva.find(x=>x.color===m.color&&x.ini<=ini&&x.fin>=fin);
  if(n){const nota=[m.nota,n.nota].filter(Boolean).join("\n"),extra={...m,...heredado(m,n)};delete extra.ini;delete extra.fin;delete extra.texto;delete extra.textoRes;
    Object.assign(n,extra,{id:m.id,nota,mod:Date.now()})}
  const guarda=fijarMarcas(cap,nueva);
  if(lector.cap===cap)lector.setMarcas(nueva);
  try{await guarda}catch(e){MARC.set(cap,vieja);pintaMapa();if(lector.cap===cap)lector.setMarcas(vieja);toast("No se ha podido cambiar el subrayado");return null}
  toast("Subrayado cambiado",{label:"Deshacer",fn:()=>restaurar([{cap,vieja,nueva}])});colocaAvisoSub(id);
  return {cap,vieja,nueva};
}
/* 2.32: el aviso «Subrayado guardado · Deshacer» trae los cuadraditos de los colores para cambiar al momento el subrayado recién hecho.
   Lo recién hecho = lo que es nuevo o ha crecido respecto a como estaba antes del gesto (los trozos de otros subrayados que el gesto ha recortado no cuentan). */
function recienSub(partes){
  const base=new Map(),out=[];
  for(const p of partes)if(!base.has(p.cap))base.set(p.cap,p.vieja);
  for(const [cap,vieja] of base){const ant=new Map(vieja.map(m=>[m.id,m]));
    for(const m of MARC.get(cap)||[]){if(!m.color)continue;const a=ant.get(m.id);
      const es=a?(JSON.stringify(a)!==JSON.stringify(m)&&m.ini<=a.ini&&m.fin>=a.fin):!vieja.some(v=>v.color===m.color&&v.ini<=m.ini&&v.fin>=m.fin);
      if(es)out.push({cap,id:m.id,color:m.color})}}
  return out;
}
async function colorRecien(obj,color){
  const caps=[...new Set(obj.map(o=>o.cap))];
  for(const cap of caps){const ids=new Set(obj.filter(o=>o.cap===cap).map(o=>o.id));
    const lista=(MARC.get(cap)||[]).map(m=>ids.has(m.id)?{...m,color}:{...m});
    await fijarMarcas(cap,lista);if(lector&&lector.cap===cap)lector.setMarcas(lista)}
}
/* 3.26: el aviso del subrayado se quita al tocar el texto o al pasar página, y sale arriba si abajo taparía lo recién subrayado */
let AVISO_PAG="";
function quitaAvisoSub(){const t=$("#toast");if(t.classList.contains("sub-av"))t.classList.remove("on")}
function colocaAvisoSub(id){
  const t=$("#toast");t.classList.add("sub-av");AVISO_PAG=lector?lector.cap+":"+lector.pag:"";
  const m=id&&lector&&lector.marcas.find(x=>x.id===id);if(!m||m._i==null)return;
  let rs=[];try{rs=[...lector.rangoOff(m._i,m._f).getClientRects()]}catch(_){}
  avisoAlto(rs);
}
// el aviso, arriba si abajo taparía alguna de estas cajas (3.27: también lo usan los PDF)
function avisoAlto(rs){
  const t=$("#toast"),y0=t.offsetTop-18,y1=t.offsetTop+t.offsetHeight+18,x0=(innerWidth-t.offsetWidth)/2,x1=innerWidth-x0;
  t.classList.toggle("alto",rs.some(r=>r.width&&r.right>x0&&r.left<x1&&r.bottom>y0&&r.top<y1));
}
// 3.26: «Deshacer» lo dice y se puede volver atrás, por si se ha tocado sin querer
async function deshaceSub(partes){
  const caps=[...new Set(partes.map(p=>p.cap))],foto=c=>(MARC.get(c)||[]).map(m=>({...m}));
  const antes=new Map(caps.map(c=>[c,foto(c)]));await restaurar(partes);
  const re=caps.map(c=>({cap:c,vieja:antes.get(c),nueva:foto(c)}));
  toast("Subrayado deshecho",{label:"Rehacer",fn:()=>restaurar(re)});colocaAvisoSub();
}
function avisoSub(msg,partes){
  const des={label:"Deshacer",fn:()=>deshaceSub(partes)},obj=recienSub(partes);
  // 3.26: en el modo Subrayar los colores ya están en la barra: solo «Deshacer»
  if(!obj.length||$("#lector").classList.contains("marcando")){toast(msg,des);colocaAvisoSub(obj.length&&obj[obj.length-1].id);return}
  const caja=document.createElement("div");caja.className="toast-cols";caja.setAttribute("role","radiogroup");caja.setAttribute("aria-label","Color del subrayado");
  caja.innerHTML=COLORES.map(c=>`<button class="toast-col" role="radio" aria-checked="${c.id===obj[0].color}" data-tc="${c.id}" aria-label="${esc(c.nombre)}" title="${esc(c.nombre)}">${muestraCol(c)}</button>`).join("");
  caja.addEventListener("click",async e=>{const b=e.target.closest("[data-tc]");if(!b)return;
    toast.dura(5000);   // sigue a la vista por si se quiere probar otro color
    caja.querySelectorAll("[data-tc]").forEach(x=>x.setAttribute("aria-checked",x===b));
    {const nm=$("#toast .toast-nom");if(nm)nm.textContent=" · "+colorInfo(b.dataset.tc).nombre}
    try{await colorRecien(obj,b.dataset.tc);anuncia(`Subrayado como «${colorInfo(b.dataset.tc).nombre}»`)}catch(_){toast("No se ha podido cambiar el color")}});
  const m=(MARC.get(obj[0].cap)||[]).find(x=>x.id===obj[0].id);
  const ex=document.createElement("div");ex.className="toast-ext";ex.append(caja);
  const cons=m?consultasSub(m.texto,L&&L.idioma,{abrir:()=>editarMarca({cap:obj[0].cap,id:obj[0].id}),vocab:w=>{if(typeof vocAnadir==="function")vocAnadir(w,m)},consulta:k=>consApunta(obj[0].cap,obj[0].id,k)}):null;
  if(cons)ex.append(cons);
  toast(msg,des,ex);
  // 3.24: el nombre del color, escrito: no hay que fiarse solo del color
  const nom=document.createElement("b");nom.className="toast-nom";nom.textContent=" · "+colorInfo(obj[0].color).nombre;const t=$("#toast"),tx=t.firstChild;if(tx){const s=document.createElement("span");s.className="toast-msg";tx.replaceWith(s);s.append(tx,nom)}
  colocaAvisoSub(obj[obj.length-1].id);
}
/* 3.18 (3.20: los botones se eligen en Aa): en el aviso «Subrayado guardado» también Wikipedia, el diccionario de la RAE y uno de inglés (Oxford Learner's).
   Wikipedia abre la hoja del subrayado y busca allí el artículo (así se guarda en Notas › Wikipedia, como siempre);
   si el subrayado es largo para buscarlo, abre la búsqueda en la web. RAE abre su web con la palabra; el traductor (3.19.1), Google con lo subrayado
   (o con lo subrayado, si son varias) y, si es una palabra, la guardan en Vocabulario como en la hoja. */
const urlRAE=t=>`https://dle.rae.es/${encodeURIComponent(t.toLowerCase())}`;
// 3.19.1: el botón de inglés pasa a ser el Traductor de Google (lo pidió el autor): traduce lo subrayado al castellano
// desde el idioma del libro (o el que detecte Google); en los libros en castellano, al inglés.
function urlTraductor(t,idioma){const l=idioma2(idioma),sl=/^[a-z]{2}$/.test(l)?l:"auto",tl=sl==="es"?"en":"es";
  return `https://translate.google.com/?sl=${sl}&tl=${tl}&op=translate&text=${encodeURIComponent(corto(t,1500))}`}
/* 3.20: los botones del aviso se eligen en Aa › «Consultas al subrayar» (hasta cinco, en el orden que se quiera).
   Se guardan en «bib.consultas» = {l: [ids], t} y viajan con la copia y la sincronización (gana el cambio más reciente). */
const CONS_TODAS=[
  {id:"wiki",et:"W",nom:"Wikipedia"},
  {id:"rae",et:"RAE",nom:"Diccionario de la RAE"},
  {id:"trad",ic:"traducir",nom:"Traductor de Google",c:"Traductor"},
  {id:"bib",ic:"lupa",nom:"Buscar en tu biblioteca",c:"Biblioteca",d:"en tus libros, subrayados y notas"},
  {id:"oir",ic:"altavoz",nom:"Escuchar",d:"con la voz del dispositivo, sin internet"},
  {id:"dpej",et:"JUR",nom:"Diccionario jurídico (DPEJ)"},
  {id:"dpd",et:"DPD",nom:"Dudas (DPD de la RAE)"},
  {id:"sin",et:"SIN",nom:"Sinónimos (WordReference)"},
  {id:"mapa",ic:"ubic",nom:"Mapa",d:"el lugar en Apple Maps"},
  {id:"img",ic:"imagen",nom:"Imágenes",c:"Imágenes",d:"en Google"},
  {id:"web",ic:"web",nom:"Buscar en Google",c:"Google"}
];
const CONS_DEF=["wiki","rae","trad"],CONS_MAX=5,CONS_VOCAB=["rae","trad","dpej","dpd","sin"];
/* 3.21: las consultas de la web (Google, imágenes, mapa, diccionarios, traductor) se guardan con su subrayado, como Wikipedia:
   m.cons = [{k: id de CONS_TODAS, t: cuándo}] (la última vez de cada una; viaja con el subrayado en la copia y la sincronización).
   Se ven en la hoja del subrayado («Consultado», para volver a abrirlas) y como una señal en las listas de subrayados. */
const CONS_WEB=["web","img","mapa","trad","rae","dpej","dpd","sin"];
function consUnir(l){const m=new Map();for(const c of l)if(c&&CONS_WEB.includes(c.k)&&(+c.t||0)>=((m.get(c.k)||{}).t||0))m.set(c.k,{k:c.k,t:+c.t||0});return [...m.values()].sort((a,b)=>a.t-b.t).slice(-CONS_WEB.length)}
const consAnota=(m,k)=>({...m,cons:consUnir([...(Array.isArray(m.cons)?m.cons:[]),{k,t:Date.now()}])});
// la apunta en un subrayado de un EPUB (en el PDF lo hace visorpdf.js con su propia página)
async function consApunta(cap,mid,k){if(!CONS_WEB.includes(k))return;const lista=(MARC.get(cap)||[]).map(x=>x.id===mid?consAnota(x,k):{...x});if(!lista.some(x=>x.id===mid))return;
  await fijarMarcas(cap,lista);if(lector&&lector.cap===cap)lector.setMarcas(lista)}
const consNombre=k=>{const c=CONS_TODAS.find(x=>x.id===k);return c?c.nom:k};
// señal en las listas: «Consultado en Google, Imágenes»
function consMarcaHTML(m){const l=Array.isArray(m&&m.cons)?m.cons.filter(c=>CONS_WEB.includes(c.k)):[];if(!l.length)return "";
  return `<span class="wk-m cq-m"><span class="cq-ic" aria-hidden="true">${icono("web")}</span><span class="sr">Consultado en: </span>${esc([...l].reverse().map(c=>consNombre(c.k)).join(", "))}</span>`}
// en la hoja del subrayado: «Buscar en Google» siempre y, debajo, lo ya consultado, para volver a abrirlo
function consHojaHTML(m,idioma,conDic){
  const t=wikiTermino(m.texto);if(!t)return "";
  const pal=t.split(" ").map(w=>w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"")).filter(Boolean),q=pal.length===1?pal[0]:corto(t,80);
  const hechas=new Map((Array.isArray(m.cons)?m.cons:[]).map(c=>[c.k,c.t]));
  const ks=["web",...[...hechas.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0]).filter(k=>k!=="web"&&!(conDic&&k==="rae"))];
  return `<div class="cq hs-lista">${ks.map(k=>{const c=CONS_TODAS.find(x=>x.id===k),u=consUrl(k,t,q,idioma);if(!c||!u)return "";const h=hechas.get(k);
    return `<a class="hs-fila" data-cq="${k}" href="${u}" target="_blank" rel="noopener">${c.ic?icono(c.ic):`<i class="cq-et" aria-hidden="true">${esc(c.et)}</i>`}<span class="hs-ft"><b>${esc(c.nom)}</b><small>${h?`Consultado el ${esc(fechaCorta(h))}`:"Se guarda con este subrayado"}</small></span>${icono("externo")}</a>`}).join("")}</div>`;
}
const consPuedeOir=()=>typeof speechSynthesis!=="undefined"&&typeof SpeechSynthesisUtterance!=="undefined";
function consNorm(l){const ids=new Set(CONS_TODAS.map(c=>c.id));return [...new Set((Array.isArray(l)?l:[]).filter(x=>ids.has(x)))].slice(0,CONS_MAX)}
function consActivas(){const v=store.get("bib.consultas",null);return v&&Array.isArray(v.l)?consNorm(v.l):CONS_DEF.slice()}
function consGuarda(l){store.set("bib.consultas",{l:consNorm(l),t:Date.now()});if(typeof avisaCambio==="function")avisaCambio()}
function consFusiona(x){if(!x||typeof x!=="object"||!Array.isArray(x.l))return;const v=store.get("bib.consultas",null);if((+x.t||0)>((v&&v.t)||0))store.set("bib.consultas",{l:consNorm(x.l),t:+x.t})}
const consMarca=c=>c.ic?icono(c.ic):esc(c.et);
function consUrl(id,t,q,idioma){const e=encodeURIComponent,m=q.toLowerCase();
  return {rae:urlRAE(q),trad:urlTraductor(t,idioma),dpej:`https://dpej.rae.es/lema/${e(m)}`,dpd:`https://www.rae.es/dpd/${e(m)}`,sin:`https://www.wordreference.com/sinonimos/${e(m)}`,
    mapa:`https://maps.apple.com/?q=${e(corto(t,120))}`,img:`https://www.google.com/search?tbm=isch&q=${e(corto(t,120))}`,web:`https://www.google.com/search?q=${e(corto(t,200))}`}[id]||""}
function consOir(t,idioma){if(!consPuedeOir())return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(corto(t,600));const l=idioma2(idioma);u.lang=/^[a-z]{2}$/.test(l)?l:"es-ES";speechSynthesis.speak(u)}catch(e){}}
// «Buscar en tu biblioteca»: cierra el libro (se queda donde ibas) y abre Buscar con lo subrayado
function consBiblioteca(t){const q=corto(t,80);location.hash="";
  setTimeout(()=>{try{irVista("buscar");FILTRO.q=q;$("#b-buscar").value=q;pintaEstante()}catch(e){}},350)}
function consultasSub(texto,idioma,o){
  const t=wikiTermino(texto);if(!t)return null;o=o||{};
  const pal=t.split(" ").map(w=>w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"")).filter(Boolean),una=pal.length===1?pal[0]:"",q=una||corto(t,80);
  const l=consActivas().filter(id=>id!=="oir"||consPuedeOir());if(!l.length)return null;
  const caja=document.createElement("div");caja.className="toast-cons";caja.setAttribute("role","group");caja.setAttribute("aria-label","Consultar lo subrayado");
  caja.innerHTML=l.map(id=>{const c=CONS_TODAS.find(x=>x.id===id),al=c.et&&c.ic==null?`${c.et}: ${c.nom}`:c.nom,u=consUrl(id,t,q,idioma);
    return u?`<a class="toast-con" data-tq="${id}" href="${u}" target="_blank" rel="noopener" aria-label="${esc(al)}" title="${esc(c.nom)}"><i aria-hidden="true">${consMarca(c)}</i></a>`
      :`<button class="toast-con" data-tq="${id}" aria-label="${esc(al)}" title="${esc(c.nom)}"><i aria-hidden="true">${consMarca(c)}</i></button>`}).join("");
  caja.addEventListener("click",e=>{const b=e.target.closest("[data-tq]");if(!b)return;const id=b.dataset.tq;
    if(id==="oir"){e.preventDefault();consOir(t,idioma);return}   // el aviso se queda: se puede volver a escuchar
    $("#toast").classList.remove("on");
    if(id==="wiki"){e.preventDefault();
      if(!wikiCorto(texto)||!o.abrir){window.open(`https://es.wikipedia.org/w/index.php?search=${encodeURIComponent(corto(t,120))}`,"_blank","noopener");return}
      o.abrir();const w=$("#sheet [data-wiki]");if(w&&!$("#sheet .wiki[data-wk-ya]"))w.click();else{const r=$("#sheet .wiki");if(r)r.scrollIntoView({block:"nearest"})}
      return}
    if(id==="bib"){e.preventDefault();consBiblioteca(t);return}
    if(o.consulta&&CONS_WEB.includes(id))try{o.consulta(id)}catch(_){}   // 3.21: se guarda con el subrayado
    if(una&&o.vocab&&CONS_VOCAB.includes(id))o.vocab(una)});
  return caja;
}
/* Aa › Consultas al subrayar: casillas para elegir (hasta cinco) y flechas para ordenar las elegidas */
function consAaResumen(){const l=consActivas();return l.length?l.map(id=>{const c=CONS_TODAS.find(x=>x.id===id);return c.et||c.c||c.nom}).join(", "):"ninguna"}
function consAaHTML(){
  const l=consActivas(),resto=CONS_TODAS.filter(c=>!l.includes(c.id)),lleno=l.length>=CONS_MAX;
  const fila=(c,on,k)=>`<li class="cons-f${on?" on":""}"><label><input type="checkbox" data-cons="${c.id}"${on?" checked":""}${!on&&lleno?" disabled":""}><i class="cons-m" aria-hidden="true">${consMarca(c)}</i><span><b>${esc(c.nom)}</b>${c.d?`<small>${esc(c.d)}</small>`:""}${c.id==="oir"&&!consPuedeOir()?`<small>Este navegador no sabe leer en voz alta</small>`:""}</span></label>`+
    (on?`<button class="btn cons-mv" data-consmv="-1" data-id="${c.id}" aria-label="Subir ${esc(c.nom)}"${k===0?" disabled":""}>${icono("arriba")}</button><button class="btn cons-mv" data-consmv="1" data-id="${c.id}" aria-label="Bajar ${esc(c.nom)}"${k===l.length-1?" disabled":""}>${icono("abajo")}</button>`:"")+`</li>`;
  return `<p class="hint">Los botones del aviso que sale al subrayar. Elige hasta ${CONS_MAX}; salen en este orden.${lleno?` Para añadir otro, quita antes uno.`:""}</p>
    <ul class="cons-l" aria-label="Consultas elegidas">${l.map((id,k)=>fila(CONS_TODAS.find(c=>c.id===id),true,k)).join("")}</ul>
    ${resto.length?`<ul class="cons-l cons-otras" aria-label="Otras consultas">${resto.map(c=>fila(c,false)).join("")}</ul>`:""}
    <button class="btn cons-rest" data-consdef="1">Volver a W, RAE y traductor</button>`;
}
function consAaEnlaza(h){
  const caja=h.querySelector("#aa-cons");if(!caja)return;
  const pinta=foco=>{caja.innerHTML=consAaHTML();const sm=h.querySelector('[data-sec="cons"] summary small');if(sm)sm.textContent=consAaResumen();
    if(foco){const f=caja.querySelector(foco);if(f&&!f.disabled)f.focus({preventScroll:true})}};
  caja.addEventListener("change",e=>{const c=e.target.closest("[data-cons]");if(!c)return;let l=consActivas();
    if(c.checked){if(l.length>=CONS_MAX){c.checked=false;return}l.push(c.dataset.cons)}else l=l.filter(x=>x!==c.dataset.cons);
    consGuarda(l);pinta(`[data-cons="${c.dataset.cons}"]`)});
  caja.addEventListener("click",e=>{const b=e.target.closest("[data-consmv],[data-consdef]");if(!b)return;
    if(b.dataset.consdef){consGuarda(CONS_DEF);pinta();return}
    const l=consActivas(),i=l.indexOf(b.dataset.id),j=i+(+b.dataset.consmv);if(i<0||j<0||j>=l.length)return;
    [l[i],l[j]]=[l[j],l[i]];consGuarda(l);pinta(`[data-consmv="${b.dataset.consmv}"][data-id="${b.dataset.id}"]`)});
}
/* 3.24: deshacer quita o repone solo lo que tocó el gesto (de «vieja» a «nueva»). Antes se reponía el capítulo entero como estaba, y si
   entretanto había llegado un subrayado de otro dispositivo, lo borraba en todos. */
function deshaceLista(ahora,vieja,nueva){
  const V=new Map(vieja.map(m=>[m.id,m])),N=new Map(nueva.map(m=>[m.id,m])),sin=m=>{const x={...m};delete x.mod;return JSON.stringify(x)};
  const out=ahora.filter(m=>V.has(m.id)||!N.has(m.id)).map(m=>{const v=V.get(m.id),n=N.get(m.id);return v&&n&&sin(v)!==sin(n)?{...v}:{...m}}),hay=new Set(out.map(m=>m.id));
  for(const v of vieja)if(!N.has(v.id)&&!hay.has(v.id))out.push({...v});
  return out.sort((a,b)=>a.ini-b.ini);
}
async function restaurar(partes){
  if(!L)return;
  for(const p of [...partes].reverse()){const l=p.nueva?deshaceLista(MARC.get(p.cap)||[],p.vieja,p.nueva):p.vieja;
    await fijarMarcas(p.cap,l);if(lector&&lector.cap===p.cap)lector.setMarcas(l)}
}
function urlDic(w,idioma){const l=String(idioma||L&&L.idioma||"es").slice(0,2).toLowerCase();w=encodeURIComponent(w.toLowerCase());return l==="es"||!/^[a-z]{2}$/.test(l)?`https://dle.rae.es/${w}`:`https://${l}.wiktionary.org/wiki/${w}`}
/* 3.19: la hoja del subrayado, más ligera (la misma en los EPUB y en los PDF). La palabra o la frase subrayada arriba,
   grande y con su color; los colores en círculos; la nota plegada si está vacía; diccionario, traducir y Wikipedia como
   filas de una lista; Copiar cita, Tarjeta y Cuaderno en una fila y «Borrar subrayado» aparte, discreto. */
function hsCita(texto,color){
  const n=String(texto||"").length,tam=n<=24?"g":n<=110?"m":"p";
  return `<p class="hs-cita hs-${tam}${color==="linea"?" linea":""}" style="--c:${colorInfo(color).css}"><span>«${esc(corto(texto,600))}»</span></p>`;
}
function hsPintaCita(h,color){const c=h.querySelector(".hs-cita");if(!c)return;c.style.setProperty("--c",colorInfo(color).css);c.classList.toggle("linea",color==="linea")}
const hsColores=(sel,attr)=>`<div class="colores hs-cols" role="radiogroup" aria-label="Color del subrayado">${COLORES.map(c=>`<button class="col" role="radio" aria-checked="${c.id===sel}" ${attr}="${c.id}" style="--k:${c.css}">${muestraCol(c)}<span>${c.nombre}</span></button>`).join("")}</div>`;
function hsNota(id,nota){
  const hay=!!String(nota||"").trim();
  return `<details class="hs-nota"${hay?" open":""}><summary>${icono("lapiz")}<span>${hay?"Nota":"Añadir nota"}</span><i class="hs-mas" aria-hidden="true"></i></summary><label class="sr" for="${id}">Nota</label><textarea id="${id}" rows="3" placeholder="Escribe aquí lo que quieras recordar…">${esc(nota||"")}</textarea></details>`;
}
// la nota se despliega sola si alguien escribe en ella (por ejemplo «Añadir a la nota» de Wikipedia o de traducir)
function hsNotaViva(h){const d=h.querySelector(".hs-nota"),ta=d&&d.querySelector("textarea");if(!d)return;
  d.addEventListener("toggle",()=>{if(d.open&&!ta.value.trim())ta.focus({preventScroll:false})});
  ta.addEventListener("input",()=>{if(!d.open)d.open=true;d.querySelector("summary span").textContent=ta.value.trim()?"Nota":"Añadir nota"})}
function hsDic(texto,idioma){
  const trozos=String(texto||"").split(/\s+/).filter(Boolean),pal=[...new Set(trozos.map(w=>w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"")).filter(w=>w.length>1))];
  if(!(trozos.length<=3&&pal.length))return "";
  return `<div class="dic hs-lista">${pal.map(w=>`<a class="hs-fila" href="${urlDic(w,idioma)}" target="_blank" rel="noopener" data-w="${esc(w)}">${icono("dic")}<span class="hs-ft"><b>Diccionario${pal.length>1?` · «${esc(w)}»`:""}</b><small>Se guarda en Notas › Vocabulario</small></span>${icono("externo")}</a>`).join("")}</div>`;
}
const hsConsultas=html=>html.trim()?`<div class="hs-cons">${html}</div>`:"";
function hsPie(btns,borrar){
  return `<div class="hs-acc">${btns.map(b=>`<button class="hs-a" ${b.a}${b.al?` aria-label="${b.al}"`:""}>${icono(b.i)}<span>${b.t}</span></button>`).join("")}</div>`+
    `<button class="hs-borrar" ${borrar}>${icono("papelera")}Borrar subrayado</button>`;
}
/* 3.6: traducir la frase de un subrayado en libros en otro idioma. «Traducir» pide la traducción al servicio gratuito de
   MyMemory (sin clave; solo se envía el texto del subrayado) y la enseña con «Añadir a la nota»; si no responde, queda el
   enlace al Traductor de Google, que también está siempre. */
const idioma2=x=>String(x||"").slice(0,2).toLowerCase();
const pideTraduccion=idioma=>{const l=idioma2(idioma);return /^[a-z]{2}$/.test(l)&&l!=="es"};
function traduceHTML(texto,idioma,fila){
  if(!pideTraduccion(idioma)||!String(texto||"").trim())return "";
  const q=encodeURIComponent(corto(texto,1500));
  const g=`https://translate.google.com/?sl=${idioma2(idioma)}&tl=es&op=translate&text=${q}`;
  if(fila)return `<div class="trad"><div class="fila hs-lista"><button class="hs-fila" data-trad="1">${icono("traducir")}<span class="hs-ft"><b>Traducir</b><small>La frase, al castellano</small></span></button><a class="hs-fila" href="${g}" target="_blank" rel="noopener">${icono("web")}<span class="hs-ft"><b>Traductor de Google</b></span>${icono("externo")}</a></div><div class="trad-r" role="status" aria-live="polite"></div></div>`;   // 3.19
  return `<div class="trad"><div class="fila"><button class="btn" data-trad="1">${icono("traducir")}Traducir</button><a class="btn" href="${g}" target="_blank" rel="noopener">Traductor de Google</a></div><div class="trad-r" role="status" aria-live="polite"></div></div>`;
}
/* 3.8 y 3.9: Wikipedia en la hoja del subrayado → wiki.js */
async function traduceClic(e,h,texto,idioma,ta){
  const b=e.target.closest("[data-trad],[data-trad-nota]");if(!b||!h.contains(b))return false;
  const r=h.querySelector(".trad-r");
  if(b.dataset.tradNota){const t=r.dataset.t||"";if(t&&ta){ta.value=(ta.value.trim()?ta.value.trim()+"\n\n":"")+"Traducción: "+t;ta.dispatchEvent(new Event("input",{bubbles:true}));ta.dispatchEvent(new Event("change",{bubbles:true}));b.disabled=true;b.textContent="Añadida a la nota ✓"}return true}
  b.disabled=true;r.textContent="Traduciendo…";
  try{const u=`https://api.mymemory.translated.net/get?q=${encodeURIComponent(corto(texto,480))}&langpair=${idioma2(idioma)}|es`;
    const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),9000);const res=await fetch(u,{signal:ctl.signal});clearTimeout(to);
    const j=await res.json(),t=j&&j.responseData&&String(j.responseData.translatedText||"").trim();
    if(!res.ok||!t||/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t))throw new Error("sin traducción");
    const tx=document.createElement("textarea");tx.innerHTML=t;const limpio=tx.value;   // viene con entidades HTML
    r.dataset.t=limpio;r.innerHTML=`<p class="trad-t" lang="es">${esc(limpio)}</p>${ta?`<button class="btn" data-trad-nota="1">Añadir a la nota</button>`:""}<p class="hint">Traducción automática (MyMemory): puede tener errores.</p>`;
  }catch(err){r.innerHTML=`<p class="hint">No se ha podido traducir ahora. Usa «Traductor de Google».</p>`;b.disabled=false}
  return true;
}
function editarMarca(m){
  const cap=m.cap!=null?m.cap:lector.cap;
  const real=(MARC.get(cap)||[]).find(x=>x.id===m.id);if(!real)return;
  const h=abrirHoja("Subrayado",`${hsCita(real.texto,real.color)}${hsColores(real.color,"data-c")}${hsNota("nota-m",real.nota)}
    ${hsConsultas(hsDic(real.texto)+traduceHTML(real.texto,L&&L.idioma,true)+wikiHTML(real.texto,{libro:L.id,mid:real.id},{fila:true})+consHojaHTML(real,L&&L.idioma,!!hsDic(real.texto)))}`,
    hsPie([{a:'data-x="copiar"',i:"copiar",t:"Copiar cita"},{a:'data-x="tarjeta"',i:"imagen",t:"Tarjeta"},{a:'data-x="cuaderno"',i:"cuaderno",t:"Cuaderno",al:"Cuaderno: añadir a un cuaderno"}],'data-x="borrar"'),null,{clase:"h-sub"});   // 3.19: hoja ligera
  hsNotaViva(h);
  const ta=h.querySelector("#nota-m");
  const guarda=async()=>{const lista=(MARC.get(cap)||[]).map(x=>({...x}));const x=lista.find(y=>y.id===real.id);if(!x)return;x.nota=ta.value.trim();await fijarMarcas(cap,lista);if(lector.cap===cap)lector.setMarcas(lista)};
  let t=null;ta.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(guarda,500)});
  ta.addEventListener("blur",guarda);
  h.addEventListener("click",async e=>{
    if(await traduceClic(e,h,real.texto,L&&L.idioma,ta))return;   // 3.6
    if(await wikiClic(e,h,real.texto,L&&L.idioma,ta,{libro:L.id,mid:real.id}))return;   // 3.8
    const cq=e.target.closest("a[data-cq]");if(cq){consApunta(cap,real.id,cq.dataset.cq).then(()=>{const r=(MARC.get(cap)||[]).find(y=>y.id===real.id);const v=h.querySelector(".cq");if(r&&v){v.outerHTML=consHojaHTML(r,L&&L.idioma,!!hsDic(r.texto));iconos(h)}});return}   // 3.21
    const dw=e.target.closest(".dic a[data-w]");if(dw&&typeof vocAnadir==="function"){vocAnadir(dw.dataset.w,real);return}   // 2.21
    const c=e.target.closest("[data-c]");
    if(c){const lista=(MARC.get(cap)||[]).map(x=>({...x}));const x=lista.find(y=>y.id===real.id);x.color=c.dataset.c;await fijarMarcas(cap,lista);if(lector.cap===cap)lector.setMarcas(lista);
      h.querySelectorAll("[data-c]").forEach(b=>b.setAttribute("aria-checked",b===c));hsPintaCita(h,x.color);return}
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="copiar"){copiarTexto(citaDe(real)).then(ok=>toast(ok?"Cita copiada":"No se ha podido copiar"))}   // 2.28: con su referencia
    if(x.dataset.x==="tarjeta")abrirTarjeta(datosTarjeta(real,L));
    if(x.dataset.x==="cuaderno"&&typeof cdAnadirMarca==="function"){const r=(MARC.get(cap)||[]).find(y=>y.id===real.id)||real;cdAnadirMarca({...r,libro:L.id})}   // 3.11
    if(x.dataset.x==="borrar"){const lista=(MARC.get(cap)||[]).filter(y=>y.id!==real.id);const vieja=(MARC.get(cap)||[]).map(y=>({...y}));await fijarMarcas(cap,lista);if(lector.cap===cap)lector.setMarcas(lista);cerrarHoja(true);
      toast("Subrayado borrado",{label:"Deshacer",fn:()=>restaurar([{cap,vieja,nueva:lista}])})}
  });
}
async function copiarTexto(t){
  try{await navigator.clipboard.writeText(t);return true}catch(e){
    const ta=document.createElement("textarea");ta.value=t;ta.style.cssText="position:fixed;opacity:0";document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand("copy")}catch(_){}ta.remove();return ok}
}
/* ---- barras del lector ---- */
function pintaColores(){
  const caja=$("#lt-bot .colores");
  caja.innerHTML=COLORES.map(c=>`<button class="col" role="radio" aria-checked="false" data-modo="sub" data-c="${c.id}">${muestraCol(c)}${c.nombre}</button>`).join("")+
    `<button class="col" role="radio" aria-checked="false" data-modo="borrar"><i class="goma" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15.5 4.5l4 4-9 9H6.5l-2-2a1.4 1.4 0 0 1 0-2z"/><path d="M10.5 8.5l5 5M10.5 17.5H20"/></svg></i>Borrar</button>`;
  refrescaColores();
}
function refrescaColores(){
  document.querySelectorAll("#lt-bot .col").forEach(b=>{
    const on=lector.modo==="borrar"?b.dataset.modo==="borrar":(b.dataset.modo==="sub"&&b.dataset.c===lector.color);
    b.setAttribute("aria-checked",on);
  });
}
function modoSubrayar(on){
  $("#lector").classList.toggle("marcando",on);lector.setBarra(on);
  if(on){$("#lector").classList.remove("chrome");lector.modo=lector.modo==="off"?"sub":lector.modo;
    if(!store.get("bib.visto-sub",0)){store.set("bib.visto-sub",1);toast("Pasa el dedo sobre el texto para subrayarlo")}}
  else{lector.modo="off";lector.pintar()}
  $("#lt-top [data-a=p-subrayar]").setAttribute("aria-pressed",String(on));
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
  const b=document.querySelector(`#lector [data-a="${a}"]`);
  if(a==="indice")return abrirPanel();
  if(a==="p-notas-b")return abrirPanel("marcas");
  if(a==="p-indice")return abrirPanel("indice",b);
  if(a==="p-marcadores")return abrirPanel("marcadores",b);
  if(a==="p-notas")return abrirPanel("marcas",b);
  if(a==="p-xray")return abrirPanel("xray",b);   // 3.14
  if(a==="aa")return abrirTexto();
  if(a==="p-aa")return abrirTexto(b);
  if(a==="buscar")return abrirBuscar();
  if(a==="p-buscar")return abrirBuscar(b);
  if(a==="p-subrayar")return modoSubrayar(!$("#lector").classList.contains("marcando"));
  if(a==="marcador")return alternarMarcador();
}
function senalaMarca(cap,ini,fin,ms=2500){clearTimeout(buscaR);lector.busca={cap,ini,fin};lector.pintar();buscaR=setTimeout(()=>{if(lector){lector.busca=null;lector.pintar()}},ms)}
/* ---- buscar en el libro ---- */
let TXT=new Map(),BUSQ={q:"",res:[]},buscaT=0,buscaR=null;
async function textoCap(i){if(!TXT.has(i)){const {raiz}=await EPUB.capitulo(LIB,i,false);const t=EPUB.textoNodos(raiz).texto();TXT.set(i,{t,p:plano(t)})}return TXT.get(i)}
function abrirBuscar(ancla){
  const h=abrirHoja("Buscar en el libro",`<div class="busca-f"><input type="search" id="bq" aria-label="Qué buscar en el libro" placeholder="Palabra o frase" value="${esc(BUSQ.q)}" autocomplete="off" enterkeyhint="search"></div>
    <p class="hint" id="bq-e" role="status"></p><ul class="lista-m" id="bq-r"></ul>`,ancla&&innerWidth>=760?null:`<button class="btn block" data-cerrar="1">Cerrar</button>`,null,{ancla,clase:"panel"});
  const inp=h.querySelector("#bq");let t=null;
  inp.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(()=>buscar(h,inp.value),350)});
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(t);buscar(h,inp.value);inp.blur()}});
  h.querySelector("#bq-r").addEventListener("click",async e=>{const b=e.target.closest("[data-k]");if(!b)return;const k=+b.dataset.k;cerrarHoja(true);$("#lector").classList.remove("chrome");await irRes(k,true)});
  // 3.26: al volver a Buscar, la lista sale por el último resultado visto (y sin sacar el teclado, que la taparía)
  const act=BUSQ.res.length&&BUSQ.k>=0;
  if(BUSQ.res.length)pintaRes(h);else if(BUSQ.q)buscar(h,BUSQ.q);
  if(act){const b=h.querySelector("[aria-current]");if(b)setTimeout(()=>{if(b.isConnected){b.scrollIntoView({block:"center"});b.focus({preventScroll:true})}},60)}
  else setTimeout(()=>inp.focus({preventScroll:true}),80);
}
// 3.26: ir a un resultado; desde la página se pasa al anterior o al siguiente sin volver a la lista
async function irRes(k,primera){
  const r=BUSQ.res[k];if(!r)return;BUSQ.k=k;
  await irA(r.cap,r.ini,!primera);if(VOLVER){VOLVER.res=true;pintaVolver()}
  clearTimeout(buscaR);lector.busca={cap:r.cap,ini:r.ini,fin:r.fin};lector.pintar();
  buscaR=setTimeout(()=>{if(lector){lector.busca=null;lector.pintar()}},6000);
  if(!primera)anuncia(`Resultado ${k+1} de ${BUSQ.res.length}`);
}
async function buscar(h,q){
  const tok=++buscaT;q=q.trim();BUSQ.q=q;BUSQ.res=[];BUSQ.k=-1;if(VOLVER&&VOLVER.res){VOLVER.res=false;pintaVolver()}
  const est=h.querySelector("#bq-e"),ul=h.querySelector("#bq-r");
  if(q.length<2){est.textContent=q?"Escribe al menos dos letras.":"";ul.innerHTML="";return}
  const reDe=busca2(q);
  for(let i=0;i<L.nCap;i++){
    if(!TXT.has(i))est.textContent=`Buscando… capítulo ${i+1} de ${L.nCap}`;
    const c=await textoCap(i);if(tok!==buscaT||!h.isConnected)return;
    const re=reDe(c.p);let m;
    while((m=re.exec(c.p))){BUSQ.res.push({cap:i,ini:m.index,fin:m.index+m[0].length});if(BUSQ.res.length>=300)break}
    if(BUSQ.res.length>=300)break;
  }
  pintaRes(h);
}
function pintaRes(h){
  const est=h.querySelector("#bq-e"),ul=h.querySelector("#bq-r"),n=BUSQ.res.length,sp=x=>x.replace(/\s+/g," ");
  est.textContent=n?(n>=300?"Más de 300 resultados (se muestran los 300 primeros).":n===1?"1 resultado.":n+" resultados."):"No aparece en el libro.";
  ul.innerHTML=BUSQ.res.map((r,k)=>{const t=TXT.get(r.cap).t,a=Math.max(0,r.ini-60),b=Math.min(t.length,r.fin+80);
    return `<li><button class="fila-m" data-k="${k}"${k===BUSQ.k?' aria-current="true"':""}><span class="bq-t">${a>0?"…":""}${esc(sp(t.slice(a,r.ini)))}<mark>${esc(t.slice(r.ini,r.fin))}</mark>${esc(sp(t.slice(r.fin,b)))}${b<t.length?"…":""}<small>${esc(etiquetaPos(r.cap,r.ini))}${k===BUSQ.k?" · último visto":""}</small></span><span class="nt-p">${pagDe(r.cap,r.ini)}</span></button></li>`}).join("");
}
document.addEventListener("keydown",e=>{
  // 3.3: en una casilla o un botón de opción, Escape sí cierra la hoja (solo se queda en los campos de texto)
  if(e.target.closest&&e.target.closest("textarea,input:not([type=checkbox]):not([type=radio]):not([type=range])"))return;
  if(e.key==="Escape"){if(!$("#sheet").hidden)cerrarHoja();else if(!$("#lector").hidden)location.hash="";return}
  if($("#lector").hidden||!$("#sheet").hidden||!lector)return;
  if(/^(Arrow|Page)|^ $/.test(e.key)&&lector.cb.pasa)lector.cb.pasa();   // 3.26
  if(e.key==="ArrowRight"||e.key==="PageDown"||(e.key===" "&&!e.shiftKey)){e.preventDefault();lector.sig()}
  else if(e.key==="ArrowLeft"||e.key==="PageUp"||(e.key===" "&&e.shiftKey)){e.preventDefault();lector.ant()}
  // 3.22: en desplazamiento continuo, ↓ y ↑ bajan o suben unos renglones, e Inicio y Fin van al principio y al final del capítulo
  else if(lector.continuo&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();const r=parseFloat($("#lector").style.getPropertyValue("--lrh"))||32;lector.desplaza((e.key==="ArrowDown"?1:-1)*Math.round(r*3))}
  else if(lector.continuo&&(e.key==="Home"||e.key==="End")){e.preventDefault();lector.desplaza(e.key==="Home"?0:1e9,true)}
});
let rsz=null;
function alRedimensionar(){clearTimeout(rsz);rsz=setTimeout(()=>{if(lector&&!$("#lector").hidden&&lector.raiz){fijaLector();lector.aplicarPref({},true)}const p=document.querySelector(".sheet.pop");if(p)cerrarHoja(true)},180)}
addEventListener("resize",alRedimensionar);addEventListener("orientationchange",alRedimensionar);

