/* Biblioteca · sacar partido a los subrayados (3.17). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   - Repaso con memoria: «bib.rep» = {id del subrayado: [veces visto, última vez]} (viaja en la copia y la sincronización;
     al fusionar se queda el mayor de cada número). Salen antes los que nunca has visto y luego los que hace más que no ves.
     «Repaso de hoy» (Inicio) son cinco al día, los mismos todo el día («bib.rep-hoy»); sustituye a «Citas para hoy».
   - Formas de repasar: de hoy, al azar, tal día como hoy, un libro de principio a fin, un autor, una colección, un tipo,
     una etiqueta, tus esenciales, lo que se ve en Notas o lo elegido.
   - Leer solo lo subrayado de un libro, por capítulos y con la letra del lector.
   - El párrafo de un subrayado, sacado del texto del libro (la misma base que «Buscar en todo»).
   - Temas de tus subrayados: los nombres (el X-Ray de la 3.14) y las palabras que más se repiten en lo que se ve.
   - Tus subrayados en cifras: cada cifra abre su lista en Notas.
   - Hojas para lo elegido en Notas: etiquetar, a un cuaderno, exportar; y cuaderno con un filtro.
   Se carga después de notas.js, paneles.js y cuadernos.js; usa lo de ellos solo al llamarlo. */
"use strict";

/* ---------- memoria del repaso ---------- */
const REP_K="bib.rep";
let REPM=null,repT=null;
/* 3.30: va en la base de datos (grande.js) y se olvida lo de subrayados borrados hace más de un mes (el tiempo de la Papelera) */
const repFuera=(b,id,ahora)=>b[id]>0&&ahora-b[id]>31*864e5;
const repMapa=()=>{if(!REPM){const v=store.get(REP_K,{});REPM=v&&typeof v==="object"&&!Array.isArray(v)?v:{};
  const b=store.get("bib.borradas",{}),ahora=Date.now();for(const id of Object.keys(REPM))if(repFuera(b,id,ahora))delete REPM[id]}return REPM};
const repVeces=id=>{const x=repMapa()[id];return x?+x[0]||0:0};
const repUltima=id=>{const x=repMapa()[id];return x?+x[1]||0:0};
function repGuarda(){clearTimeout(repT);repT=null;store.set(REP_K,repMapa());if(typeof avisaCambio==="function")avisaCambio()}
function repVisto(id){const r=repMapa(),x=r[id]||[0,0];r[id]=[(+x[0]||0)+1,Date.now()];clearTimeout(repT);repT=setTimeout(repGuarda,600)}
function repFusiona(o){
  if(!o||typeof o!=="object")return 0;const r=repMapa(),b=store.get("bib.borradas",{}),ahora=Date.now();let n=0;
  for(const [id,x] of Object.entries(o)){if(!Array.isArray(x)||repFuera(b,id,ahora))continue;const y=r[id]||[0,0],v=[Math.max(+y[0]||0,+x[0]||0),Math.max(+y[1]||0,+x[1]||0)];
    if(v[0]!==(+y[0]||0)||v[1]!==(+y[1]||0)){r[id]=v;n++}}
  if(n)store.set(REP_K,r);return n;
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&repT)repGuarda();else if(document.visibilityState==="visible"&&!repT)REPM=null});
const repInicioDia=()=>{const d=new Date();d.setHours(0,0,0,0);return +d};
const repHash=s=>{let x=2166136261;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)}return x>>>0};
/* orden de un repaso: en el orden del libro, o primero los nunca vistos, luego los que hace más que no ves (y a suertes) */
function repOrdena(ms,enOrden){
  const l=(ms||[]).slice();
  if(enOrden)return l.sort((a,b)=>a.libro===b.libro?(a.cap-b.cap||a.ini-b.ini):0);
  const r=new Map(l.map(m=>[m.id,Math.random()]));
  return l.sort((a,b)=>repVeces(a.id)-repVeces(b.id)||repUltima(a.id)-repUltima(b.id)||r.get(a.id)-r.get(b.id));
}
/* los cinco de hoy: los mismos todo el día; «Otros» cambia la tanda («bib.citas-dia», como las antiguas citas) */
const repBuena=m=>{const t=(m.texto||"").trim();return t.length>=40&&t.length<=900&&/[\p{L}]{3}/u.test(t)};
function repDeHoy(ms,n=5){
  const hoy=hoyK(),d=store.get("bib.citas-dia",{}),vez=d.k===hoy?(+d.n||0):0,g=store.get("bib.rep-hoy",{}),porId=new Map(ms.map(m=>[m.id,m]));
  if(g.k===hoy&&g.v===vez&&Array.isArray(g.ids)){const l=g.ids.map(id=>porId.get(id)).filter(Boolean);if(l.length>=Math.min(n,ms.length))return l}
  const mes=Date.now()-30*864e5,hd=repInicioDia();
  let c=ms.filter(m=>repBuena(m)&&(m.fecha||0)<mes);if(c.length<n*2)c=ms.filter(repBuena);if(c.length<n)c=ms.slice();
  // lo visto hoy no cuenta para elegir (así la tanda de hoy no cambia mientras la repasas)
  const vv=m=>{const v=repVeces(m.id),u=repUltima(m.id);return u>=hd?[Math.max(0,v-1),0]:[v,u]};
  const l=c.map(m=>{const [v,u]=vv(m);return [v,u,repHash(hoy+"·"+vez+"·"+m.id),m]}).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]).slice(0,n).map(x=>x[3]);
  store.set("bib.rep-hoy",{k:hoy,v:vez,ids:l.map(m=>m.id)});return l;
}
const repHechoHoy=m=>repUltima(m.id)>=repInicioDia();
/* Inicio: «Repaso de hoy» */
function repInicioHTML(cs,lb){
  if(!cs.length)return "";
  const faltan=cs.filter(m=>!repHechoHoy(m)),hecho=!faltan.length,vis=(hecho?cs:faltan).slice(0,3);
  return `<section class="ini-sec ini-rep" aria-labelledby="h-cit"><div class="ini-h"><h2 id="h-cit">Repaso de hoy</h2><button class="btn" data-ini="citas">Otros</button></div>
    <p class="hint">${hecho?`${icono("terminado")}Hecho: has repasado los ${cs.length} de hoy.`:`${cs.length-faltan.length} de ${cs.length} repasados hoy. Salen antes los que menos has visto.`}</p>
    <ul class="lista-m ini-cit">${vis.map(m=>{const b=lb(m.libro)||{titulo:""},c=colorInfo(m.color);
      return `<li><button class="fila-m ini-cita" style="--c:${c.css}" data-ini-ir="${esc(m.id)}"><span class="cita-x">${esc(corto(m.texto,320))}</span><small>${esc(b.titulo)}${b.autor?" · "+esc(b.autor):""} · ${esc(fechaCorta(m.fecha))}${repHechoHoy(m)?" · visto hoy":""}</small></button></li>`}).join("")}</ul>
    <div class="fila ini-rep-b"><button class="btn primario" data-ini="repaso">${icono("repaso")}${hecho?"Repasar otros 5":`Repasar ${faltan.length===cs.length?cs.length+" de hoy":"los "+faltan.length+" que quedan"}`}</button><button class="btn" data-ini="repaso-mas">Otras formas de repasar</button></div></section>`;
}
async function repTodas(){const ids=new Set(LIBROS.map(l=>l.id));try{return (await DB.todos("marcas")).filter(m=>ids.has(m.libro))}catch(e){return []}}
async function repasarHoy(otros){
  const ms=await repTodas();
  if(otros){const d=store.get("bib.citas-dia",{}),k=hoyK();store.set("bib.citas-dia",{k,n:(d.k===k?(+d.n||0):0)+1})}
  const cs=repDeHoy(ms,5),faltan=cs.filter(m=>!repHechoHoy(m));
  repasar(faltan.length&&!otros?faltan:cs,{titulo:"Repaso de hoy",tanda:0,mas:()=>repasarHoy(true)});
}

