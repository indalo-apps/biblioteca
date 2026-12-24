/* Biblioteca · Wikipedia (3.8 y 3.9). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   3.8: en la hoja de los subrayados cortos, «Wikipedia» busca el artículo y enseña su principio.
   3.9: las consultas se guardan. Cada artículo es una entrada de «bib.wiki»:
     {id: "w:<idioma>:<título sin tildes>", l: idioma de la Wikipedia, t: título, x: principio del artículo, u: enlace,
      img: miniatura (enlace), q: lo que se buscó, fecha: primera consulta, mod: último cambio,
      refs: [{libro, mid, t: cuándo}]  (los subrayados desde los que se consultó; un subrayado tiene como mucho un artículo)}
   Los borrados van en «bib.wiki-borr» (id → fecha). Viaja con la copia y la sincronización (paquete «wiki»): de cada
   artículo se queda el cambio más reciente y sus subrayados se suman; quitar un subrayado de un artículo es un cambio más
   (3.24.1: los «refs» se fusionan uno a uno; los quitados se apuntan en «rq» (id del subrayado → fecha), para que lo consultado
   en un dispositivo sin conexión no se pierda cuando otro cambia después el mismo artículo).
   Con esto: Notas › Wikipedia (todas las consultas por libro), el subrayado recuerda su artículo (también sin conexión),
   varios resultados para elegir el bueno y el Glosario de cada libro (panel del lector, resumen y «_subrayados»). */
"use strict";
const WK={q:"",abierta:null,libro:""};
const wkTodas=()=>{const v=store.get("bib.wiki",[]);return Array.isArray(v)?v:[]};
let wkIdx=null,wkIdxK="";
function wkIndice(){const l=wkTodas(),k=l.length+":"+l.reduce((s,x)=>s+(x.mod||0)%100000,0);
  if(wkIdx&&wkIdxK===k)return wkIdx;const porMid=new Map();for(const w of l)for(const r of w.refs||[])porMid.set(r.mid,w);wkIdx={porMid};wkIdxK=k;return wkIdx}
const wkDeMarca=mid=>wkIndice().porMid.get(mid)||null;
const wkDeLibro=id=>wkTodas().filter(w=>(w.refs||[]).some(r=>r.libro===id)).sort((a,b)=>a.t.localeCompare(b.t,"es"));
function wkGuarda(l,sinAviso){store.set("bib.wiki",l);wkIdx=null;if(!sinAviso&&typeof avisaCambio==="function")avisaCambio();
  try{if(FILTRO.vista==="notas"&&NG.pest==="wiki")wkPinta()}catch(e){}}
const wkId=(l,t)=>"w:"+l+":"+plano(t).replace(/\s+/g," ").trim().slice(0,120);
/* guarda (o vuelve a guardar) el artículo elegido para un subrayado; el subrayado deja cualquier otro artículo que tuviera */
function wkGuardaArticulo(a,ref,q){
  const ahora=Date.now(),id=wkId(a.l,a.t);let l=wkTodas();
  if(ref&&ref.mid)l=wkSuelta(l.map(w=>w.id!==id&&(w.refs||[]).some(r=>r.mid===ref.mid)?{...w,refs:w.refs.filter(r=>r.mid!==ref.mid),rq:{...(w.rq||{}),[ref.mid]:ahora},mod:ahora}:w));
  let w=l.find(x=>x.id===id);
  if(!w){w={id,l:a.l,t:a.t,x:a.x,u:a.u,img:a.img||"",q:q||"",fecha:ahora,mod:ahora,refs:[]};l.push(w)}
  else{w.x=a.x||w.x;w.u=a.u||w.u;w.img=a.img||w.img||"";w.mod=ahora}
  if(ref&&ref.mid&&!w.refs.some(r=>r.mid===ref.mid))w.refs.push({libro:ref.libro,mid:ref.mid,t:ahora});
  const b=store.get("bib.wiki-borr",{});if(b[id]){delete b[id];store.set("bib.wiki-borr",b)}
  wkGuarda(l);return w;
}
function wkQuitaDeMarca(mid){const ahora=Date.now();wkGuarda(wkSuelta(wkTodas().map(w=>(w.refs||[]).some(r=>r.mid===mid)?{...w,refs:w.refs.filter(r=>r.mid!==mid),rq:{...(w.rq||{}),[mid]:ahora},mod:ahora}:w)))}
// un artículo que se queda sin ningún subrayado (se quitó, o era el equivocado y se eligió otro) se borra, con su fecha de borrado
function wkSuelta(l){const b=store.get("bib.wiki-borr",{}),ahora=Date.now();let cambia=false;
  const r=l.filter(w=>{if((w.refs||[]).length)return true;b[w.id]=ahora;cambia=true;return false});if(cambia)store.set("bib.wiki-borr",b);return r}
