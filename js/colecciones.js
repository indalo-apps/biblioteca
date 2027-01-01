/* Biblioteca · ordenar las colecciones y repasar los libros sin colección (3.31). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   - colCambia(mapa): la única manera de cambiar rutas de colecciones (unir, mover, renombrar, borrar). «mapa» da la ruta nueva
     de cada una, o null si se borra, y devuelve la función que lo deshace.
   - Ordenar colecciones: una lista con todas, para elegir varias y unirlas, meterlas dentro de otra o borrarlas.
   - Sin colección: vista «sin-col» y repaso libro a libro. Las «Leídos en AAAA» no cuentan como colección.
   Se carga después de estante.js y comparte con él las variables globales. */
"use strict";
const plLib=n=>`${n} libro${n===1?"":"s"}`,plCol=n=>`${n} ${n===1?"colección":"colecciones"}`;
// dar de alta después de una baja en el mismo milisegundo: la fecha de alta tiene que ser mayor (colViva)
function colRevive(l){const a=store.get("bib.col-alta",{}),f=store.get("bib.col-fuera",{});l.forEach(c=>{a[c]=Math.max(Date.now(),(f[c]||0)+1)});store.set("bib.col-alta",a)}
function colRetira(l){const a=store.get("bib.col-alta",{}),f=store.get("bib.col-fuera",{});l.forEach(c=>{f[c]=Math.max(Date.now(),a[c]||0)});store.set("bib.col-fuera",f)}

async function colCambia(mapa){
  const todas=coleccionesDe(),antes=new Set(todas),cambia=todas.filter(c=>mapa(c)!==c),cam=new Set(cambia);
  if(!cambia.length)return null;
  const destinos=[...new Set(cambia.map(mapa).filter(Boolean))],reg=store.get("bib.colecciones",[]),orden=colOrden();
  const foto={libros:new Map(),vistas:[],vista:FILTRO.vista,col:FILTRO.col,f:{...FILTRO.f}};
  const uno=c=>cam.has(c)?mapa(c):c,uniq=l=>[...new Set(l.filter(Boolean))];
  const deshaz=async()=>{
    const nuevas=destinos.filter(c=>!antes.has(c));colRetira(nuevas);colRevive(cambia);
    for(const [id,x] of foto.libros)await DB.parche(id,r=>{const s=new Set(r.colecciones||[]);x.pon.forEach(c=>s.delete(c));x.quita.forEach(c=>s.add(c));r.colecciones=[...s]});
    store.set("bib.colecciones",uniq([...store.get("bib.colecciones",[]).filter(c=>!nuevas.includes(c)),...reg]));
    store.set("bib.col-orden",{l:orden.l,t:Date.now()});
    for(const v of foto.vistas){const g=vistaDe(v.id);if(g){g.f=v.f;guardaVista(g)}}
    FILTRO.vista=foto.vista;FILTRO.col=foto.col;FILTRO.f=foto.f;colGuardaSitio();
    avisaCambio();await renderBiblio()};
  colRetira(cambia);colRevive(destinos);
  try{
    for(const m of LIBROS)if((m.colecciones||[]).some(c=>cam.has(c)))await DB.parche(m.id,r=>{const l=r.colecciones||[],n=uniq(l.map(uno));
      foto.libros.set(m.id,{quita:l.filter(c=>!n.includes(c)),pon:n.filter(c=>!l.includes(c))});r.colecciones=n});
  }catch(x){await deshaz();throw x}
  store.set("bib.colecciones",uniq([...reg.map(uno),...destinos]));
  if(orden.l.some(c=>cam.has(c)))store.set("bib.col-orden",{l:uniq(orden.l.map(uno)),t:Date.now()});
  // los filtros y las vistas que miraban una de ellas pasan a la nueva (o se quedan sin colección)
  for(const g of vistas())if(g.f.col&&cam.has(g.f.col)){foto.vistas.push({id:g.id,f:{...g.f}});g.f.col=uno(g.f.col)||"";guardaVista(g)}
  if(FILTRO.f.col&&cam.has(FILTRO.f.col))FILTRO.f.col=uno(FILTRO.f.col)||"";
  if(FILTRO.vista==="col"){let c=FILTRO.col;while(c&&uno(c)===null)c=COL.padre(c);c=c?uno(c):"";FILTRO.col=c;if(!c)FILTRO.vista="todo"}
  colGuardaSitio();avisaCambio();await renderBiblio();
  return {deshaz,libros:foto.libros.size,cambia:cambia.length};
}
function colGuardaSitio(){store.set("bib.filtro",FILTRO.vista==="vg"?F0():FILTRO.f);store.set("bib.col",FILTRO.col);store.set("bib.vista",FILTRO.vista)}

