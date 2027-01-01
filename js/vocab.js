/* Biblioteca · 2.21: Vocabulario en dos listas, Castellano e Inglés.
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Cada palabra que buscas en el diccionario desde el lector (subrayado de 1 a 3 palabras › «en el diccionario») se guarda aquí:
   {id:"v:"+palabra sin tildes, w, lista:"es"|"en", frase, libro, titulo, cap, ini, fin, fi, ff (la frase en el capítulo),
    fecha, mod, def (definición propia, en Castellano), tra (traducción propia, en Inglés), auto (definición en inglés
    de Free Dictionary API), caja (0-5, para el repaso), prox (cuándo toca repasarla)}.
   Se guarda en «bib.vocab»; los borrados en «bib.vocab-borr» (id → fecha). Viaja con la sincronización y las copias:
   cada palabra se queda con su cambio más reciente («mod») y un borrado posterior la borra también en los demás sitios. */
"use strict";
const VOC={lista:store.get("bib.voc-lista","es"),q:"",abierta:null,max:200};
const vocTodas=()=>{const v=store.get("bib.vocab",[]);return Array.isArray(v)?v:[]};
const vocGuarda=(l,sinAviso)=>{const ok=store.set("bib.vocab",l);if(ok&&!sinAviso)avisaCambio();return ok};
const vocId=w=>"v:"+plano(String(w||"").trim()).replace(/\s+/g," ").slice(0,60);
const vocNombre=k=>k==="en"?"Inglés":"Castellano";
const vocListaDe=idioma=>String(idioma||"es").slice(0,2).toLowerCase()==="en"?"en":"es";
const DIAS=[0,1,3,7,16,35];   // cuándo vuelve una palabra según lo bien que la sabes (caja 0 a 5)

