/* Biblioteca · organizar los libros (2.18). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   - Colecciones dentro de colecciones: el nombre lleva la ruta («Derecho › Civil»). Un libro de «Derecho › Civil»
     sale también en «Derecho». Así la copia y la sincronización no cambian: siguen siendo textos.
   - Colecciones de la carpeta Libros: salen solas de la nota de dónde está cada libro (2.16), que el ordenador con la
     carpeta conectada apunta como «Biblioteca › Libros › Ensayo». De momento, solo la carpeta Libros.
   - Filtros combinados y vistas guardadas («bib.vistas», van en la copia y en la sincronización).
   - Elegir varios libros a la vez.
   Se carga antes de app.js: aquí solo hay definiciones; lo que usa de app.js (store, LIBROS, FILTRO…) se pide al llamar. */
"use strict";
const SEP=" › ";
const COL={
  dentro:(c,de)=>!!c&&(c===de||c.startsWith(de+SEP)),
  padre:c=>{const i=c.lastIndexOf(SEP);return i<0?"":c.slice(0,i)},
  nombre:c=>{const i=c.lastIndexOf(SEP);return i<0?c:c.slice(i+SEP.length)},
  nivel:c=>c.split(SEP).length-1,
  limpia:s=>String(s||"").replace(/[›>\/\\]/g," ").trim().replace(/\s+/g," ").slice(0,40),
  junta:(p,n)=>p?p+SEP+n:n,
  // añade los padres que falten («Derecho» si solo hay «Derecho › Civil») y ordena como un árbol
  arbol(l){
    const s=new Set();l.forEach(c=>{const p=String(c).split(SEP);for(let i=1;i<=p.length;i++)s.add(p.slice(0,i).join(SEP))});
    return [...s].filter(Boolean).sort((a,b)=>{const x=a.split(SEP),y=b.split(SEP);
      for(let i=0;i<Math.min(x.length,y.length);i++){const r=x[i].localeCompare(y[i],"es",{numeric:true});if(r)return r}return x.length-y.length});
  },
  hijas:(lista,c)=>lista.filter(x=>COL.padre(x)===c),
};
/* 3.13: orden propio de las colecciones, como en Libros del Mac: se arrastran en la barra lateral (o «Subir»/«Bajar»
   en «Ordenar y ver»). «bib.col-orden» = {l:[rutas en orden], t:cuándo}; viaja en la copia y en la sincronización y gana el
   más reciente. Lo que no está en la lista (colecciones nuevas) va detrás de las ordenadas, por orden alfabético. */
const colOrden=()=>{const o=store.get("bib.col-orden",null);return o&&Array.isArray(o.l)?o:{l:[],t:0}};
function ordenaCols(lista){
  const pos=new Map(colOrden().l.map((c,i)=>[c,i])),rk=c=>pos.has(c)?pos.get(c):Infinity;
  return COL.arbol(lista).sort((a,b)=>{const x=a.split(SEP),y=b.split(SEP);
    for(let i=0;i<Math.min(x.length,y.length);i++){if(x[i]===y[i])continue;
      const pa=x.slice(0,i+1).join(SEP),pb=y.slice(0,i+1).join(SEP),ra=rk(pa),rb=rk(pb);
      return ra!==rb?(ra<rb?-1:1):x[i].localeCompare(y[i],"es",{numeric:true})}
    return x.length-y.length});
}
// mueve la colección c entre sus hermanas: delante de «ante» (o al final si ante es ""), o un puesto arriba (-1) o abajo (+1)
function colMueve(c,donde){
  const todas=coleccionesDe(),grupo=x=>/^Leídos en \d{4}$/.test(x),her=todas.filter(x=>COL.padre(x)===COL.padre(c)&&grupo(x)===grupo(c));
  const i=her.indexOf(c);if(i<0)return false;
  const sin=her.filter(x=>x!==c);let j;
  if(typeof donde==="number"){j=i+donde;if(j<0||j>sin.length)return false}
  else{j=donde?sin.indexOf(donde):sin.length;if(j<0)return false}
  sin.splice(j,0,c);if(sin.every((x,k)=>x===her[k]))return false;
  // la lista entera en el orden que se ve, con las hermanas en su orden nuevo
  let k=0;const nueva=todas.map(x=>her.includes(x)?sin[k++]:x);
  store.set("bib.col-orden",{l:nueva,t:Date.now()});
  return true;
}
const enCol=(m,c)=>(m.colecciones||[]).some(x=>COL.dentro(x,c));
/* Colecciones borradas o renombradas: se apuntan con su fecha para que otro dispositivo no las devuelva al sincronizar.
   Si se vuelve a crear una con ese nombre, manda la fecha de alta. */
