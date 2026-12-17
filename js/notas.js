/* Biblioteca · notas de todos los libros, y lo que comparten las notas de un libro y las de toda la biblioteca:
   etiquetas, notas fijadas, enlaces entre notas y la tarjeta de cita.
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Un subrayado es un registro de «marcas» con: id, libro, cap, ini, fin, texto, color, nota, fecha y, desde la 2.1,
   etiq (lista de etiquetas), fija (true si está fijada arriba), rel (ids de notas enlazadas) y ord (orden manual). */
"use strict";

/* ---------- etiquetas, fijadas y enlaces ---------- */
const etqNorm=t=>String(t||"").replace(/^#+/,"").replace(/\s+/g," ").trim().slice(0,24);
const tieneEtq=(m,t)=>(m.etiq||[]).some(x=>plano(x)===plano(t));
const etqUnicas=l=>{const v=new Map();l.forEach(t=>{const k=plano(t);if(!v.has(k))v.set(k,t)});return [...v.values()].sort((a,b)=>a.localeCompare(b,"es"))};
const etqDe=ms=>etqUnicas(ms.flatMap(m=>m.etiq||[]));
const etqChips=m=>{const l=m.etiq||[];return (m.fija||l.length)?`<span class="nt-et">${m.fija?`<span class="et fija">${icono("chincheta")}Fijada</span>`:""}${l.map(t=>`<span class="et">#${esc(t)}</span>`).join("")}</span>`:""};
const porOrden=(a,b)=>(a.ord==null?1e9:a.ord)-(b.ord==null?1e9:b.ord)||a.cap-b.cap||a.ini-b.ini;

/* Lo que se añade al editor de una nota (en el panel del libro y en «Notas»):
   o.sug: etiquetas ya usadas · o.rels / o.otras: notas enlazadas y notas que se pueden enlazar ({id,texto,pag}) · o.mover: botones Subir y Bajar */
function editorExtra(m,o){
  const id=esc(m.id),sug=(o.sug||[]).filter(t=>!tieneEtq(m,t)).slice(0,10);
  const otroL=r=>r.libro&&r.libro!==m.libro?" · "+corto(r.tit||"otro libro",28):"";   // 3.11: enlaces con notas de otros libros
  const rel=o.rels?`<div class="lab" id="rl-${id}">Enlazada con</div>
    <div class="et-l" role="group" aria-labelledby="rl-${id}">${o.rels.length?o.rels.map(r=>`<span class="et rel"><button class="et-j" data-ntrelj="${esc(r.id)}" aria-label="«${esc(corto(r.texto,26))}» · p. ${r.pag}${esc(otroL(r))}. Ir a esa nota">↔ «${esc(corto(r.texto,26))}» · p. ${r.pag}${esc(otroL(r))}</button><button class="et-x" data-ntrelx="${esc(r.id)}" aria-label="Quitar el enlace con «${esc(corto(r.texto,30))}»">✕</button></span>`).join(""):`<span class="hint">Ninguna</span>`}</div>
    ${(o.otras||[]).length?`<label class="lab" for="rel-${id}">Enlazar con otra nota</label><select id="rel-${id}" data-ntrels="${id}"><option value="">Elige una nota…</option>${o.otras.map(r=>`<option value="${esc(r.id)}">p. ${r.pag} · ${esc(corto(r.texto,60))}</option>`).join("")}</select>`:""}
    <button class="btn rel-otro" data-ntrelotro="${id}">${icono("enlace")}Enlazar con una nota de cualquier libro…</button>`:"";
  return `<div class="nt-x2">
    <div class="fila"><button class="btn" data-ntpin="${id}" aria-pressed="${!!m.fija}">${icono("chincheta")}${m.fija?"Quitar de fijadas":"Fijar arriba"}</button>${o.mover?`<button class="btn" data-ntmov="-1" data-id="${id}">↑ Subir</button><button class="btn" data-ntmov="1" data-id="${id}">↓ Bajar</button>`:""}<button class="btn" data-nttar="${id}">${icono("imagen")}Tarjeta</button><button class="btn" data-ntcuad="${id}">${icono("cuaderno")}A un cuaderno</button></div>
    <div class="lab" id="et-${id}">Etiquetas</div>
    <div class="et-l" role="group" aria-labelledby="et-${id}">${(m.etiq||[]).length?m.etiq.map(t=>`<span class="et">#${esc(t)}<button class="et-x" data-ntetx="${esc(t)}" aria-label="Quitar la etiqueta ${esc(t)}">✕</button></span>`).join(""):`<span class="hint">Sin etiquetas</span>`}</div>
    <div class="busca-f"><input type="text" class="et-in" maxlength="24" placeholder="Nueva etiqueta" aria-label="Nueva etiqueta" autocomplete="off" enterkeyhint="done"><button class="btn" data-ntetadd="${id}">Añadir</button></div>
    ${sug.length?`<div class="et-l" role="group" aria-label="Etiquetas que ya usas">${sug.map(t=>`<button class="et sug" data-ntetsug="${esc(t)}">+ #${esc(t)}</button>`).join("")}</div>`:""}
    ${rel}</div>`;
}
const nombreCita=(t,ext)=>("Cita - "+String(t||"libro")).replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").trim().slice(0,60)+"."+ext;
/* ctx: {marca(id), cambia(ids,fn)→partes, deshacer(partes)→acción del aviso, repinta(), ir(marca), meta(marca)→libro} */
async function clicExtra(e,ctx){
  const t=e.target,ed=t.closest(".nt-ed");if(!ed)return false;
  const id=(ed.closest("[data-id]")||{dataset:{}}).dataset.id;
  const pin=t.closest("[data-ntpin]");if(pin){const m=ctx.marca(id);if(!m)return true;const f=!m.fija;await ctx.cambia([id],x=>({...x,fija:f}));ctx.repinta();toast(f?"Nota fijada arriba":"Nota quitada de las fijadas");return true}
  const tar=t.closest("[data-nttar]");if(tar){const m=ctx.marca(id);if(m)abrirTarjeta(datosTarjeta(m,ctx.meta(m)));return true}
  const ex=t.closest("[data-ntetx]");if(ex){const v=ex.dataset.ntetx;await ctx.cambia([id],x=>({...x,etiq:(x.etiq||[]).filter(y=>plano(y)!==plano(v))}));ctx.repinta();return true}
  const sg=t.closest("[data-ntetsug]");if(sg)return anadeEtq(ctx,id,sg.dataset.ntetsug);
  if(t.closest("[data-ntetadd]"))return anadeEtq(ctx,id,ed.querySelector(".et-in").value);
  const rj=t.closest("[data-ntrelj]");if(rj){const k=rj.dataset.ntrelj,m=ctx.marca(k)||(typeof REL!=="undefined"&&REL.m.get(k))||await DB.get("marcas",k).catch(()=>null);if(m)await ctx.ir(m);else toast("Esa nota ya no existe");return true}
  const rx=t.closest("[data-ntrelx]");if(rx){const o=rx.dataset.ntrelx;if(typeof relEnlaza==="function")await relEnlaza(ctx,id,o,true);else await ctx.cambia([id,o],x=>({...x,rel:(x.rel||[]).filter(y=>y!==(x.id===id?o:id))}));ctx.repinta();toast("Enlace quitado");return true}
  if(t.closest("[data-ntrelotro]")){if(typeof relElegir==="function")relElegir(ctx,id);return true}   // 3.11
  if(t.closest("[data-ntcuad]")){const m=ctx.marca(id);if(m&&typeof cdAnadirMarca==="function")cdAnadirMarca(m);return true}   // 3.11
  return false;
}
async function anadeEtq(ctx,id,v){
  v=etqNorm(v);if(!v)return true;
  await ctx.cambia([id],x=>tieneEtq(x,v)?x:{...x,etiq:[...(x.etiq||[]),v]});ctx.repinta();toast("Etiqueta «"+v+"» añadida");return true;
}
async function teclaExtra(e,ctx){
  if(e.key!=="Enter"||!e.target.classList||!e.target.classList.contains("et-in"))return false;
  e.preventDefault();const id=(e.target.closest("[data-id]")||{dataset:{}}).dataset.id;return anadeEtq(ctx,id,e.target.value);
}
async function cambioExtra(e,ctx){
  const s=e.target;if(!s.dataset||s.dataset.ntrels==null||!s.value)return false;
  const id=s.dataset.ntrels,o=s.value;
  await ctx.cambia([id,o],x=>({...x,rel:[...new Set([...(x.rel||[]),x.id===id?o:id])]}));ctx.repinta();toast("Notas enlazadas");return true;
}

/* ---------- tarjeta de cita: lo que lleva la imagen ---------- */
function datosTarjeta(m,meta){
  return {texto:m.texto,nota:(m.nota||"").trim(),color:m.color,titulo:meta.titulo,autor:meta.autor||"",pag:pagDeMeta(meta,m.cap,m.ini),lugar:etiquetaDe(meta,m.cap,m.ini),portada:meta.portada||null};
}
const citaMeta=(m,meta)=>citaTexto(m,meta,pagDeMeta(meta,m.cap,m.ini),etiquetaDe(meta,m.cap,m.ini));   // 2.28

/* ---------- Notas de todos los libros ---------- */
const NG={acc:!!store.get("bib.ng-mas",0),q:"",color:"",etiq:"",libro:"",conNota:false,fijadas:false,orden:store.get("bib.ng-orden","libro"),abierto:null,max:150};
let NGD=[],ngTok=0;
const fechaCorta=ts=>{const d=new Date(ts||Date.now());return d.toLocaleDateString("es-ES",d.getFullYear()===new Date().getFullYear()?{day:"numeric",month:"short"}:{day:"numeric",month:"short",year:"numeric"})};
/* 2.38: con cientos de libros y miles de subrayados, buscar el libro o la nota recorriendo la lista entera en cada
   comparación de la ordenación tardaba segundos. Ahora hay un índice que se rehace solo cuando cambian LIBROS o NGD. */
let NGL=null,NGLk=null,NGX=null;
const ngLibro=id=>{if(NGLk!==LIBROS||NGL.n!==LIBROS.length){NGLk=LIBROS;NGL={n:LIBROS.length,m:new Map(LIBROS.map(b=>[b.id,b]))}}return NGL.m.get(id)||null};
function ngIdx(){
  if(NGX&&NGX.d===NGD&&NGX.n===NGD.length)return NGX;
  const byId=new Map(),porLib=new Map(),porCol=new Map(),porEtq=new Map();let nNota=0,nFij=0;
  for(const m of NGD){byId.set(m.id,m);porLib.set(m.libro,(porLib.get(m.libro)||0)+1);porCol.set(m.color,(porCol.get(m.color)||0)+1);
    if((m.nota||"").trim())nNota++;if(m.fija)nFij++;for(const t of new Set((m.etiq||[]).map(plano)))porEtq.set(t,(porEtq.get(t)||0)+1)}
  return NGX={d:NGD,n:NGD.length,byId,porLib,porCol,porEtq,nNota,nFij,etqs:etqDe(NGD)};
}
const ngMarca=id=>ngIdx().byId.get(id)||null;
/* texto plano de cada nota para buscar, guardado mientras no cambie la nota */
const NGP=new WeakMap();
function ngPlano(m){const b=ngLibro(m.libro),k=m.texto+"\u0001"+(m.nota||"")+"\u0001"+(m.etiq||[]).join(" ")+"\u0001"+(b?b.titulo:"");
  const c=NGP.get(m);if(c&&c.k===k)return c.p;const p=plano(k.replace(/\u0001/g," ")).replace(/\s+/g," ");NGP.set(m,{k,p});return p}
async function pintaNotasGlobal(cont){
  const tok=++ngTok;
  if(NG.pest==="voc"&&typeof vocPinta==="function"){vocPinta(cont);return}   // 2.21: Notas › Vocabulario
  if(NG.pest==="wiki"&&typeof wkPinta==="function"){wkPinta(cont);return}   // 3.9: Notas › Wikipedia
  if(NG.pest==="cua"&&typeof cdPinta==="function"){cdPinta(cont);return}   // 3.11: Notas › Cuadernos
  const ids=new Set(LIBROS.map(l=>l.id));
  let ms=[];try{ms=(await DB.todos("marcas")).filter(m=>ids.has(m.libro))}catch(e){}
  if(tok!==ngTok||FILTRO.vista!=="notas")return;
  NGD=ms;ngPinta(cont);
  // 2.38: prepara el texto para buscar poco a poco, cuando la app no hace nada, para que la primera búsqueda no se note
  const d=NGD,ric=window.requestIdleCallback||(f=>setTimeout(()=>f({timeRemaining:()=>8}),50));let i=0;
  const paso=dl=>{if(d!==NGD)return;while(i<d.length&&dl.timeRemaining()>2)ngPlano(d[i++]);if(i<d.length)ric(paso)};ric(paso);
}
function ngVisibles(){
  const q=plano(NG.q.trim()).replace(/\s+/g," ");
  const l=NGD.filter(m=>(!NG.color||m.color===NG.color)&&(!NG.libro||m.libro===NG.libro)&&(!NG.conNota||(m.nota||"").trim())&&(!NG.fijadas||m.fija)&&(!NG.etiq||tieneEtq(m,NG.etiq))&&
    (!q||ngPlano(m).includes(q)));
  const tits=new Map();const tit=m=>{let t=tits.get(m.libro);if(t==null){t=(ngLibro(m.libro)||{titulo:""}).titulo;tits.set(m.libro,t)}return t};
  const col=new Intl.Collator("es");
  const f=(a,b)=>(b.fija?1:0)-(a.fija?1:0);
  return NG.orden==="fecha"?l.sort((a,b)=>f(a,b)||(b.fecha||0)-(a.fecha||0)):l.sort((a,b)=>f(a,b)||(a.libro===b.libro?0:col.compare(tit(a),tit(b)))||a.cap-b.cap||a.ini-b.ini);
}
function ngItem(m){
  const lb=ngLibro(m.libro),c=colorInfo(m.color),ab=NG.abierto===m.id,pag=pagDeMeta(lb,m.cap,m.ini),tn=(m.nota||"").trim();
  return `<li class="nt ng${ab?" ab":""}" data-id="${esc(m.id)}">
    <button class="fila-m nt-b" data-ngir="${esc(m.id)}"><span class="nt-t"><span class="nt-tx"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto,320))}</span></span>${tn?`<span class="nt-n"><span class="sr">Nota: </span>${esc(tn)}</span>`:""}${etqChips(m)}${typeof wkMarcaHTML==="function"?wkMarcaHTML(m.id):""}<small>${NG.orden==="fecha"?esc(lb.titulo)+" · ":""}Pág. ${pag} · ${esc(fechaCorta(m.fecha))} · ${c.sim?c.sim+" ":""}${esc(c.nombre)}</small></span></button>
    <button class="btn icono nt-m" data-ngm="${esc(m.id)}" aria-expanded="${ab}" aria-label="Editar color, nota y etiquetas de «${esc(corto(m.texto,40))}»">···</button>
    ${ab?`<div class="nt-ed">
      <div class="colores mini" role="radiogroup" aria-label="Color del subrayado">${COLORES.map(k=>`<button class="col" role="radio" aria-checked="${k.id===m.color}" data-ngcol="${k.id}"><i class="${k.id==="linea"?"linea":""}" style="${k.id==="linea"?"":"background:"+k.css}"></i>${k.nombre}</button>`).join("")}</div>
      <label class="lab" for="ng-nota">Nota</label><textarea id="ng-nota" data-ngnota="${esc(m.id)}" rows="2" placeholder="Escribe aquí lo que quieras recordar…">${esc(m.nota||"")}</textarea>
      ${editorExtra(m,{sug:ngIdx().etqs,rels:(m.rel||[]).map(ngMarca).filter(Boolean).map(x=>typeof relRef==="function"?relRef(x):{id:x.id,texto:x.texto,pag:pagDeMeta(ngLibro(x.libro),x.cap,x.ini)})})}
      <div class="fila"><button class="btn" data-ngir="${esc(m.id)}">Abrir en el libro</button><button class="btn" data-ngcop="${esc(m.id)}"><span data-i="copiar"></span>Copiar</button><button class="btn" data-ngcom="${esc(m.id)}"><span data-i="compartir"></span>Compartir</button><button class="btn peligro" data-ngdel="${esc(m.id)}">Borrar</button></div></div>`:""}
  </li>`;
}
function ngPinta(cont){
  cont=cont||$("#estante");
  const foco=document.activeElement&&document.activeElement.id==="ng-q"?document.activeElement.selectionStart:null;
  const pest=typeof pestNotasHTML==="function"?pestNotasHTML():"";
  if(!NGD.length){cont.innerHTML=pest+`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="notas"></span></div><h2>Aún no hay notas</h2><p>Cuando subrayes algo en un libro, aparecerá aquí junto con las notas que escribas. Podrás buscar en todos tus libros a la vez.</p></div>${typeof PAPEL!=="undefined"&&PAPEL.n?`<button class="btn block ng-pp" data-ngpapel><span data-i="papelera"></span>Papelera · ${PAPEL.n.toLocaleString("es-ES")} borrado${PAPEL.n===1?"":"s"}</button>`:""}`;iconos(cont);return}
  const l=ngVisibles(),todas=NGD;
  const X=ngIdx(),usados=COLORES.filter(k=>X.porCol.get(k.id)),nNota=X.nNota,nFij=X.nFij,etqs=X.etqs;
  const libros=LIBROS.filter(b=>X.porLib.has(b.id)).sort((a,b)=>a.titulo.localeCompare(b.titulo,"es"));
  if(NG.libro&&!libros.some(b=>b.id===NG.libro))NG.libro="";
  const vis=l.slice(0,NG.max);let grupos="",prev=null,hayFij=false;
  vis.forEach(m=>{
    if(m.fija&&!hayFij){hayFij=true;grupos+=`<li class="nt-g"><h2 class="nt-h">${icono("chincheta")}Fijadas</h2></li>`}
    if(!m.fija&&NG.orden==="libro"&&m.libro!==prev){const b=ngLibro(m.libro);prev=m.libro;grupos+=`<li class="nt-g"><h2 class="nt-h">${esc(b.titulo)}${b.autor?" · "+esc(b.autor):""} <span class="n-g">(${X.porLib.get(m.libro)||0})</span></h2></li>`}
    else if(!m.fija&&NG.orden==="fecha"&&hayFij&&prev!=="r"){prev="r";grupos+=`<li class="nt-g"><h2 class="nt-h">Las demás, de la más reciente a la más antigua</h2></li>`}
    grupos+=ngItem(m);
  });
  const nada=!NG.color&&!NG.conNota&&!NG.fijadas&&!NG.etiq,accAbierto=NG.acc||!!NG.libro;   // 2.27: libro y orden detrás de «···»
  cont.innerHTML=pest+`<div class="nt-cab ng-cab">
      <div class="ng-fila"><input type="search" id="ng-q" value="${esc(NG.q)}" placeholder="Buscar en tus notas" aria-label="Buscar en las notas y subrayados de todos tus libros" autocomplete="off"><button class="btn icono redondo" data-ngacc aria-expanded="${!!accAbierto}" aria-label="Libro y orden"><span aria-hidden="true">···</span></button></div>
      <div class="chips nt-f" role="group" aria-label="Mostrar">
        <button data-ngc="" aria-pressed="${nada}">Todos <small>${todas.length}</small></button>
        ${usados.map(k=>`<button data-ngc="${k.id}" aria-pressed="${NG.color===k.id}">${chipCol(k)}${esc(k.nombre)} <small>${X.porCol.get(k.id)||0}</small></button>`).join("")}
        ${nNota?`<button data-ngn aria-pressed="${NG.conNota}">${icono("lapiz")}Con nota <small>${nNota}</small></button>`:""}
        ${nFij?`<button data-ngf aria-pressed="${NG.fijadas}">${icono("chincheta")}Fijadas <small>${nFij}</small></button>`:""}
        ${etqs.map(t=>`<button data-ngt="${esc(t)}" aria-pressed="${NG.etiq===t}">#${esc(t)} <small>${X.porEtq.get(plano(t))||0}</small></button>`).join("")}
      </div>
      <div class="nt-acc"${accAbierto?"":" hidden"}>
        <label class="sr" for="ng-libro">Libro</label><select id="ng-libro"><option value="">Todos los libros</option>${libros.map(b=>`<option value="${esc(b.id)}"${NG.libro===b.id?" selected":""}>${esc(corto(b.titulo,50))}</option>`).join("")}</select>
        <div class="seg mini" role="group" aria-label="Ordenar"><button data-ngo="libro" aria-pressed="${NG.orden==="libro"}">Por libro</button><button data-ngo="fecha" aria-pressed="${NG.orden==="fecha"}">Por fecha</button></div>
      </div>
    </div>
    <p class="hint nt-cuenta" role="status">${l.length===todas.length?`${todas.length} subrayado${todas.length===1?"":"s"} en ${libros.length} libro${libros.length===1?"":"s"}${nNota?` · ${nNota} con nota`:""}`:`${l.length} de ${todas.length} resaltados`}</p>
    ${l.length?`<ul class="lista-m nt-l">${grupos}</ul>${l.length>vis.length?`<button class="btn block" data-ngmas style="margin-top:.6rem">Mostrar más (${l.length-vis.length} sin ver)</button>`:""}`:`<p class="hint">No hay ningún subrayado${NG.q?` con «${esc(NG.q)}»`:""} con este filtro.</p>`}
    ${typeof PAPEL!=="undefined"&&PAPEL.n?`<button class="btn block ng-pp" data-ngpapel><span data-i="papelera"></span>Papelera · ${PAPEL.n.toLocaleString("es-ES")} borrado${PAPEL.n===1?"":"s"} en ${PAPEL.DIAS} días</button>`:""}`;
  iconos(cont);
  if(foco!=null){const q=cont.querySelector("#ng-q");q.focus({preventScroll:true});try{q.setSelectionRange(foco,foco)}catch(_){}}
}
/* cambia una o varias notas; devuelve cómo eran, para Deshacer */
async function ngCambia(ids,fn){
  const olds=[],puts=[],dels=[];
  for(const id of ids){const m=ngMarca(id);if(!m)continue;olds.push({...m});const n=fn({...m});if(n)puts.push(n);else dels.push(id)}
  await DB.cambiarMarcas(puts,dels);
  const dS=new Set(dels),pM=new Map(puts.map(p=>[p.id,p]));NGD=NGD.filter(x=>!dS.has(x.id)).map(x=>pM.get(x.id)||x);
  dels.forEach(id=>{const o=olds.find(x=>x.id===id);if(o)NMARC.set(o.libro,Math.max(0,(NMARC.get(o.libro)||1)-1))});
  return olds;
}
const ngDeshacer=olds=>({label:"Deshacer",fn:async()=>{await DB.cambiarMarcas(olds,[]);await renderBiblio()}});
const ctxGlobal={marca:ngMarca,cambia:ngCambia,deshacer:ngDeshacer,repinta:()=>ngPinta(),meta:m=>ngLibro(m.libro),ir:async m=>ngIr(m)};
function ngIr(m){SALTO={libro:m.libro,cap:m.cap,ini:m.ini,fin:m.fin};location.hash="#leer/"+m.libro}
(()=>{
  const est=$("#estante"),activo=()=>FILTRO.vista==="notas";
  est.addEventListener("click",async e=>{
    if(!activo())return;const t=e.target;
    const c=t.closest("[data-ngc]");if(c){NG.color=c.dataset.ngc;NG.etiq="";NG.conNota=false;NG.fijadas=false;ngPinta();return}
    if(t.closest("[data-ngn]")){NG.conNota=!NG.conNota;NG.color="";NG.etiq="";NG.fijadas=false;ngPinta();return}
    if(t.closest("[data-ngf]")){NG.fijadas=!NG.fijadas;NG.color="";NG.etiq="";NG.conNota=false;ngPinta();return}
    const et=t.closest("[data-ngt]");if(et){NG.etiq=NG.etiq===et.dataset.ngt?"":et.dataset.ngt;NG.color="";NG.conNota=false;NG.fijadas=false;ngPinta();return}
    const o=t.closest("[data-ngo]");if(o){NG.orden=o.dataset.ngo;store.set("bib.ng-orden",NG.orden);ngPinta();return}
    if(t.closest("[data-ngmas]")){NG.max+=150;ngPinta();return}
    if(t.closest("[data-ngpapel]")){if(typeof abrirPapelera==="function")abrirPapelera();return}
    if(t.closest("[data-ngacc]")){NG.acc=!(NG.acc||NG.libro);if(!NG.acc)NG.libro="";store.set("bib.ng-mas",NG.acc?1:0);ngPinta();return}
    const mm=t.closest("[data-ngm]");if(mm){NG.abierto=NG.abierto===mm.dataset.ngm?null:mm.dataset.ngm;ngPinta();const ta=est.querySelector("#ng-nota");if(ta){autosize(ta);ta.closest(".nt").scrollIntoView({block:"nearest"})}return}
    if(await clicExtra(e,ctxGlobal))return;
    const ir=t.closest("[data-ngir]");if(ir){const m=ngMarca(ir.dataset.ngir);if(m)ngIr(m);return}
    const col=t.closest("[data-ngcol]");if(col&&NG.abierto){await ngCambia([NG.abierto],m=>({...m,color:col.dataset.ngcol}));ngPinta();return}
    const cp=t.closest("[data-ngcop]");if(cp){const m=ngMarca(cp.dataset.ngcop);if(m)toast(await copiarTexto(citaMeta(m,ngLibro(m.libro)))?"Cita copiada":"No se ha podido copiar");return}
    const cm=t.closest("[data-ngcom]");if(cm){const m=ngMarca(cm.dataset.ngcom);if(m)compartirTexto(citaMeta(m,ngLibro(m.libro)));return}
    const dl=t.closest("[data-ngdel]");if(dl){const p=await ngCambia([dl.dataset.ngdel],()=>null);NG.abierto=null;ngPinta();toast("Subrayado borrado",ngDeshacer(p));return}
  });
  let tq=null;
  est.addEventListener("input",e=>{
    if(!activo())return;const t=e.target;
    if(t.id==="ng-q"){NG.q=t.value;clearTimeout(tq);tq=setTimeout(()=>ngPinta(),200);return}
    if(t.dataset&&t.dataset.ngnota){autosize(t);const id=t.dataset.ngnota,v=t.value;clearTimeout(t._g);t._g=setTimeout(()=>ngCambia([id],m=>({...m,nota:v.trim()})),450)}
  });
  est.addEventListener("change",async e=>{
    if(!activo())return;
    if(e.target.id==="ng-libro"){NG.libro=e.target.value;ngPinta();return}
    await cambioExtra(e,ctxGlobal);
  });
  est.addEventListener("keydown",e=>{if(activo())teclaExtra(e,ctxGlobal)});
})();