function wkBorra(id){const l=wkTodas(),w=l.find(x=>x.id===id);if(!w)return null;const b=store.get("bib.wiki-borr",{});b[id]=Date.now();store.set("bib.wiki-borr",b);wkGuarda(l.filter(x=>x.id!==id));return w}
/* fusión con lo que llega de una copia o de otro dispositivo */
// l: el de aquí · w: el que llega → el artículo con los subrayados de los dos
function wkUne(l,w){
  const ml=l.mod||0,mw=w.mod||0,nuevo=mw>ml?w:ml>mw?l:(canonJ(w)>canonJ(l)?w:l),viejo=nuevo===w?l:w;
  const rq={},lim=Date.now()-400*864e5;
  for(const o of [l.rq,w.rq])if(o&&typeof o==="object")for(const [k,t] of Object.entries(o))if(+t>lim&&+t>(rq[k]||0))rq[k]=+t;
  const vivo=r=>r&&r.mid&&!(rq[r.mid]&&rq[r.mid]>=(+r.t||0)),pv=new Map((viejo.refs||[]).map(r=>[r.mid,r]));
  const refs=[];for(const r of nuevo.refs||[]){const y=pv.get(r.mid),z=y&&(+y.t||0)>(+r.t||0)?y:r;if(vivo(z))refs.push(z)}
  for(const r of viejo.refs||[])if(vivo(r)&&(+r.t||0)>FUS_ERA&&!refs.some(x=>x.mid===r.mid))refs.push(r);
  const f={...nuevo,refs},fa=Math.min(l.fecha||Infinity,w.fecha||Infinity);if(isFinite(fa))f.fecha=fa;
  if(Object.keys(rq).length)f.rq=rq;else delete f.rq;
  f.mod=nuevo.mod||0;if(canonJ(f)!==canonJ(nuevo))f.mod=Math.max(ml,mw)+1;
  return f;
}
function wkFusiona(lista,borr){
  if(!Array.isArray(lista)&&!(borr&&typeof borr==="object"))return 0;
  const loc=new Map(wkTodas().map(w=>[w.id,w])),b=store.get("bib.wiki-borr",{});let n=0,subir=false;
  if(borr&&typeof borr==="object")for(const [id,ts] of Object.entries(borr))if(+ts>(b[id]||0))b[id]=+ts;
  for(const w of Array.isArray(lista)?lista:[]){
    if(!w||typeof w.id!=="string"||typeof w.t!=="string")continue;
    if(b[w.id]&&b[w.id]>=(w.mod||0))continue;
    const l=loc.get(w.id);
    if(!l){loc.set(w.id,{...w,refs:Array.isArray(w.refs)?w.refs:[]});n++;continue}
    const f=wkUne(l,{...w,refs:Array.isArray(w.refs)?w.refs:[]}),kf=canonJ(f);
    if(kf!==canonJ({...w,refs:Array.isArray(w.refs)?w.refs:[]}))subir=true;
    if(kf!==canonJ(l)){loc.set(w.id,f);n++}
  }
  for(const id of Object.keys(b))if(loc.has(id)&&b[id]>=(loc.get(id).mod||0)){loc.delete(id);n++}
  store.set("bib.wiki-borr",b);if(n)wkGuarda([...loc.values()],true);
  if(subir)marcaPorSubir();
  return n;
}