function colViva(c){const f=store.get("bib.col-fuera",{}),a=store.get("bib.col-alta",{});return !(f[c]&&f[c]>=(a[c]||0))}
function colAlta(c){const a=store.get("bib.col-alta",{});a[c]=Date.now();store.set("bib.col-alta",a)}
function colFuera(c){const f=store.get("bib.col-fuera",{});f[c]=Date.now();store.set("bib.col-fuera",f)}
const unePorFecha=(a,b)=>{const r={...(a||{})};Object.entries(b||{}).forEach(([k,v])=>{if(+v>(r[k]||0))r[k]=+v});return r};

/* ---- carpeta Libros ---- */
function carpetaDe(m){
  const u=String(m.ubic||"").split("›").map(s=>s.trim()).filter(Boolean),i=u.findIndex(s=>plano(s)==="libros");
  return i<0?"":u.slice(i).join(SEP);   // «Libros» o «Libros › Ensayo»
}
const carpetas=()=>COL.arbol([...new Set(LIBROS.map(carpetaDe).filter(Boolean))]);
const enCarp=(m,c)=>COL.dentro(carpetaDe(m),c);

/* ---- filtros ---- */
const ESTADOS=[["","Todos"],["sin","Sin empezar"],["leyendo","Leyendo"],["para-leer","Para leer"],["terminados","Terminados"]];
const F0=()=>({est:"",col:"",carp:"",idi:"",sub:false});
const normF=f=>Object.assign(F0(),f&&typeof f==="object"?{est:String(f.est||""),col:String(f.col||""),carp:String(f.carp||""),idi:String(f.idi||""),sub:!!f.sub}:{});
const nFiltro=f=>f?["est","col","carp","idi"].filter(k=>f[k]).length+(f.sub?1:0):0;
const mismoF=(a,b)=>JSON.stringify(normF(a))===JSON.stringify(normF(b));
function pasaFiltro(m,f){
  if(!f)return true;
  if(f.est==="sin"&&!(esNuevo(m)&&!m.terminado))return false;
  if(f.est==="leyendo"&&(m.terminado||esNuevo(m)))return false;
  if(f.est==="para-leer"&&!(m.paraLeer&&!m.terminado))return false;
  if(f.est==="terminados"&&!m.terminado)return false;
  if(f.col&&!enCol(m,f.col))return false;
  if(f.carp&&!enCarp(m,f.carp))return false;
  if(f.idi&&(m.idioma||"").slice(0,2).toLowerCase()!==f.idi)return false;
  if(f.sub&&!NMARC.get(m.id))return false;
  return true;
}
const nombreIdioma=l=>{try{const n=new Intl.DisplayNames(["es"],{type:"language"}).of(l);return n.charAt(0).toUpperCase()+n.slice(1)}catch(e){return l}};
function textoFiltro(f){
  const t=[];if(!f)return "";
  if(f.est)t.push((ESTADOS.find(x=>x[0]===f.est)||[,""])[1]);
  if(f.col)t.push("Colección «"+f.col+"»");
  if(f.carp)t.push("Carpeta «"+f.carp+"»");
  if(f.idi)t.push(nombreIdioma(f.idi));
  if(f.sub)t.push("Con subrayados");
  return t.join(" · ");
}