/* ---------- cambiar un subrayado desde el repaso, leer o la hoja de lo elegido ----------
   si es del libro abierto, a través del lector (para que no lo pise luego con su copia); si no, en la base de datos */
async function cambiaMarcasDonde(ids,fn){
  const abierto=typeof L!=="undefined"&&L&&!$("#lector").hidden&&typeof buscaMarca==="function";
  const enL=abierto?ids.filter(id=>buscaMarca(id)):[],fuera=ids.filter(id=>!enL.includes(id)),puts=[];
  if(enL.length)await cambiaMarcas(enL,fn);
  for(const id of fuera){const m=await DB.get("marcas",id);if(m){const n=fn({...m});if(n)puts.push(n)}}
  if(puts.length)await DB.cambiarMarcas(puts,[]);
  const nuevos=new Map();for(const id of ids){const m=await DB.get("marcas",id);if(m)nuevos.set(id,m)}
  if(NGD.length)NGD=NGD.map(x=>nuevos.get(x.id)||x);
  if(typeof CD!=="undefined"&&CD.mm)nuevos.forEach((m,id)=>CD.mm.set(id,m));
  return nuevos;
}
function repTrasCambio(){
  try{if(location.hash&&location.hash!=="#")return;
    if(FILTRO.vista==="inicio"&&typeof inicioExtras==="function")inicioExtras($("#inicio"));
    else if(FILTRO.vista==="notas"&&(!NG.pest||NG.pest==="res"))ngPinta()}catch(e){}
}

/* ---------- la sesión de repaso ---------- */
const RS={todo:[],l:[],i:0,o:{},vistos:new Set(),esen:0,ed:null,tot:null};
async function repasar(ms,o){
  o=o||{};ms=(ms||[]).filter(Boolean);
  if(!ms.length){toast("No hay subrayados que repasar con esto");return}
  const tanda=o.tanda==null?20:o.tanda;
  RS.todo=ms;RS.l=tanda?ms.slice(0,tanda):ms.slice();RS.i=0;RS.o={...o,tanda};RS.vistos=new Set();RS.esen=0;RS.ed=null;RS.tot=null;
  const h=abrirHoja(esc(o.titulo||"Repasar"),`<div id="rs" class="rs"></div>`,null,()=>{if(repT)repGuarda();const p=rsNotaYa();RS.todo=[];RS.l=[];p.then(repTrasCambio)},{clase:"h-rs"});
  h.addEventListener("click",rsClic);h.addEventListener("input",rsInput);h.addEventListener("keydown",rsTecla);
  repTodas().then(t=>{RS.tot={n:t.length,r:t.filter(m=>repVeces(m.id)).length};const p=$("#rs-tot");if(p)p.textContent=repTotTexto()});
  rsPinta(true);
}
const repTotTexto=()=>RS.tot?`Llevas ${Math.min(RS.tot.n,RS.tot.r).toLocaleString("es-ES")} de ${RS.tot.n.toLocaleString("es-ES")} subrayados repasados alguna vez.`:"";
function rsPinta(foco){
  const c=$("#rs");if(!c)return;
  if(RS.i>=RS.l.length)return rsFin(c);
  const m=RS.l[RS.i],b=ngLibro(m.libro)||{titulo:"Libro",autor:""},col=colorInfo(m.color),n=RS.l.length;
  if(!RS.vistos.has(m.id)){RS.vistos.add(m.id);if(!repVeces(m.id)&&RS.tot)RS.tot.r++;repVisto(m.id)}
  let pag="";try{pag=pagDeMeta(b,m.cap,m.ini)}catch(e){}
  const v=repVeces(m.id),ed=RS.ed,id=esc(m.id);
  let edH="";
  if(ed==="etq"){const sug=etqDe(NGD.length?NGD:RS.todo).filter(t=>!tieneEtq(m,t)).slice(0,12);
    edH=`<div class="rs-ed"><div class="et-l" role="group" aria-label="Etiquetas de este subrayado">${(m.etiq||[]).length?m.etiq.map(t=>`<span class="et">#${esc(t)}<button class="et-x" data-rsetx="${esc(t)}" aria-label="Quitar la etiqueta ${esc(t)}">✕</button></span>`).join(""):`<span class="hint">Sin etiquetas</span>`}</div>
      <div class="busca-f"><input type="text" id="rs-et" maxlength="24" placeholder="Nueva etiqueta" aria-label="Nueva etiqueta" autocomplete="off" enterkeyhint="done"><button class="btn" data-rs="etadd">Añadir</button></div>
      ${sug.length?`<div class="et-l" role="group" aria-label="Etiquetas que ya usas">${sug.map(t=>`<button class="et sug" data-rsetsug="${esc(t)}">+ #${esc(t)}</button>`).join("")}</div>`:""}</div>`}
  else if(ed==="nota")edH=`<div class="rs-ed"><label class="lab" for="rs-nota">Nota</label><textarea id="rs-nota" rows="3" placeholder="Lo que te sugiere ahora…">${esc(m.nota||"")}</textarea></div>`;
  else if(ed==="cua"){const l=typeof cdTodos==="function"?cdTodos().sort((a,b)=>(b.mod||0)-(a.mod||0)):[];
    edH=`<div class="rs-ed">${l.length?`<ul class="lista-m cd-el">${l.slice(0,30).map(x=>{const y=x.it.some(z=>z.k==="m"&&z.m===m.id);return `<li><button class="fila-m" data-rscd="${esc(x.id)}"${y?" disabled":""}><span class="cd-ico" aria-hidden="true">${icono("cuaderno")}</span><span class="nt-t"><b>${esc(x.t)}</b><small>${y?"✓ Ya está en este cuaderno":esc(cdCuenta(x))}</small></span></button></li>`}).join("")}</ul>`:""}
      <div class="cd-nuevo"><label class="sr" for="rs-cdn">Título del cuaderno nuevo</label><input type="text" id="rs-cdn" maxlength="120" placeholder="Cuaderno nuevo" autocomplete="off" enterkeyhint="done"><button class="btn" data-rs="cdnuevo">${icono("mas")}Crear y añadir</button></div></div>`}
  c.innerHTML=`<div class="rs-prog"><span>${RS.i+1} de ${n}${RS.todo.length>n?` <small>(de ${RS.todo.length})</small>`:""}</span><div class="barra-p" role="progressbar" aria-label="Llevas" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${RS.i+1}"><i style="width:${Math.round((RS.i+1)/n*100)}%"></i></div></div>
    <figure class="rs-c" style="--c:${col.css}">
      <blockquote class="rs-q${m.color==="linea"?" linea":""}" tabindex="-1" id="rs-q">${esc(m.texto)}</blockquote>
      <figcaption><b>${esc(b.titulo)}</b>${b.autor?" · "+esc(b.autor):""}<small>${pag?"pág. "+pag+" · ":""}${esc(fechaCorta(m.fecha))} · ${col.sim?col.sim+" ":""}${esc(col.nombre)} · ${v<=1?"primera vez que lo repasas":"visto "+v+" veces"}</small></figcaption>
      ${(m.nota||"").trim()&&ed!=="nota"?`<p class="rs-nota"><span class="sr">Nota: </span>${esc(m.nota.trim())}</p>`:""}${ed==="etq"?"":etqChips(m)}
    </figure>
    <div class="ng-par rs-par" id="rs-par" hidden></div>
    <div class="rs-acc" role="group" aria-label="Con este subrayado">
      <button class="btn" data-rs="esen" aria-pressed="${!!m.fija}">${icono("esencial")}Esencial</button>
      <button class="btn" data-rs="etq" aria-expanded="${ed==="etq"}">#&nbsp;Etiqueta</button>
      <button class="btn" data-rs="nota" aria-expanded="${ed==="nota"}">${icono("lapiz")}Nota</button>
      <button class="btn" data-rs="cua" aria-expanded="${ed==="cua"}">${icono("cuaderno")}A un cuaderno</button>
      <button class="btn" data-rs="par" aria-expanded="false" aria-controls="rs-par">${icono("parrafo")}En su párrafo</button>
      <button class="btn" data-rs="ir">${icono("libros")}Abrir en el libro</button>
    </div>${edH}
    <div class="rs-nav"><button class="btn" data-rs="ant"${RS.i?"":" disabled"}>‹ Anterior</button><button class="btn primario" data-rs="sig">${RS.i===n-1?"Terminar":"Siguiente ›"}</button></div>
    <p class="hint rs-tot" id="rs-tot">${repTotTexto()}</p>`;
  iconos(c);
  const ta=c.querySelector("#rs-nota");if(ta)autosize(ta);
  if(foco){const f=ed==="etq"?c.querySelector("#rs-et"):ed==="nota"?ta:ed==="cua"?c.querySelector("#rs-cdn"):c.querySelector("#rs-q");if(f)f.focus({preventScroll:!ed})}
}
function rsFin(c){
  const quedan=RS.todo.length-(RS.todo.indexOf(RS.l[RS.l.length-1])+1),sig=Math.min(quedan,RS.o.tanda||20);
  c.innerHTML=`<div class="rep-fin rs-fin"><div class="grande" aria-hidden="true">${icono("terminado")}</div>
    <p><b>Repaso terminado.</b> Has repasado ${RS.vistos.size} subrayado${RS.vistos.size===1?"":"s"}${RS.esen?` y has marcado ${RS.esen} como esencial${RS.esen===1?"":"es"}`:""}.</p>
    <p class="hint" id="rs-tot">${repTotTexto()}</p>
    <div class="fila rs-fin-b">${quedan>0&&RS.o.tanda?`<button class="btn primario" data-rs="seguir">Seguir con ${sig} más <small>(quedan ${quedan})</small></button>`:RS.o.mas?`<button class="btn primario" data-rs="mas">Repasar otros 5</button>`:""}
      <button class="btn" data-rs="formas">Otras formas de repasar</button><button class="btn" data-cerrar="1">Cerrar</button></div></div>`;
  iconos(c);const b=c.querySelector(".rs-fin-b .btn");if(b)b.focus();
}
async function rsCambia(fn,id){
  id=id||(RS.l[RS.i]||{}).id;if(!id)return null;
  const r=await cambiaMarcasDonde([id],fn),n=r.get(id);
  if(n)for(const l of [RS.l,RS.todo]){const k=l.findIndex(x=>x.id===id);if(k>=0)l[k]=n}
  return n;
}
/* 3.30: la nota que se está escribiendo sabe de qué subrayado es y se guarda antes de pasar al siguiente, de cambiar otra cosa o de
   cerrar. Antes se miraba a los 450 ms qué subrayado había en pantalla, y podía acabar en el siguiente, encima de su nota. */
let rsNotaPend=null,rsNotaP=Promise.resolve(),rsNotaOn=0;
function rsNotaYa(){const p=rsNotaPend;if(!p)return rsNotaP;rsNotaPend=null;clearTimeout(p.t);rsNotaOn++;
  return rsNotaP=rsNotaP.then(()=>rsCambia(x=>({...x,nota:p.v.trim()}),p.id)).catch(()=>{}).finally(()=>{rsNotaOn--})}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="visible")rsNotaYa()});addEventListener("pagehide",()=>{rsNotaYa()});
