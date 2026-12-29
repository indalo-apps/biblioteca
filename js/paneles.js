/* Biblioteca · paneles del lector: Contenido, Marcadores, Subrayados y notas, Glosario y Aa (temas y ajustes).
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   En pantallas anchas cada panel sale como ventanita junto a su botón (como en Libros del Mac y del iPad);
   en el móvil, los tres primeros comparten una hoja con pestañas (como en Libros del iPhone). */
"use strict";
const PANELES={indice:"Contenido",marcadores:"Marcadores",marcas:"Subrayados y notas",glosario:"Glosario",xray:"X-Ray"};   // 3.9: Glosario; 3.14: X-Ray
const corto=(t,n)=>t.length>n?t.slice(0,n).replace(/\s+\S*$/,"")+"…":t;
// Estado del panel de notas: se conserva mientras el libro está abierto
const NT={q:"",color:"",etiq:"",conNota:false,mapa:false,orden:store.get("bib.nt-orden","pag"),mas:store.get("bib.nt-mas",false),sel:null,abierto:null,sugG:[]};

function abrirPanel(tab,ancla){
  tab=tab||store.get("bib.tab-idx","indice");
  const pop=!!ancla&&innerWidth>=760;
  NT.sel=null;NT.abierto=null;if(typeof XR!=="undefined")XR.abierto=null;
  if(tab==="marcas")DB.todos("marcas").then(ms=>{NT.sugG=etqDe(ms)}).catch(()=>{});
  const tabs=pop?"":`<div class="tab-s"><div class="seg" role="group" aria-label="Qué mostrar">${["indice","marcadores","marcas","glosario","xray"].map(t=>`<button data-tab="${t}" aria-pressed="${t===tab}">${t==="marcas"?"Subrayados":PANELES[t]}</button>`).join("")}</div></div>`;
  const h=abrirHoja(pop?PANELES[tab]:esc(L.titulo||"Este libro"),tabs+`<div id="idx-c" class="panel-c"></div>`,null,null,{ancla,clase:"panel panel-"+tab});   // 2.15: en el móvil, la hoja lleva el título del libro y manda la pestaña
  const c=h.querySelector("#idx-c");
  const pinta=t=>{
    tab=t;store.set("bib.tab-idx",t);
    h.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===t));
    if(t==="indice")pintaIndice(c);else if(t==="marcadores")pintaMarcadores(c);else if(t==="glosario"){c.innerHTML=glosarioHTML(L.id);iconos(c)}else if(t==="xray")pintaXray(c);else pintaNotas(c);
  };
  h._pinta=()=>pinta(tab);
  pinta(tab);
  const act=c.querySelector(".actual");if(act)act.scrollIntoView({block:"center"});
  h.addEventListener("click",async e=>{
    const t=e.target.closest("[data-tab]");if(t){pinta(t.dataset.tab);return}
    const gl=e.target.closest("[data-gloir]");if(gl){const m=buscaMarca(gl.dataset.gloir);if(m)await saltaA(m.cap,m.ini,[m.ini,m.fin]);else toast("Ese subrayado ya no existe");return}   // 3.9
    if(tab==="xray"){await clicXray(e,c);return}   // 3.14
    if(await clicIndice(e)||await clicMarcadores(e,c)||await clicNotas(e,c,h))return;
  });
  h.addEventListener("input",e=>inputNotas(e,c));
  h.addEventListener("change",e=>{if(tab==="xray"&&changeXray(e,c))return;changeNotas(e,c)});
  h.addEventListener("keydown",e=>{teclaExtra(e,ctxPanel(c))});
}
const repintaPanel=()=>{const h=document.querySelector("#sheet .sheet.panel");if(h&&h._pinta)h._pinta()};
async function saltaA(cap,off,senala){
  cerrarHoja(true);$("#lector").classList.remove("chrome");
  await irA(cap,off);
  if(senala){clearTimeout(buscaR);lector.busca={cap,ini:senala[0],fin:senala[1]};lector.pintar();buscaR=setTimeout(()=>{if(lector){lector.busca=null;lector.pintar()}},2500)}
}

/* ---------- Contenido ---------- */
function tocActual(){if(!lector||lector.cap<0)return -1;const cap=lector.cap,off=lector.offActual();let r=-1;L.toc.forEach((t,i)=>{if(t.cap<cap||(t.cap===cap&&t.off<=off))r=i});return r}
function pintaIndice(c){
  if(!L.toc.length){c.innerHTML=`<p class="hint">Este libro no trae índice. Puedes moverte con la barra de abajo o pasando de página.</p>`;return}
  const a=tocActual();
  c.innerHTML=`<ul class="lista-m idx">${L.toc.map((x,i)=>`<li class="nivel${Math.min(x.nivel,2)}"><button class="fila-m${i===a?" actual":""}" data-ir="${i}"${i===a?' aria-current="location"':""}><span>${esc(x.label)}</span><span class="nt-p" aria-label="página ${pagDe(x.cap,x.off)}">${pagDe(x.cap,x.off)}</span></button></li>`).join("")}</ul>`;
}
async function clicIndice(e){
  const i=e.target.closest("[data-ir]");if(!i)return false;
  const x=L.toc[+i.dataset.ir];await saltaA(x.cap,x.off);return true;
}

/* ---------- Marcadores ---------- */
function pintaMarcadores(c){
  const l=(L.marcadores||[]).slice().sort((a,b)=>a.cap-b.cap||a.off-b.off),aqui=!!marcaAqui();
  c.innerHTML=`<button class="btn mk-add" data-mpadd aria-pressed="${aqui}"><span data-i="marcador"></span>${aqui?"Quitar el marcador de esta página":"Añadir un marcador en esta página"}</button>`+
    (l.length?`<ul class="lista-m mks">${l.map(x=>{const lab=etiquetaPos(x.cap,x.off);return `<li class="acc"><button class="fila-m" data-mp="${esc(x.id)}"><span><b>${esc(lab)}</b><small>${esc(fechaCorta(x.fecha))}</small></span><span class="nt-p" aria-label="página ${pagDe(x.cap,x.off)}">${pagDe(x.cap,x.off)}</span></button><button class="btn icono" data-mpx="${esc(x.id)}" aria-label="Quitar el marcador de «${esc(lab)}»">✕</button></li>`}).join("")}</ul>`
    :`<p class="hint">No hay marcadores. Toca el marcador de la barra de arriba para marcar la página en la que estás.</p>`);
  iconos(c);
}
async function clicMarcadores(e,c){
  if(e.target.closest("[data-mpadd]")){alternarMarcador();pintaMarcadores(c);return true}
  const mp=e.target.closest("[data-mp]");if(mp){const x=(L.marcadores||[]).find(y=>y.id===mp.dataset.mp);if(x)await saltaA(x.cap,x.off);return true}
  const mx=e.target.closest("[data-mpx]");if(mx){L.marcadores=(L.marcadores||[]).filter(y=>y.id!==mx.dataset.mpx);apuntaBorrado(mx.dataset.mpx);guardarPos(true);pintaCinta();pintaMarcadores(c);toast("Marcador quitado");return true}
  return false;
}