/* ---------- guardar una palabra (desde el lector) ---------- */
// La frase del libro donde sale la palabra: se busca dentro de su párrafo (los nodos de texto del mismo bloque),
// con las posiciones reales del capítulo, para poder señalarla al volver
function fraseDe(cap,ini,fin){
  if(!lector||lector.cap!==cap||!lector.T||!lector.T.nodos.length)return null;
  const T=lector.T,BL="p,div,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,dd,dt,figcaption,section,body";
  const blk=n=>n.parentElement?n.parentElement.closest(BL):null;
  let lo=0,hi=T.ini.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(T.ini[m]<=ini)lo=m;else hi=m-1}
  const b0=blk(T.nodos[lo]);let a=lo,b=lo;
  while(a>0&&blk(T.nodos[a-1])===b0&&ini-T.ini[a-1]<1200)a--;
  while(b<T.nodos.length-1&&blk(T.nodos[b+1])===b0&&T.ini[b+1]-fin<1200)b++;
  const base=T.ini[a],t=T.nodos.slice(a,b+1).map(n=>n.data).join(""),ri=ini-base,rf=fin-base;
  let x=0;for(let i=ri-1;i>=0;i--){if(/[.!?…]/.test(t[i])&&/\s/.test(t[i+1]||" ")){x=i+1;break}}
  let y=t.length;for(let i=rf;i<t.length;i++){if(/[.!?…]/.test(t[i])){let k=i+1;while(/[.!?…»”")]/.test(t[k]||""))k++;if(k>=t.length||/\s/.test(t[k])){y=k;break}}}
  while(x<ri&&/\s/.test(t[x]))x++;
  const f=sinBlandos(t.slice(x,y)).replace(/\s+/g," ").trim();
  return f?{frase:f.length>400?corto(f,400):f,fi:base+x,ff:base+y}:null;
}
// o (3.2, PDF): {meta: el libro, frase: {frase, fi, ff}}; sin o, el libro abierto en el lector de EPUB
function vocAnadir(w,m,o){
  o=o||{};const B=o.meta||L;
  w=String(w||"").trim();if(!w||!B)return;
  const l=vocTodas(),id=vocId(w),ya=l.find(x=>x.id===id),ahora=Date.now();
  if(ya){toast(`«${ya.w}» ya está en Vocabulario · ${vocNombre(ya.lista)}`);return}
  const f=(o.meta?o.frase:fraseDe(m.cap,m.ini,m.fin))||{frase:m.texto,fi:m.ini,ff:m.fin};
  const v={id,w,lista:vocListaDe(B.idioma),frase:f.frase,libro:B.id,titulo:B.titulo||"",cap:m.cap,ini:m.ini,fin:m.fin,fi:f.fi,ff:f.ff,fecha:ahora,mod:ahora,def:"",tra:"",auto:"",caja:0,prox:0};
  const b=store.get("bib.vocab-borr",{});if(b[id]){delete b[id];store.set("bib.vocab-borr",b)}
  l.push(v);if(!vocGuarda(l))return;   // 3.24: sin sitio, ya sale el aviso
  toast(`«${w}» guardada en Vocabulario · ${vocNombre(v.lista)}`);
  if(v.lista==="en")vocDefinicion(id);
}
// Definición en inglés de Free Dictionary API (dictionaryapi.dev): solo se envía la palabra
async function vocDefinicion(id,aviso){
  const v=vocTodas().find(x=>x.id===id);if(!v)return false;
  if(!navigator.onLine){if(aviso)toast("Sin conexión");return false}
  try{
    const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),9000);
    const r=await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/"+encodeURIComponent(v.w.toLowerCase()),{signal:ctl.signal,cache:"no-store"});clearTimeout(t);
    if(!r.ok){if(aviso)toast("El diccionario no tiene «"+v.w+"»");return false}
    const j=await r.json(),sig=[];
    for(const e of Array.isArray(j)?j:[])for(const mm of e.meanings||[]){const d=(mm.definitions||[])[0];if(d&&d.definition&&sig.length<3)sig.push((mm.partOfSpeech?mm.partOfSpeech+": ":"")+d.definition)}
    if(!sig.length){if(aviso)toast("El diccionario no tiene «"+v.w+"»");return false}
    const l=vocTodas(),x=l.find(y=>y.id===id);if(!x)return false;
    x.auto=sig.join("\n").slice(0,900);x.mod=Date.now();vocGuarda(l);
    if(FILTRO.vista==="notas"&&NG.pest==="voc")vocPinta();
    if(aviso)toast("Definición traída");return true;
  }catch(e){if(aviso)toast("El diccionario no responde");return false}
}

/* ---------- fusión (copias y sincronización) ---------- */
function vocFusiona(lista,borr){
  if(!Array.isArray(lista)&&!(borr&&typeof borr==="object"))return 0;
  const loc=new Map(vocTodas().map(v=>[v.id,v])),b=store.get("bib.vocab-borr",{});let n=0;
  if(borr&&typeof borr==="object")for(const [id,ts] of Object.entries(borr))if(+ts>(b[id]||0))b[id]=+ts;
  for(const v of Array.isArray(lista)?lista:[]){
    if(!v||typeof v.id!=="string"||typeof v.w!=="string")continue;
    const l=loc.get(v.id);
    if(b[v.id]&&b[v.id]>=(v.mod||0))continue;
    if(!l||(v.mod||0)>(l.mod||0)){loc.set(v.id,v);n++}
  }
  for(const [id,ts] of Object.entries(b)){const l=loc.get(id);if(l&&ts>=(l.mod||0)){loc.delete(id);n++}}
  store.set("bib.vocab-borr",b);vocGuarda([...loc.values()],true);
  if(n&&FILTRO.vista==="notas"&&NG.pest==="voc")vocPinta();
  return n;
}
function vocCambia(id,f){const l=vocTodas(),v=l.find(x=>x.id===id);if(!v)return null;f(v);v.mod=Date.now();vocGuarda(l);return v}
function vocBorra(id){const l=vocTodas(),v=l.find(x=>x.id===id);if(!v)return null;const b=store.get("bib.vocab-borr",{});b[id]=Date.now();store.set("bib.vocab-borr",b);vocGuarda(l.filter(x=>x.id!==id));return v}

/* ---------- la vista (Notas › Vocabulario) ---------- */
const vocRespuesta=v=>v.lista==="en"?[v.tra,v.auto].filter(Boolean).join("\n"):v.def;
const vocPag=v=>{const m=LIBROS.find(b=>b.id===v.libro);return m&&m.longs?pagDeMeta(m,v.cap,v.ini):0};
const vocPend=l=>l.filter(v=>(v.prox||0)<=Date.now());
function vocFraseHTML(v){   // la frase con la palabra en negrita
  const f=String(v.frase||""),i=plano(f).indexOf(plano(v.w));
  return i<0?esc(f):esc(f.slice(0,i))+"<b>"+esc(f.slice(i,i+v.w.length))+"</b>"+esc(f.slice(i+v.w.length));
}
function vocPinta(cont){
  cont=cont||$("#estante");
  const foco=document.activeElement&&document.activeElement.id==="voc-q"?document.activeElement.selectionStart:null;
  const todas=vocTodas(),n={es:todas.filter(v=>v.lista!=="en").length,en:todas.filter(v=>v.lista==="en").length};
  const k=VOC.lista,dl=todas.filter(v=>(v.lista==="en"?"en":"es")===k);
  const q=plano(VOC.q.trim());
  const l=dl.filter(v=>!q||plano(v.w+" "+v.frase+" "+v.def+" "+v.tra+" "+v.auto+" "+v.titulo).includes(q)).sort((a,b)=>(b.fecha||0)-(a.fecha||0));
  const pend=vocPend(dl).length;
  const cab=`${pestNotasHTML()}<div class="nt-cab ng-cab voc-cab">
      <div class="seg" role="group" aria-label="Lista"><button data-vocl="es" aria-pressed="${k==="es"}">Castellano <small>${n.es}</small></button><button data-vocl="en" aria-pressed="${k==="en"}">Inglés <small>${n.en}</small></button></div>
      ${dl.length?`<input type="search" id="voc-q" value="${esc(VOC.q)}" placeholder="Buscar en ${vocNombre(k)}" aria-label="Buscar en el vocabulario de ${vocNombre(k)}" autocomplete="off">
      <div class="fila voc-acc"><button class="btn primario" data-vocrep="1">🃏 Repasar${pend?` <small>(${pend})</small>`:""}</button>
        <button class="btn" data-vocexp="docx"><span data-i="compartir"></span>Word</button><button class="btn" data-vocexp="md">Markdown</button><button class="btn" data-vocexp="anki">Anki</button></div>`:""}
    </div><div id="voc-pal">${typeof palAvisoHTML==="function"?palAvisoHTML():""}</div>`;   // 3.32: palabras sueltas entre los subrayados
  if(typeof palCuenta==="function")setTimeout(()=>palCuenta().catch(()=>{}),0);
  if(!dl.length){cont.innerHTML=cab+`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="notas"></span></div><h2>Aún no hay palabras en ${vocNombre(k)}</h2><p>Al leer, subraya una palabra (o hasta tres), tócala y pulsa «en el diccionario»: la palabra se guarda aquí con la frase del libro donde salió, para repasarla.</p>${k==="en"?"<p>Las palabras de los libros en inglés van a la lista Inglés; las demás, a Castellano. Puedes moverlas de una lista a otra.</p>":""}</div>`;iconos(cont);return}
  const vis=l.slice(0,VOC.max);
  cont.innerHTML=cab+`<p class="hint nt-cuenta" role="status">${l.length===dl.length?`${dl.length} palabra${dl.length===1?"":"s"}${pend?` · ${pend} para repasar hoy`:""}`:`${l.length} de ${dl.length} palabras`}</p>
    ${l.length?`<ul class="lista-m nt-l voc-l">${vis.map(vocItem).join("")}</ul>${l.length>vis.length?`<button class="btn block" data-vocmas style="margin-top:.6rem">Mostrar más (${l.length-vis.length} sin ver)</button>`:""}`:`<p class="hint">Ninguna palabra con «${esc(VOC.q)}».</p>`}`;
  iconos(cont);
  if(foco!=null){const x=cont.querySelector("#voc-q");if(x){x.focus({preventScroll:true});try{x.setSelectionRange(foco,foco)}catch(_){}}}
}
function vocItem(v){
  const ab=VOC.abierta===v.id,p=vocPag(v),r=vocRespuesta(v),id=esc(v.id),en=v.lista==="en";
  const wq=encodeURIComponent(v.w.toLowerCase());
  return `<li class="nt voc${ab?" ab":""}" data-id="${id}">
    <button class="fila-m nt-b" data-vocir="${id}"><span class="nt-t"><span class="voc-w" lang="${en?"en":"es"}">${esc(v.w)}</span>${r?`<span class="nt-n voc-r"><span class="sr">${en?"Traducción y definición":"Definición"}: </span>${esc(corto(r.replace(/\n/g," · "),200))}</span>`:""}<span class="voc-f" lang="${en?"en":"es"}">${vocFraseHTML(v)}</span><small>${esc(v.titulo||"")}${p?" · p. "+p:""} · ${esc(fechaCorta(v.fecha))}</small></span></button>
    <button class="btn icono nt-m" data-vocm="${id}" aria-expanded="${ab}" aria-label="${en?"Traducción":"Definición"} y opciones de «${esc(v.w)}»">···</button>
    ${ab?`<div class="nt-ed">
      ${en?`${v.auto?`<div class="lab">Definición en inglés <small>(Free Dictionary)</small></div><p class="voc-auto" lang="en">${esc(v.auto).replace(/\n/g,"<br>")}</p>`:`<button class="btn" data-vocdef="${id}">Traer la definición en inglés</button>`}
        <label class="lab" for="voc-t">Tu traducción</label><textarea id="voc-t" data-voct="${id}" rows="2" placeholder="Escribe aquí qué significa en castellano">${esc(v.tra||"")}</textarea>`
      :`<label class="lab" for="voc-d">Tu definición</label><textarea id="voc-d" data-vocd="${id}" rows="2" placeholder="Escribe aquí qué significa">${esc(v.def||"")}</textarea>`}
      <div class="fila"><a class="btn" href="${en?"https://www.wordreference.com/es/translation.asp?tranword="+wq:"https://dle.rae.es/"+wq}" target="_blank" rel="noopener">${icono("dic")}${en?"WordReference":"Diccionario de la RAE"}</a>
        <button class="btn" data-vocir="${id}">Abrir en el libro</button><button class="btn" data-vocmov="${id}">Pasar a ${vocNombre(en?"es":"en")}</button><button class="btn peligro" data-vocdel="${id}">Borrar</button></div></div>`:""}
  </li>`;
}
function vocIr(v){
  if(!LIBROS.some(b=>b.id===v.libro)){toast("Ese libro ya no está en tu biblioteca");return}
  SALTO={libro:v.libro,cap:v.cap,ini:v.fi!=null?v.fi:v.ini,fin:v.ff!=null?v.ff:v.fin};
  const m=LIBROS.find(b=>b.id===v.libro);if(m&&m.sinArchivo){hojaSinArchivo(v.libro);return}
  location.hash="#leer/"+v.libro;
}

/* ---------- repaso con tarjetas ---------- */
let REP=null;
function vocRepasar(){
  const dl=vocTodas().filter(v=>(v.lista==="en"?"en":"es")===VOC.lista);if(!dl.length)return;
  let cola=vocPend(dl),todas=false;
  if(!cola.length){cola=dl.slice();todas=true}
  cola.sort(()=>Math.random()-.5);cola=cola.slice(0,20).map(v=>v.id);
  REP={cola,hechas:0,sabidas:0,todas,total:cola.length,ver:false};
  abrirHoja(`Repasar · ${vocNombre(VOC.lista)}`,`<div id="rep" aria-live="polite"></div>`,null,()=>{REP=null;if(FILTRO.vista==="notas"&&NG.pest==="voc")vocPinta()},{clase:"rep"});
  repPinta();
}
function repPinta(){
  const c=document.getElementById("rep");if(!c||!REP)return;
  if(!REP.cola.length){c.innerHTML=`<div class="rep-fin"><div class="grande" aria-hidden="true">${icono("terminado")}</div><p><b>Repaso terminado.</b> Sabías ${REP.sabidas} de ${REP.total}.</p><p class="hint">Las que sabías vuelven dentro de unos días; las que no, salen antes.</p><button class="btn primario block" data-cerrar="1">Terminar</button></div>`;return}
  const v=vocTodas().find(x=>x.id===REP.cola[0]);if(!v){REP.cola.shift();return repPinta()}
  const r=vocRespuesta(v),en=v.lista==="en";
  c.innerHTML=`<p class="hint rep-n">${REP.todas?"No tocaba ninguna hoy: repasas todas. ":""}Quedan ${REP.cola.length}</p>
    <div class="rep-t"><div class="rep-w" lang="${en?"en":"es"}">${esc(v.w)}</div><p class="rep-f" lang="${en?"en":"es"}">${vocFraseHTML(v)}</p>
    ${REP.ver?`<div class="rep-r">${r?esc(r).replace(/\n/g,"<br>"):`<span class="hint">Aún no tiene ${en?"traducción":"definición"}: escríbela en la lista.</span>`}</div>`:""}</div>
    ${REP.ver?`<div class="fila rep-b"><button class="btn" data-rep="no">✗ No la sabía</button><button class="btn primario" data-rep="si">✓ La sabía</button></div>`:`<button class="btn primario block" data-rep="ver">Ver la respuesta</button>`}`;
  const b=c.querySelector("[data-rep]");if(b)b.focus({preventScroll:true});
  // 3.32: las que llegan de los subrayados no traen definición: se pide al salir en el repaso (una vez por repaso)
  if(en&&!r&&!(REP.ped=REP.ped||new Set()).has(v.id)){REP.ped.add(v.id);const R=REP;vocDefinicion(v.id).then(ok=>{if(ok&&REP===R&&R.ver&&R.cola[0]===v.id)repPinta()})}
}
function repClic(e){
  const b=e.target.closest("[data-rep]");if(!b||!REP)return;
  const id=REP.cola[0],a=b.dataset.rep;
  if(a==="ver"){REP.ver=true;repPinta();return}
  REP.cola.shift();REP.ver=false;
  if(a==="si"){REP.sabidas++;vocCambia(id,v=>{v.caja=Math.min(5,(v.caja||0)+1);v.prox=Date.now()+DIAS[v.caja]*864e5-36e5})}
  else{vocCambia(id,v=>{v.caja=0;v.prox=0});REP.cola.push(id)}   // la que no sabías vuelve al final de este repaso
  repPinta();
}

$("#sheet").addEventListener("click",repClic);

/* ---------- exportar ---------- */
async function vocExportar(fmt){
  const k=VOC.lista,l=vocTodas().filter(v=>(v.lista==="en"?"en":"es")===k).sort((a,b)=>a.w.localeCompare(b.w,k));
  if(!l.length)return;
  const tit="Vocabulario · "+vocNombre(k),hoy=new Date().toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});
  const ubic=v=>{const p=vocPag(v);return (v.titulo||"")+(p?", pág. "+p:"")};
  const nom=ext=>"Vocabulario "+vocNombre(k)+" "+hoyK()+"."+ext;
  if(fmt==="md"){
    const t=`# ${tit}\n\n${hoy} · ${l.length} palabras\n\n`+l.map(v=>`## ${v.w}\n\n> ${v.frase}\n>\n> — ${ubic(v)}\n\n`+(k==="en"?(v.tra?`**Traducción:** ${v.tra}\n\n`:"")+(v.auto?`**Definición:** ${v.auto.replace(/\n/g,"; ")}\n\n`:""):(v.def?`**Definición:** ${v.def}\n\n`:""))).join("");
    return entregar(new Blob([t],{type:"text/markdown"}),nom("md"));
  }
  if(fmt==="anki"){   // texto separado por tabuladores, para «Importar» en Anki: delante la palabra y la frase, detrás la respuesta
    const h=s=>esc(String(s||"")).replace(/\t/g," ").replace(/\n/g,"<br>");
    const t="#separator:tab\n#html:true\n#tags column:3\n"+l.map(v=>`${h(v.w)}<br><i>${h(v.frase)}</i>\t${h(vocRespuesta(v)||"")}<br><small>${h(ubic(v))}</small>\tbiblioteca vocabulario-${k}`).join("\n")+"\n";
    return entregar(new Blob([t],{type:"text/plain"}),nom("txt").replace(".txt"," (Anki).txt"));
  }
  const M={titulo:tit,autor:"",sub:"Palabras guardadas al leer",fecha:hoy,intro:"",indice:[],
    secciones:l.map(v=>({cabeceras:[{nivel:1,texto:v.w}],items:[{texto:v.frase,ubic:ubic(v),etiqueta:"",nota:vocRespuesta(v)||"",notaEt:k==="en"?"Traducción y definición: ":"Definición: "}]}))};
  return entregar(await RESUMEN.aDocx(M),nom("docx"));
}