async function rsEtq(v,quitar){
  v=etqNorm(v);if(!v)return;
  await rsCambia(x=>({...x,etiq:quitar?(x.etiq||[]).filter(y=>plano(y)!==plano(v)):tieneEtq(x,v)?x.etiq:[...(x.etiq||[]),v]}));
  rsPinta(true);if(!quitar)toast("Etiqueta «"+v+"» puesta");
}
async function rsClic(e){
  const t=e.target;if(rsNotaPend||rsNotaOn){rsNotaYa();await rsNotaP}
  const ex=t.closest("[data-rsetx]");if(ex)return rsEtq(ex.dataset.rsetx,true);
  const sg=t.closest("[data-rsetsug]");if(sg)return rsEtq(sg.dataset.rsetsug);
  const cd=t.closest("[data-rscd]");if(cd){const m=RS.l[RS.i],c=cdDe(cd.dataset.rscd);if(m&&c){cdCambia(c.id,z=>{if(z.it.some(y=>y.k==="m"&&y.m===m.id))return false;z.it.push(fragDe(m))});RS.ed=null;rsPinta(true);toast(`Añadido a «${corto(c.t,40)}»`)}return}
  const b=t.closest("[data-rs]");if(!b)return;const a=b.dataset.rs,m=RS.l[RS.i];
  if(a==="sig"){RS.i++;RS.ed=null;rsPinta(true);return}
  if(a==="ant"){if(RS.i>0){RS.i--;RS.ed=null;rsPinta(true)}return}
  if(a==="seguir"){const k=RS.todo.indexOf(RS.l[RS.l.length-1])+1;RS.l=RS.todo.slice(k,k+(RS.o.tanda||20));RS.i=0;rsPinta(true);return}
  if(a==="mas"){cerrarHoja(true);RS.o.mas();return}
  if(a==="formas"){cerrarHoja(true);repOpciones();return}
  if(!m)return;
  if(a==="esen"){const f=!m.fija;await rsCambia(x=>({...x,fija:f}));RS.esen+=f?1:-1;if(RS.esen<0)RS.esen=0;rsPinta();const bb=$("#rs [data-rs=esen]");if(bb)bb.focus();toast(f?"Marcado como esencial":"Quitado de esenciales");return}
  if(a==="etq"||a==="nota"||a==="cua"){RS.ed=RS.ed===a?null:a;rsPinta(true);if(!RS.ed){const bb=$(`#rs [data-rs=${a}]`);if(bb)bb.focus()}return}
  if(a==="etadd"){const i=$("#rs-et");return rsEtq(i?i.value:"")}
  if(a==="cdnuevo"){const i=$("#rs-cdn");if(!i||!i.value.trim()){if(i)i.focus();toast("Escribe el tema del cuaderno");return}const c=cdNuevo(i.value);cdCambia(c.id,z=>{z.it.push(fragDe(m))});RS.ed=null;rsPinta(true);toast(`Cuaderno «${corto(c.t,40)}» creado con este subrayado`);return}
  if(a==="par"){const p=$("#rs-par");if(!p)return;if(!p.hidden){p.hidden=true;b.setAttribute("aria-expanded","false");return}
    p.hidden=false;b.setAttribute("aria-expanded","true");p.innerHTML=`<p class="hint">Buscando el párrafo…</p>`;p.innerHTML=await parrafoHTML(m);return}
  if(a==="ir"){cerrarHoja(true);if(typeof L!=="undefined"&&L&&L.id===m.libro&&!$("#lector").hidden&&typeof saltaA==="function")saltaA(m.cap,m.ini,[m.ini,m.fin]);else ngIr(m);return}
}
function rsInput(e){
  if(e.target.id!=="rs-nota")return;autosize(e.target);const m=RS.l[RS.i],v=e.target.value;if(!m)return;
  if(rsNotaPend&&rsNotaPend.id!==m.id)rsNotaYa();if(rsNotaPend)clearTimeout(rsNotaPend.t);rsNotaPend={id:m.id,v,t:setTimeout(rsNotaYa,450)};
}
function rsTecla(e){
  if(e.target.id==="rs-et"&&e.key==="Enter"){e.preventDefault();rsEtq(e.target.value);return}
  if(e.target.id==="rs-cdn"&&e.key==="Enter"){e.preventDefault();const b=$("#rs [data-rs=cdnuevo]");if(b)b.click();return}
  if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  if(e.key==="ArrowRight"){e.preventDefault();const b=$("#rs [data-rs=sig]");if(b)b.click()}
  else if(e.key==="ArrowLeft"){e.preventDefault();const b=$("#rs [data-rs=ant]");if(b&&!b.disabled)b.click()}
}