/* ---- vistas guardadas: {id, n (nombre), f (filtro), t (fecha), borr (borrada)} ---- */
const vistasTodas=()=>store.get("bib.vistas",[]).filter(v=>v&&v.id);
const vistas=()=>vistasTodas().filter(v=>!v.borr).sort((a,b)=>a.n.localeCompare(b.n,"es"));
const vistaDe=id=>vistas().find(v=>v.id===id);
function guardaVista(v){const l=vistasTodas().filter(x=>x.id!==v.id);v.t=Date.now();l.push(v);store.set("bib.vistas",l);avisaCambio()}
function uneVistas(otras){
  if(!Array.isArray(otras))return;const m=new Map(vistasTodas().map(v=>[v.id,v]));
  otras.forEach(v=>{if(!v||!v.id)return;const y=m.get(v.id);if(!y||(+v.t||0)>(+y.t||0))m.set(v.id,{id:String(v.id),n:String(v.n||"Vista").slice(0,40),f:normF(v.f),t:+v.t||0,borr:!!v.borr})});
  store.set("bib.vistas",[...m.values()]);
}
function hojaGuardarVista(f,cuando){
  const h=abrirHoja("Guardar como vista",`<p class="hint">${esc(textoFiltro(f))}</p><label class="lab" for="vg-n">Nombre de la vista</label>
    <input type="text" id="vg-n" maxlength="40" placeholder="Por ejemplo: Ensayo pendiente" autocomplete="off">
    <p class="hint">Sale en la barra lateral y arriba de la biblioteca, y se va poniendo al día sola con tus libros.</p>`,
    `<button class="btn primario block" data-x="ok">Guardar la vista</button>`);
  setTimeout(()=>h.querySelector("#vg-n").focus(),60);
  const ok=()=>{const n=h.querySelector("#vg-n").value.trim().replace(/\s+/g," ");if(!n){h.querySelector("#vg-n").focus();return}
    const v={id:"v"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),n,f:normF(f)};guardaVista(v);cerrarHoja(true);
    if(cuando)cuando(v);irVista("vg",v.id);toast("Vista «"+n+"» guardada")};
  h.querySelector("[data-x=ok]").addEventListener("click",ok);
  h.querySelector("#vg-n").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();ok()}});
}