/* ---------- consultar ---------- */
const wikiTermino=t=>String(t||"").replace(/[­​]/g,"").replace(/^[\s«»"“”'‘’(¿¡\[—–-]+|[\s«»"“”'‘’).,;:!?\]—–-]+$/gu,"").replace(/\s+/g," ").trim();
const wikiCorto=t=>{const x=wikiTermino(t);return x&&x.split(" ").length<=6&&x.length<=80};
// hasta tres artículos, en el orden de la búsqueda de Wikipedia
async function wikiBusca(l,t,n){
  const u=`https://${l}.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&generator=search&gsrlimit=${n||3}&gsrsearch=${encodeURIComponent(t)}&prop=extracts%7Cinfo%7Cpageimages&exintro=1&explaintext=1&exsentences=3&exlimit=max&inprop=url&piprop=thumbnail&pithumbsize=160&pilimit=max`;
  const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),9000);
  try{const r=await fetch(u,{signal:ctl.signal});if(!r.ok)throw new Error("http "+r.status);const j=await r.json();
    const ps=j&&j.query&&j.query.pages?Object.values(j.query.pages):[];
    return ps.filter(p=>p&&p.title&&p.extract).sort((a,b)=>(a.index||0)-(b.index||0)).map(p=>({l,t:p.title,x:String(p.extract).trim(),u:p.fullurl||`https://${l}.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,img:p.thumbnail&&p.thumbnail.source||""}))}
  finally{clearTimeout(to)}
}
function wikiHTML(texto,ref,o){
  const w=ref&&ref.mid?wkDeMarca(ref.mid):null;
  if(!w&&!wikiCorto(texto))return "";
  const t=wikiTermino(texto);
  return `<div class="wiki"${w?' data-wk-ya="1"':""}>${w?"":o&&o.fila?`<div class="fila hs-lista"><button class="hs-fila" data-wiki="1"><span data-i="web"></span><span class="hs-ft"><b>Wikipedia</b><small>«${esc(corto(t,40))}» · se guarda en Notas › Wikipedia</small></span><span data-i="adelante" class="hs-flecha"></span></button></div>`:`<div class="fila"><button class="btn" data-wiki="1"><span data-i="wiki"></span>Wikipedia: «${esc(corto(t,40))}»</button></div>`}<div class="wiki-r" role="status" aria-live="polite">${w?wkFichaHTML(w,true):""}</div></div>`;
}
// la ficha de un artículo (en la hoja del subrayado, con sus botones)
function wkFichaHTML(w,conAcc){
  return `<div class="wiki-t"${w.l!=="es"?` lang="${esc(w.l)}"`:""}>${w.img?`<img src="${esc(w.img)}" alt="" loading="lazy">`:""}<div><b>${esc(w.t)}</b><p>${esc(corto(w.x,600))}</p></div></div>
    ${conAcc?`<div class="fila"><a class="btn" href="${esc(w.u)}" target="_blank" rel="noopener">Abrir en Wikipedia</a><button class="btn" data-wiki-nota="1">Añadir a la nota</button><button class="btn" data-wiki="1">Otro artículo</button><button class="btn" data-wiki-quita="1">Quitar</button></div>
    <p class="hint">Guardado en Notas › Wikipedia y en el glosario del libro${w.l!=="es"?` · Wikipedia (${esc(w.l)})`:""}.</p>`:""}`;
}
async function wikiClic(e,h,texto,idioma,ta,ref){
  const b=e.target.closest("[data-wiki],[data-wiki-nota],[data-wiki-elige],[data-wiki-quita]");if(!b||!h.contains(b))return false;
  const r=h.querySelector(".wiki-r");
  if(b.dataset.wikiNota){const w=ref&&ref.mid?wkDeMarca(ref.mid):r._w;if(w&&ta){ta.value=(ta.value.trim()?ta.value.trim()+"\n\n":"")+`${w.t} (Wikipedia): ${w.x}`;ta.dispatchEvent(new Event("input",{bubbles:true}));ta.dispatchEvent(new Event("change",{bubbles:true}));b.disabled=true;b.textContent="Añadido a la nota ✓"}return true}
  if(b.dataset.wikiQuita){if(ref&&ref.mid)wkQuitaDeMarca(ref.mid);r.innerHTML=`<p class="hint">Quitado de este subrayado.</p><div class="fila"><button class="btn" data-wiki="1"><span data-i="wiki"></span>Buscar en Wikipedia</button></div>`;iconos(r);return true}
  if(b.dataset.wikiElige!=null){const a=(r._res||[])[+b.dataset.wikiElige];if(!a)return true;const w=wkGuardaArticulo(a,ref,wikiTermino(texto));r._w=w;r.innerHTML=wkFichaHTML(w,true);toast(`«${w.t}» guardado en Notas › Wikipedia`);return true}
  // buscar
  const t=wikiTermino(texto),cab=h.querySelector(".wiki>.fila");b.disabled=true;r.textContent="Buscando en Wikipedia…";
  try{let res=await wikiBusca("es",t,3);const l=idioma2(idioma);if(!res.length&&/^[a-z]{2}$/.test(l)&&l!=="es")res=await wikiBusca(l,t,3);
    b.disabled=false;
    if(!res.length){r.innerHTML=`<p class="hint">Wikipedia no tiene nada para «${esc(t)}».</p>`;return true}
    r._res=res;if(cab)cab.hidden=true;
    if(res.length===1){const w=wkGuardaArticulo(res[0],ref,t);r._w=w;r.innerHTML=wkFichaHTML(w,true);return true}
    r.innerHTML=`<p class="lab">¿Cuál es? Toca el artículo que buscas y se guarda.</p><ul class="lista-m wiki-op">${res.map((a,i)=>`<li><button class="fila-m" data-wiki-elige="${i}">${a.img?`<img src="${esc(a.img)}" alt="" loading="lazy">`:`<span class="wk-sin" aria-hidden="true">W</span>`}<span><b${a.l!=="es"?` lang="${esc(a.l)}"`:""}>${esc(a.t)}</b><small${a.l!=="es"?` lang="${esc(a.l)}"`:""}>${esc(corto(a.x.split(/(?<=\.)\s/)[0]||a.x,160))}</small></span></button></li>`).join("")}</ul>`;
  }catch(err){r.innerHTML=`<p class="hint">No se ha podido consultar Wikipedia ahora. Prueba más tarde.</p>`;b.disabled=false}
  return true;
}
/* señal en las listas de subrayados: este tiene artículo */
function wkMarcaHTML(mid){const w=wkDeMarca(mid);return w?`<span class="wk-m"><span class="wk-ic" aria-hidden="true">W</span><span class="sr">Artículo de Wikipedia: </span>${esc(w.t)}</span>`:""}

/* ---------- Notas › Wikipedia ---------- */
function wkPinta(cont){
  cont=cont||$("#estante");
  const foco=document.activeElement&&document.activeElement.id==="wk-q"?document.activeElement.selectionStart:null;
  const todas=wkTodas(),q=plano(WK.q.trim());
  const libros=[...new Set(todas.flatMap(w=>(w.refs||[]).map(r=>r.libro)))].map(id=>LIBROS.find(b=>b.id===id)).filter(Boolean).sort((a,b)=>a.titulo.localeCompare(b.titulo,"es"));
  if(WK.libro&&!libros.some(b=>b.id===WK.libro))WK.libro="";
  const l=todas.filter(w=>(!WK.libro||(w.refs||[]).some(r=>r.libro===WK.libro))&&(!q||plano(w.t+" "+w.x+" "+w.q).includes(q)));
  const cab=`${pestNotasHTML()}<div class="nt-cab ng-cab wk-cab">${todas.length?`<input type="search" id="wk-q" value="${esc(WK.q)}" placeholder="Buscar en tus consultas" aria-label="Buscar en tus consultas de Wikipedia" autocomplete="off">
    ${libros.length>1?`<label class="lab" for="wk-lib">Libro</label><select id="wk-lib"><option value="">Todos los libros</option>${libros.map(b=>`<option value="${esc(b.id)}"${b.id===WK.libro?" selected":""}>${esc(b.titulo)}</option>`).join("")}</select>`:""}`:""}</div>`;
  if(!todas.length){cont.innerHTML=cab+`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="wiki"></span></div><h2>Aún no has consultado nada</h2><p>Al leer, subraya un nombre, un lugar o un concepto (seis palabras como mucho), tócalo y pulsa «Wikipedia». El artículo que elijas se guarda aquí, junto al subrayado y en el glosario del libro.</p></div>`;iconos(cont);return}
  // por libro (un artículo consultado desde dos libros sale en los dos)
  const grupos=[];
  for(const b of libros){if(WK.libro&&b.id!==WK.libro)continue;const ws=l.filter(w=>(w.refs||[]).some(r=>r.libro===b.id)).sort((x,y)=>x.t.localeCompare(y.t,"es"));if(ws.length)grupos.push({b,ws})}
  const sueltos=l.filter(w=>!(w.refs||[]).some(r=>LIBROS.some(b=>b.id===r.libro)));
  if(sueltos.length&&!WK.libro)grupos.push({b:null,ws:sueltos});
  cont.innerHTML=cab+`<p class="hint nt-cuenta" role="status">${l.length===todas.length?`${todas.length} artículo${todas.length===1?"":"s"}`:`${l.length} de ${todas.length} artículos`}</p>
    ${grupos.length?`<ul class="lista-m nt-l wk-l">${grupos.map(g=>`<li class="nt-g"><h2 class="nt-h">${g.b?esc(g.b.titulo)+(g.b.autor?" · "+esc(g.b.autor):""):"Sin libro"} <span class="n-g">(${g.ws.length})</span></h2></li>${g.ws.map(w=>wkItem(w,g.b)).join("")}`).join("")}</ul>`:`<p class="hint">Nada con «${esc(WK.q)}».</p>`}`;
  iconos(cont);
  if(foco!=null){const x=cont.querySelector("#wk-q");if(x){x.focus({preventScroll:true});try{x.setSelectionRange(foco,foco)}catch(_){}}}
}
function wkItem(w,b){
  const k=w.id+"|"+(b?b.id:""),ab=WK.abierta===k,id=esc(w.id),refs=(w.refs||[]).filter(r=>!b||r.libro===b.id);
  return `<li class="nt wk${ab?" ab":""}">
    <button class="fila-m nt-b" data-wkab="${esc(k)}" aria-expanded="${ab}">${w.img?`<img class="wk-img" src="${esc(w.img)}" alt="" loading="lazy">`:`<span class="wk-sin" aria-hidden="true">W</span>`}<span class="nt-t"><b class="wk-t"${w.l!=="es"?` lang="${esc(w.l)}"`:""}>${esc(w.t)}</b><span class="nt-n"${w.l!=="es"?` lang="${esc(w.l)}"`:""}>${esc(ab?w.x:corto(w.x,180))}</span><small>${refs.length} subrayado${refs.length===1?"":"s"} · ${esc(fechaCorta(w.fecha))}${w.q&&plano(w.q)!==plano(w.t)?` · buscaste «${esc(w.q)}»`:""}</small></span></button>
    ${ab?`<div class="nt-ed"><div class="fila"><a class="btn" href="${esc(w.u)}" target="_blank" rel="noopener">Abrir en Wikipedia</a>${refs.slice(0,6).map((r,i)=>`<button class="btn" data-wkir="${esc(r.mid)}">Ir al subrayado${refs.length>1?" "+(i+1):""}</button>`).join("")}<button class="btn peligro" data-wkdel="${id}">Borrar</button></div></div>`:""}
  </li>`;
}
async function wkIrA(mid){
  let m=null;try{m=await DB.get("marcas",mid)}catch(e){}
  if(!m){toast("Ese subrayado ya no existe");return}
  const b=LIBROS.find(x=>x.id===m.libro);if(!b){toast("Ese libro ya no está en tu biblioteca");return}
  if(b.sinArchivo&&typeof hojaSinArchivo==="function"){hojaSinArchivo(b.id);return}
  ngIr(m);
}
(()=>{
  const est=$("#estante"),activo=()=>FILTRO.vista==="notas"&&NG.pest==="wiki";
  est.addEventListener("click",async e=>{
    if(!activo())return;const t=e.target;
    if(t.closest("[data-ngpest]"))return;   // las pestañas las lleva vocab.js
    e.stopImmediatePropagation();
    const ab=t.closest("[data-wkab]");if(ab){WK.abierta=WK.abierta===ab.dataset.wkab?null:ab.dataset.wkab;wkPinta();const x=est.querySelector(`[data-wkab="${CSS.escape(ab.dataset.wkab)}"]`);if(x)x.focus({preventScroll:true});return}
    const ir=t.closest("[data-wkir]");if(ir)return wkIrA(ir.dataset.wkir);
    const dl=t.closest("[data-wkdel]");if(dl){const w=wkBorra(dl.dataset.wkdel);WK.abierta=null;wkPinta();
      if(w)toast(`«${w.t}» borrado`,{label:"Deshacer",fn:()=>{const b=store.get("bib.wiki-borr",{});delete b[w.id];store.set("bib.wiki-borr",b);const l=wkTodas();l.push({...w,mod:Date.now()});wkGuarda(l)}});return}
  },true);
  let tq=null;
  est.addEventListener("input",e=>{if(!activo())return;e.stopImmediatePropagation();if(e.target.id==="wk-q"){WK.q=e.target.value;clearTimeout(tq);tq=setTimeout(()=>wkPinta(),200)}},true);
  est.addEventListener("change",e=>{if(!activo())return;e.stopImmediatePropagation();if(e.target.id==="wk-lib"){WK.libro=e.target.value;WK.abierta=null;wkPinta()}},true);
  est.addEventListener("keydown",e=>{if(activo())e.stopImmediatePropagation()},true);
})();

/* ---------- Glosario del libro (panel del lector y del PDF) ---------- */
function glosarioHTML(libroId){
  const ws=wkDeLibro(libroId);
  if(!ws.length)return `<p class="hint">Todavía no hay nada en el glosario de este libro. Subraya un nombre, un lugar o un concepto, tócalo y pulsa «Wikipedia»: el artículo que elijas se queda aquí.</p>`;
  return `<p class="hint">${ws.length} artículo${ws.length===1?"":"s"} consultado${ws.length===1?"":"s"} desde este libro.</p><ul class="lista-m nt-l wk-l glo">${ws.map(w=>{const r=(w.refs||[]).find(x=>x.libro===libroId);
    return `<li class="nt wk">${w.img?`<img class="wk-img" src="${esc(w.img)}" alt="" loading="lazy">`:`<span class="wk-sin" aria-hidden="true">W</span>`}<div class="nt-t"><b class="wk-t"${w.l!=="es"?` lang="${esc(w.l)}"`:""}>${esc(w.t)}</b><span class="nt-n"${w.l!=="es"?` lang="${esc(w.l)}"`:""}>${esc(w.x)}</span>
      <div class="fila"><a class="btn" href="${esc(w.u)}" target="_blank" rel="noopener">Abrir en Wikipedia</a>${r?`<button class="btn" data-gloir="${esc(r.mid)}">Ir al subrayado</button>`:""}</div></div></li>`}).join("")}</ul>`;
}
// para el resumen: [{t, x, u}] ordenado
const glosarioDe=libroId=>wkDeLibro(libroId).map(w=>({t:w.t,x:w.x,u:w.u}));