/* ---------- formas de repasar ---------- */
async function repOpciones(){
  const ms=await repTodas();if(!ms.length){toast("Aún no tienes subrayados");return}
  const hoy=new Date(),dia=m=>{if(!m.fecha)return false;const d=new Date(m.fecha);return d.getDate()===hoy.getDate()&&d.getMonth()===hoy.getMonth()&&d.getFullYear()<hoy.getFullYear()};
  const nDia=ms.filter(dia).length,nEs=ms.filter(m=>m.fija).length,nSin=ms.filter(m=>!repVeces(m.id)).length;
  const porCol=new Map();ms.forEach(m=>porCol.set(m.color,(porCol.get(m.color)||0)+1));
  const etqs=etqDe(ms).map(t=>[t,ms.filter(m=>tieneEtq(m,t)).length]).sort((a,b)=>b[1]-a[1]).slice(0,30);
  const fDia=hoy.toLocaleDateString("es-ES",{day:"numeric",month:"long"});
  const op=(k,t,s,dis)=>`<li><button class="fila-m rso-i" data-rso="${k}"${dis?" disabled":""}><span class="nt-t"><b>${t}</b><small>${s}</small></span><span class="sub-f" aria-hidden="true">›</span></button></li>`;
  const h=abrirHoja("Repasar",`<p class="hint">Salen antes los que menos has visto. ${nSin.toLocaleString("es-ES")} de ${ms.length.toLocaleString("es-ES")} aún sin repasar.</p>
    <label class="rso-nuevos"><input type="checkbox" id="rso-nuevos"> Solo los que aún no has repasado</label>
    <ul class="lista-m rso">
      ${op("hoy","Repaso de hoy","Cinco al día, primero los que nunca has visto")}
      ${op("azar","Al azar","20 de toda tu biblioteca")}
      ${op("dia","Tal día como hoy",nDia?`${nDia} subrayado${nDia===1?"":"s"} de un ${fDia} de otros años`:`Ninguno de un ${fDia} de otros años`,!nDia)}
      ${op("libro","Un libro, de principio a fin","En el orden del libro")}
      ${op("autor","Un autor","Todo lo que has subrayado de sus libros")}
      ${coleccionesDe().length?op("col","Una colección","Los libros de una de tus colecciones"):""}
      ${nEs?op("esen","Tus esenciales",`${nEs} subrayado${nEs===1?"":"s"}`):""}
    </ul>
    <div class="lab" id="rso-t">Un tipo</div><div class="chips" role="group" aria-labelledby="rso-t">${COLORES.filter(k=>porCol.get(k.id)).map(k=>`<button data-rsot="${k.id}">${chipCol(k)}${esc(k.nombre)} <small>${porCol.get(k.id)}</small></button>`).join("")}</div>
    ${etqs.length?`<div class="lab" id="rso-e">Una etiqueta</div><div class="chips" role="group" aria-labelledby="rso-e">${etqs.map(([t,n])=>`<button data-rsoe="${esc(t)}">#${esc(t)} <small>${n}</small></button>`).join("")}</div>`:""}`,null,null,{clase:"h-rso"});
  const nuevos=()=>{const c=h.querySelector("#rso-nuevos");return !!(c&&c.checked)};
  const ve=(l,o)=>{if(nuevos())l=l.filter(m=>!repVeces(m.id));if(!l.length){toast(nuevos()?"Ya has repasado todos esos":"No hay subrayados con esto");return}cerrarHoja(true);repasar(o.enOrden?repOrdena(l,true):repOrdena(l),o)};
  h.addEventListener("click",e=>{
    const o=e.target.closest("[data-rso]");
    if(o){const k=o.dataset.rso;
      if(k==="hoy"){cerrarHoja(true);return repasarHoy()}
      if(k==="azar"){let l=nuevos()?ms.filter(m=>!repVeces(m.id)):ms.slice();l=l.map(m=>[Math.random(),m]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);if(!l.length)return toast("Ya has repasado todos");cerrarHoja(true);return repasar(l,{titulo:"Al azar"})}
      if(k==="dia")return ve(ms.filter(dia).sort((a,b)=>(a.fecha||0)-(b.fecha||0)),{titulo:"Tal día como hoy",tanda:0,enOrden:false});
      if(k==="esen")return ve(ms.filter(m=>m.fija),{titulo:"Tus esenciales"});
      const solo=nuevos();
      if(k==="libro"){const por=new Map();ms.forEach(m=>por.set(m.libro,(por.get(m.libro)||0)+1));
        return elegirDeLista({titulo:"¿Qué libro?",lista:LIBROS.filter(b=>por.has(b.id)).map(b=>({v:b.id,t:b.titulo,s:b.autor||"",n:por.get(b.id)})).sort((a,b)=>a.t.localeCompare(b.t,"es")),
          alElegir:v=>{if(!v)return;let l=ms.filter(m=>m.libro===v);if(solo)l=l.filter(m=>!repVeces(m.id));if(!l.length)return toast("Ya has repasado todos los de ese libro");repasar(repOrdena(l,true),{titulo:"Repasar «"+corto((ngLibro(v)||{titulo:""}).titulo,40)+"»",tanda:0})}})}
      if(k==="autor"){const aut=new Map();ms.forEach(m=>ngAutores(ngLibro(m.libro)).forEach(a=>{const x=aut.get(a.k)||{v:a.k,t:a.n,n:0};x.n++;aut.set(a.k,x)}));
        return elegirDeLista({titulo:"¿Qué autor?",lista:[...aut.values()].sort((a,b)=>a.t.localeCompare(b.t,"es")),
          alElegir:v=>{if(!v)return;let l=filtraMarcas(ms,{autor:v});if(solo)l=l.filter(m=>!repVeces(m.id));if(!l.length)return toast("Ya has repasado todos los de ese autor");repasar(repOrdena(l),{titulo:"Repasar · "+((aut.get(v)||{}).t||"")})}})}
      if(k==="col"){const cols=coleccionesDe().map(c=>({v:c,t:c,n:filtraMarcas(ms,{col:c}).length})).filter(x=>x.n);
        return elegirDeLista({titulo:"¿Qué colección?",lista:cols,
          alElegir:v=>{if(!v)return;let l=filtraMarcas(ms,{col:v});if(solo)l=l.filter(m=>!repVeces(m.id));if(!l.length)return toast("Ya has repasado todos los de esa colección");repasar(repOrdena(l),{titulo:"Repasar · "+COL.nombre(v)})}})}
      return}
    const tp=e.target.closest("[data-rsot]");if(tp)return ve(ms.filter(m=>m.color===tp.dataset.rsot),{titulo:"Repasar · "+colorInfo(tp.dataset.rsot).nombre});
    const et=e.target.closest("[data-rsoe]");if(et)return ve(ms.filter(m=>tieneEtq(m,et.dataset.rsoe)),{titulo:"Repasar · #"+et.dataset.rsoe});
  });
}