/* ---------- Subrayados y notas ---------- */
const todasMarcas=()=>{const t=[];MARC.forEach(l=>l.forEach(m=>t.push(m)));return t};
const buscaMarca=id=>todasMarcas().find(m=>m.id===id)||null;
function notasVisibles(){
  const bq=bqPartes(NT.q);
  const l=todasMarcas().filter(m=>(!NT.color||m.color===NT.color)&&(!NT.conNota||(m.nota||"").trim())&&(!NT.etiq||tieneEtq(m,NT.etiq))&&(bq.vacia||bqCumple(bq,plano(m.texto+" "+(m.nota||"")+" "+(m.etiq||[]).join(" ")).replace(/\s+/g," "))));   // 3.17: palabras en cualquier orden, "frase" y -palabra
  return NT.orden==="fecha"?l.sort((a,b)=>(b.fecha||0)-(a.fecha||0)):NT.orden==="manual"?l.sort(porOrden):l.sort((a,b)=>a.cap-b.cap||a.ini-b.ini);
}
const etqSug=()=>etqUnicas([...todasMarcas().flatMap(m=>m.etiq||[]),...NT.sugG]);
const refNota=m=>({id:m.id,texto:m.texto,pag:pagDe(m.cap,m.ini)});
function ctxPanel(c){return {marca:buscaMarca,cambia:cambiaMarcas,deshacer:deshacerPanel,repinta:()=>pintaNotas(c),meta:()=>L,ir:async m=>m.libro&&L&&m.libro!==L.id?ngIr(m):saltaA(m.cap,m.ini,[m.ini,m.fin])}}   // 3.11: un enlace a otro libro lo abre
// con el orden «A mi manera»: sube o baja una nota entre las que se ven (las fijadas se mueven entre fijadas)
async function mueveNota(id,dir){
  const todas=todasMarcas().sort(porOrden),vis=notasVisibles().filter(m=>!!m.fija===!!(buscaMarca(id)||{}).fija);
  const i=vis.findIndex(m=>m.id===id),n=vis[i+dir];if(i<0||!n)return false;
  const a=todas.findIndex(m=>m.id===id),b=todas.findIndex(m=>m.id===n.id);[todas[a],todas[b]]=[todas[b],todas[a]];
  // 3.30: solo los que cambian de sitio (los que aún no tienen orden van detrás, por página: no hace falta apuntárselo a todos)
  const hasta=Math.max(a,b),pos=new Map(todas.map((m,k)=>[m.id,k]).filter(([id,k])=>{const o=todas[k].ord;return o==null?k<=hasta:o!==k}));
  await cambiaMarcas([...pos.keys()],m=>({...m,ord:pos.get(m.id)}));return true;
}
function citaDe(m){return citaTexto(m,L,pagDe(m.cap,m.ini),etiquetaPos(m.cap,m.ini))}   // 2.28: con la referencia elegida en Ajustes
function itemNota(m){
  const c=colorInfo(m.color),sel=NT.sel,on=sel&&sel.has(m.id),ab=!sel&&NT.abierto===m.id;
  // 3.11: las notas enlazadas de otros libros se leen de la base de datos la primera vez y se vuelve a pintar
  if(ab&&typeof relCarga==="function"){const f=(m.rel||[]).filter(k=>!buscaMarca(k)&&!REL.m.has(k));if(f.length)relCarga(f).then(ch=>{if(ch&&NT.abierto===m.id&&NT.cont)pintaNotas(NT.cont)})}
  return `<li class="nt${on?" sel":""}${ab?" ab":""}" data-id="${esc(m.id)}">
    ${sel?`<label class="nt-ck"><input type="checkbox" data-ntk="${esc(m.id)}" ${on?"checked":""}><span class="sr">Elegir «${esc(corto(m.texto,40))}»</span></label>`:""}
    <button class="fila-m nt-b" data-m="${esc(m.id)}"><span class="nt-t"><span class="nt-tx"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto,320))}</span></span>${(m.nota||"").trim()?`<span class="nt-n"><span class="sr">Nota: </span>${esc(m.nota.trim())}</span>`:""}${etqChips(m)}${typeof wkMarcaHTML==="function"?wkMarcaHTML(m.id):""}${typeof consMarcaHTML==="function"?consMarcaHTML(m):""}<small><span class="nt-pg">Pág. ${pagDe(m.cap,m.ini)}</span> · ${esc(fechaCorta(m.fecha))} · ${c.sim?c.sim+" ":""}${esc(c.nombre)}</small></span></button>
    ${sel?"":`<button class="btn icono nt-m" data-ntm="${esc(m.id)}" aria-expanded="${ab}" aria-label="Editar color y nota de «${esc(corto(m.texto,40))}»">···</button>`}
    ${ab?`<div class="nt-ed">
      <div class="colores mini" role="radiogroup" aria-label="Color del subrayado">${COLORES.map(k=>`<button class="col" role="radio" aria-checked="${k.id===m.color}" data-ntcol="${k.id}">${muestraCol(k)}${k.nombre}</button>`).join("")}</div>
      <label class="lab" for="nt-nota">Nota</label><textarea id="nt-nota" data-ntnota="${esc(m.id)}" rows="2" placeholder="Escribe aquí lo que quieras recordar…">${esc(m.nota||"")}</textarea>
      ${editorExtra(m,{sug:etqSug(),mover:NT.orden==="manual",rels:(m.rel||[]).map(k=>{const x=buscaMarca(k);if(x)return refNota(x);const o=typeof REL!=="undefined"&&REL.m.get(k);return o?relRef(o):null}).filter(Boolean),otras:todasMarcas().filter(x=>x.id!==m.id&&!(m.rel||[]).includes(x.id)).sort((a,b)=>a.cap-b.cap||a.ini-b.ini).slice(0,400).map(refNota)})}
      <div class="fila"><button class="btn" data-ntir="${esc(m.id)}">Ir a la página</button><button class="btn" data-ntcop="${esc(m.id)}"><span data-i="copiar"></span>Copiar</button><button class="btn" data-ntcom="${esc(m.id)}"><span data-i="compartir"></span>Compartir</button><button class="btn peligro" data-ntdel="${esc(m.id)}">Borrar</button></div></div>`:""}
  </li>`;
}
function pintaNotas(c){
  NT.cont=c;
  const todas=todasMarcas(),foco=document.activeElement&&document.activeElement.id==="nt-q"?document.activeElement.selectionStart:null;
  if(!todas.length){c.innerHTML=`<p class="hint">Todavía no has subrayado nada en este libro. Para subrayar, mantén el dedo sobre una palabra y arrastra.</p>`;return}
  const l=notasVisibles(),usados=COLORES.filter(k=>todas.some(m=>m.color===k.id)),nNota=todas.filter(m=>(m.nota||"").trim()).length,sel=NT.sel;
  let grupos="",prev=null;
  const fij=l.filter(m=>m.fija),res=l.filter(m=>!m.fija);
  if(fij.length){grupos+=`<li class="nt-g"><h3>${icono("esencial")}Esenciales</h3></li>`;fij.forEach(m=>{grupos+=itemNota(m)});if(NT.orden!=="pag"&&res.length)grupos+=`<li class="nt-g"><h3>Las demás</h3></li>`}
  res.forEach(m=>{if(NT.orden==="pag"){const g=etiquetaPos(m.cap,m.ini);if(g!==prev){grupos+=`<li class="nt-g"><h3>${esc(g)}</h3></li>`;prev=g}}grupos+=itemNota(m)});
  const verAcc=NT.mas||!!sel||NT.mapa;
  c.innerHTML=`<div class="nt-cab">
      <div class="nt-busca"><input type="search" id="nt-q" value="${esc(NT.q)}" placeholder="Buscar en subrayados y notas" aria-label="Buscar en subrayados y notas" autocomplete="off"><button class="btn icono" data-ntmas aria-expanded="${verAcc}" aria-controls="nt-acc" aria-label="Ordenar, mapa, elegir y exportar"><span aria-hidden="true">···</span></button></div>
      <div class="chips nt-f" role="group" aria-label="Mostrar">
        <button data-ntc="" aria-pressed="${!NT.color&&!NT.conNota&&!NT.etiq}">Todos <small>${todas.length}</small></button>
        ${usados.map(k=>`<button data-ntc="${k.id}" aria-pressed="${NT.color===k.id}">${chipCol(k)}${esc(k.nombre)} <small>${todas.filter(m=>m.color===k.id).length}</small></button>`).join("")}
        ${nNota?`<button data-ntn aria-pressed="${NT.conNota}">${icono("lapiz")}Con nota <small>${nNota}</small></button>`:""}
        ${etqDe(todas).map(t=>`<button data-ntt="${esc(t)}" aria-pressed="${NT.etiq===t}">#${esc(t)} <small>${todas.filter(m=>tieneEtq(m,t)).length}</small></button>`).join("")}
      </div>
      <div class="nt-acc" id="nt-acc" ${verAcc?"":"hidden"}>
        <div class="seg mini" role="group" aria-label="Ordenar"><button data-nto="pag" aria-pressed="${NT.orden==="pag"}">Por página</button><button data-nto="fecha" aria-pressed="${NT.orden==="fecha"}">Por fecha</button><button data-nto="manual" aria-pressed="${NT.orden==="manual"}">A mi manera</button></div>
        <button class="btn" data-ntmapa aria-pressed="${NT.mapa}" aria-label="Mapa del libro: dónde has subrayado"><span data-i="mapa"></span>Mapa</button>
        ${NT.mapa?"":`<button class="btn" data-ntsel aria-pressed="${!!sel}">${sel?"Hecho":"Elegir"}</button>`}
        <button class="btn" data-ntexp aria-label="Exportar a Word, Markdown o PDF"><span data-i="compartir"></span>Exportar</button>
        <button class="btn" data-ntcua><span data-i="notas"></span>Notas del libro</button>
        <button class="btn" data-ntleer>${icono("leer")}Leer lo subrayado</button>
        <button class="btn" data-ntrep>${icono("repaso")}Repasar este libro</button>
      </div>
    </div>
    <p class="hint nt-cuenta" role="status">${l.length===todas.length?`${todas.length} subrayado${todas.length===1?"":"s"}${nNota?` · ${nNota} con nota`:""}`:`${l.length} de ${todas.length} resaltados`}</p>
    ${!l.length?`<p class="hint">No hay ningún subrayado${NT.q?` con «${esc(NT.q)}»`:""} con este filtro.</p>`:NT.mapa?mapaLibro(l):`<ul class="lista-m nt-l">${grupos}</ul>`}
    ${sel&&!NT.mapa?`<div class="nt-barra" role="toolbar" aria-label="Con los elegidos"><span class="nt-n-sel">${sel.size} elegido${sel.size===1?"":"s"}</span>
      <button class="btn" data-ntall>${l.length&&l.every(m=>sel.has(m.id))?"Ninguno":"Todos"}</button>
      <button class="btn" data-ntbcop ${sel.size?"":"disabled"}><span data-i="copiar"></span>Copiar</button>
      <span class="nt-bcol" role="group" aria-label="Cambiar el color de los elegidos">${COLORES.map(k=>`<button class="btn icono" data-ntbcol="${k.id}" aria-label="Poner en «${k.nombre}»" ${sel.size?"":"disabled"}><i class="chip ${k.id==="linea"?"linea":""}" style="${k.id==="linea"?"":"background:"+k.css}"></i></button>`).join("")}</span>
      <button class="btn peligro" data-ntbdel ${sel.size?"":"disabled"}>Borrar</button></div>`:""}`;
  iconos(c);
  if(foco!=null){const q=c.querySelector("#nt-q");q.focus({preventScroll:true});try{q.setSelectionRange(foco,foco)}catch(_){}}
}
/* ---------- Mapa del libro (2.14): dónde has subrayado, por apartados del índice ---------- */
// Reparte los subrayados (los que se ven con el filtro) entre las entradas del índice; sin índice, por partes del libro.
function mapaGrupos(l){
  const toc=(L.toc||[]).map((t,k)=>({...t,k})).sort((a,b)=>a.cap-b.cap||a.off-b.off||a.k-b.k);
  const grupos=toc.map(t=>({label:t.label,nivel:Math.min(t.nivel||0,2),cap:t.cap,off:t.off,ms:[]}));
  let ini=null;
  if(!toc.length){for(let i=0;i<L.nCap;i++)if((L.longs[i]||0)>0)grupos.push({label:"Parte "+(grupos.length+1),nivel:0,cap:i,off:0,ms:[]})}
  const sl=l.slice().sort((a,b)=>a.cap-b.cap||a.ini-b.ini);
  sl.forEach(m=>{let r=-1;for(let j=0;j<grupos.length;j++){const t=grupos[j];if(t.cap<m.cap||(t.cap===m.cap&&t.off<=m.ini))r=j;else break}
    if(r<0){if(!ini)ini={label:"Antes del índice",nivel:0,cap:0,off:0,ms:[]};ini.ms.push(m)}else grupos[r].ms.push(m)});
  return ini?[ini,...grupos]:grupos;
}
function mapaLibro(l){
  const N=60,b=new Array(N).fill(0),tot=Math.max(1,L.total);
  l.forEach(m=>{b[Math.min(N-1,Math.floor(N*((L.cum[m.cap]||0)+m.ini)/tot))]++});
  const mb=Math.max(1,...b),g=mapaGrupos(l),mx=Math.max(1,...g.map(x=>x.ms.length)),a=tocActual();
  const top=g.filter(x=>x.ms.length).sort((x,y)=>y.ms.length-x.ms.length)[0];
  const aqui=lector&&lector.cap>=0?100*((L.cum[lector.cap]||0)+lector.offActual())/tot:-1;
  NT.mapaG=g;
  return `<div class="mp">
    <div class="mp-tira" aria-hidden="true">${b.map((n,i)=>n?`<i style="left:${(100*i/N).toFixed(2)}%;width:${(100/N).toFixed(2)}%;height:${Math.round(22+78*n/mb)}%"></i>`:"").join("")}${aqui>=0?`<b style="left:${aqui.toFixed(1)}%"></b>`:""}</div>
    <div class="mp-ej hint" aria-hidden="true"><span>Principio</span><span>▲ = dónde estás</span><span>Final</span></div>
    ${top?`<p class="hint">Donde más has subrayado: <b>${esc(top.label)}</b> (${top.ms.length}). Toca un apartado para ir a su primer subrayado.</p>`:""}
    <ul class="lista-m mp-l">${g.map((x,i)=>{const n=x.ms.length,nn=x.ms.filter(m=>(m.nota||"").trim()).length,act=x.cap!=null&&L.toc[a]&&L.toc[a].cap===x.cap&&L.toc[a].off===x.off;
      return `<li class="nivel${x.nivel}"><button class="fila-m mp-f${n?"":" vacio"}${act?" actual":""}" data-mpg="${i}" ${n?"":"disabled"} aria-label="${esc(x.label)}: ${n?`${n} subrayado${n===1?"":"s"}${nn?`, ${nn} con nota`:""}`:"sin subrayados"}${act?", estás aquí":""}"><span class="mp-t"><span>${esc(x.label)}</span><span class="mp-bar" aria-hidden="true"><i style="width:${n?Math.max(4,Math.round(100*n/mx)):0}%"></i></span></span><span class="mp-n" aria-hidden="true">${n||"—"}${nn?`<small>${icono("lapiz")}${nn}</small>`:""}</span></button></li>`}).join("")}</ul>
  </div>`;
}
// cambia uno o varios subrayados (de cualquier capítulo) y devuelve lo de antes para Deshacer
async function cambiaMarcas(ids,fn){
  const ids2=new Set(ids),partes=[];
  for(const [cap,lista] of MARC){
    if(!lista.some(m=>ids2.has(m.id)))continue;
    const vieja=lista.map(m=>({...m}));
    const nueva=lista.map(m=>({...m})).map(m=>ids2.has(m.id)?fn(m):m).filter(Boolean);
    await fijarMarcas(cap,nueva);if(lector.cap===cap)lector.setMarcas(nueva);
    partes.push({cap,vieja,nueva});
  }
  return partes;
}
const deshacerPanel=partes=>({label:"Deshacer",fn:async()=>{await restaurar(partes);repintaPanel()}});
async function compartirTexto(t){
  if(navigator.share){try{await navigator.share({text:t});return}catch(e){if(e&&e.name==="AbortError")return}}
  toast(await copiarTexto(t)?"Copiado":"No se ha podido copiar");
}
async function clicNotas(e,c,h){
  const t=e.target;
  ntNotaYa();await ntNotaP;
  const f=t.closest("[data-ntc]");if(f){NT.color=f.dataset.ntc;NT.conNota=false;NT.etiq="";pintaNotas(c);return true}
  if(t.closest("[data-ntn]")){NT.conNota=!NT.conNota;NT.color="";NT.etiq="";pintaNotas(c);return true}
  const et=t.closest("[data-ntt]");if(et){NT.etiq=NT.etiq===et.dataset.ntt?"":et.dataset.ntt;NT.color="";NT.conNota=false;pintaNotas(c);return true}
  const mv=t.closest("[data-ntmov]");if(mv){await mueveNota(mv.dataset.id,+mv.dataset.ntmov);pintaNotas(c);return true}
  if(await clicExtra(e,ctxPanel(c)))return true;
  const o=t.closest("[data-nto]");if(o){NT.orden=o.dataset.nto;store.set("bib.nt-orden",NT.orden);pintaNotas(c);return true}
  if(t.closest("[data-ntmas]")){NT.mas=!(NT.mas||!!NT.sel||NT.mapa);if(!NT.mas){NT.mapa=false;NT.sel=null}store.set("bib.nt-mas",NT.mas);pintaNotas(c);return true}
  if(t.closest("[data-ntmapa]")){NT.mapa=!NT.mapa;NT.sel=null;NT.abierto=null;pintaNotas(c);return true}
  const mg=t.closest("[data-mpg]");if(mg){const x=(NT.mapaG||[])[+mg.dataset.mpg],m=x&&x.ms[0];if(m)await saltaA(m.cap,m.ini,[m.ini,m.fin]);return true}
  if(t.closest("[data-ntsel]")){NT.sel=NT.sel?null:new Set();NT.abierto=null;pintaNotas(c);return true}
  if(t.closest("[data-ntexp]")){cerrarHoja(true);location.hash="#resumen/"+L.id;return true}
  if(t.closest("[data-ntleer]")){if(typeof leerSubrayado==="function")leerSubrayado(L.id,notasVisibles());return true}   // 3.17
  if(t.closest("[data-ntrep]")){if(typeof repasar==="function")repasar(repOrdena(notasVisibles(),true),{titulo:"Repasar «"+corto(L.titulo,40)+"»"});return true}
  if(t.closest("[data-ntcua]")){const id=L.id;guardarPos(true);cerrarHoja(true);abrirCuaderno(id);return true}
  const mm=t.closest("[data-ntm]");if(mm){NT.abierto=NT.abierto===mm.dataset.ntm?null:mm.dataset.ntm;pintaNotas(c);const ta=c.querySelector("#nt-nota");if(ta){autosize(ta);ta.closest(".nt").scrollIntoView({block:"nearest"})}return true}
  const ir=t.closest("[data-m],[data-ntir]");
  if(ir&&!t.closest("[data-ntk]")){
    const id=ir.dataset.m||ir.dataset.ntir;
    if(NT.sel&&ir.dataset.m){NT.sel.has(id)?NT.sel.delete(id):NT.sel.add(id);pintaNotas(c);return true}
    const m=buscaMarca(id);if(m)await saltaA(m.cap,m.ini,[m.ini,m.fin]);return true;
  }
  const col=t.closest("[data-ntcol]");if(col&&NT.abierto){const k=col.dataset.ntcol;await cambiaMarcas([NT.abierto],m=>({...m,color:k}));pintaNotas(c);return true}
  const cp=t.closest("[data-ntcop]");if(cp){const m=buscaMarca(cp.dataset.ntcop);if(m)toast(await copiarTexto(citaDe(m))?"Cita copiada":"No se ha podido copiar");return true}
  const cm=t.closest("[data-ntcom]");if(cm){const m=buscaMarca(cm.dataset.ntcom);if(m)compartirTexto(citaDe(m));return true}
  const dl=t.closest("[data-ntdel]");if(dl){const p=await cambiaMarcas([dl.dataset.ntdel],()=>null);NT.abierto=null;pintaNotas(c);toast("Subrayado borrado",deshacerPanel(p));return true}
  if(t.closest("[data-ntall]")){const l=notasVisibles();if(l.every(m=>NT.sel.has(m.id)))NT.sel.clear();else l.forEach(m=>NT.sel.add(m.id));pintaNotas(c);return true}
  if(t.closest("[data-ntbcop]")){const l=notasVisibles().filter(m=>NT.sel.has(m.id)).sort((a,b)=>a.cap-b.cap||a.ini-b.ini);toast(await copiarTexto(l.map(citaDe).join("\n\n"))?`${l.length} cita${l.length===1?"":"s"} copiada${l.length===1?"":"s"}`:"No se ha podido copiar");return true}
  const bc=t.closest("[data-ntbcol]");if(bc){const k=bc.dataset.ntbcol,n=NT.sel.size;const p=await cambiaMarcas([...NT.sel],m=>({...m,color:k}));pintaNotas(c);toast(`${n} subrayado${n===1?"":"s"} en «${colorInfo(k).nombre}»`,deshacerPanel(p));return true}
  if(t.closest("[data-ntbdel]")){const n=NT.sel.size,bd=t.closest("[data-ntbdel]");
    if(n>=BORRAR_PREGUNTA&&!bd.dataset.seguro){bd.dataset.seguro="1";const tx=bd.textContent;bd.textContent=`¿Borrar los ${n}? Toca otra vez`;anuncia(`¿Borrar los ${n} subrayados? Toca otra vez para borrarlos. Quedan en la Papelera.`);
      setTimeout(()=>{if(bd.isConnected&&bd.dataset.seguro){delete bd.dataset.seguro;bd.textContent=tx}},5000);return true}
    const p=await cambiaMarcas([...NT.sel],()=>null);NT.sel=new Set();pintaNotas(c);toast(`${n} subrayado${n===1?"":"s"} borrado${n===1?"":"s"}`,deshacerPanel(p));return true}
  return false;
}
let ntT=null;
// 3.24.1: la nota que se está escribiendo se guarda antes de cualquier otro cambio (como en Notas)
let ntNotaPend=null,ntNotaP=Promise.resolve();
function ntNotaYa(){const p=ntNotaPend;if(!p)return ntNotaP;ntNotaPend=null;clearTimeout(p.t);
  return ntNotaP=ntNotaP.then(()=>cambiaMarcas([p.id],m=>({...m,nota:p.v.trim()}))).catch(()=>{})}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="visible")ntNotaYa()});addEventListener("pagehide",()=>{ntNotaYa()});
function inputNotas(e,c){
  const t=e.target;
  if(t.id==="nt-q"){NT.q=t.value;clearTimeout(ntT);ntT=setTimeout(()=>pintaNotas(c),200);return}
  if(t.dataset&&t.dataset.ntnota){autosize(t);const id=t.dataset.ntnota,v=t.value;if(ntNotaPend&&ntNotaPend.id!==id)ntNotaYa();if(ntNotaPend)clearTimeout(ntNotaPend.t);ntNotaPend={id,v,t:setTimeout(ntNotaYa,450)}}
}
async function changeNotas(e,c){
  ntNotaYa();await ntNotaP;
  if(await cambioExtra(e,ctxPanel(c)))return;
  const k=e.target.dataset&&e.target.dataset.ntk;if(!k||!NT.sel)return;
  if(e.target.checked)NT.sel.add(k);else NT.sel.delete(k);pintaNotas(c);
}

/* ---------- Temas y ajustes (Aa) ---------- */
// 2.15: «Personalizar texto» y «Subrayado» van en apartados que se abren; se recuerda cuáles dejaste abiertos
const AA_ABRE=Object.assign({texto:false,sub:false,pantalla:false,pistas:false,cons:false},store.get("bib.aa-abre",{}));
// 2.12: explica qué tamaño se está cambiando
function textoFsl(){return fsPropio()?`Este libro tiene su propio tamaño. Los demás usan ${PREF.lector.fs} px.`:"El tamaño se cambia en todos los libros que no tengan uno propio."}
// 3.21.1: las letras llevan comillas dobles ("New York"…), que cortaban el atributo style y dejaban los botones con la letra de la app
function ffAttr(css){return String(css||"").replace(/"/g,"'")}
function fuenteDelTema(){const t=TEMAS.find(x=>x.id===PREF.lector.tema)||TEMAS[0];return (FUENTES[t.fuente]||{}).css||""}
function abrirTexto(ancla){
  const P=PREF.lector,ld=()=>lectorOscuro()?"oscuro":"claro",ancho=innerWidth>=900,anchoL=innerWidth>=700&&!(innerWidth>innerHeight&&innerHeight<=520);
  const h=abrirHoja("Temas y ajustes",`
    <div class="aa-tam"><button class="btn" data-fs="-1" aria-label="Letra más pequeña"><span class="aa-p" aria-hidden="true">A</span></button><span id="v-fs" class="aa-v" aria-live="polite">${fsActual()} px</span><button class="btn" data-fs="1" aria-label="Letra más grande"><span class="aa-g" aria-hidden="true">A</span></button></div>
    ${L?`<label class="cita-f aa-neg"><input type="checkbox" id="aa-fsl" ${fsPropio()?"checked":""} aria-describedby="aa-fsl-h"> Solo en este libro</label><div class="hint" id="aa-fsl-h">${textoFsl()}</div>`:""}
    <h3 id="aa-ap">Apariencia</h3><div class="seg" role="group" aria-labelledby="aa-ap"><button data-ap="auto" aria-pressed="${P.apariencia==="auto"}">Automática</button><button data-ap="claro" aria-pressed="${P.apariencia==="claro"}">Clara</button><button data-ap="oscuro" aria-pressed="${P.apariencia==="oscuro"}">Oscura</button></div>
    <h3 id="aa-t">Temas</h3><div class="temas" role="radiogroup" aria-labelledby="aa-t">${TEMAS.map(t=>`<button class="tema" role="radio" aria-checked="${P.tema===t.id}" data-t="${t.id}" data-lt="${t.id}" data-ld="${ld()}"><span class="tema-aa" aria-hidden="true" style="font-family:${ffAttr(FUENTES[t.fuente].css)};font-weight:${t.negrita?700:400}">Aa</span><span class="tema-n">${t.nombre}</span></button>`).join("")}</div>
    <details class="aa-sec" data-sec="texto" ${AA_ABRE.texto?"open":""}><summary>Personalizar texto<small>letra, márgenes…</small></summary><div class="aa-sec-c">
    <div class="hint" id="aa-f">Tipo de letra</div><div class="fuentes" role="radiogroup" aria-labelledby="aa-f"><button role="radio" data-f="tema" aria-checked="${P.fuente==="tema"}" style="font-family:${ffAttr(fuenteDelTema())}">La del tema</button>${Object.entries(FUENTES).filter(([k])=>k===P.fuente||hayFuente(k)).map(([k,f])=>`<button role="radio" data-f="${k}" aria-checked="${P.fuente===k}" style="font-family:${ffAttr(f.css)}">${esc(f.nombre)}</button>`).join("")}</div>
    ${typeof letrasAaHTML==="function"?letrasAaHTML():""}
    <label class="cita-f aa-neg"><input type="checkbox" id="aa-neg" ${P.negrita?"checked":""}> Texto en negrita</label>
    <div class="hint" id="aa-lh">Interlineado</div><div class="seg" role="group" aria-labelledby="aa-lh"><button data-lh="3" aria-pressed="${P.lh===3}">Muy junto</button><button data-lh="0" aria-pressed="${P.lh===0}">Junto</button><button data-lh="1" aria-pressed="${P.lh===1}">Normal</button><button data-lh="2" aria-pressed="${P.lh===2}">Amplio</button></div>
    <div class="hint" id="aa-le">Espacio entre letras</div><div class="seg" role="group" aria-labelledby="aa-le"><button data-le="0" aria-pressed="${!P.le}">Normal</button><button data-le="1" aria-pressed="${P.le===1}">Algo más</button><button data-le="2" aria-pressed="${P.le===2}">Más</button></div>
    <div class="hint" id="aa-pe">Espacio entre palabras</div><div class="seg" role="group" aria-labelledby="aa-pe"><button data-pe="0" aria-pressed="${!P.pe}">Normal</button><button data-pe="1" aria-pressed="${P.pe===1}">Algo más</button><button data-pe="2" aria-pressed="${P.pe===2}">Más</button></div>
    <div class="hint" id="aa-mg">Márgenes</div><div class="seg" role="group" aria-labelledby="aa-mg"><button data-mg="0" aria-pressed="${P.margen===0}">Estrechos</button><button data-mg="1" aria-pressed="${P.margen===1}">Normales</button><button data-mg="2" aria-pressed="${P.margen===2}">Anchos</button></div>
    <div class="hint" id="aa-al">Alineación</div><div class="seg" role="group" aria-labelledby="aa-al"><button data-j="0" aria-pressed="${!P.justificar}">Izquierda</button><button data-j="1" aria-pressed="${!!P.justificar}">Justificado</button></div>
    <div class="hint" id="aa-gu">Guiones</div><div class="seg" role="group" aria-labelledby="aa-gu"><button data-gu="1" aria-pressed="${P.guiones!==false}">Partir palabras</button><button data-gu="0" aria-pressed="${P.guiones===false}">Sin guiones</button></div>
    <div class="hint" id="aa-cont">Al leer</div><div class="seg" role="group" aria-labelledby="aa-cont"><button data-cont="0" aria-pressed="${!P.continuo}">Pasar páginas</button><button data-cont="1" aria-pressed="${!!P.continuo}">Desplazamiento continuo</button></div>
    <label class="cita-f aa-neg"><input type="checkbox" id="aa-est" ${P.estilo==="app"?"":"checked"}> Respetar el estilo del libro (títulos centrados, sangrías, versalitas…)</label>
    ${anchoL?`<div class="hint" id="aa-anc">Ancho de la línea</div><div class="seg" role="group" aria-labelledby="aa-anc" aria-describedby="aa-anc-h"><button data-anc="0" aria-pressed="${!P.ancho}">Cómoda</button><button data-anc="2" aria-pressed="${P.ancho===2}">Media</button><button data-anc="1" aria-pressed="${P.ancho===1}">Ancha</button></div><div class="hint" id="aa-anc-h">Cómoda: unas 65 letras por línea, lo más descansado para leer. Con dos páginas se usa siempre la cómoda.</div>`:""}
    ${ancho?`<div class="hint" id="aa-dos">Páginas</div><div class="seg" role="group" aria-labelledby="aa-dos"><button data-dos="0" aria-pressed="${P.dos===false}">Una</button><button data-dos="1" aria-pressed="${P.dos!==false}">Dos, en horizontal</button></div>`:""}
    </div></details>
    ${typeof pantallaAaHTML==="function"?`<details class="aa-sec" data-sec="pantalla" ${AA_ABRE.pantalla?"open":""}><summary>Pantalla<small>encendida, más oscuro, hora</small></summary><div class="aa-sec-c">${pantallaAaHTML()}</div></details>`:""}
    <details class="aa-sec" data-sec="pistas" ${AA_ABRE.pistas?"open":""}><summary>Pistas de palabras<small>${P.pistas?["","pocas","normal","muchas"][P.pistas]:"no"}${L&&!pistasIngles()?" · solo libros en inglés":""}</small></summary><div class="aa-sec-c">
    <p class="hint" id="aa-ww-h">En los libros en inglés, encima de las palabras poco corrientes sale en pequeño lo que significan, como Word Wise de Kindle. Las pistas se hacen de forma automática y alguna puede no encajar con la frase: para la definición completa, toca la palabra y usa el diccionario.${L&&!pistasIngles()?" <b>Este libro no está en inglés</b>: aquí no salen.":""}</p>
    <div class="hint" id="aa-ww">Cuántas</div><div class="seg" role="group" aria-labelledby="aa-ww" aria-describedby="aa-ww-h"><button data-ww="0" aria-pressed="${!P.pistas}">Ninguna</button><button data-ww="1" aria-pressed="${P.pistas===1}">Pocas</button><button data-ww="2" aria-pressed="${P.pistas===2}">Normal</button><button data-ww="3" aria-pressed="${P.pistas===3}">Muchas</button></div>
    <div class="hint" id="aa-wwl">En</div><div class="seg" role="group" aria-labelledby="aa-wwl"><button data-wwl="0" aria-pressed="${!P.pistasEn}">Español</button><button data-wwl="1" aria-pressed="${!!P.pistasEn}">Inglés sencillo</button></div>
    </div></details>
    <details class="aa-sec" data-sec="sub" ${AA_ABRE.sub?"open":""}><summary>Subrayado<small>forma, colores…</small></summary><div class="aa-sec-c">${seccionSub()}</div></details>
    <details class="aa-sec" data-sec="cons" ${AA_ABRE.cons?"open":""}><summary>Consultas al subrayar<small>${esc(consAaResumen())}</small></summary><div class="aa-sec-c" id="aa-cons">${consAaHTML()}</div></details>`,
    (typeof teclasAaHTML==="function"&&teclasAaHTML())||null,null,{ancla,clase:"aa"});
  h.querySelectorAll("details.aa-sec").forEach(d=>d.addEventListener("toggle",()=>{AA_ABRE[d.dataset.sec]=d.open;store.set("bib.aa-abre",AA_ABRE)}));
  const marca=(sel,val,attr="aria-pressed")=>h.querySelectorAll(sel).forEach(b=>b.setAttribute(attr,String(b.dataset[Object.keys(b.dataset)[0]])===String(val)));
  h.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b||b.closest("#aa-subr,#aa-cons"))return;
    if(b.dataset.fs){const n=Math.max(14,Math.min(40,fsActual()+(+b.dataset.fs)*2));if(fsPropio())P.fsLibro[L.id]=n;else P.fs=n;$("#v-fs").textContent=n+" px";const hl=h.querySelector("#aa-fsl-h");if(hl)hl.textContent=textoFsl()}
    else if(b.dataset.ap){P.apariencia=b.dataset.ap;marca("[data-ap]",P.apariencia);setTimeout(()=>h.querySelectorAll(".tema").forEach(x=>x.dataset.ld=ld()))}
    else if(b.dataset.t){P.tema=b.dataset.t;h.querySelectorAll(".tema").forEach(x=>x.setAttribute("aria-checked",x===b))}
    else if(b.dataset.f){P.fuente=b.dataset.f;P.fuenteN=(FUENTES[P.fuente]||{}).nombre||"";P.fuenteT=Date.now();marca("[data-f]",P.fuente,"aria-checked");avisaCambio()}
    else if(b.dataset.lh){P.lh=+b.dataset.lh;marca("[data-lh]",P.lh)}
    else if(b.dataset.mg){P.margen=+b.dataset.mg;marca("[data-mg]",P.margen)}
    else if(b.dataset.le!=null){P.le=+b.dataset.le||0;marca("[data-le]",P.le)}
    else if(b.dataset.pe!=null){P.pe=+b.dataset.pe||0;marca("[data-pe]",P.pe)}
    else if(b.dataset.ww!=null){P.pistas=+b.dataset.ww||0;marca("[data-ww]",P.pistas);const sm=h.querySelector('[data-sec="pistas"] summary small');if(sm)sm.textContent=(P.pistas?["","pocas","normal","muchas"][P.pistas]:"no")+(L&&!pistasIngles()?" · solo libros en inglés":"")}
    else if(b.dataset.wwl!=null){P.pistasEn=b.dataset.wwl==="1";marca("[data-wwl]",b.dataset.wwl)}
    else if(b.dataset.j!=null){P.justificar=b.dataset.j==="1";marca("[data-j]",b.dataset.j)}
    else if(b.dataset.gu!=null){P.guiones=b.dataset.gu==="1";marca("[data-gu]",b.dataset.gu)}
    else if(b.dataset.anc!=null){P.ancho=+b.dataset.anc||0;marca("[data-anc]",b.dataset.anc)}
    else if(b.dataset.dos!=null){P.dos=b.dataset.dos==="1";marca("[data-dos]",b.dataset.dos)}
    else if(b.dataset.cont!=null){P.continuo=b.dataset.cont==="1";marca("[data-cont]",b.dataset.cont)}
    else return;
    guardaPref();aplicaPrefLector(true);
  });
  const fsl=h.querySelector("#aa-fsl");
  if(fsl)fsl.addEventListener("change",e=>{
    if(e.target.checked)P.fsLibro[L.id]=fsActual();else delete P.fsLibro[L.id];
    $("#v-fs").textContent=fsActual()+" px";h.querySelector("#aa-fsl-h").textContent=textoFsl();
    guardaPref();aplicaPrefLector(true);
  });
  h.querySelector("#aa-est").addEventListener("change",e=>{P.estilo=e.target.checked?"libro":"app";guardaPref();aplicaPrefLector(true)});
  h.querySelector("#aa-neg").addEventListener("change",e=>{P.negrita=e.target.checked;guardaPref();aplicaPrefLector(true)});
  enlazaSub(h.querySelector("#aa-subr"));consAaEnlaza(h);   // 3.20
  if(typeof letrasAaEnlaza==="function"){letrasAaEnlaza(h);pantallaAaEnlaza(h)}
}

/* ---------- Aa › Subrayado ---------- */
function seccionSub(){
  const S=PREF.lector.sub,b=(k,v,t)=>`<button data-${k}="${v}" aria-pressed="${String(S[{sf:"forma",se:"esq",sg:"grosor",sv:"vel",sl:"lapiz"}[k]])===String(v)}">${t}</button>`;
  return `<section id="aa-subr" aria-labelledby="aa-sub">
    <h3 id="aa-sub" class="sr">Subrayado</h3>
    <p class="aa-sub-m" id="aa-sub-m" aria-label="Muestra de cómo quedan los subrayados"></p>
    <div class="hint" id="aa-si">Intensidad del color</div>
    <div class="aa-int"><span class="hint" aria-hidden="true">Suave</span><input type="range" id="aa-sint" min="0" max="4" step="1" value="${S.int}" aria-labelledby="aa-si" aria-valuetext="${["Muy suave","Suave","Normal","Fuerte","Muy fuerte"][S.int]}"><span class="hint" aria-hidden="true">Fuerte</span></div>
    <div class="hint" id="aa-sf">Forma</div><div class="seg" role="group" aria-labelledby="aa-sf">${b("sf","franja","Franja entera")}${b("sf","media","Media franja")}${b("sf","linea","Solo línea")}</div>
    <div class="hint" id="aa-se">Esquinas</div><div class="seg" role="group" aria-labelledby="aa-se">${b("se","redonda","Redondeadas")}${b("se","recta","Rectas")}</div>
    <div class="hint" id="aa-sg">Grosor de la línea</div><div class="seg" role="group" aria-labelledby="aa-sg">${b("sg",0,"Fina")}${b("sg",1,"Media")}${b("sg",2,"Gruesa")}</div>
    <div class="hint" id="aa-sv">Velocidad al subrayar</div><div class="seg" role="group" aria-labelledby="aa-sv" aria-describedby="aa-svd">${b("sv","rapida","Rápida")}${b("sv","normal","Normal")}${b("sv","pausada","Pausada")}</div>
    <p class="hint" id="aa-svd">Cuánto hay que mantener el dedo para empezar a subrayar y lo que tarda en pasar de página al llegar al borde.</p>
    <div class="hint" id="aa-sl">Apple Pencil</div><div class="seg" role="group" aria-labelledby="aa-sl" aria-describedby="aa-sld">${b("sl","sub","Subraya")}${b("sl","borrar","Borra")}${b("sl","dedo","Como el dedo")}</div>
    <p class="hint" id="aa-sld">Con «Subraya», al pasar el Pencil por el texto se subraya al momento con el último color, sin mantener ni entrar en Subrayar; con «Borra», quita lo subrayado. Un toque con el Pencil pasa la página o abre la nota, como el dedo.</p>
    <p class="hint">La velocidad, el Apple Pencil y los colores valen en todos los libros. La intensidad, la forma, las esquinas y el grosor, en los EPUB, los textos y Markdown; en los PDF y los cómics el subrayado es siempre una franja de color.</p>
    <div class="hint" id="aa-sc">Colores</div>
    <div class="aa-cols" role="group" aria-labelledby="aa-sc">${COLORES.map(c=>`<label><input type="color" data-scol="${c.id}" value="${c.css}" aria-label="Color de «${c.nombre}»">${esc(c.nombre)}</label>`).join("")}</div>
    <div class="fila aa-colb"><button class="btn" data-sclaro="1">Colores por claridad</button>
    <button class="btn" data-sreset="1" ${Object.keys(S.cols).length?"":"disabled"}>Volver a los colores de siempre</button></div>
    <p class="hint">«Colores por claridad»: del más claro al más oscuro, para distinguirlos aunque no se vea bien la diferencia de color.</p>
    <p class="hint">Estos ajustes se sincronizan con tus otros dispositivos.</p>
  </section>`;
}
function enlazaSub(caja){
  if(!caja)return;
  const S=()=>PREF.lector.sub;
  const muestra=()=>{
    caja.querySelector("#aa-sub-m").innerHTML=COLORES.map(c=>`<span style="${muestraSub(c.id,S(),false)}">${esc(c.nombre)}</span>`).join(" ");
    const r=caja.querySelector("[data-sreset]");if(r)r.disabled=!Object.keys(S().cols).length};
  const cambia=f=>{const s=normSub(S());f(s);s.t=Date.now();PREF.lector.sub=s;guardaPref();subColores(s);if(lector){lector.setSub(s);pintaColores()}muestra();avisaCambio()};
  caja.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b)return;const d=b.dataset;
    const marca=(k,v)=>caja.querySelectorAll(`[data-${k}]`).forEach(x=>x.setAttribute("aria-pressed",String(x.dataset[k])===String(v)));
    if(d.sf){cambia(s=>{s.forma=d.sf});marca("sf",d.sf)}
    else if(d.se){cambia(s=>{s.esq=d.se});marca("se",d.se)}
    else if(d.sg!=null){cambia(s=>{s.grosor=+d.sg});marca("sg",d.sg)}
    else if(d.sv){cambia(s=>{s.vel=d.sv});marca("sv",d.sv)}
    else if(d.sl){cambia(s=>{s.lapiz=d.sl});marca("sl",d.sl)}
    else if(d.sclaro){cambia(s=>{s.cols=Object.assign({},s.cols,COLS_CLARIDAD)});caja.querySelectorAll("[data-scol]").forEach(i=>{i.value=COLORES.find(c=>c.id===i.dataset.scol).css});toast("Colores por claridad")}
    else if(d.sreset){cambia(s=>{s.cols={}});caja.querySelectorAll("[data-scol]").forEach(i=>{i.value=COLORES.find(c=>c.id===i.dataset.scol).css});toast("Colores de siempre")}
  });
  const rng=caja.querySelector("#aa-sint");
  rng.addEventListener("input",()=>{cambia(s=>{s.int=+rng.value});rng.setAttribute("aria-valuetext",["Muy suave","Suave","Normal","Fuerte","Muy fuerte"][+rng.value])});
  caja.querySelectorAll("[data-scol]").forEach(i=>i.addEventListener("input",()=>cambia(s=>{s.cols=Object.assign({},s.cols,{[i.dataset.scol]:i.value})})));
  muestra();
}