/* ---- qué ruta toma cada colección en cada acción ---- */
const colArriba=l=>l.filter(c=>!l.some(x=>x!==c&&COL.dentro(c,x)));   // si está elegida una y también la de fuera, manda la de fuera
const COLMAPA={
  borrar:l=>c=>l.some(x=>COL.dentro(c,x))?null:c,
  // la elegida más cercana manda: «Derecho» y «Derecho › Civil» en «Leyes» van las dos a «Leyes»
  unir:(l,a)=>c=>c===a?c:colUneA(l,a,c),
  mover:(l,a)=>{const s=colArriba(l);return c=>{const x=s.find(y=>COL.dentro(c,y));return x?COL.junta(a,COL.nombre(x))+c.slice(x.length):c}},
};
function colUneA(l,a,c){const x=l.filter(y=>y!==a&&COL.dentro(c,y)).sort((p,q)=>q.length-p.length)[0];return x?a+c.slice(x.length):c}

/* ---- Ordenar colecciones ---- */
const OC={sel:new Set(),modo:"lista",orden:"sitio",q:"",pila:[]};
function abrirOrdenaCols(btn){
  OC.sel=new Set();OC.modo="lista";OC.q="";OC.pila=[];
  const h=abrirHoja("Ordenar colecciones",`<div id="oc"></div>`,`<div id="oc-pie">…</div>`,null,{clase:"h-oc"});
  const $o=h.querySelector("#oc"),$p=h.querySelector("#oc-pie");
  const n=c=>LIBROS.filter(m=>enCol(m,c)).length;
  const lista=()=>{const q=plano(OC.q.trim());let l=coleccionesDe().filter(c=>!q||plano(c).includes(q));
    if(OC.orden==="pocos"){const k=new Map(l.map(c=>[c,n(c)]));l=l.sort((a,b)=>k.get(a)-k.get(b)||a.localeCompare(b,"es"))}return l};
  const elegidas=()=>coleccionesDe().filter(c=>OC.sel.has(c));
  const titulo=t=>{h.querySelector("#sh-t").textContent=t};
  const pintaL=()=>{const plana=OC.orden==="pocos"||!!OC.q.trim(),l=lista();
    h.querySelector("#oc-l").innerHTML=l.length?l.map(c=>{const k=n(c);
      return `<label style="--niv:${plana?0:COL.nivel(c)}"><input type="checkbox" data-c="${esc(c)}"${OC.sel.has(c)?" checked":""}> <span class="oc-n">${esc(plana?c:COL.nombre(c))}${!plana&&COL.nivel(c)?`<span class="sr">, dentro de ${esc(COL.padre(c))}</span>`:""}</span><small>${plLib(k)}</small></label>`}).join(""):`<p class="hint">${OC.q?"Ninguna colección con ese nombre.":"Todavía no hay colecciones."}</p>`};
  const pintaPie=()=>{const k=elegidas().length,u=OC.pila.at(-1);
    $p.innerHTML=`<p class="hint" id="oc-k" role="status">${k?`${plCol(k)} ${k===1?"elegida":"elegidas"}`:"Elige una o varias colecciones"}</p>
      <div class="oc-b"><button class="btn" data-oc="unir"${k?"":" disabled"}>Unir…</button><button class="btn" data-oc="mover"${k?"":" disabled"}>Meter dentro…</button><button class="btn peligro" data-oc="borrar"${k?"":" disabled"}>Borrar…</button></div>
      ${u?`<button class="btn block" data-oc="deshacer">Deshacer: ${esc(u.t)}</button>`:""}`};
  const verLista=foco=>{OC.modo="lista";titulo("Ordenar colecciones");
    const cols=coleccionesDe(),pocas=cols.filter(c=>!esColAnio(c)&&n(c)<=2).length;
    $o.innerHTML=`${cols.length>8?`<input type="search" id="oc-q" placeholder="Buscar una colección" aria-label="Buscar una colección" autocomplete="off" value="${esc(OC.q)}">`:""}
      <div class="seg mini oc-s" role="group" aria-label="Orden de la lista"><button data-ocs="sitio" aria-pressed="${OC.orden==="sitio"}">En su sitio</button><button data-ocs="pocos" aria-pressed="${OC.orden==="pocos"}">Con menos libros primero</button></div>
      ${pocas?`<button class="btn block" data-oc="pocas">Elegir las que tienen dos libros o menos (${pocas})</button>`:""}
      <div class="col-l" id="oc-l"></div>`;
    pintaL();pintaPie();if(foco)setTimeout(()=>{const b=h.querySelector("[data-oc=deshacer]")||h.querySelector("#oc-q")||h.querySelector(".xbtn");b?.focus({preventScroll:true})},40)};
  // lo que va a pasar, dicho con números
  const resumen=()=>{const l=elegidas(),el=h.querySelector("#oc-r"),ok=h.querySelector("[data-oc=hacer]"),d=OC.modo==="borrar"?null:destino();
    if(OC.modo!=="borrar"&&d===undefined){el.textContent="";ok.disabled=true;return}
    const m=mapaDe(d),cols=coleccionesDe(),cam=cols.filter(c=>m(c)!==c),s=new Set(cam),lib=LIBROS.filter(b=>(b.colecciones||[]).some(c=>s.has(c))).length;
    ok.disabled=!cam.length;
    if(!cam.length){el.textContent=OC.modo==="mover"?"Ya están ahí.":"Elige otra colección: solo está ella misma.";return}
    if(OC.modo==="borrar"){const dentro=cam.length-l.length;el.textContent=`Se ${cam.length===1?"borra":"borran"} ${plCol(cam.length)}${dentro>0?` (${dentro} de dentro)`:""}. ${lib?`${lib===1?"El libro que tiene sigue":`Los ${lib} libros que tienen siguen`} en la biblioteca.`:"No tienen libros."}`;return}
    if(OC.modo==="unir"){const t=LIBROS.filter(b=>(b.colecciones||[]).some(c=>{const x=m(c);return x&&COL.dentro(x,d)})).length;el.textContent=`«${d}» se queda con ${plLib(t)}.`+(cam.some(c=>COL.nivel(m(c))>COL.nivel(d))?" Las colecciones que había dentro pasan a estar dentro de ella.":"");return}
    const ya=colArriba(l).map(c=>COL.junta(d,COL.nombre(c))).filter((x,i,a)=>(cols.includes(x)&&!s.has(x))||a.indexOf(x)!==i);
    el.textContent=`${plCol(colArriba(l).length)} ${d?`dentro de «${d}»`:"en el primer nivel"}, con ${plLib(lib)}.`+(ya.length?` Atención: ${[...new Set(ya)].map(x=>"«"+x+"»").join(", ")} ya existe y se ${ya.length===1?"unirá":"unirán"}.`:"")};
  const mapaDe=d=>OC.modo==="borrar"?COLMAPA.borrar(elegidas()):COLMAPA[OC.modo](elegidas(),d);
  // undefined: falta elegir; "": primer nivel (solo al mover)
  const destino=()=>{const s=h.querySelector("#oc-d").value;if(s==="+"){const x=COL.limpia(h.querySelector("#oc-nn").value);return x||undefined}
    if(s==="")return undefined;return s==="/"?"":s};
  const verPaso=modo=>{OC.modo=modo;const l=elegidas(),cols=coleccionesDe();titulo({unir:"Unir colecciones",mover:"Meter dentro de otra",borrar:"¿Borrar estas colecciones?"}[modo]);
    const vale=modo==="unir"?cols.filter(c=>!l.some(x=>x!==c&&COL.dentro(c,x))):cols.filter(c=>!l.some(x=>COL.dentro(c,x)));
    const mas=modo==="unir"?l.slice().sort((a,b)=>n(b)-n(a)).find(c=>vale.includes(c)):"";
    $o.innerHTML=`<ul class="oc-e">${l.map(c=>`<li>${esc(c)} <small>${plLib(n(c))}</small></li>`).join("")}</ul>
      ${modo==="borrar"?"":`<label class="lab" for="oc-d">${modo==="unir"?"Unirlas en":"Meterlas dentro de"}</label><select id="oc-d"><option value="">Elige…</option>${modo==="mover"?`<option value="/">Ninguna (primer nivel)</option>`:""}<option value="+">Una colección nueva…</option>${vale.map(c=>`<option value="${esc(c)}"${l.length>1&&c===mas?" selected":""}>${esc(c)}</option>`).join("")}</select>
      <div id="oc-nc" hidden><label class="lab" for="oc-nn">Nombre de la colección nueva</label><input type="text" id="oc-nn" maxlength="40" autocomplete="off"></div>`}
      <p id="oc-r" class="oc-r" role="status"></p>`;
    $p.innerHTML=`<div class="fila-b"><button class="btn" data-oc="volver">Volver</button><button class="btn ${modo==="borrar"?"peligro":"primario"}" data-oc="hacer">${{unir:"Unir",mover:"Mover",borrar:"Borrar"}[modo]}</button></div>`;
    resumen();setTimeout(()=>(h.querySelector("#oc-d")||h.querySelector("[data-oc=volver]"))?.focus({preventScroll:true}),40)};
  const hacer=async b=>{const l=elegidas(),modo=OC.modo,d=modo==="borrar"?null:destino();if(d===undefined)return;b.disabled=true;
    let r;try{r=await colCambia(mapaDe(d))}catch(x){toast("No se ha podido guardar; las colecciones siguen como estaban");verLista(true);return}
    if(r){const t={unir:`unir en «${d}»`,mover:d?`meter dentro de «${d}»`:"pasar al primer nivel",borrar:`borrar ${plCol(r.cambia)}`}[modo];OC.pila.push({t,f:r.deshaz});
      anuncia({unir:`Unidas en «${d}»`,mover:"Colecciones movidas",borrar:`${plCol(r.cambia)} ${r.cambia===1?"borrada":"borradas"}`}[modo])}
    OC.sel.clear();if(document.contains(h))verLista(true)};
  h.addEventListener("input",e=>{if(e.target.id==="oc-q"){OC.q=e.target.value;pintaL()}else if(e.target.id==="oc-nn")resumen()});
  h.addEventListener("change",e=>{const c=e.target.dataset.c;
    if(c!=null){e.target.checked?OC.sel.add(c):OC.sel.delete(c);pintaPie()}
    else if(e.target.id==="oc-d"){const nu=e.target.value==="+";h.querySelector("#oc-nc").hidden=!nu;if(nu)h.querySelector("#oc-nn").focus();resumen()}});
  h.addEventListener("click",async e=>{const s=e.target.closest("[data-ocs]");
    if(s){OC.orden=s.dataset.ocs;h.querySelectorAll("[data-ocs]").forEach(x=>x.setAttribute("aria-pressed",x===s));pintaL();return}
    const b=e.target.closest("[data-oc]");if(!b||b.disabled)return;const x=b.dataset.oc;
    if(x==="pocas"){coleccionesDe().filter(c=>!esColAnio(c)&&n(c)<=2).forEach(c=>OC.sel.add(c));OC.orden="pocos";OC.q="";verLista();return}
    if(x==="volver")return verLista(true);
    if(x==="hacer")return hacer(b);
    if(x==="deshacer"){b.disabled=true;const u=OC.pila.pop();try{await u.f();anuncia("Deshecho")}catch(_){toast("No se ha podido deshacer")}OC.sel.clear();if(document.contains(h))verLista(true);return}
    verPaso(x)});
  verLista();
}

