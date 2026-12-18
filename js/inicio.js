/* Biblioteca · pantalla Inicio y objetivos de lectura (2.27, antes dentro de app.js). © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
let INI_M=[],INI_C=[];   // los últimos subrayados y las citas para hoy que se ven en Inicio
/* 2.36: Citas para hoy. Tres subrayados de hace más de un mes (o de cuando sea, si aún no hay), elegidos por el día:
   los mismos todo el día y en todos los dispositivos. «Otras tres» cambia la tanda (bib.citas-dia). */
function citasDeHoy(ms,n){
  const hoy=hoyK(),d=store.get("bib.citas-dia",{}),vez=d.k===hoy?(+d.n||0):0,mes=Date.now()-30*864e5;
  const buena=m=>{const t=(m.texto||"").trim();return t.length>=40&&t.length<=480&&/[\p{L}]{3}/u.test(t)};
  let l=ms.filter(m=>buena(m)&&(m.fecha||0)<mes);if(l.length<n*2)l=ms.filter(buena);
  const h=s=>{let x=2166136261;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)}return x>>>0};
  return l.map(m=>[h(hoy+"·"+vez+"·"+m.id),m]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1]);
}
/* 3.4: «Seguir leyendo» como en Libros: una tarjeta ancha con la portada, por dónde vas, la barra de lo leído, lo que queda y «Seguir» */
function dondeVas(m){
  const p=m.pos||{cap:0,off:0};
  if(m.tipo==="pdf")return m.nPag?`Página ${(+p.off||0)+1} de ${m.nPag}`:"";
  const t=(m.toc||[]).filter(x=>x.cap<p.cap||(x.cap===p.cap&&(x.off||0)<=p.off)).pop();
  return t&&t.label&&t.label!=="—"?t.label:"";
}
function tarjetaSeguir(m){
  const r=restoLibro(m),d=dondeVas(m),pr=Math.min(100,m.prog||0),id=esc(m.id);
  return `<div class="ini-sl"><button class="lib-p${lnClase(m)}" data-abrir="${id}" aria-label="${esc(etiquetaLibro(m))}" tabindex="-1">${portadaHtml(m)}</button>
    <div class="ini-sl-t"><div class="ini-m"><div><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}</small></div><button class="btn mas" data-mas="${id}" aria-label="Más opciones de «${esc(m.titulo)}»">···</button></div>
      ${d?`<p class="ini-sl-d"><span class="sr">Vas por: </span>${esc(corto(d,70))}</p>`:""}
      <div class="ini-sl-p"><div class="barra-p" role="progressbar" aria-label="Leído" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pr}"><i style="width:${pr}%"></i></div><small>${pr} %${r?" · quedan "+duracion(r):""}</small></div>
      <button class="btn primario ini-sl-b" data-abrir="${id}"><span data-i="libros"></span>${m.sinArchivo?(lnPuedeBajar(m.id)?"Bajar y seguir":"Elegir el archivo"):"Seguir"}<span class="sr"> «${esc(m.titulo)}»</span></button></div></div>`;
}
function tarjeta(m,grande){
  if(grande)return tarjetaSeguir(m);
  return `<div class="ini-c${grande?" g":""}"><button class="lib-p${lnClase(m)}" data-abrir="${esc(m.id)}" aria-label="${esc(etiquetaLibro(m))}">${portadaHtml(m)}</button>
    <div class="ini-m"><div><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}</small></div></div>
    <div class="ini-p">${estadoHtml(m)}<button class="btn mas" data-mas="${esc(m.id)}" aria-label="Más opciones de «${esc(m.titulo)}»">···</button></div></div>`;   // 3.10: el título a todo el ancho
}
const INI_MAX=20;
function iniVerTodos(k){
  if(k==="para")return irVista("para-leer");
  const o=k==="nuevos"?"anadido":"ultimo";FILTRO.orden=o;store.set("bib.orden",o);if(FILTRO.orden2===o)FILTRO.orden2="";
  FILTRO.f=F0();store.set("bib.filtro",FILTRO.f);irVista("todo");
}
function pintaInicio(){
  const el=$("#inicio");
  if(!LIBROS.length){el.innerHTML=VACIO();return}
  const leyendo=LIBROS.filter(m=>!m.terminado&&!esNuevo(m)).sort((a,b)=>(b.ultimo||0)-(a.ultimo||0));
  const para=LIBROS.filter(m=>m.paraLeer&&!m.terminado&&!leyendo.includes(m));
  const nuevos=LIBROS.filter(m=>esNuevo(m)&&!m.paraLeer).sort((a,b)=>(b.anadido||0)-(a.anadido||0));
  const anio=new Date().getFullYear(),term=LIBROS.filter(m=>m.terminado&&new Date(m.terminado).getFullYear()===anio).sort((a,b)=>a.terminado-b.terminado);
  const o=LECT.obj(),s=LECT.dias()[hoyK()]||0,frac=Math.min(1,s/(o.min*60)),C=2*Math.PI*42,r=racha();
  // 2.38: con cientos de libros, cada fila enseña los INI_MAX primeros y un «Ver todos» que lleva a la biblioteca en ese orden
  const fila=(t,l,g,ver)=>{if(!l.length)return "";const id="h-"+t.replace(/\W/g,"");
    return `<section class="ini-sec" aria-labelledby="${id}"><div class="ini-h"><h2 id="${id}">${esc(t)}</h2>${l.length>INI_MAX?`<button class="btn" data-ini-ver="${ver}" aria-describedby="${id}">Ver todos <small>${l.length}</small></button>`:""}</div><div class="fila-h${g?" fila-sl":""}">${l.slice(0,INI_MAX).map(m=>tarjeta(m,g)).join("")}</div></section>`};
  const huecos=Math.max(0,Math.min(12,o.libros)-term.length);
  // 3.8: «Estadísticas» junto a «Ajustar»; sin ningún libro empezado, primero lo que hay para leer y los objetivos en una fila compacta
  const nadaEmpezado=!leyendo.length;
  const cabObj=`<div class="ini-h"><h2 id="h-obj">Objetivos de lectura</h2><button class="btn" data-ini="objetivo">Ajustar</button></div>`;
  const ring=`<div class="obj-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" class="r0"/><circle cx="50" cy="50" r="42" class="r1" stroke-dasharray="${(C*frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><span>${frac>=1?"✓":Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}</span></div>`;
  const est=`<button class="btn block ini-est" data-ini="estadisticas"><span data-i="grafica"></span>Estadísticas de tu lectura</button>`;
  const objetivos=nadaEmpezado
    ?`<section class="ini-sec" aria-labelledby="h-obj">${cabObj}<div class="obj-c obj-corto">${ring}<div><p><b>Hoy:</b> ${frac>=1?`objetivo cumplido (${Math.round(s/60)} min)`:`${Math.floor(s/60)} de ${o.min} minutos`}</p><p><b>Este año:</b> ${term.length} de ${o.libros} libro${o.libros===1?"":"s"}</p>${r?`<small>Racha: ${r} día${r===1?"":"s"} seguido${r===1?"":"s"}</small>`:""}</div></div>${est}</section>`
    :`<section class="ini-sec" aria-labelledby="h-obj">${cabObj}<div class="obj">
      <div class="obj-c">${ring}
        <div><b>Lectura de hoy</b><p>${frac>=1?`¡Objetivo cumplido! Has leído ${Math.round(s/60)} minutos.`:`${Math.floor(s/60)} de ${o.min} minutos`}</p><small class="${r?"":"sin-racha"}">${r?`Racha: ${r} día${r===1?"":"s"} seguido${r===1?"":"s"}`:"Lee un poco cada día para empezar una racha."}</small></div></div>
      <div class="obj-c vert"><div class="obj-lt"><b>Libros terminados este año</b><p>${term.length} de ${o.libros}</p></div>
        <div class="obj-l" aria-hidden="true">${term.slice(-12).map(m=>{const u=pdfDeTexto(m)?"":urlPortada(m);return u?`<img src="${u}" alt="">`:`<i class="falsa-m" style="background:${colorDe(m.id)}"></i>`}).join("")}${"<i class='hueco'></i>".repeat(huecos)}</div></div>
    </div>${est}</section>`;
  el.innerHTML=(nadaEmpezado
      ?fila("Para leer",para,false,"para")+fila("Añadidos recientemente",nuevos,false,"nuevos")+objetivos
      :fila("Seguir leyendo",leyendo,true,"leyendo")+objetivos+fila("Para leer",para,false,"para")+fila("Añadidos recientemente",nuevos,false,"nuevos"))+
    (!leyendo.length&&!para.length&&!nuevos.length?`<p class="hint">Todos tus libros están terminados. Puedes verlos en «Terminados».</p>`:"")+`<div id="ini-extra"></div><div id="ini-nube"></div>`;
  iconos(el);if(typeof nubeChips==="function")nubeChips();setTimeout(revisaPortadasPDF,600);
  inicioExtras(el);
}
/* 2.27: lo último que has subrayado y las palabras del vocabulario que toca repasar */
async function inicioExtras(el){
  let ms=[],cs=[];try{const ids=new Set(LIBROS.map(l=>l.id)),todas=(await DB.todos("marcas")).filter(m=>ids.has(m.libro));
    ms=todas.slice().sort((a,b)=>(b.fecha||0)-(a.fecha||0)).slice(0,3);
    {const ult=new Set(ms.map(m=>m.id));cs=citasDeHoy(todas.filter(m=>!ult.has(m.id)),3)}}catch(e){}
  INI_M=ms;INI_C=cs;const ex=el.querySelector("#ini-extra");if(!ex||FILTRO.vista!=="inicio")return;
  const pend=typeof vocPend==="function"&&typeof vocTodas==="function"?vocPend(vocTodas()).length:0;
  const lb=id=>LIBROS.find(l=>l.id===id);
  const citas=cs.length?`<section class="ini-sec" aria-labelledby="h-cit"><div class="ini-h"><h2 id="h-cit">Citas para hoy</h2><button class="btn" data-ini="citas">Otras tres</button></div><ul class="lista-m ini-cit">${cs.map(m=>{const b=lb(m.libro),c=colorInfo(m.color);
      return `<li><button class="fila-m ini-cita" style="--c:${c.css}" data-ini-ir="${esc(m.id)}"><span class="cita-x">${esc(corto(m.texto,320))}</span><small>${esc(b.titulo)}${b.autor?" · "+esc(b.autor):""} · ${esc(fechaCorta(m.fecha))}</small></button></li>`}).join("")}</ul></section>`:"";
  ex.innerHTML=citas+(pend?`<section class="ini-sec"><div class="ini-h"><h2>Vocabulario</h2></div><button class="btn block" data-ini="repasar"><span data-i="notas"></span>Repasar ${pend} palabra${pend===1?"":"s"} de hoy</button></section>`:"")+
    (ms.length?`<section class="ini-sec" aria-labelledby="h-ult"><div class="ini-h"><h2 id="h-ult">Últimos subrayados</h2><button class="btn" data-ini="notas">Ver todos</button></div><ul class="lista-m nt-l ini-ult">${ms.map(m=>{const b=lb(m.libro),c=colorInfo(m.color);
      return `<li class="nt"><button class="fila-m nt-b" data-ini-ir="${esc(m.id)}"><span class="nt-t"><span class="nt-tx"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto,160))}</span></span><small>${esc(b.titulo)} · ${esc(fechaCorta(m.fecha))}</small></span></button></li>`}).join("")}</ul></section>`:"");
  iconos(ex);
}
function textoRitmo(){
  const r=ritmoDatos();
  return ritmoAfinado()?`Unas ${Math.round(r.c/r.s*60/6)} palabras por minuto, medidas con ${Math.round(r.s/60)} minutos de lectura. Con ese ritmo se calcula el tiempo que queda para acabar el capítulo y el libro.`
    :"Todavía se usa un ritmo medio (unas 180 palabras por minuto). Se ajusta solo a tu ritmo mientras lees y pasas página, y con él se calcula el tiempo que queda para acabar el capítulo y el libro.";
}
function abrirObjetivos(){
  const o=LECT.obj();
  const h=abrirHoja("Objetivos de lectura",`<p class="hint">Como en Libros: minutos al día y libros al año. El tiempo cuenta mientras tienes un libro abierto y lo vas leyendo.</p>
    <h3>Minutos de lectura al día</h3><div class="fila paso"><button class="btn" data-o="min" data-d="-1" aria-label="Menos minutos">−</button><output id="o-min">${o.min} min</output><button class="btn" data-o="min" data-d="1" aria-label="Más minutos">+</button></div>
    <h3>Libros al año</h3><div class="fila paso"><button class="btn" data-o="libros" data-d="-1" aria-label="Menos libros">−</button><output id="o-libros">${o.libros} libros</output><button class="btn" data-o="libros" data-d="1" aria-label="Más libros">+</button></div>
    <h3>Tu ritmo de lectura</h3><p class="hint" id="o-ritmo">${textoRitmo()}</p><button class="btn" data-x="ritmo0">Volver al ritmo medio</button>`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`,()=>pintaEstante());
  h.addEventListener("click",e=>{
    if(e.target.closest("[data-x=ritmo0]")){store.set("bib.ritmo",{c:0,s:0});h.querySelector("#o-ritmo").textContent=textoRitmo();toast("Ritmo medio restablecido");return}
    const b=e.target.closest("[data-o]");if(!b)return;const k=b.dataset.o,d=+b.dataset.d;
    if(k==="min")o.min=Math.max(1,Math.min(240,o.min+d*(o.min>=30&&d>0||o.min>30?5:1)));else o.libros=Math.max(1,Math.min(200,o.libros+d));
    store.set("bib.objetivo",o);h.querySelector("#o-min").textContent=o.min+" min";h.querySelector("#o-libros").textContent=o.libros+(o.libros===1?" libro":" libros")});
}

/* 3.4: las pestañas que no caben se desvanecen por el lado en que hay más (se ve que se pueden deslizar) */
function chipsBorde(){document.querySelectorAll(".chips:not(.envuelve)").forEach(c=>{const resto=c.scrollWidth-c.clientWidth;
  c.classList.toggle("corta",resto>4&&c.scrollLeft<resto-4);c.classList.toggle("corta-i",resto>4&&c.scrollLeft>4)})}
{let pend=0;const pide=()=>{if(!pend)pend=requestAnimationFrame(()=>{pend=0;chipsBorde()})};
  document.addEventListener("scroll",e=>{if(e.target&&e.target.classList&&e.target.classList.contains("chips"))pide()},true);
  addEventListener("resize",pide);
  try{const mo=new MutationObserver(pide);mo.observe(document.getElementById("biblio")||document.body,{childList:true,subtree:true});const sh=document.getElementById("sheet");if(sh)mo.observe(sh,{childList:true,subtree:true})}catch(e){}}   // 3.10: también en las hojas