/* ---- hoja Filtrar ---- */
const VISTAS_LIB=["todo","para-leer","terminados","sin-col","col","carp","vg","aut","ser","buscar"];
function opcionesArbol(lista,elegida,vacio){
  return `<option value="">${esc(vacio)}</option>`+lista.map(c=>`<option value="${esc(c)}"${c===elegida?" selected":""}>${"   ".repeat(COL.nivel(c))}${esc(COL.nombre(c))}</option>`).join("");
}
function menuFiltro(btn){
  const f=FILTRO.f,cols=coleccionesDe(),carps=carpetas();
  const idiomas=[...new Set(LIBROS.map(m=>(m.idioma||"").slice(0,2).toLowerCase()).filter(Boolean))].sort((a,b)=>nombreIdioma(a).localeCompare(nombreIdioma(b),"es"));
  const base=()=>LIBROS.filter(m=>pasaBase(m));
  const cuenta=()=>base().filter(m=>pasaFiltro(m,f)).length;
  const enVg=FILTRO.vista==="vg"&&vistaDe(FILTRO.col);
  const h=abrirHoja(enVg?"Filtro de «"+esc(enVg.n)+"»":"Filtrar",`
    <div class="hint" id="fi-e">Estado</div><div class="chips envuelve" role="group" aria-labelledby="fi-e">${ESTADOS.map(([k,t])=>`<button data-est="${k}" aria-pressed="${f.est===k}">${t}</button>`).join("")}</div>
    ${cols.length?`<label class="lab" for="fi-c">Colección</label><select id="fi-c">${opcionesArbol(cols,f.col,"Cualquiera")}</select>`:""}
    ${carps.length?`<label class="lab" for="fi-p">Carpeta</label><select id="fi-p">${opcionesArbol(carps,f.carp,"Cualquiera")}</select>`:""}
    ${idiomas.length>1?`<label class="lab" for="fi-i">Idioma</label><select id="fi-i"><option value="">Cualquiera</option>${idiomas.map(l=>`<option value="${l}"${l===f.idi?" selected":""}>${esc(nombreIdioma(l))}</option>`).join("")}</select>`:""}
    <label class="casilla"><input type="checkbox" id="fi-s"${f.sub?" checked":""}> Solo los que tienen subrayados o notas</label>
    <p class="hint" id="fi-n" role="status"></p>`,
    `<button class="btn primario block" data-cerrar="1" id="fi-ver">Ver los libros</button>
     <div class="fila-b"><button class="btn" data-x="quitar">Quitar el filtro</button>${enVg?`<button class="btn" data-x="cambios">Guardar en la vista</button>`:`<button class="btn" data-x="guardar">Guardar como vista</button>`}</div>`,null,{ancla:btn});
  const pinta=()=>{const n=cuenta(),k=nFiltro(f);
    h.querySelector("#fi-n").textContent=(k?`${k} filtro${k===1?"":"s"} · `:"")+`se ven ${n} libro${n===1?"":"s"}`;
    h.querySelector("#fi-ver").textContent=n?`Ver ${n} libro${n===1?"":"s"}`:"Ver (ninguno)";
    h.querySelectorAll("[data-est]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.est===f.est));
    const g=h.querySelector("[data-x=guardar]");if(g)g.disabled=!k;
    store.set("bib.filtro",FILTRO.vista==="vg"?F0():f);pintaEstante()};
  h.addEventListener("click",e=>{
    const b=e.target.closest("[data-est]");if(b){f.est=b.dataset.est;pinta();return}
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="quitar"){Object.assign(f,F0());h.querySelectorAll("select").forEach(s=>s.value="");h.querySelector("#fi-s").checked=false;pinta()}
    else if(x.dataset.x==="guardar"){if(nFiltro(f))hojaGuardarVista({...f})}
    else if(x.dataset.x==="cambios"){const v=vistaDe(FILTRO.col);if(v){v.f=normF(f);guardaVista(v);cerrarHoja(true);pintaEstante();toast("Vista «"+v.n+"» guardada")}}
  });
  h.addEventListener("change",e=>{const id=e.target.id;
    if(id==="fi-c")f.col=e.target.value;else if(id==="fi-p")f.carp=e.target.value;else if(id==="fi-i")f.idi=e.target.value;else if(id==="fi-s")f.sub=e.target.checked;else return;pinta()});
  pinta();
}
// lo que muestra la vista (sin el filtro): para contar en la hoja Filtrar
function pasaBase(m){
  const v=FILTRO.vista;
  return v==="para-leer"?(m.paraLeer&&!m.terminado):v==="terminados"?!!m.terminado:v==="sin-col"?sinCol(m):v==="col"?enCol(m,FILTRO.col):v==="carp"?enCarp(m,FILTRO.col):v==="aut"?enAutor(m,FILTRO.col):v==="ser"?enSerie(m,FILTRO.col):true;
}
// Línea bajo las fichas: qué filtro hay puesto, con Guardar y Quitar (no depende del color: va escrito)
function pintaFiltroRes(n){
  const el=document.getElementById("filtro-res"),v=FILTRO.vista,k=nFiltro(FILTRO.f);
  if(!VISTAS_LIB.includes(v)||!LIBROS.length){el.innerHTML="";return}
  if(v==="vg"){const g=vistaDe(FILTRO.col);
    el.innerHTML=g&&!mismoF(g.f,FILTRO.f)?`<div class="filtro-res"><span>Has cambiado el filtro de esta vista.</span><button class="btn" data-fx="cambios">Guardar en la vista</button><button class="btn" data-fx="deshacer">Deshacer</button></div>`
      :g?`<div class="filtro-res"><span><b>Vista:</b> ${esc(textoFiltro(g.f)||"todos los libros")} · ${n} libro${n===1?"":"s"}</span></div>`:"";return}
  const rep=v==="sin-col"&&n&&!SEL.on?`<div class="filtro-res"><span>${n} libro${n===1?"":"s"} sin colección. Las de «Leídos en…» no cuentan.</span><button class="btn primario" data-fx="repasar">Repasar uno a uno</button></div>`:"";
  el.innerHTML=rep+(k?`<div class="filtro-res"><span><b>Filtro:</b> ${esc(textoFiltro(FILTRO.f))} · ${n} libro${n===1?"":"s"}</span><button class="btn" data-fx="guardar">Guardar como vista</button><button class="btn" data-fx="quitar">Quitar el filtro</button></div>`:"");
}
document.getElementById("filtro-res").addEventListener("click",e=>{const b=e.target.closest("[data-fx]");if(!b)return;const x=b.dataset.fx;
  if(x==="repasar")return abrirRepasoCols(LIBROS.filter(m=>pasaBase(m)&&pasaFiltro(m,FILTRO.f)).sort(ORDEN.comparador(FILTRO.orden,FILTRO.orden2)).map(m=>m.id));
  if(x==="quitar"){FILTRO.f=F0();store.set("bib.filtro",FILTRO.f);pintaEstante()}
  else if(x==="guardar")hojaGuardarVista({...FILTRO.f});
  else if(x==="cambios"){const v=vistaDe(FILTRO.col);if(v){v.f=normF(FILTRO.f);guardaVista(v);pintaEstante();toast("Vista guardada")}}
  else if(x==="deshacer"){const v=vistaDe(FILTRO.col);if(v){FILTRO.f=normF(v.f);pintaEstante()}}
});