/* ---------- pestañas de Notas: Subrayados · Vocabulario ---------- */
NG.pest=store.get("bib.ng-pest","res");
function pestNotasHTML(){
  const n=vocTodas().length,nw=typeof wkTodas==="function"?wkTodas().length:0;   // 3.9: y Wikipedia; 3.11: y Cuadernos
  return `<div class="seg pest-notas" role="group" aria-label="Qué ver en Notas"><button data-ngpest="res" aria-pressed="${NG.pest!=="voc"&&NG.pest!=="wiki"&&NG.pest!=="cua"}">Subrayados</button><button data-ngpest="cua" aria-pressed="${NG.pest==="cua"}">Cuadernos${typeof cdTodos==="function"&&cdTodos().length?` <small>${cdTodos().length}</small>`:""}</button><button data-ngpest="voc" aria-pressed="${NG.pest==="voc"}">Vocabulario${n?` <small>${n}</small>`:""}</button><button data-ngpest="wiki" aria-pressed="${NG.pest==="wiki"}">Wikipedia${nw?` <small>${nw}</small>`:""}</button></div>`;
}
(()=>{
  const est=$("#estante"),activo=()=>FILTRO.vista==="notas";
  est.addEventListener("click",async e=>{
    if(!activo())return;const t=e.target;
    const p=t.closest("[data-ngpest]");if(p){e.stopImmediatePropagation();NG.pest=p.dataset.ngpest;store.set("bib.ng-pest",NG.pest);pintaNotasGlobal(est);const b=est.querySelector(`[data-ngpest="${NG.pest}"]`);if(b)b.focus({preventScroll:true});return}
    if(NG.pest!=="voc")return;
    e.stopImmediatePropagation();
    const ls=t.closest("[data-vocl]");if(ls){VOC.lista=ls.dataset.vocl;store.set("bib.voc-lista",VOC.lista);VOC.abierta=null;vocPinta();return}
    const pl=t.closest("[data-vocpal]");if(pl){pl.disabled=true;pl.textContent="Buscando…";return abrirPalabras().finally(()=>{pl.disabled=false;pl.textContent="Revisar"})}
    if(t.closest("[data-vocmas]")){VOC.max+=200;vocPinta();return}
    if(t.closest("[data-vocrep]"))return vocRepasar();
    const ex=t.closest("[data-vocexp]");if(ex)return vocExportar(ex.dataset.vocexp);
    const m=t.closest("[data-vocm]");if(m){VOC.abierta=VOC.abierta===m.dataset.vocm?null:m.dataset.vocm;vocPinta();const ta=est.querySelector(".voc.ab textarea");if(ta){autosize(ta);ta.closest(".nt").scrollIntoView({block:"nearest"})}return}
    const ir=t.closest("[data-vocir]");if(ir){const v=vocTodas().find(x=>x.id===ir.dataset.vocir);if(v)vocIr(v);return}
    const df=t.closest("[data-vocdef]");if(df){df.disabled=true;df.textContent="Buscando…";await vocDefinicion(df.dataset.vocdef,true);vocPinta();return}
    const mv=t.closest("[data-vocmov]");if(mv){const v=vocCambia(mv.dataset.vocmov,x=>{x.lista=x.lista==="en"?"es":"en"});VOC.abierta=null;vocPinta();
      if(v){toast(`«${v.w}» pasada a ${vocNombre(v.lista)}`);if(v.lista==="en"&&!v.auto)vocDefinicion(v.id)}return}
    const dl=t.closest("[data-vocdel]");if(dl){const v=vocBorra(dl.dataset.vocdel);VOC.abierta=null;vocPinta();
      if(v)toast(`«${v.w}» borrada`,{label:"Deshacer",fn:()=>{const b=store.get("bib.vocab-borr",{});delete b[v.id];store.set("bib.vocab-borr",b);const l=vocTodas();l.push({...v,mod:Date.now()});vocGuarda(l);if(activo()&&NG.pest==="voc")vocPinta()}});return}
  },true);
  let tq=null;
  est.addEventListener("input",e=>{
    if(!activo()||NG.pest!=="voc")return;const t=e.target;e.stopImmediatePropagation();
    if(t.id==="voc-q"){VOC.q=t.value;clearTimeout(tq);tq=setTimeout(()=>vocPinta(),200);return}
    const id=t.dataset&&(t.dataset.vocd||t.dataset.voct);
    if(id){autosize(t);const campo=t.dataset.vocd?"def":"tra",val=t.value;clearTimeout(t._g);t._g=setTimeout(()=>vocCambia(id,v=>{v[campo]=val.trim().slice(0,2000)}),450)}
  },true);
  est.addEventListener("change",e=>{if(activo()&&NG.pest==="voc")e.stopImmediatePropagation()},true);
  est.addEventListener("keydown",e=>{if(activo()&&NG.pest==="voc")e.stopImmediatePropagation()},true);
})();
