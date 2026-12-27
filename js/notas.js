/* Biblioteca · notas de todos los libros, y lo que comparten las notas de un libro y las de toda la biblioteca:
   etiquetas, esenciales (antes «fijadas»; el campo sigue siendo «fija»), enlaces entre notas y la tarjeta de cita.
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Un subrayado es un registro de «marcas» con: id, libro, cap, ini, fin, texto, color, nota, fecha y, desde la 2.1,
   etiq (lista de etiquetas), fija (true si está fijada arriba), rel (ids de notas enlazadas) y ord (orden manual). */
"use strict";

/* ---------- etiquetas, fijadas y enlaces ---------- */
const etqNorm=t=>String(t||"").replace(/^#+/,"").replace(/\s+/g," ").trim().slice(0,24);
const tieneEtq=(m,t)=>(m.etiq||[]).some(x=>plano(x)===plano(t));
const etqUnicas=l=>{const v=new Map();l.forEach(t=>{const k=plano(t);if(!v.has(k))v.set(k,t)});return [...v.values()].sort((a,b)=>a.localeCompare(b,"es"))};
const etqDe=ms=>etqUnicas(ms.flatMap(m=>m.etiq||[]));
const etqChips=m=>{const l=m.etiq||[];return (m.fija||l.length)?`<span class="nt-et">${m.fija?`<span class="et fija">${icono("esencial")}Esencial</span>`:""}${l.map(t=>`<span class="et">#${esc(t)}</span>`).join("")}</span>`:""};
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
    <div class="fila"><button class="btn" data-ntpin="${id}" aria-pressed="${!!m.fija}">${icono("esencial")}${m.fija?"Quitar de esenciales":"Esencial"}</button>${o.mover?`<button class="btn" data-ntmov="-1" data-id="${id}">↑ Subir</button><button class="btn" data-ntmov="1" data-id="${id}">↓ Bajar</button>`:""}${o.sinAcc?"":`<button class="btn" data-nttar="${id}">${icono("imagen")}Tarjeta</button><button class="btn" data-ntcuad="${id}">${icono("cuaderno")}A un cuaderno</button>`}</div>
    <div class="lab" id="et-${id}">Etiquetas</div>
    <div class="et-l" role="group" aria-labelledby="et-${id}">${(m.etiq||[]).length?m.etiq.map(t=>`<span class="et">#${esc(t)}<button class="et-x" data-ntetx="${esc(t)}" aria-label="Quitar la etiqueta ${esc(t)}">✕</button></span>`).join(""):`<span class="hint">Sin etiquetas</span>`}</div>
    <div class="busca-f"><input type="text" class="et-in" maxlength="24" placeholder="Nueva etiqueta" aria-label="Nueva etiqueta" autocomplete="off" enterkeyhint="done"><button class="btn" data-ntetadd="${id}">Añadir</button></div>
    ${sug.length?`<div class="et-l" role="group" aria-label="Etiquetas que ya usas">${sug.map(t=>`<button class="et sug" data-ntetsug="${esc(t)}">+ #${esc(t)}</button>`).join("")}</div>`:""}
    ${rel}</div>`;
}
/* 3.24.1: borrar muchos subrayados de golpe pregunta antes (en Notas y en el panel del libro). Devuelve si se sigue. */
const BORRAR_PREGUNTA=20;
function confirmaBorrar(n){
  if(n<BORRAR_PREGUNTA)return Promise.resolve(true);
  return new Promise(ok=>{let si=false;
    const h=abrirHoja(`¿Borrar ${n.toLocaleString("es-ES")} subrayados?`,`<p>Se borrarán con sus notas y etiquetas. Quedan ${typeof PAPEL!=="undefined"&&PAPEL.DIAS?PAPEL.DIAS:30} días en la Papelera, por si quieres recuperarlos.</p>`,
      `<button class="btn block peligro" data-si>Borrar ${n.toLocaleString("es-ES")} subrayados</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`,()=>ok(si));
    h.addEventListener("click",e=>{if(e.target.closest("[data-si]")){si=true;cerrarHoja(true)}})});
}
const nombreCita=(t,ext)=>("Cita - "+String(t||"libro")).replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").trim().slice(0,60)+"."+ext;
/* ctx: {marca(id), cambia(ids,fn)→partes, deshacer(partes)→acción del aviso, repinta(), ir(marca), meta(marca)→libro} */
async function clicExtra(e,ctx){
  const t=e.target,ed=t.closest(".nt-ed");if(!ed)return false;
  const id=(ed.closest("[data-id]")||{dataset:{}}).dataset.id;
  const pin=t.closest("[data-ntpin]");if(pin){const m=ctx.marca(id);if(!m)return true;const f=!m.fija;await ctx.cambia([id],x=>({...x,fija:f}));ctx.repinta();toast(f?"Marcado como esencial":"Quitado de esenciales");return true}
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

/* ---------- buscar por palabras (3.17) ----------
   Las palabras se buscan en cualquier orden; "entre comillas" busca la frase tal cual; -palabra (o -"frase") deja fuera
   lo que la tenga. Sin tildes ni mayúsculas, como siempre. */
function bqPartes(q){
  const si=[],no=[],s=String(q||"").replace(/[“”«»„]/g,'"'),re=/(-?)"([^"]*)"?|(\S+)/g;let r;
  while((r=re.exec(s))){let neg,w;
    if(r[2]!=null){neg=r[1]==="-";w=r[2]}else{w=r[3];neg=w.length>1&&w[0]==="-";if(neg)w=w.slice(1)}
    w=plano(w).replace(/\s+/g," ").trim();if(!w||w==="-")continue;(neg?no:si).push(w)}
  return {si,no,vacia:!si.length&&!no.length};
}
const bqCumple=(p,t)=>p.si.every(w=>t.includes(w))&&!p.no.some(w=>t.includes(w));

/* ---------- Notas de todos los libros ----------
   3.17: filtros que se combinan (tipos, con nota, esenciales, etiquetas, libro, autor, colección, año, sin etiqueta,
   sin repasar, libros terminados), vistas guardadas, grupos plegables (libro, autor, colección, etiqueta, mes o ninguno),
   elegir varios y buscar por palabras. */
const NG={acc:!!store.get("bib.ng-mas",0),q:"",tipos:[],etiqs:[],conNota:false,fijadas:false,sinEtq:false,sinRep:false,term:false,libro:"",autor:"",col:"",anio:0,
  orden:store.get("bib.ng-orden","libro"),abierto:null,max:150,sel:null,pleg:new Set()};
if(!["libro","autor","col","etiq","mes","fecha"].includes(NG.orden))NG.orden="libro";
const NG_CAMPOS=["q","tipos","etiqs","conNota","fijadas","sinEtq","sinRep","term","libro","autor","col","anio"];
function ngFiltro(){const f={};NG_CAMPOS.forEach(k=>{const v=NG[k];if(Array.isArray(v)?v.length:(typeof v==="string"?v.trim():v))f[k]=Array.isArray(v)?[...v]:v});return f}
function ngPonFiltro(f){f=f||{};NG_CAMPOS.forEach(k=>{const d=Array.isArray(NG[k])?[]:typeof NG[k]==="boolean"?false:typeof NG[k]==="number"?0:"",v=f[k];NG[k]=v==null?d:Array.isArray(d)?[...v]:v});NG.max=150;NG.abierto=null}
const ngIgual=(a,b)=>JSON.stringify(Object.keys(a).sort().map(k=>[k,a[k]]))===JSON.stringify(Object.keys(b).sort().map(k=>[k,b[k]]));
let NGD=[],ngTok=0;
const fechaCorta=ts=>{const d=new Date(ts||Date.now());return d.toLocaleDateString("es-ES",d.getFullYear()===new Date().getFullYear()?{day:"numeric",month:"short"}:{day:"numeric",month:"short",year:"numeric"})};
/* 2.38: con cientos de libros y miles de subrayados, buscar el libro o la nota recorriendo la lista entera en cada
   comparación de la ordenación tardaba segundos. Ahora hay un índice que se rehace solo cuando cambian LIBROS o NGD. */
let NGL=null,NGLk=null,NGX=null;
const ngLibro=id=>{if(NGLk!==LIBROS||NGL.n!==LIBROS.length){NGLk=LIBROS;NGL={n:LIBROS.length,m:new Map(LIBROS.map(b=>[b.id,b]))}}return NGL.m.get(id)||null};
function ngIdx(){
  if(NGX&&NGX.d===NGD&&NGX.n===NGD.length)return NGX;
  const byId=new Map(),porLib=new Map(),porCol=new Map(),porEtq=new Map();let nNota=0,nFij=0,nSinEtq=0;
  for(const m of NGD){byId.set(m.id,m);porLib.set(m.libro,(porLib.get(m.libro)||0)+1);porCol.set(m.color,(porCol.get(m.color)||0)+1);
    if((m.nota||"").trim())nNota++;if(m.fija)nFij++;if(!(m.etiq||[]).length)nSinEtq++;for(const t of new Set((m.etiq||[]).map(plano)))porEtq.set(t,(porEtq.get(t)||0)+1)}
  return NGX={d:NGD,n:NGD.length,byId,porLib,porCol,porEtq,nNota,nFij,nSinEtq,etqs:etqDe(NGD)};
}
const ngMarca=id=>ngIdx().byId.get(id)||null;
/* texto plano de cada nota para buscar (con el título y el autor del libro), guardado mientras no cambie la nota */
const NGP=new WeakMap();
function ngPlano(m){const b=ngLibro(m.libro),k=m.texto+"\u0001"+(m.nota||"")+"\u0001"+(m.etiq||[]).join(" ")+"\u0001"+(b?b.titulo+"\u0001"+(b.autor||""):"");
  const c=NGP.get(m);if(c&&c.k===k)return c.p;const p=plano(k.replace(/\u0001/g," ")).replace(/\s+/g," ");NGP.set(m,{k,p});return p}
/* autores de un libro con su clave (sin tildes ni mayúsculas) */
const ngAutores=b=>b?autoresDe(b).map(a=>({k:claveNombre(a),n:a})):[];
/* los subrayados que cumplen un filtro (el de Notas, el de una vista guardada o el de un cuaderno que se rellena solo) */
function filtraMarcas(ms,f){
  f=f||{};const p=bqPartes(f.q),tip=f.tipos&&f.tipos.length?new Set(f.tipos):null,et=(f.etiqs||[]).map(plano),lc=new Map();
  const libOk=id=>{const b=ngLibro(id);if(!b)return false;if(f.autor&&!ngAutores(b).some(a=>a.k===f.autor))return false;if(f.col&&!enCol(b,f.col))return false;if(f.term&&!b.terminado)return false;return true};
  const rep=f.sinRep&&typeof repVeces==="function";
  return ms.filter(m=>{
    if(tip&&!tip.has(m.color))return false;
    if(f.libro&&m.libro!==f.libro)return false;
    if(f.conNota&&!(m.nota||"").trim())return false;
    if(f.fijadas&&!m.fija)return false;
    if(f.sinEtq&&(m.etiq||[]).length)return false;
    if(et.length&&!(m.etiq||[]).some(x=>et.includes(plano(x))))return false;
    if(f.anio&&!(m.fecha&&new Date(m.fecha).getFullYear()===+f.anio))return false;
    if(rep&&repVeces(m.id))return false;
    if(f.autor||f.col||f.term){let v=lc.get(m.libro);if(v==null){v=libOk(m.libro);lc.set(m.libro,v)}if(!v)return false}
    if(!p.vacia&&!bqCumple(p,ngPlano(m)))return false;
    return true});
}
/* cómo se dice un filtro con palabras («Idea · con nota · #derecho»), para las vistas y los cuadernos */
function filtroTexto(f){
  f=f||{};const l=[];
  (f.tipos||[]).forEach(k=>l.push(colorInfo(k).nombre));
  if(f.fijadas)l.push("esenciales");if(f.conNota)l.push("con nota");if(f.sinEtq)l.push("sin etiqueta");if(f.sinRep)l.push("sin repasar");
  (f.etiqs||[]).forEach(t=>l.push("#"+t));
  if(f.libro){const b=ngLibro(f.libro);l.push(b?"«"+corto(b.titulo,40)+"»":"un libro")}
  if(f.autor){const n=(LIBROS.map(ngAutores).flat().find(a=>a.k===f.autor)||{n:f.autor}).n;l.push(n)}
  if(f.col)l.push("colección "+f.col.split("/").pop());if(f.anio)l.push("de "+f.anio);if(f.term)l.push("libros terminados");
  if(f.q&&f.q.trim())l.push("«"+f.q.trim()+"»");
  return l.length?l.join(" · "):"todos tus subrayados";
}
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
/* grupo de cada subrayado según «Agrupar por»: [clave para ordenar, título] */
const MES_FMT=new Intl.DateTimeFormat("es-ES",{month:"long",year:"numeric"});
function ngGrupo(m){
  const b=ngLibro(m.libro)||{titulo:"",autor:""};
  switch(NG.orden){
    case "autor":{const a=ngAutores(b)[0];return a?["a"+a.k,a.n]:["z","Sin autor"]}
    case "col":{const c=(b.colecciones||[]).slice().sort((x,y)=>x.localeCompare(y,"es"))[0];return c?["a"+plano(c),c.split("/").join(" › ")]:["z","Sin colección"]}
    case "etiq":{const t=etqUnicas(m.etiq||[])[0];return t?["a"+plano(t),"#"+t]:["z","Sin etiqueta"]}
    case "mes":{if(!m.fecha)return ["0","Sin fecha"];const d=new Date(m.fecha),k=d.getFullYear()*100+d.getMonth();return [String(999999-k).padStart(6,"0"),MES_FMT.format(d)]}
    case "fecha":return ["",""];
    default:return [m.libro,b.titulo+(b.autor?" · "+b.autor:"")];
  }
}
function ngVisibles(){
  const l=filtraMarcas(NGD,ngFiltro());
  const tits=new Map();const tit=m=>{let t=tits.get(m.libro);if(t==null){t=(ngLibro(m.libro)||{titulo:""}).titulo;tits.set(m.libro,t)}return t};
  const col=new Intl.Collator("es"),pos=(a,b)=>a.cap-b.cap||a.ini-b.ini,porTit=(a,b)=>(a.libro===b.libro?0:col.compare(tit(a),tit(b)))||(a.libro<b.libro?-1:a.libro>b.libro?1:0);
  if(NG.orden==="fecha"||NG.orden==="mes")return l.sort((a,b)=>(b.fecha||0)-(a.fecha||0));
  if(NG.orden==="libro")return l.sort((a,b)=>porTit(a,b)||pos(a,b));
  const g=new Map(l.map(m=>[m.id,ngGrupo(m)]));
  return l.sort((a,b)=>{const x=g.get(a.id),y=g.get(b.id);return col.compare(x[0],y[0])||porTit(a,b)||pos(a,b)});
}
function ngItem(m){
  const lb=ngLibro(m.libro),c=colorInfo(m.color),sel=NG.sel,on=sel&&sel.has(m.id),ab=!sel&&NG.abierto===m.id,pag=pagDeMeta(lb,m.cap,m.ini),tn=(m.nota||"").trim(),conTit=NG.orden!=="libro";
  const rv=typeof repVeces==="function"?repVeces(m.id):0;
  return `<li class="nt ng${ab?" ab":""}${on?" sel":""}" data-id="${esc(m.id)}">
    ${sel?`<label class="nt-ck"><input type="checkbox" data-ngk="${esc(m.id)}" ${on?"checked":""}><span class="sr">Elegir «${esc(corto(m.texto,40))}»</span></label>`:""}
    <button class="fila-m nt-b" data-ngir="${esc(m.id)}"><span class="nt-t"><span class="nt-tx"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto,320))}</span></span>${tn?`<span class="nt-n"><span class="sr">Nota: </span>${esc(tn)}</span>`:""}${etqChips(m)}${typeof wkMarcaHTML==="function"?wkMarcaHTML(m.id):""}${typeof consMarcaHTML==="function"?consMarcaHTML(m):""}<small>${conTit?esc(lb.titulo)+" · ":""}Pág. ${pag} · ${esc(fechaCorta(m.fecha))} · ${c.sim?c.sim+" ":""}${esc(c.nombre)}${rv?` · ${icono("repaso")}<span class="sr">repasado </span>${rv}`:""}</small></span></button>
    ${sel?"":`<button class="btn icono nt-m" data-ngm="${esc(m.id)}" aria-expanded="${ab}" aria-label="Editar color, nota y etiquetas de «${esc(corto(m.texto,40))}»">···</button>`}
    ${ab?`<div class="nt-ed">
      <div class="colores mini" role="radiogroup" aria-label="Color del subrayado">${COLORES.map(k=>`<button class="col" role="radio" aria-checked="${k.id===m.color}" data-ngcol="${k.id}"><i class="${k.id==="linea"?"linea":""}" style="${k.id==="linea"?"":"background:"+k.css}"></i>${k.nombre}</button>`).join("")}</div>
      <label class="lab" for="ng-nota">Nota</label><textarea id="ng-nota" data-ngnota="${esc(m.id)}" rows="2" placeholder="Escribe aquí lo que quieras recordar…">${esc(m.nota||"")}</textarea>
      ${editorExtra(m,{sug:ngIdx().etqs,rels:(m.rel||[]).map(ngMarca).filter(Boolean).map(x=>typeof relRef==="function"?relRef(x):{id:x.id,texto:x.texto,pag:pagDeMeta(ngLibro(x.libro),x.cap,x.ini)})})}
      <div class="ng-par" id="ngp-${esc(m.id)}" hidden></div>
      <div class="fila"><button class="btn" data-ngir="${esc(m.id)}">Abrir en el libro</button><button class="btn" data-ngpar="${esc(m.id)}" aria-expanded="false">${icono("parrafo")}En su párrafo</button><button class="btn" data-ngcop="${esc(m.id)}"><span data-i="copiar"></span>Copiar</button><button class="btn" data-ngcom="${esc(m.id)}"><span data-i="compartir"></span>Compartir</button><button class="btn peligro" data-ngdel="${esc(m.id)}">Borrar</button></div></div>`:""}
  </li>`;
}
/* vistas guardadas de Notas (3.17): {id, n (nombre), f (filtro), o (agrupar), t (cuándo), borr} en «bib.ng-vistas»; viajan en la copia
   y en la sincronización (gana el cambio más reciente de cada una) */
const ngVistasTodas=()=>{const v=store.get("bib.ng-vistas",[]);return Array.isArray(v)?v.filter(x=>x&&x.id):[]};
const ngVistas=()=>ngVistasTodas().filter(x=>!x.borr);
function ngVistasGuarda(l){store.set("bib.ng-vistas",l);if(typeof avisaCambio==="function")avisaCambio()}
function ngVistasFusiona(l){
  if(!Array.isArray(l))return 0;const loc=new Map(ngVistasTodas().map(x=>[x.id,x]));let n=0;
  for(const x of l){if(!x||typeof x.id!=="string")continue;const y=loc.get(x.id);if(!y||(+x.t||0)>(+y.t||0)){loc.set(x.id,{id:x.id,n:String(x.n||"").slice(0,80),f:x.f&&typeof x.f==="object"?x.f:{},o:x.o||"",t:+x.t||0,...(x.borr?{borr:1}:{})});n++}}
  if(n)store.set("bib.ng-vistas",[...loc.values()]);return n;
}
function ngVistaNueva(){
  const f=ngFiltro();if(!Object.keys(f).length){toast("Elige antes algún filtro");return}
  const h=abrirHoja("Guardar esta vista",`<p class="hint">${esc(filtroTexto(f))}</p><label class="lab" for="ngv-n">Nombre</label><input type="text" id="ngv-n" maxlength="60" value="${esc(corto(filtroTexto(f),60))}" autocomplete="off" enterkeyhint="done">`,
    `<button class="btn primario block" data-ngv-ok>Guardar</button>`);
  const ok=()=>{const n=h.querySelector("#ngv-n").value.trim()||filtroTexto(f);const l=ngVistasTodas();l.push({id:"v"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),n:n.slice(0,60),f,o:NG.orden,t:Date.now()});ngVistasGuarda(l);cerrarHoja(true);ngPinta();toast("Vista «"+corto(n,40)+"» guardada")};
  h.addEventListener("click",e=>{if(e.target.closest("[data-ngv-ok]"))ok()});
  h.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="ngv-n"){e.preventDefault();ok()}});
  setTimeout(()=>{const i=h.querySelector("#ngv-n");if(i){i.focus();i.select()}},60);
}
function ngVistaBorra(id){const l=ngVistasTodas(),x=l.find(v=>v.id===id);if(!x)return;x.borr=1;x.t=Date.now();ngVistasGuarda(l);ngPinta();
  toast("Vista «"+corto(x.n,40)+"» quitada",{label:"Deshacer",fn:()=>{const l2=ngVistasTodas(),y=l2.find(v=>v.id===id);if(y){delete y.borr;y.t=Date.now();ngVistasGuarda(l2);ngPinta()}}})}
/* listas para los filtros de «···»: autores, colecciones y años de los subrayados que hay */
function ngOpciones(){
  const X=ngIdx(),aut=new Map(),cols=new Map(),anios=new Map();
  for(const [id,n] of X.porLib){const b=ngLibro(id);if(!b)continue;
    ngAutores(b).forEach(a=>{const v=aut.get(a.k)||{v:a.k,t:a.n,n:0};v.n+=n;aut.set(a.k,v)});
    (b.colecciones||[]).forEach(c=>{const v=cols.get(c)||{v:c,t:c.split("/").join(" › "),n:0};v.n+=n;cols.set(c,v)})}
  for(const m of NGD)if(m.fecha){const y=new Date(m.fecha).getFullYear();anios.set(y,(anios.get(y)||0)+1)}
  const al=(a,b)=>a.t.localeCompare(b.t,"es");
  return {aut:[...aut.values()].sort(al),cols:[...cols.values()].sort(al),anios:[...anios.entries()].sort((a,b)=>b[0]-a[0])};
}
function ngPinta(cont){
  cont=cont||$("#estante");
  const foco=document.activeElement&&document.activeElement.id==="ng-q"?document.activeElement.selectionStart:null;
  const pest=typeof pestNotasHTML==="function"?pestNotasHTML():"";
  if(!NGD.length){cont.innerHTML=pest+`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="notas"></span></div><h2>Aún no hay notas</h2><p>Cuando subrayes algo en un libro, aparecerá aquí junto con las notas que escribas. Podrás buscar en todos tus libros a la vez.</p></div>${typeof PAPEL!=="undefined"&&PAPEL.n?`<button class="btn block ng-pp" data-ngpapel><span data-i="papelera"></span>Papelera · ${PAPEL.n.toLocaleString("es-ES")} borrado${PAPEL.n===1?"":"s"}</button>`:""}`;iconos(cont);return}
  const l=ngVisibles(),todas=NGD,f=ngFiltro(),hay=Object.keys(f).length;
  const X=ngIdx(),usados=COLORES.filter(k=>X.porCol.get(k.id)),nNota=X.nNota,nFij=X.nFij,etqs=X.etqs;
  const libros=LIBROS.filter(b=>X.porLib.has(b.id));
  if(NG.libro&&!libros.some(b=>b.id===NG.libro))NG.libro="";
  const sel=NG.sel,vis=l.slice(0,NG.max);
  // grupos plegables con su número (de todos los que cumplen el filtro, no solo de los que se ven)
  const cuenta=new Map(),gk=new Map();if(NG.orden!=="fecha")for(const m of l){const g=ngGrupo(m),k=NG.orden+":"+g[0];gk.set(m.id,[k,g[1]]);cuenta.set(k,(cuenta.get(k)||0)+1)}
  let grupos="",prev=null;
  vis.forEach(m=>{
    if(NG.orden!=="fecha"){const [k,t]=gk.get(m.id);
      if(k!==prev){prev=k;const pl=NG.pleg.has(k),lib=NG.orden==="libro"?m.libro:"";
        grupos+=`<li class="nt-g"><h2 class="nt-h"><button class="nt-pl" data-ngpl="${esc(k)}" aria-expanded="${!pl}"><span class="pl-f" aria-hidden="true">${pl?"▸":"▾"}</span><span class="nt-pl-t">${esc(t)}</span> <span class="n-g">(${cuenta.get(k)})</span></button>${lib&&!sel?`<button class="btn mini nt-leer" data-nglee="${esc(lib)}" aria-label="Leer solo lo subrayado de «${esc(corto(t,50))}»">${icono("leer")}Leer</button>`:""}</h2></li>`}
      if(NG.pleg.has(k))return}
    grupos+=ngItem(m);
  });
  const op=ngOpciones(),accAbierto=NG.acc||!!(NG.libro||NG.autor||NG.col||NG.anio||NG.sinEtq||NG.sinRep||NG.term);
  const vs=ngVistas(),chip=(attr,on,txt)=>`<button ${attr} aria-pressed="${!!on}">${txt}</button>`;
  const nombreDe=(lista,v,def)=>{const x=lista.find(y=>y.v===v);return x?x.t:def};
  const libSel=NG.libro?ngLibro(NG.libro):null;
  cont.innerHTML=pest+`<div class="nt-cab ng-cab">
      <div class="ng-fila"><input type="search" id="ng-q" value="${esc(NG.q)}" placeholder="Buscar en tus notas" aria-label="Buscar en las notas y subrayados de todos tus libros" aria-describedby="ng-qa" autocomplete="off"><button class="btn icono redondo" data-ngacc aria-expanded="${!!accAbierto}" aria-label="Más: filtros, agrupar, vistas, temas y cifras"><span aria-hidden="true">···</span></button></div>
      <p class="sr" id="ng-qa">Las palabras se buscan en cualquier orden. Entre comillas, la frase exacta. Con un guion delante, sin esa palabra.</p>
      ${vs.length?`<div class="chips ng-vis" role="group" aria-label="Tus vistas">${vs.map(v=>`<button data-ngvis="${esc(v.id)}" aria-pressed="${ngIgual(v.f||{},f)}">${icono("vista")}${esc(v.n)}</button>`).join("")}</div>`:""}
      <div class="chips nt-f" role="group" aria-label="Mostrar">
        <button data-ngc="" aria-pressed="${!hay}">Todos <small>${todas.length}</small></button>
        ${usados.map(k=>`<button data-ngc="${k.id}" aria-pressed="${NG.tipos.includes(k.id)}">${chipCol(k)}${esc(k.nombre)} <small>${X.porCol.get(k.id)||0}</small></button>`).join("")}
        ${nNota?chip("data-ngn",NG.conNota,`${icono("lapiz")}Con nota <small>${nNota}</small>`):""}
        ${nFij?chip("data-ngf",NG.fijadas,`${icono("esencial")}Esenciales <small>${nFij}</small>`):""}
        ${etqs.map(t=>`<button data-ngt="${esc(t)}" aria-pressed="${NG.etiqs.some(x=>plano(x)===plano(t))}">#${esc(t)} <small>${X.porEtq.get(plano(t))||0}</small></button>`).join("")}
      </div>
      <div class="nt-acc ng-acc"${accAbierto?"":" hidden"}>
        <div class="ng-sel" role="group" aria-label="Filtrar por libro, autor, colección o año">
          <button class="btn ng-el${NG.libro?" on":""}" data-ngelige="libro"><span class="ng-el-k">Libro</span><span class="ng-el-v">${esc(libSel?corto(libSel.titulo,40):"Todos")}</span></button>
          ${op.aut.length>1||NG.autor?`<button class="btn ng-el${NG.autor?" on":""}" data-ngelige="autor"><span class="ng-el-k">Autor</span><span class="ng-el-v">${esc(corto(nombreDe(op.aut,NG.autor,"Todos"),36))}</span></button>`:""}
          ${op.cols.length||NG.col?`<button class="btn ng-el${NG.col?" on":""}" data-ngelige="col"><span class="ng-el-k">Colección</span><span class="ng-el-v">${esc(corto(nombreDe(op.cols,NG.col,"Todas"),36))}</span></button>`:""}
          ${op.anios.length>1||NG.anio?`<label class="ng-anio"><span class="ng-el-k">Año</span><select id="ng-anio"><option value="">Todos</option>${op.anios.map(([y,n])=>`<option value="${y}"${+NG.anio===y?" selected":""}>${y} (${n})</option>`).join("")}</select></label>`:""}
        </div>
        <div class="chips nt-f" role="group" aria-label="Más filtros">
          ${X.nSinEtq&&X.nSinEtq<todas.length||NG.sinEtq?chip("data-ngx=sinEtq",NG.sinEtq,`Sin etiqueta <small>${X.nSinEtq}</small>`):""}
          ${chip("data-ngx=sinRep",NG.sinRep,`${icono("repaso")}Sin repasar`)}
          ${chip("data-ngx=term",NG.term,`${icono("terminado")}Libros terminados`)}
        </div>
        <div class="lab" id="ng-ag">Agrupar por</div>
        <div class="chips ng-ag" role="group" aria-labelledby="ng-ag">${[["libro","Libro"],["autor","Autor"],["col","Colección"],["etiq","Etiqueta"],["mes","Mes"],["fecha","Sin grupos"]].map(([k,t])=>`<button data-ngo="${k}" aria-pressed="${NG.orden===k}">${t}</button>`).join("")}</div>
        <div class="fila ng-acc-b">
          <button class="btn" data-ngvnueva ${hay?"":"disabled"}>${icono("vista")}Guardar esta vista</button>
          <button class="btn" data-ngcuad ${l.length?"":"disabled"}>${icono("cuaderno")}Cuaderno con esto</button>
          <button class="btn" data-ngexp ${l.length?"":"disabled"}><span data-i="compartir"></span>Exportar lo que se ve</button>
          <button class="btn" data-ngtemas ${l.length?"":"disabled"}>${icono("xray")}Temas</button>
          ${etqs.length?`<button class="btn" data-ngetqs><span aria-hidden="true">#</span>&nbsp;Etiquetas</button>`:""}
          <button class="btn" data-ngcifras>${icono("grafica")}Cifras</button>
        </div>
        ${vs.length?`<div class="lab" id="ng-vl">Tus vistas</div><ul class="lista-m ng-vl" aria-labelledby="ng-vl">${vs.map(v=>`<li><span>${esc(v.n)}<small>${esc(filtroTexto(v.f))}</small></span><button class="btn icono" data-ngvx="${esc(v.id)}" aria-label="Quitar la vista «${esc(v.n)}»">✕</button></li>`).join("")}</ul>`:""}
      </div>
    </div>
    <div class="ng-pie"><div class="ng-res"><p class="hint nt-cuenta" role="status">${l.length===todas.length?`${todas.length} subrayado${todas.length===1?"":"s"} en ${libros.length} libro${libros.length===1?"":"s"}${nNota?` · ${nNota} con nota`:""}`:`${l.length} de ${todas.length} subrayados · ${esc(filtroTexto(f))}`}</p>
      ${hay?`<button class="btn mini" data-ngc="">Quitar filtros</button>`:""}</div>
    ${l.length&&!sel?`<div class="fila ng-acts"><button class="btn primario" data-ngrep>${icono("repaso")}Repasar${l.length<todas.length?` estos <small>${l.length}</small>`:""}</button><button class="btn" data-ngsel>Elegir</button></div>`:""}</div>
    ${l.length?`<ul class="lista-m nt-l">${grupos}</ul>${l.length>vis.length?`<button class="btn block" data-ngmas style="margin-top:.6rem">Mostrar más (${l.length-vis.length} sin ver)</button>`:""}`:`<p class="hint">No hay ningún subrayado${NG.q?` con «${esc(NG.q)}»`:""} con este filtro.</p>`}
    ${sel?`<div class="nt-barra ng-barra" role="toolbar" aria-label="Con los elegidos"><span class="nt-n-sel" role="status">${sel.size} elegido${sel.size===1?"":"s"}</span>
      <button class="btn" data-ngball>${l.length&&l.every(m=>sel.has(m.id))?"Ninguno":`Todos <small>${l.length}</small>`}</button>
      <button class="btn" data-ngbetq ${sel.size?"":"disabled"}>#&nbsp;Etiquetar</button>
      <button class="btn" data-ngbfij ${sel.size?"":"disabled"}>${icono("esencial")}Esencial</button>
      <button class="btn" data-ngbcua ${sel.size?"":"disabled"}>${icono("cuaderno")}A un cuaderno</button>
      <button class="btn" data-ngbrep ${sel.size?"":"disabled"}>${icono("repaso")}Repasar</button>
      <button class="btn" data-ngbexp ${sel.size?"":"disabled"}><span data-i="compartir"></span>Exportar</button>
      <button class="btn" data-ngbcop ${sel.size?"":"disabled"}><span data-i="copiar"></span>Copiar</button>
      <span class="nt-bcol" role="group" aria-label="Cambiar el tipo de los elegidos">${COLORES.map(k=>`<button class="btn icono" data-ngbcol="${k.id}" aria-label="Poner en «${k.nombre}»" ${sel.size?"":"disabled"}>${chipCol(k)}</button>`).join("")}</span>
      <button class="btn peligro" data-ngbdel ${sel.size?"":"disabled"}>Borrar</button>
      <button class="btn primario" data-ngsel>Hecho</button></div>`:""}
    ${typeof PAPEL!=="undefined"&&PAPEL.n?`<button class="btn block ng-pp" data-ngpapel><span data-i="papelera"></span>Papelera · ${PAPEL.n.toLocaleString("es-ES")} borrado${PAPEL.n===1?"":"s"} en ${PAPEL.DIAS} días</button>`:""}`;
  if(l.length)cont.insertAdjacentHTML("beforeend",`<aside class="ng-lado" aria-label="En su párrafo"><div class="ng-lado-c" id="ng-lado"></div></aside>`);
  iconos(cont);if(l.length)ngLado(NG.abierto&&vis.some(m=>m.id===NG.abierto)?NG.abierto:vis.some(m=>m.id===NG.lado)?NG.lado:(vis.find(m=>!gk.has(m.id)||!NG.pleg.has(gk.get(m.id)[0]))||vis[0]).id,true);
  if(foco!=null){const q=cont.querySelector("#ng-q");q.focus({preventScroll:true});try{q.setSelectionRange(foco,foco)}catch(_){}}
}
/* 3.24: en pantallas anchas, a la derecha de la lista, el párrafo del subrayado que miras (con el ratón encima, el foco o «···»).
   Tocar un subrayado sigue abriendo el libro. Si no cabe, la columna no se ve ni se calcula. */
let ngLadoT=0;
function ngLado(id,ya){
  const c=document.getElementById("ng-lado"),m=ngMarca(id);if(!c||!m||!c.offsetParent)return;
  if(c.dataset.id===id&&!ya)return;clearTimeout(ngLadoT);
  ngLadoT=setTimeout(async()=>{NG.lado=id;c.dataset.id=id;const b=ngLibro(m.libro);
    const h=typeof parrafoHTML==="function"?await parrafoHTML(m):"";if(!c.isConnected||c.dataset.id!==id)return;
    c.innerHTML=`<h2 class="ng-lado-t">${esc(b?b.titulo:"")}</h2><p class="hint">${esc([b&&b.autor,b&&"pág. "+pagDeMeta(b,m.cap,m.ini),colorInfo(m.color).nombre].filter(Boolean).join(" · "))}</p>${h}${(m.nota||"").trim()?`<p class="ng-lado-n">${icono("lapiz")}<span>${esc(m.nota)}</span></p>`:""}<button class="btn" data-ngir="${esc(id)}">Abrir en el libro</button>`},ya?0:220);
}
{const mira=e=>{if(FILTRO.vista!=="notas"||e.pointerType==="touch")return;const li=e.target.closest&&e.target.closest(".nt.ng");if(li)ngLado(li.dataset.id)};
  $("#estante").addEventListener("pointerover",mira);$("#estante").addEventListener("focusin",mira)}
/* cambia una o varias notas; devuelve cómo eran, para Deshacer */
async function ngCambia(ids,fn){
  const olds=[],puts=[],dels=[];
  for(const id of ids){const m=ngMarca(id);if(!m)continue;olds.push({...m});const n=fn({...m});if(n)puts.push(n);else dels.push(id)}
  await DB.cambiarMarcas(puts,dels);
  const dS=new Set(dels),pM=new Map(puts.map(p=>[p.id,p]));NGD=NGD.filter(x=>!dS.has(x.id)).map(x=>pM.get(x.id)||x);
  dels.forEach(id=>{const o=olds.find(x=>x.id===id);if(o)NMARC.set(o.libro,Math.max(0,(NMARC.get(o.libro)||1)-1))});
  return olds;
}
/* 3.24.1: la nota que se está escribiendo se guarda antes de cualquier otro cambio (un color, Esencial, una etiqueta…): si no,
   la lista se repintaba con la nota de antes y, al seguir escribiendo, se perdía el final. */
let ngNotaPend=null,ngNotaP=Promise.resolve();
function ngNotaYa(){const p=ngNotaPend;if(!p)return ngNotaP;ngNotaPend=null;clearTimeout(p.t);
  return ngNotaP=ngNotaP.then(()=>ngCambia([p.id],m=>({...m,nota:p.v.trim()}))).catch(()=>{})}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="visible")ngNotaYa()});addEventListener("pagehide",()=>{ngNotaYa()});
const ngDeshacer=olds=>({label:"Deshacer",fn:async()=>{await DB.cambiarMarcas(olds,[]);await renderBiblio()}});
const ctxGlobal={marca:ngMarca,cambia:ngCambia,deshacer:ngDeshacer,repinta:()=>ngPinta(),meta:m=>ngLibro(m.libro),ir:async m=>ngIr(m)};
function ngIr(m){SALTO={libro:m.libro,cap:m.cap,ini:m.ini,fin:m.fin};location.hash="#leer/"+m.libro}
const ngElegidas=()=>NG.sel?NGD.filter(m=>NG.sel.has(m.id)):[];
/* elegir un libro, un autor o una colección con buscador (3.17) */
function ngElige(que){
  const op=ngOpciones(),X=ngIdx();
  const l=que==="libro"?LIBROS.filter(b=>X.porLib.has(b.id)).map(b=>({v:b.id,t:b.titulo,s:b.autor||"",n:X.porLib.get(b.id)})).sort((a,b)=>a.t.localeCompare(b.t,"es"))
    :que==="autor"?op.aut:op.cols;
  const act=NG[que],tit={libro:"Elegir libro",autor:"Elegir autor",col:"Elegir colección"}[que],todos=que==="col"?"Todas las colecciones":que==="autor"?"Todos los autores":"Todos los libros";
  elegirDeLista({titulo:tit,lista:l,actual:act,todos,alElegir:v=>{NG[que]=v;NG.max=150;ngPinta();const b=$(`#estante [data-ngelige=${que}]`);if(b)b.focus({preventScroll:true})}});
}
/* hoja con buscador para elegir uno de muchos: o = {titulo, lista:[{v,t,s,n}], actual, todos (texto de «ninguno»), alElegir(v)} */
function elegirDeLista(o){
  const h=abrirHoja(esc(o.titulo),`<input type="search" id="edl-q" placeholder="Buscar" aria-label="Buscar en la lista" autocomplete="off"><ul class="lista-m edl-l" id="edl-l"></ul>`,null,null,{clase:"h-edl"});
  const ul=h.querySelector("#edl-l");let q="";
  const pinta=()=>{const p=bqPartes(q),l=o.lista.filter(x=>p.vacia||bqCumple(p,plano(x.t+" "+(x.s||"")))).slice(0,300);
    ul.innerHTML=(p.vacia&&o.todos?`<li><button class="fila-m edl-i" data-edl="" aria-pressed="${!o.actual}"><span class="nt-t"><b>${esc(o.todos)}</b></span>${!o.actual?`<span aria-hidden="true">✓</span>`:""}</button></li>`:"")+
      l.map(x=>`<li><button class="fila-m edl-i" data-edl="${esc(x.v)}" aria-pressed="${x.v===o.actual}"><span class="nt-t"><b>${esc(x.t)}</b>${x.s||x.n?`<small>${esc(x.s||"")}${x.s&&x.n?" · ":""}${x.n?x.n+" subrayado"+(x.n===1?"":"s"):""}</small>`:""}</span>${x.v===o.actual?`<span aria-hidden="true">✓</span>`:""}</button></li>`).join("")+
      (l.length?"":`<li class="hint">Nada con «${esc(q)}».</li>`)};
  pinta();
  h.addEventListener("input",e=>{if(e.target.id==="edl-q"){q=e.target.value;pinta()}});
  h.addEventListener("click",e=>{const b=e.target.closest("[data-edl]");if(b){cerrarHoja(true);o.alElegir(b.dataset.edl)}});
  setTimeout(()=>{const i=h.querySelector("#edl-q");if(i&&innerWidth>=760)i.focus()},60);
}
(()=>{
  const est=$("#estante"),activo=()=>FILTRO.vista==="notas";
  const alterna=(lista,v)=>{const i=lista.findIndex(x=>plano(x)===plano(v));if(i<0)lista.push(v);else lista.splice(i,1)};
  est.addEventListener("click",async e=>{
    if(!activo())return;const t=e.target;
    ngNotaYa();await ngNotaP;
    const c=t.closest("[data-ngc]");if(c){const k=c.dataset.ngc;if(!k){ngPonFiltro({});NG.q=""}else{alterna(NG.tipos,k);NG.max=150}ngPinta();return}
    if(t.closest("[data-ngn]")){NG.conNota=!NG.conNota;NG.max=150;ngPinta();return}
    if(t.closest("[data-ngf]")){NG.fijadas=!NG.fijadas;NG.max=150;ngPinta();return}
    const et=t.closest("[data-ngt]");if(et){alterna(NG.etiqs,et.dataset.ngt);NG.max=150;ngPinta();return}
    const x=t.closest("[data-ngx]");if(x){const k=x.dataset.ngx;NG[k]=!NG[k];NG.max=150;ngPinta();return}
    const vi=t.closest("[data-ngvis]");if(vi){const v=ngVistas().find(y=>y.id===vi.dataset.ngvis);if(v){if(ngIgual(v.f||{},ngFiltro()))ngPonFiltro({});else{ngPonFiltro(v.f);if(v.o)NG.orden=v.o}ngPinta()}return}
    const vx=t.closest("[data-ngvx]");if(vx){ngVistaBorra(vx.dataset.ngvx);return}
    if(t.closest("[data-ngvnueva]"))return ngVistaNueva();
    const el=t.closest("[data-ngelige]");if(el)return ngElige(el.dataset.ngelige);
    const o=t.closest("[data-ngo]");if(o){NG.orden=o.dataset.ngo;store.set("bib.ng-orden",NG.orden);NG.pleg.clear();ngPinta();return}
    const pl=t.closest("[data-ngpl]");if(pl){const k=pl.dataset.ngpl;NG.pleg.has(k)?NG.pleg.delete(k):NG.pleg.add(k);ngPinta();const b=est.querySelector(`[data-ngpl="${CSS.escape(k)}"]`);if(b)b.focus({preventScroll:true});return}
    const le=t.closest("[data-nglee]");if(le){if(typeof leerSubrayado==="function")leerSubrayado(le.dataset.nglee,filtraMarcas(NGD,{...ngFiltro(),libro:le.dataset.nglee}));return}
    if(t.closest("[data-ngmas]")){NG.max+=150;ngPinta();return}
    if(t.closest("[data-ngpapel]")){if(typeof abrirPapelera==="function")abrirPapelera();return}
    if(t.closest("[data-ngacc]")){NG.acc=!NG.acc;store.set("bib.ng-mas",NG.acc?1:0);ngPinta();return}
    if(t.closest("[data-ngrep]")){if(typeof repasar==="function")repasar(repOrdena(ngVisibles(),NG.libro&&NG.orden==="libro"),{titulo:"Repasar · "+filtroTexto(ngFiltro())});return}
    if(t.closest("[data-ngtemas]")){if(typeof abrirTemas==="function")abrirTemas(ngVisibles(),filtroTexto(ngFiltro()));return}
    if(t.closest("[data-ngetqs]")){abrirEtiquetas();return}   // 3.27
    if(t.closest("[data-ngcifras]")){if(typeof abrirCifras==="function")abrirCifras();return}
    if(t.closest("[data-ngcuad]")){if(typeof cuadernoDeFiltro==="function")cuadernoDeFiltro(ngFiltro(),ngVisibles());return}
    if(t.closest("[data-ngexp]")){if(typeof exportarMarcas==="function")exportarMarcas(ngVisibles(),filtroTexto(ngFiltro()));return}
    // elegir varios
    if(t.closest("[data-ngsel]")){NG.sel=NG.sel?null:new Set();NG.abierto=null;ngPinta();return}
    const k=t.closest("[data-ngk]");if(k&&NG.sel){k.checked?NG.sel.add(k.dataset.ngk):NG.sel.delete(k.dataset.ngk);ngPinta();const b=est.querySelector(`[data-ngk="${CSS.escape(k.dataset.ngk)}"]`);if(b)b.focus({preventScroll:true});return}
    if(NG.sel){
      if(t.closest("[data-ngball]")){const l=ngVisibles();if(l.length&&l.every(m=>NG.sel.has(m.id)))NG.sel.clear();else l.forEach(m=>NG.sel.add(m.id));ngPinta();return}
      const ms=ngElegidas();
      if(t.closest("[data-ngbcop]")&&ms.length){toast(await copiarTexto(ms.map(m=>citaMeta(m,ngLibro(m.libro))).join("\n\n"))?`${ms.length} cita${ms.length===1?"":"s"} copiada${ms.length===1?"":"s"}`:"No se ha podido copiar");return}
      const bc=t.closest("[data-ngbcol]");if(bc&&ms.length){const p=await ngCambia(ms.map(m=>m.id),m=>({...m,color:bc.dataset.ngbcol}));ngPinta();toast(`${ms.length} puesto${ms.length===1?"":"s"} en «${colorInfo(bc.dataset.ngbcol).nombre}»`,ngDeshacer(p));return}
      if(t.closest("[data-ngbfij]")&&ms.length){const f=!ms.every(m=>m.fija),p=await ngCambia(ms.map(m=>m.id),m=>({...m,fija:f}));ngPinta();toast(f?`${ms.length} marcado${ms.length===1?"":"s"} como esencial${ms.length===1?"":"es"}`:`${ms.length} quitado${ms.length===1?"":"s"} de esenciales`,ngDeshacer(p));return}
      if(t.closest("[data-ngbetq]")&&ms.length){if(typeof etiquetarVarios==="function")etiquetarVarios(ms,async(v,quitar)=>{const p=await ngCambia(ms.map(m=>m.id),m=>({...m,etiq:quitar?(m.etiq||[]).filter(y=>plano(y)!==plano(v)):tieneEtq(m,v)?m.etiq:[...(m.etiq||[]),v]}));ngPinta();toast(quitar?`Quitada «${v}» de ${ms.length}`:`«${v}» puesta en ${ms.length}`,ngDeshacer(p))});return}
      if(t.closest("[data-ngbcua]")&&ms.length){if(typeof cdAnadirVarias==="function")cdAnadirVarias(ms);return}
      if(t.closest("[data-ngbrep]")&&ms.length){if(typeof repasar==="function")repasar(repOrdena(ms),{titulo:"Repasar los elegidos"});return}
      if(t.closest("[data-ngbexp]")&&ms.length){if(typeof exportarMarcas==="function")exportarMarcas(ms,`${ms.length} elegidos`);return}
      if(t.closest("[data-ngbdel]")&&ms.length){if(!(await confirmaBorrar(ms.length)))return;const p=await ngCambia(ms.map(m=>m.id),()=>null);NG.sel.clear();ngPinta();toast(`${ms.length} subrayado${ms.length===1?"":"s"} borrado${ms.length===1?"":"s"}`,ngDeshacer(p));return}
    }
    const mm=t.closest("[data-ngm]");if(mm){NG.abierto=NG.abierto===mm.dataset.ngm?null:mm.dataset.ngm;ngPinta();const ta=est.querySelector("#ng-nota");if(ta){autosize(ta);ta.closest(".nt").scrollIntoView({block:"nearest"})}return}
    const pa=t.closest("[data-ngpar]");if(pa){const caja=est.querySelector("#ngp-"+CSS.escape(pa.dataset.ngpar)),m=ngMarca(pa.dataset.ngpar);if(!caja||!m)return;
      if(!caja.hidden){caja.hidden=true;pa.setAttribute("aria-expanded","false");return}
      caja.hidden=false;pa.setAttribute("aria-expanded","true");caja.innerHTML=`<p class="hint">Buscando el párrafo…</p>`;if(typeof parrafoHTML==="function")caja.innerHTML=await parrafoHTML(m);return}
    if(await clicExtra(e,ctxGlobal))return;
    const ir=t.closest("[data-ngir]");if(ir){if(NG.sel){const id=ir.dataset.ngir;NG.sel.has(id)?NG.sel.delete(id):NG.sel.add(id);ngPinta();return}const m=ngMarca(ir.dataset.ngir);if(m)ngIr(m);return}
    const col=t.closest("[data-ngcol]");if(col&&NG.abierto){await ngCambia([NG.abierto],m=>({...m,color:col.dataset.ngcol}));ngPinta();return}
    const cp=t.closest("[data-ngcop]");if(cp){const m=ngMarca(cp.dataset.ngcop);if(m)toast(await copiarTexto(citaMeta(m,ngLibro(m.libro)))?"Cita copiada":"No se ha podido copiar");return}
    const cm=t.closest("[data-ngcom]");if(cm){const m=ngMarca(cm.dataset.ngcom);if(m)compartirTexto(citaMeta(m,ngLibro(m.libro)));return}
    const dl=t.closest("[data-ngdel]");if(dl){const p=await ngCambia([dl.dataset.ngdel],()=>null);NG.abierto=null;ngPinta();toast("Subrayado borrado",ngDeshacer(p));return}
  });
  let tq=null;
  est.addEventListener("input",e=>{
    if(!activo())return;const t=e.target;
    if(t.id==="ng-q"){NG.q=t.value;NG.max=150;clearTimeout(tq);tq=setTimeout(()=>ngPinta(),200);return}
    if(t.dataset&&t.dataset.ngnota){autosize(t);const id=t.dataset.ngnota,v=t.value;if(ngNotaPend&&ngNotaPend.id!==id)ngNotaYa();if(ngNotaPend)clearTimeout(ngNotaPend.t);ngNotaPend={id,v,t:setTimeout(ngNotaYa,450)}}
  });
  est.addEventListener("change",async e=>{
    if(!activo())return;
    ngNotaYa();await ngNotaP;
    if(e.target.id==="ng-anio"){NG.anio=+e.target.value||0;NG.max=150;ngPinta();return}
    await cambioExtra(e,ctxGlobal);
  });
  est.addEventListener("keydown",e=>{if(activo())teclaExtra(e,ctxGlobal)});
})();