/* ---- subcolecciones y subcarpetas: migas arriba y una ficha por cada una ---- */
function pintaSub(){
  const el=document.getElementById("b-sub"),v=FILTRO.vista;
  if((v==="aut"||v==="ser")&&LIBROS.length&&!SEL.on){el.innerHTML=migasGrupo(v);el.hidden=!el.innerHTML;return}
  if(!(v==="col"||v==="carp")||!LIBROS.length||SEL.on){el.innerHTML="";el.hidden=true;return}
  const lista=v==="col"?coleccionesDe():carpetas(),c=FILTRO.col,hijas=COL.hijas(lista,c),partes=c.split(SEP);
  const cuenta=x=>LIBROS.filter(m=>v==="col"?enCol(m,x):enCarp(m,x)).length;
  const migas=partes.length>1||v==="carp"?`<nav class="migas" aria-label="Dónde estás">${v==="carp"?`<span class="mig-c"><span data-i="carpeta"></span>Carpeta</span><span aria-hidden="true">›</span>`:""}${partes.map((p,i)=>{const r=partes.slice(0,i+1).join(SEP);
    return i<partes.length-1?`<button class="btn mig" data-sub="${esc(r)}">${esc(p)}</button><span aria-hidden="true">›</span>`:`<span class="mig-a" aria-current="page">${esc(p)}</span>`}).join("")}</nav>`:"";
  const tiles=hijas.length?`<div class="subs" role="group" aria-label="${v==="col"?"Colecciones de dentro":"Carpetas de dentro"}">${hijas.map(x=>{const n=cuenta(x);
    return `<button class="sub-b" data-sub="${esc(x)}"><span data-i="${v==="col"?"coleccion":"carpeta"}"></span><span class="sub-t"><b>${esc(COL.nombre(x))}</b><small>${n} libro${n===1?"":"s"}</small></span><span class="sub-f" aria-hidden="true">›</span></button>`}).join("")}</div>`:"";
  el.innerHTML=migas+tiles;el.hidden=!el.innerHTML;iconos(el);
}
document.getElementById("b-sub").addEventListener("click",e=>{const i=e.target.closest("[data-indice]");if(i)return irVista(i.dataset.indice,"",{sitio:true});const b=e.target.closest("[data-sub]");if(b)irVista(FILTRO.vista,b.dataset.sub)});

/* ---- elegir varios libros ---- */
const SEL={on:false,ids:new Set()};
function selEmpieza(id){SEL.on=true;SEL.ids=new Set(id?[id]:[]);document.body.classList.add("eligiendo");document.getElementById("barra-sel").hidden=false;pintaEstante();selPinta();
  setTimeout(()=>{const p=document.querySelector("#estante .lib-p");if(p)p.focus({preventScroll:true})},60)}
function selTermina(){if(!SEL.on)return;SEL.on=false;SEL.ids.clear();document.body.classList.remove("eligiendo");document.getElementById("barra-sel").hidden=true;pintaEstante();
  const b=document.getElementById("b-elegir");if(b&&!b.hidden)b.focus({preventScroll:true})}