/* ---- Sin colección: vista y repaso libro a libro ---- */
const colTema=m=>(m.colecciones||[]).filter(c=>!esColAnio(c)&&colViva(c));
const sinCol=m=>!colTema(m).length;
function abrirRepasoCols(ids){
  let i=0;const hechos=new Set(),cola=ids.slice();if(!cola.length)return;
  const h=abrirHoja("Sin colección",`<div id="rc"></div>`,`<div class="fila-b"><button class="btn" data-rc="ant">Anterior</button><button class="btn primario" data-rc="sig">Saltar</button></div>`,()=>{renderBiblio()},{clase:"h-rc"});
  const $r=h.querySelector("#rc"),ant=h.querySelector("[data-rc=ant]"),sig=h.querySelector("[data-rc=sig]");
  let m=null,suyas=new Set();
  const boton=()=>{ant.disabled=!i;const fin=i>=cola.length;sig.textContent=fin?"Terminar":suyas.size?"Siguiente":"Saltar"};
  const chip=c=>`<button data-rcc="${esc(c)}" aria-pressed="${suyas.has(c)}">${esc(c)}</button>`;
  const pinta=foco=>{
    if(i>=cola.length){m=null;suyas=new Set();$r.innerHTML=`<div class="rc-fin"><h3 tabindex="-1" id="rc-t">Repaso terminado</h3><p>${hechos.size?`${plLib(hechos.size)} ya ${hechos.size===1?"tiene":"tienen"} colección.`:"No has puesto colección a ninguno."}${cola.length-hechos.size?` ${cola.length-hechos.size===1?"Queda 1":`Quedan ${cola.length-hechos.size}`} sin colección.`:""}</p></div>`}
    else{m=LIBROS.find(x=>x.id===cola[i]);
      if(!m){cola.splice(i,1);return pinta(foco)}
      suyas=new Set(colTema(m));const cols=coleccionesDe().filter(c=>!esColAnio(c)),au=plano(m.autor||"");
      const aut=au?[...new Set(LIBROS.filter(x=>x.id!==m.id&&plano(x.autor||"")===au).flatMap(colTema))]:[];
      $r.innerHTML=`<div class="rc-l"><div class="rc-p">${portadaHtml(m,true)}</div><div class="rc-d"><p class="hint">${i+1} de ${cola.length}</p><h3 tabindex="-1" id="rc-t">${esc(m.titulo)}</h3><p>${esc(m.autor||"")}</p></div></div>
        ${aut.length?`<div class="hint" id="rc-a">De este autor ya tienes en</div><div class="chips envuelve" role="group" aria-labelledby="rc-a">${aut.map(chip).join("")}</div>`:""}
        <div class="hint" id="rc-c">Tus colecciones</div><div class="chips envuelve" role="group" aria-labelledby="rc-c" id="rc-cols">${cols.filter(c=>!aut.includes(c)).map(chip).join("")}</div>
        <label class="lab" for="rc-n">Nueva colección</label><div class="busca-f"><input type="text" id="rc-n" maxlength="40" autocomplete="off"><button class="btn" data-rc="nueva">Añadir</button></div>`;
      diferirPortadas($r)}
    boton();const sh=$r.closest(".sheet");if(sh)sh.scrollTop=0;
    if(foco)h.querySelector("#rc-t").focus({preventScroll:true})};
  const pon=async(c,si)=>{const id=m.id;si?suyas.add(c):suyas.delete(c);
    m.colecciones=si?[...new Set([...(m.colecciones||[]),c])]:(m.colecciones||[]).filter(x=>x!==c);
    suyas.size?hechos.add(id):hechos.delete(id);boton();
    try{await DB.parche(id,r=>{const s=new Set(r.colecciones||[]);si?s.add(c):s.delete(c);r.colecciones=[...s]})}catch(x){toast("No se ha podido guardar")}};
  const nueva=()=>{const n=h.querySelector("#rc-n"),c=COL.limpia(n.value);if(!c||!m)return;
    if(!coleccionesDe().includes(c)){colRevive([c]);store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),c])]);avisaCambio()}
    pon(c,true);pinta();h.querySelector("#rc-n").focus({preventScroll:true});anuncia("Añadido a «"+c+"»")};
  h.addEventListener("click",e=>{const c=e.target.closest("[data-rcc]");
    if(c){const si=c.getAttribute("aria-pressed")!=="true";c.setAttribute("aria-pressed",si);pon(c.dataset.rcc,si);return}
    const b=e.target.closest("[data-rc]");if(!b||b.disabled)return;
    if(b.dataset.rc==="nueva")return nueva();
    if(b.dataset.rc==="ant"){i--;pinta(true);return}
    if(i>=cola.length)return cerrarHoja();i++;pinta(true)});
  h.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="rc-n"){e.preventDefault();nueva()}});
  pinta();
}