/* ---------- leer solo lo subrayado ---------- */
function letraLector(){try{const k=prefEfectiva().fuente;return (FUENTES[k]||FUENTES.newyork).css}catch(e){return FUENTES.newyork.css}}
function leerSubrayado(id,ms){
  const b=(typeof L!=="undefined"&&L&&L.id===id?L:null)||ngLibro(id);if(!b)return;
  const todas=(ms||[]).filter(m=>m.libro===id).sort((a,c)=>a.cap-c.cap||a.ini-c.ini);
  if(!todas.length){toast("Este libro no tiene subrayados con este filtro");return}
  let soloE=false;
  const grupo=m=>b.tipo==="pdf"&&!(b.toc||[]).length?"Página "+(m.cap+1):etiquetaDe(b,m.cap,m.ini);
  const pinta=()=>{
    const l=soloE?todas.filter(m=>m.fija):todas;let s="",prev=null;
    l.forEach(m=>{const g=grupo(m),c=colorInfo(m.color);if(g!==prev){s+=`<h3 class="ls-h">${esc(g)}</h3>`;prev=g}
      s+=`<div class="ls-p${m.fija?" esen":""}"><button class="ls-b" data-lsir="${esc(m.id)}" style="--c:${c.css}"><span class="sr">${esc(c.nombre)}${m.fija?", esencial":""}: </span>${esc(m.texto)}</button>${m.fija?`<span class="ls-e">${icono("esencial")}Esencial</span>`:""}${(m.nota||"").trim()?`<p class="ls-n"><span class="sr">Tu nota: </span>${esc(m.nota.trim())}</p>`:""}</div>`});
    return l.length?s:`<p class="hint">Ninguno de estos subrayados es esencial.</p>`};
  const nE=todas.filter(m=>m.fija).length;
  const h=abrirHoja(esc(b.titulo),`<div class="ls" style="--lsf:${esc(letraLector())}">
    <p class="hint ls-i">${b.autor?esc(b.autor)+" · ":""}${todas.length} subrayado${todas.length===1?"":"s"}. Toca uno para ir a su página.</p>
    ${nE?`<div class="chips" role="group" aria-label="Qué leer"><button data-lsf="todo" aria-pressed="true">Todo <small>${todas.length}</small></button><button data-lsf="esen" aria-pressed="false">${icono("esencial")}Solo esenciales <small>${nE}</small></button></div>`:""}
    <div class="ls-t" id="ls-t">${pinta()}</div></div>`,null,null,{clase:"h-ls"});
  h.addEventListener("click",e=>{
    const f=e.target.closest("[data-lsf]");if(f){soloE=f.dataset.lsf==="esen";h.querySelectorAll("[data-lsf]").forEach(x=>x.setAttribute("aria-pressed",String(x===f)));h.querySelector("#ls-t").innerHTML=pinta();iconos(h);return}
    const ir=e.target.closest("[data-lsir]");if(ir){const m=todas.find(x=>x.id===ir.dataset.lsir);if(!m)return;cerrarHoja(true);
      if(typeof L!=="undefined"&&L&&L.id===m.libro&&!$("#lector").hidden&&typeof saltaA==="function")saltaA(m.cap,m.ini,[m.ini,m.fin]);else ngIr(m)}
  });
}

/* ---------- el párrafo de un subrayado ----------
   El texto de cada capítulo no lleva saltos entre párrafos, así que en los EPUB (y TXT, Markdown) se sacan los bloques
   (p, li, blockquote, títulos…) del propio capítulo, con las mismas posiciones; el libro abierto se guarda en memoria
   mientras se miran subrayados suyos. En los PDF, unas frases a cada lado. */