const selVisibles=()=>[...document.querySelectorAll("#estante [data-abrir]")].map(b=>b.dataset.abrir);
const selLibros=()=>LIBROS.filter(m=>SEL.ids.has(m.id));
function selPinta(){
  if(!SEL.on)return;const n=SEL.ids.size,vis=selVisibles(),todos=vis.length&&vis.every(id=>SEL.ids.has(id)),l=selLibros();
  const bar=document.getElementById("barra-sel"),pl=l.filter(m=>!m.terminado),tPl=pl.length&&pl.every(m=>m.paraLeer),tTe=l.length&&l.every(m=>m.terminado);
  bar.innerHTML=`<div class="sel-a"><span id="sel-n" role="status">${n?`${n} libro${n===1?"":"s"} elegido${n===1?"":"s"}`:"Toca los libros que quieras elegir"}</span>
      <button class="btn" data-s="todos">${todos?"Ninguno":"Todos"}</button><button class="btn primario" data-s="listo">Listo</button></div>
    <div class="sel-b"><button class="btn" data-s="cols"${n?"":" disabled"}><span data-i="coleccion"></span><span>Colecciones</span></button>
      <button class="btn" data-s="paraleer"${pl.length?"":" disabled"}><span data-i="paraleer"></span><span>${tPl?"Quitar de Para leer":"Para leer"}</span></button>
      <button class="btn" data-s="terminado"${n?"":" disabled"}><span data-i="terminado"></span><span>${tTe?"No terminado":"Terminado"}</span></button>
      <button class="btn peligro" data-s="quitar"${n?"":" disabled"}><span data-i="cerrar"></span><span>Quitar</span></button></div>`;
  iconos(bar);
}
function selToca(id){if(SEL.ids.has(id))SEL.ids.delete(id);else SEL.ids.add(id);
  const b=document.querySelector(`#estante [data-abrir="${CSS.escape(id)}"]`);
  if(b){const on=SEL.ids.has(id);b.setAttribute("aria-pressed",on);b.closest(".lib").classList.toggle("elegido",on)}selPinta()}