/* ---- 3.32 · Las colecciones en el móvil: una lista con buscador (donde se ve la barra lateral no hace falta) ---- */
function abrirColecciones(){
  const cols=coleccionesDe(),G=[["Tus colecciones","col",cols.filter(c=>!esColAnio(c))],["Por año","col",cols.filter(esColAnio).reverse()],["Carpeta de libros","carp",carpetas()]].filter(g=>g[2].length);
  const k=new Map(G.flatMap(([,v,l])=>l.map(c=>[v+c,LIBROS.filter(m=>v==="col"?enCol(m,c):enCarp(m,c)).length]))),total=G.reduce((a,g)=>a+g[2].length,0);
  const h=abrirHoja("Colecciones",`${total>8?`<input type="search" id="lc-q" placeholder="Buscar una colección" aria-label="Buscar una colección" autocomplete="off">`:""}<div id="lc"></div>`,
    cols.length?`<button class="btn block" data-lco="1">Ordenar colecciones</button>`:null,null,{clase:"h-lc"});
  const pinta=q=>{const p=plano(q.trim());
    const t=G.map(([n,v,l],i)=>{const s=l.filter(c=>!p||plano(c).includes(p));if(!s.length)return "";
      return `<h3 id="lc-${i}">${n}</h3><ul class="lc-l" aria-labelledby="lc-${i}">${s.map(c=>{const on=FILTRO.vista===v&&FILTRO.col===c,x=k.get(v+c);
        return `<li><button data-lc="${esc(c)}" data-lcv="${v}" style="--niv:${p?0:COL.nivel(c)}"${on?' aria-current="true"':""}><span class="lc-v" aria-hidden="true">${on?"✓":""}</span><span class="lc-n">${esc(p?c:COL.nombre(c))}${!p&&COL.nivel(c)?`<span class="sr">, dentro de ${esc(COL.padre(c))}</span>`:""}</span><small>${x}<span class="sr"> libro${x===1?"":"s"}</span></small></button></li>`}).join("")}</ul>`}).join("");
    h.querySelector("#lc").innerHTML=t||`<p class="hint" role="status">Ninguna colección con ese nombre.</p>`};
  pinta("");
  h.addEventListener("input",e=>{if(e.target.id==="lc-q")pinta(e.target.value)});
  h.addEventListener("click",e=>{
    if(e.target.closest("[data-lco]")){cerrarHoja(true);abrirOrdenaCols();return}
    const b=e.target.closest("[data-lc]");if(!b)return;const {lc,lcv}=b.dataset;cerrarHoja(true);irVista(lcv,lc);
    const f=document.querySelector("#b-cols [data-cols]");if(f)f.focus({preventScroll:true})});
}