const PAR={id:null,lib:null,c:null};
async function bloquesDe(b,cap){
  if(!b||b.tipo==="pdf"||b.sinArchivo)return null;
  try{
    if(PAR.id!==b.id){const f=await DB.get("archivos",b.id);if(!f)return null;PAR.lib=await EPUB.abrir(await f.arrayBuffer());PAR.id=b.id;PAR.c=new Map()}
    if(PAR.c.has(cap))return PAR.c.get(cap);
    const r=await EPUB.capitulo(PAR.lib,cap,false);(r.urls||[]).forEach(u=>{try{URL.revokeObjectURL(u)}catch(e){}});
    const tn=EPUB.textoNodos(r.raiz),bl=[];let cur=null,ce=null;
    tn.nodos.forEach((n,i)=>{const e=(n.parentElement&&n.parentElement.closest("p,li,blockquote,h1,h2,h3,h4,h5,h6,dd,dt,figcaption,pre,td,th,div,section,aside"))||r.raiz;
      const a=tn.ini[i],z=a+n.data.length;if(e!==ce){ce=e;cur=[a,z];bl.push(cur)}else cur[1]=z});
    const l=bl.filter(x=>x[1]>x[0]);PAR.c.set(cap,l);return l;
  }catch(e){return null}
}
async function parrafoHTML(m){
  const b=ngLibro(m.libro)||(typeof L!=="undefined"&&L&&L.id===m.libro?L:null);
  let caps=null;try{const r=await TXTDB.get(m.libro);caps=r&&r.caps}catch(e){}
  if(!caps&&b&&!b.sinArchivo&&!(b.tipo==="pdf"&&b.fmt==="cbz")){try{caps=await textoLibro(b)}catch(e){}}
  if(!caps||typeof caps[m.cap]!=="string")return `<p class="hint">${b&&b.sinArchivo?"Este libro no está en este dispositivo: ábrelo para ver el subrayado en su sitio.":"No se ha podido sacar el texto del libro."}</p>`;
  const t=caps[m.cap],pl=x=>plano(x).replace(/\s+/g," ").trim();let ini=+m.ini||0,fin=+m.fin||0;
  if(pl(t.slice(ini,fin)).slice(0,30)!==pl(m.texto).slice(0,30)){const k=t.indexOf(String(m.texto).slice(0,60));if(k<0)return `<p class="hint">El texto del libro no coincide con el subrayado (quizá es otra edición).</p>`;ini=k;fin=k+m.texto.length}
  let trozos=null;const bl=await bloquesDe(b,m.cap);
  if(bl&&bl.length&&bl[bl.length-1][1]<=t.length+1){
    let k=bl.findIndex(x=>x[1]>ini),q=bl.findIndex(x=>x[1]>=fin);if(k<0)k=bl.length-1;if(q<k)q=k;
    if(bl[q][1]-bl[k][0]<260){if(k>0&&bl[k-1][1]-bl[k-1][0]<900)k--;if(q<bl.length-1&&bl[q+1][1]-bl[q+1][0]<900)q++}
    trozos=bl.slice(k,q+1);
  }else{
    // sin bloques: hasta la frase, como mucho 600 letras a cada lado
    const M=600,ant=t.slice(Math.max(0,ini-M),ini),r=/[.!?…][»”"’)]?\s+/g;let k=-1,x;while((x=r.exec(ant)))k=x.index+x[0].length;
    const a=k>=0?ini-ant.length+k:Math.max(0,ini-M),des=t.slice(fin,fin+M),y=/[.!?…][»”"’)]?(\s|$)/.exec(des.slice(Math.min(des.length,40)));
    trozos=[[a,y?fin+Math.min(des.length,40)+y.index+y[0].length:Math.min(t.length,fin+M)]];
  }
  const parte=([a,z])=>{const x=Math.max(a,Math.min(ini,z)),y=Math.max(x,Math.min(fin,z));return `<p>${esc(t.slice(a,x))}${y>x?`<mark>${esc(t.slice(x,y))}</mark>`:""}${esc(t.slice(y,z))}</p>`};
  return `<div class="par-t" style="--lsf:${esc(letraLector())}">${trozos.map(parte).join("")}</div>`;
}

/* ---------- temas de tus subrayados ---------- */
const PAL_NO=new Set(("antes porque aunque cuando donde entonces siempre tambien todavia mientras ademas despues mucho mucha muchos muchas poco pocos otros otras otro otra mismo misma mismos mismas tiene tienen tenia tenian puede pueden podia podria hacer hace hacen hacia habia haber hemos han sobre entre hasta desde contra segun durante todos todas nuestro nuestra nuestros nuestras vuestro estos estas esos esas aquel aquella aquellos aquellas cual cuales quien quienes cuanto cuanta forma manera parte cosas cosa algun alguna algunos algunas ningun ninguna nadie nunca tanto tanta tantos tantas menos mejor peor cada solo sola casi bastante demasiado ellos ellas usted ustedes estaba estaban estar estan estamos somos seria serian sido siendo tenemos tengo tener dijo decir dice dicen sabe saber vez veces ahora aqui alli luego pues bien tal tales esta este esto eso aquello sino tras ante bajo cabe hecho hecha cierto cierta gran grande grandes primer primera primero segundo misma solamente realmente simplemente precisamente largo general mayor parece puede creo modo lugar tiempo tiempos dia dias años anos momento caso casos medio vida mundo mismo nada todo algo alguien muy mas menos vez "+
  "about above after again against because before being below between could doing during each further having other others their theirs there these those through under until where which while would should might shall still every never always often since though although without within something anything nothing everything someone people things thing being because whose whom what when where there their them they this that these those very much many more most such same also just only even into upon your yours ourselves themselves himself herself itself first second great little often perhaps rather quite really another").split(/\s+/).map(w=>plano(w)));
function temasDe(ms){
  const nombres=(typeof xrCalcula==="function"?xrCalcula(ms.map(m=>m.texto||"")):[])
    .map(e=>{const ids=[...new Set(e.k.map(k=>ms[k[0]].id))],lib=new Set(e.k.map(k=>ms[k[0]].libro)).size;return {n:e.n,tipo:e.tipo,c:ids.length,lib}})
    .filter(e=>e.c>=2).sort((a,b)=>b.c-a.c||a.n.localeCompare(b.n,"es")).slice(0,40);
  const yaN=new Set(nombres.flatMap(e=>e.n.split(" ")).map(w=>plano(w)));
  const cnt=new Map(),forma=new Map(),libs=new Map();
  for(const m of ms){const vistas=new Set();
    for(const w of String(m.texto||"").match(/[\p{L}][\p{L}\p{M}'’-]{4,}/gu)||[]){
      let k=plano(w);if(k.length<5||XR_NO.has(k)||PAL_NO.has(k)||yaN.has(k)||vistas.has(k))continue;vistas.add(k);
      cnt.set(k,(cnt.get(k)||0)+1);const f=forma.get(k)||new Map(),wl=w.toLocaleLowerCase("es")===w?w:w.toLocaleLowerCase("es");f.set(wl,(f.get(wl)||0)+1);forma.set(k,f);
      const s=libs.get(k)||new Set();s.add(m.libro);libs.set(k,s)}}
  // plurales: «ideas» con «idea», «decisiones» con «decision»
  for(const k of [...cnt.keys()]){const s=k.endsWith("es")&&cnt.has(k.slice(0,-2))?k.slice(0,-2):k.endsWith("s")&&cnt.has(k.slice(0,-1))?k.slice(0,-1):null;
    if(s){cnt.set(s,cnt.get(s)+cnt.get(k));libs.get(k).forEach(x=>libs.get(s).add(x));cnt.delete(k)}}
  const pal=[...cnt.entries()].filter(([,n])=>n>=3).map(([k,n])=>{const f=[...forma.get(k).entries()].sort((a,b)=>b[1]-a[1])[0][0],lib=libs.get(k).size;return {k,n:f,c:n,lib,s:n*(1+Math.log(lib))}})
    .sort((a,b)=>b.s-a.s||a.n.localeCompare(b.n,"es")).slice(0,50);
  return {nombres,pal};
}
function abrirTemas(ms,desc){
  if(!ms||!ms.length){toast("No hay subrayados con este filtro");return}
  const h=abrirHoja("Temas de tus subrayados",`<p class="hint">${esc(desc&&desc!=="todos tus subrayados"?"En "+desc+". ":"")}Lo que más se repite en ${ms.length.toLocaleString("es-ES")} subrayado${ms.length===1?"":"s"}, sacado aquí mismo, sin enviar nada. Toca uno para ver sus subrayados.</p><div id="tm"><p class="hint">Contando…</p></div>`,null,null,{clase:"h-tm"});
  setTimeout(()=>{
    const {nombres,pal}=temasDe(ms),c=h.querySelector("#tm");if(!c)return;
    const chip=(q,t,n,lib,tipo)=>`<button class="tm-c" data-tmq="${esc(q)}"><span>${esc(t)}</span><small>${n}${lib>1?` · ${lib} libros`:""}${tipo?" · "+tipo:""}</small></button>`;
    c.innerHTML=(nombres.length?`<h3 class="tm-h">${icono("xray")}Nombres</h3><p class="hint">Personas, lugares y términos con mayúscula.</p><div class="tm-l">${nombres.map(e=>chip('"'+e.n+'"',e.n,e.c,e.lib,XR_TIPOS[e.tipo]||"")).join("")}</div>`:"")+
      (pal.length?`<h3 class="tm-h">${icono("notas")}Palabras que más se repiten</h3><p class="hint">Primero las que salen en más subrayados y de más libros.</p><div class="tm-l">${pal.map(e=>chip(e.n,e.n,e.c,e.lib,"")).join("")}</div>`:"")+
      (!nombres.length&&!pal.length?`<p class="hint">Con tan pocos subrayados no se repite nada todavía.</p>`:"");
    iconos(c);
  },30);
  h.addEventListener("click",e=>{const b=e.target.closest("[data-tmq]");if(!b)return;cerrarHoja(true);NG.q=b.dataset.tmq;NG.max=150;NG.pest="res";store.set("bib.ng-pest","res");
    if(FILTRO.vista==="notas"&&(!location.hash||location.hash==="#"))ngPinta();else{if(location.hash&&location.hash!=="#"){FILTRO.vista="notas";store.set("bib.vista","notas");location.hash=""}else irVista("notas")}});
}

/* ---------- tus subrayados en cifras ---------- */
async function abrirCifras(){
  const ms=await repTodas();if(!ms.length){toast("Aún no tienes subrayados");return}
  const n=ms.length,cuenta=(f)=>{const r=new Map();for(const m of ms){for(const k of f(m)){if(k==null)continue;r.set(k,(r.get(k)||0)+1)}}return r};
  const anios=[...cuenta(m=>[m.fecha?new Date(m.fecha).getFullYear():null]).entries()].sort((a,b)=>a[0]-b[0]);
  const tipos=COLORES.map(k=>[k,ms.filter(m=>m.color===k.id).length]).filter(x=>x[1]);
  const porLib=cuenta(m=>[m.libro]),libro=id=>ngLibro(id)||LIBROS.find(l=>l.id===id)||{titulo:"",autor:""};
  const libs=[...porLib.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10);
  const pags=b=>b.tipo==="pdf"?(+b.nPag||0):Math.round((+b.total||0)/(+b.cpp||1500));
  const dens=[...porLib.entries()].map(([id,k])=>{const b=libro(id),p=pags(b);return [id,k,p,p?k/p*100:0]}).filter(x=>x[2]>=30&&x[1]>=5).sort((a,b)=>b[3]-a[3]).slice(0,10);
  const aut=new Map();for(const m of ms)ngAutores(libro(m.libro)).slice(0,1).forEach(a=>{const x=aut.get(a.k)||{k:a.k,n:a.n,c:0,l:new Set()};x.c++;x.l.add(m.libro);aut.set(a.k,x)});
  const auts=[...aut.values()].sort((a,b)=>b.c-a.c).slice(0,10);
  const etqs=etqDe(ms).map(t=>[t,ms.filter(m=>tieneEtq(m,t)).length]).sort((a,b)=>b[1]-a[1]).slice(0,10);
  const rep=ms.filter(m=>repVeces(m.id)).length,nota=ms.filter(m=>(m.nota||"").trim()).length,esen=ms.filter(m=>m.fija).length,conE=ms.filter(m=>(m.etiq||[]).length).length;
  const N=x=>x.toLocaleString("es-ES"),pct=x=>Math.round(x/n*100);
  const fil=f=>esc(JSON.stringify(f));
  const barras=(lista,max)=>`<ul class="cf-b">${lista.map(([t,k,f,extra])=>`<li><button class="cf-i" data-cf="${fil(f)}"><span class="cf-t">${t}</span><span class="cf-n">${N(k)}${extra?` <small>${extra}</small>`:""}</span><i style="width:${Math.max(2,Math.round(k/max*100))}%" aria-hidden="true"></i></button></li>`).join("")}</ul>`;
  const cifra=(k,t,f)=>`<button class="cf-k" data-cf="${fil(f)}"><b>${N(k)}</b><span>${t}</span></button>`;
  const mx=l=>Math.max(1,...l.map(x=>x[1]));
  const h=abrirHoja("Tus subrayados en cifras",`<p class="hint">Toca una cifra para ver esos subrayados en Notas.</p>
    <div class="cf-ks">${cifra(n,"subrayados",{})}${cifra(nota,"con nota",{conNota:true})}${cifra(esen,"esenciales",{fijadas:true})}${cifra(conE,"con etiqueta",{_o:"etiq"})}${cifra(rep,`repasados (${pct(rep)} %)`,{_o:"libro"})}${cifra(n-rep,"sin repasar",{sinRep:true})}</div>
    ${anios.length?`<h3 class="cf-h">Por año</h3>${barras(anios.map(([y,k])=>[String(y),k,{anio:y}]),mx(anios))}`:""}
    <h3 class="cf-h">Por tipo</h3>${barras(tipos.map(([c,k])=>[`${c.sim?`<span aria-hidden="true">${c.sim}</span> `:""}${esc(c.nombre)}`,k,{tipos:[c.id]},pct(k)+" %"]),mx(tipos))}
    <h3 class="cf-h">Libros más subrayados</h3>${barras(libs.map(([id,k])=>[esc(corto(libro(id).titulo,60)),k,{libro:id}]),mx(libs))}
    ${dens.length?`<h3 class="cf-h">Más subrayados por cada 100 páginas</h3><p class="hint">Libros de 30 páginas o más con 5 subrayados o más.</p>${barras(dens.map(([id,k,p,d])=>[esc(corto(libro(id).titulo,60)),Math.round(d*10)/10,{libro:id},`${N(k)} en ${N(p)} pág.`]),Math.max(1,...dens.map(x=>x[3])))}`:""}
    ${auts.length?`<h3 class="cf-h">Autores más subrayados</h3>${barras(auts.map(a=>[esc(a.n),a.c,{autor:a.k},`${a.l.size} libro${a.l.size===1?"":"s"}`]),Math.max(1,...auts.map(a=>a.c)))}`:""}
    ${etqs.length?`<h3 class="cf-h">Etiquetas más usadas</h3>${barras(etqs.map(([t,k])=>["#"+esc(t),k,{etiqs:[t]}]),mx(etqs))}`:""}`,null,null,{clase:"h-cf"});
  h.addEventListener("click",e=>{const b=e.target.closest("[data-cf]");if(!b)return;let f={};try{f=JSON.parse(b.dataset.cf)}catch(_){}
    cerrarHoja(true);ngPonFiltro(f);NG.q="";NG.pest="res";store.set("bib.ng-pest","res");
    if(f.libro)NG.orden="libro";if(f._o){NG.orden=f._o;store.set("bib.ng-orden",NG.orden)}
    if(location.hash&&location.hash!=="#"){FILTRO.vista="notas";store.set("bib.vista","notas");location.hash="";return}
    if(FILTRO.vista==="notas")ngPinta();else irVista("notas")});
}

/* ---------- lo elegido en Notas: etiquetar, a un cuaderno, exportar ---------- */
function etiquetarVarios(ms,alHacer){
  const usadas=etqDe(ms),sug=etqDe(NGD).filter(t=>!usadas.some(u=>plano(u)===plano(t))).slice(0,16);
  const h=abrirHoja(`Etiquetar ${ms.length} subrayado${ms.length===1?"":"s"}`,`<div class="busca-f"><input type="text" id="ev-in" maxlength="24" placeholder="Etiqueta" aria-label="Etiqueta para todos los elegidos" autocomplete="off" enterkeyhint="done"><button class="btn primario" data-ev-add>Poner en todos</button></div>
    ${sug.length?`<div class="lab" id="ev-s">Las que ya usas</div><div class="et-l" role="group" aria-labelledby="ev-s">${sug.map(t=>`<button class="et sug" data-ev-sug="${esc(t)}">+ #${esc(t)}</button>`).join("")}</div>`:""}
    ${usadas.length?`<div class="lab" id="ev-u">Las que llevan algunos de los elegidos</div><div class="et-l" role="group" aria-labelledby="ev-u">${usadas.map(t=>`<span class="et">#${esc(t)}<button class="et-x" data-ev-x="${esc(t)}" aria-label="Quitar la etiqueta ${esc(t)} de todos">✕</button></span>`).join("")}</div>`:""}`,null,null);
  const pon=(v,q)=>{v=etqNorm(v);if(!v){h.querySelector("#ev-in").focus();return}cerrarHoja(true);alHacer(v,q)};
  h.addEventListener("click",e=>{if(e.target.closest("[data-ev-add]"))return pon(h.querySelector("#ev-in").value);const s=e.target.closest("[data-ev-sug]");if(s)return pon(s.dataset.evSug);const x=e.target.closest("[data-ev-x]");if(x)return pon(x.dataset.evX,true)});
  h.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="ev-in"){e.preventDefault();pon(e.target.value)}});
  setTimeout(()=>{const i=h.querySelector("#ev-in");if(i)i.focus()},60);
}
function cdAnadirVarias(ms){
  const l=cdTodos().sort((a,b)=>(b.mod||0)-(a.mod||0));
  const h=abrirHoja(`${ms.length} subrayado${ms.length===1?"":"s"} a un cuaderno`,`${l.length?`<ul class="lista-m cd-el">${l.map(c=>{const ya=ms.filter(m=>c.it.some(x=>x.k==="m"&&x.m===m.id)).length;return `<li><button class="fila-m" data-cdv="${esc(c.id)}"${ya===ms.length?" disabled":""}><span class="cd-ico" aria-hidden="true">${icono("cuaderno")}</span><span class="nt-t"><b>${esc(c.t)}</b><small>${ya===ms.length?"✓ Ya están todos":ya?`${ya} ya están · ${esc(cdCuenta(c))}`:esc(cdCuenta(c))}</small></span></button></li>`}).join("")}</ul>`:""}
    <div class="cd-nuevo"><label class="sr" for="cdv-n">Título del cuaderno nuevo</label><input type="text" id="cdv-n" maxlength="120" placeholder="Cuaderno nuevo" autocomplete="off" enterkeyhint="done"><button class="btn" data-cdv-nuevo>${icono("mas")}Crear y añadir</button></div>`,null);
  const pon=c=>{let k=0;cdCambia(c.id,z=>{for(const m of ms)if(!z.it.some(y=>y.k==="m"&&y.m===m.id)){z.it.push(fragDe(m));k++}if(!k)return false});cerrarHoja(true);
    toast(k?`${k} añadido${k===1?"":"s"} a «${corto(c.t,40)}»`:"Ya estaban en ese cuaderno",{label:"Abrir",fn:()=>cdAbrirDesde(c.id)})};
  h.addEventListener("click",e=>{const b=e.target.closest("[data-cdv]");if(b){const c=cdDe(b.dataset.cdv);if(c)pon(c);return}
    if(e.target.closest("[data-cdv-nuevo]")){const i=h.querySelector("#cdv-n");if(!i.value.trim()){i.focus();toast("Escribe el tema del cuaderno");return}pon(cdNuevo(i.value))}});
  h.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="cdv-n"){e.preventDefault();h.querySelector("[data-cdv-nuevo]").click()}});
}
/* cuaderno con lo que se ve en Notas: copiado ahora o que se rellena solo con el filtro */
function cuadernoDeFiltro(f,vis){
  const d=filtroTexto(f),hay=Object.keys(f||{}).length;
  const h=abrirHoja("Cuaderno con esto",`<p class="hint">${vis.length.toLocaleString("es-ES")} subrayado${vis.length===1?"":"s"}: ${esc(d)}.</p>
    <label class="lab" for="cf-n">Título</label><input type="text" id="cf-n" maxlength="120" value="${esc(hay?d.charAt(0).toUpperCase()+d.slice(1):"Todos mis subrayados")}" autocomplete="off">
    <fieldset class="cf-modo"><legend class="lab">Cómo</legend>
      <label><input type="radio" name="cfm" value="copia" checked> <span><b>Copiar ahora</b><small>Entran estos ${vis.length.toLocaleString("es-ES")}; luego lo ordenas y comentas como quieras.</small></span></label>
      <label><input type="radio" name="cfm" value="vivo"${hay?"":" disabled"}> <span><b>Que se rellene solo</b><small>Cada subrayado que cumpla este filtro, también los que hagas después, sale solo en el cuaderno.</small></span></label>
    </fieldset>`,`<button class="btn primario block" data-cf-ok>Crear el cuaderno</button>`);
  h.addEventListener("click",e=>{if(!e.target.closest("[data-cf-ok]"))return;
    const t=h.querySelector("#cf-n").value.trim()||d,modo=(h.querySelector("[name=cfm]:checked")||{}).value,c=cdNuevo(t);
    if(modo==="vivo")cdCambia(c.id,z=>{z.vv={f,d}});else cdCambia(c.id,z=>{z.it=vis.slice(0,3000).map(fragDe)});
    cerrarHoja(true);toast(`Cuaderno «${corto(c.t,40)}» creado`);cdAbrirDesde(c.id)});
}
/* exportar unos subrayados (lo que se ve en Notas o lo elegido), agrupados por libro */
function modeloMarcas(ms,desc){
  const col=new Intl.Collator("es"),tit=m=>(ngLibro(m.libro)||{titulo:""}).titulo;
  const l=ms.slice().sort((a,b)=>(a.libro===b.libro?0:col.compare(tit(a),tit(b)))||a.cap-b.cap||a.ini-b.ini),secs=[];let s=null;
  for(const m of l){const b=ngLibro(m.libro)||{titulo:"",autor:""};
    if(!s||s.libro!==m.libro){s={libro:m.libro,cabeceras:[{texto:b.titulo+(b.autor?" · "+b.autor:""),nivel:0}],items:[]};secs.push(s)}
    let pag="";try{pag=pagDeMeta(b,m.cap,m.ini)}catch(e){}
    s.items.push({texto:m.texto,ubic:pag?"pág. "+pag:"",etiqueta:"",nota:String(m.nota||"").trim(),notaEt:"Nota: "})}
  return {titulo:"Subrayados",autor:"",sub:desc,fecha:new Date().toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"}),intro:"",ficha:null,secciones:secs,glosario:[]};
}
function mdMarcas(M){const L2=["# "+M.titulo,"*"+M.sub+" · "+M.fecha+"*",""];
  for(const s of M.secciones){for(const c of s.cabeceras)L2.push("## "+c.texto,"");for(const it of s.items){L2.push(...String(it.texto).split("\n").map(t=>"> "+t));if(it.ubic)L2.push(">","> — "+it.ubic);L2.push("");if(it.nota)L2.push("**Nota:** "+it.nota.replace(/\n/g,"  \n"),"")}}
  return L2.join("\n")}
function textoMarcas(M){const L2=[M.titulo.toUpperCase(),M.sub+" · "+M.fecha,""];
  for(const s of M.secciones){for(const c of s.cabeceras)L2.push(c.texto,"-".repeat(Math.min(60,c.texto.length)),"");for(const it of s.items){L2.push("«"+it.texto+"»"+(it.ubic?" ("+it.ubic+")":""));if(it.nota)L2.push("   Nota: "+it.nota);L2.push("")}}
  return L2.join("\n")}
function exportarMarcas(ms,desc){
  const M=modeloMarcas(ms,desc),nom=RESUMEN.nombreArchivo(desc,"x","Subrayados").slice(0,-1);
  const h=abrirHoja(`Exportar ${ms.length.toLocaleString("es-ES")} subrayado${ms.length===1?"":"s"}`,`<p class="hint">${esc(desc)}. Van agrupados por libro, con su página y tus notas.</p>
    <div class="exportar" role="group" aria-label="Exportar"><button class="btn" data-xm="docx"><span data-i="resumen"></span><span>Word</span></button><button class="btn" data-xm="md"><span data-i="md"></span><span>Markdown</span></button><button class="btn" data-xm="copiar"><span data-i="copiar"></span><span>Copiar texto</span></button><button class="btn" data-xm="imprimir"><span data-i="imprimir"></span><span>Imprimir o PDF</span></button></div>`,null);
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-xm]");if(!b)return;const a=b.dataset.xm;
    if(a==="docx"){b.disabled=true;try{await entregar(await RESUMEN.aDocx(M),nom+"docx")}finally{b.disabled=false}}
    else if(a==="md")await entregar(new Blob([mdMarcas(M)],{type:"text/markdown"}),nom+"md");
    else if(a==="copiar")toast(await copiarTexto(textoMarcas(M))?"Subrayados copiados":"No se ha podido copiar");
    else if(a==="imprimir"){$("#imprimir").innerHTML=RESUMEN.aHtml(M);setTimeout(()=>print(),60)}});
}