async function selCambia(fn){for(const m of selLibros()){const r=await DB.get("libros",m.id);if(r&&fn(r)!==false)await DB.put("libros",r)}await renderBiblio();selPinta()}
document.getElementById("barra-sel").addEventListener("click",async e=>{const b=e.target.closest("[data-s]");if(!b||b.disabled)return;const x=b.dataset.s;
  if(x==="listo")return selTermina();
  if(x==="todos"){const vis=selVisibles();if(vis.every(id=>SEL.ids.has(id)))vis.forEach(id=>SEL.ids.delete(id));else vis.forEach(id=>SEL.ids.add(id));pintaEstante();selPinta();return}
  if(x==="paraleer"){const pl=selLibros().filter(m=>!m.terminado),quita=pl.every(m=>m.paraLeer);
    await selCambia(r=>{if(r.terminado)return false;r.paraLeer=!quita;r.estT=Date.now()});toast(`${pl.length} libro${pl.length===1?"":"s"} ${quita?"quitado"+(pl.length===1?"":"s")+" de":"añadido"+(pl.length===1?"":"s")+" a"} «Para leer»`);return}
  if(x==="terminado"){const l=selLibros(),quita=l.every(m=>m.terminado),ahora=Date.now();
    await selCambia(r=>{if(quita)r.terminado=0;else{if(r.terminado)return false;r.terminado=ahora;r.paraLeer=false}r.estT=ahora});toast(`${l.length} libro${l.length===1?"":"s"} ${quita?"ya no está"+(l.length===1?"":"n")+" en «Terminados»":"marcado"+(l.length===1?"":"s")+" como terminado"+(l.length===1?"":"s")}`);return}
  if(x==="cols")return selColecciones();
  if(x==="quitar")return selQuitar();
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&SEL.on&&document.getElementById("sheet").hidden){e.preventDefault();selTermina()}});
// Colecciones de varios libros: ✓ si están todos, «–» si solo algunos (casilla a medias)
function selColecciones(){
  const l=selLibros(),lista=coleccionesDe();
  const h=abrirHoja("Colecciones",`<p class="hint">${l.length} libro${l.length===1?"":"s"} elegido${l.length===1?"":"s"}. Una casilla a medias (–) quiere decir que solo están algunos; al tocarla entran todos.</p>
    <div class="col-l" id="sc-l"></div>
    <label class="lab" for="sc-n">Nueva colección</label><div class="busca-f"><input type="text" id="sc-n" maxlength="40" placeholder="Por ejemplo: Derecho, Novela…" autocomplete="off"><button class="btn" data-x="nueva">Añadir</button></div>`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`,()=>{renderBiblio().then(selPinta)});
  const pinta=()=>{const c=h.querySelector("#sc-l");
    c.innerHTML=lista.length?lista.map(x=>{const k=l.filter(m=>(m.colecciones||[]).includes(x)).length;
      return `<label style="--niv:${COL.nivel(x)}"><input type="checkbox" data-c="${esc(x)}"${k&&k===l.length?" checked":""}${k&&k<l.length?' data-medio="1"':""}> ${esc(COL.nombre(x))}${COL.nivel(x)?`<span class="sr">, dentro de ${esc(COL.padre(x))}</span>`:""}${k&&k<l.length?` <small>(${k} de ${l.length})</small>`:""}</label>`}).join(""):`<p class="hint">Todavía no hay colecciones. Crea la primera aquí abajo.</p>`;
    c.querySelectorAll("[data-medio]").forEach(i=>i.indeterminate=true)};
  const pon=async(c,dentro)=>{for(const m of l){const r=await DB.get("libros",m.id);if(!r)continue;const s=new Set(r.colecciones||[]);dentro?s.add(c):s.delete(c);r.colecciones=[...s];m.colecciones=r.colecciones;await DB.put("libros",r)}};
  h.addEventListener("change",async e=>{const c=e.target.dataset&&e.target.dataset.c;if(c==null)return;await pon(c,e.target.checked);pinta()});
  const nueva=async()=>{const i=h.querySelector("#sc-n"),v=COL.limpia(i.value);if(!v)return;colAlta(v);store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),v])]);
    if(!lista.includes(v))lista.push(v);lista.sort((a,b)=>a.localeCompare(b,"es"));i.value="";await pon(v,true);pinta();toast(`${l.length} libro${l.length===1?"":"s"} en «${v}»`)};
  h.querySelector("[data-x=nueva]").addEventListener("click",nueva);
  h.querySelector("#sc-n").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();nueva()}});
  pinta();
}
async function selQuitar(){
  const l=selLibros();let n=0;for(const m of l)n+=NMARC.get(m.id)||0;const conArch=l.filter(m=>!m.sinArchivo);
  const h=abrirHoja(`¿Quitar ${l.length} libro${l.length===1?"":"s"}?`,`<p>Se quitarán de tu biblioteca${nubeConectada()?", en este dispositivo y en los demás que tengas sincronizados":""}. Los archivos originales (en iCloud Drive o donde los tengas) no se tocan.</p>
    ${n?`<p>Entre todos tienen <b>${n}</b> subrayado${n===1?"":"s"}. Si los guardas, volverán solos cuando añadas otra vez esos mismos libros. Si los quitas, quedan ${PAPEL.DIAS} días en la Papelera.</p>`:""}
    ${conArch.length?`<p class="hint">Si solo quieres liberar sitio aquí, usa «Quitar solo de este dispositivo»: siguen en tu biblioteca, en gris.</p>`:""}`,
    (conArch.length?`<button class="btn block" data-q="aqui">Quitar solo de este dispositivo (${conArch.length})</button>`:"")+
    (n?`<button class="btn block primario" data-q="libro" style="margin-top:8px">Quitar y guardar los subrayados</button><button class="btn block peligro" data-q="todo" style="margin-top:8px">Quitar los libros y sus subrayados</button>`:`<button class="btn block peligro" data-q="todo" style="margin-top:8px">Sí, quitar ${l.length===1?"el libro":"los libros"}</button>`)+
    `<button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-q]");if(!b)return;const k=b.dataset.q;b.disabled=true;
    if(k==="aqui"){for(const m of conArch){await quitarArchivo(m.id);portadas.delete(m.id)}cerrarHoja(true);SEL.ids.clear();await renderBiblio();selPinta();toast(`${conArch.length} libro${conArch.length===1?"":"s"} quitado${conArch.length===1?"":"s"} de este dispositivo; siguen en tu biblioteca`);return}
    const todo=k==="todo",q=store.get("bib.quitados",{});
    for(const m of l){const r=await DB.get("libros",m.id);if(!r)continue;
      if(todo)delete q[m.id];else q[m.id]={titulo:r.titulo,pos:r.pos,prog:r.prog,resumen:r.resumen,marcadores:r.marcadores||[],colecciones:r.colecciones||[],paraLeer:!!r.paraLeer,terminado:r.terminado||0,estT:r.estT||0,cua:r.cua||null,fecha:Date.now(),quitado:1};
      store.set("bib.quitados",q);ponFuera(m.id);await DB.borrarLibro(m.id,todo);portadas.delete(m.id);
      if(todo&&PREF.lector.fsLibro[m.id]){delete PREF.lector.fsLibro[m.id];guardaPref()}}
    cerrarHoja(true);SEL.ids.clear();await renderBiblio();selPinta();toast(`${l.length} libro${l.length===1?"":"s"} quitado${l.length===1?"":"s"}${!todo&&n?"; sus subrayados quedan guardados":""}`)});
}
