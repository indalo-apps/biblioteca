/* Biblioteca · red de seguridad (2.8). © 2026 Carlos Moreno Otto. Todos los derechos reservados.

   Para no perder nunca subrayados, notas, marcadores ni el progreso de lectura:
   1. Copias automáticas en este dispositivo (base de datos aparte, «biblioteca-copias», para no tocar la de los libros):
      una al día, una al actualizar la app (antes de que la versión nueva toque nada) y una antes de recuperar o fusionar.
      Solo subrayados, notas, posiciones y fichas (sin los libros), comprimidas.
   2. Historial en el servidor de sincronización (servidor › /historial): cada versión guardada del estado.
   3. «Recuperar lo que falta»: compara una copia con lo que hay ahora y devuelve solo lo que ya no está y se marca (SEG_CLASES:
      subrayados, notas, marcadores, resúmenes, fichas de libros, cuadernos, vocabulario, colecciones…) y, si se quiere,
      la página más avanzada. Lo que hay ahora no se toca ni se borra. Lo recuperado se sella con la hora actual
      para que la sincronización lo lleve a los demás dispositivos y no lo vuelvan a borrar.
   Este archivo va antes que app.js: solo usa DB, datosCopia, etc. cuando se le llama. */
"use strict";
const SEG={
  MAX:{diaria:7,actualizacion:3,antes:5},
  NOMBRE:{diaria:"Copia del día",actualizacion:"Al actualizar la app",antes:"Antes de recuperar o fusionar"},
  db:null
};
// Comprimir aquí mismo (no depende de nube.js, que se carga después)
async function segComprime(t){if(typeof CompressionStream!=="function")return new TextEncoder().encode(t);
  return new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer())}
async function segDescomprime(b){const u=new Uint8Array(b);
  if(u[0]===0x1f&&u[1]===0x8b)return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  return new TextDecoder().decode(u)}
const segAbre=()=>idbAbre("biblioteca-copias",1,d=>{d.createObjectStore("copias",{keyPath:"t"})});
function segTx(modo,fn){return segAbre().then(d=>new Promise((ok,no)=>{const t=d.transaction("copias",modo),s=t.objectStore("copias");let res;
  const q=fn(s);if(q)q.onsuccess=()=>{res=q.result};t.oncomplete=()=>ok(res);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)}))}
const segLista=async()=>((await segTx("readonly",s=>s.getAll()))||[]).sort((a,b)=>b.t-a.t);

// Guarda una copia automática. motivo: "diaria" | "actualizacion" | "antes". de: versión anterior (al actualizar)
async function segCopia(motivo,de){
  try{
    const j=await datosCopia();
    const datos=await segComprime(JSON.stringify(j));
    const n={libros:j.libros.length,marcas:j.marcas.length,notas:j.marcas.filter(m=>m.nota).length,marcadores:j.libros.reduce((a,l)=>a+(l.marcadores||[]).length,0)};
    const t=Date.now();
    await segTx("readwrite",s=>s.put({t,motivo,de:de||"",version:VERSION,n,datos}));
    // se conservan las últimas de cada tipo
    const todas=await segLista(),borrar=[],cuenta={};
    for(const c of todas){cuenta[c.motivo]=(cuenta[c.motivo]||0)+1;if(cuenta[c.motivo]>(SEG.MAX[c.motivo]||3))borrar.push(c.t)}
    if(borrar.length)await segTx("readwrite",s=>{borrar.forEach(k=>s.delete(k))});
    if(motivo==="diaria")store.set("bib.seg-diaria",t);
    return true;
  }catch(e){return false}
}
async function segDatos(c){return JSON.parse(await segDescomprime(c.datos))}
// Una copia al día, como mucho (al abrir la app o al volver a ella)
function segDiaria(){if(Date.now()-store.get("bib.seg-diaria",0)>20*3600e3)return segCopia("diaria");return Promise.resolve(false)}

/* ---------- Qué falta ahora respecto a una copia ----------
   3.30: también cuadernos, vocabulario, Wikipedia, notas y valoración de cada libro, resúmenes de capítulo, colecciones, etiquetas y
   vistas guardadas: iban en la copia, pero no se miraban. Cada clase lleva su casilla. Colecciones, etiquetas y vistas salen sin
   marcar: suelen faltar porque se les cambió el nombre o se quitaron a propósito. */
const segTiene=x=>!!String(x||"").trim();
const SEG_CLASES=[   // [clase, uno, varios, ¿marcada?]
  ["marcas","subrayado que ya no está","subrayados que ya no están",1],["notas","nota que ahora está vacía","notas que ahora están vacías",1],
  ["marcadores","marcador que ya no está","marcadores que ya no están",1],["intros","introducción de resumen que ahora está vacía","introducciones de resumen que ahora están vacías",1],
  ["caps","resumen de capítulo que ahora está vacío","resúmenes de capítulo que ahora están vacíos",1],
  ["cuas","libro con sus notas o su valoración, ahora vacías","libros con sus notas o su valoración, ahora vacías",1],
  ["fichas","libro que ya no está en la biblioteca (vuelve, con su página y marcadores; para leerlo, elige su archivo)","libros que ya no están en la biblioteca (vuelven, con su página y marcadores; para leerlos, elige sus archivos)",1],
  ["cuad","cuaderno que ya no está","cuadernos que ya no están",1],["frag","fragmento o nota que ya no está en su cuaderno","fragmentos o notas que ya no están en su cuaderno",1],
  ["vocab","palabra del vocabulario que ya no está","palabras del vocabulario que ya no están",1],["wiki","artículo de Wikipedia que ya no está","artículos de Wikipedia que ya no están",1],
  ["etiq","subrayado con etiquetas que ya no lleva","subrayados con etiquetas que ya no llevan",0],["cols","libro que estaba en alguna colección más","libros que estaban en alguna colección más",0],
  ["vistas","vista guardada que ya no está","vistas guardadas que ya no están",0]];
async function segPlan(j){
  const loc=new Map((await DB.todos("marcas")).map(m=>[m.id,m]));
  const libros=new Map((await DB.todos("libros")).map(l=>[l.id,l]));
  const p={paginas:[]};for(const c of SEG_CLASES)p[c[0]]=[];
  const arr=x=>Array.isArray(x)?x.filter(Boolean):[];
  for(const m of j.marcas||[]){if(!m||!m.id||!m.libro)continue;const l=loc.get(m.id);
    if(!l)p.marcas.push(m);
    else{if(m.nota&&!(l.nota||"").trim())p.notas.push({id:m.id,nota:m.nota});
      const et=arr(m.etiq).filter(t=>!arr(l.etiq).some(y=>plano(y)===plano(t)));if(et.length)p.etiq.push({id:m.id,etiq:et})}}
  for(const c of j.libros||[]){if(!c||!c.id)continue;const l=libros.get(c.id);
    if(!l){p.fichas.push(c);continue}
    const ya=new Set((l.marcadores||[]).map(x=>x.id));
    (c.marcadores||[]).filter(x=>x&&x.id&&!ya.has(x.id)).forEach(x=>p.marcadores.push({libro:c.id,m:x}));
    const ci=((c.resumen||{}).intro||"").trim();if(ci&&!((l.resumen||{}).intro||"").trim())p.intros.push({libro:c.id,intro:c.resumen.intro});
    const kc=(c.resumen||{}).caps,kl=(l.resumen||{}).caps||{};if(kc&&typeof kc==="object")for(const [k,v] of Object.entries(kc))if(segTiene(v)&&!segTiene(kl[k]))p.caps.push({libro:c.id,k,v});
    const cu=c.cua||{},lu=l.cua||{},qn=segTiene(cu.n)&&!segTiene(lu.n),qv=+cu.v>0&&!(+lu.v>0);if(qn||qv)p.cuas.push({libro:c.id,...(qn?{n:String(cu.n)}:{}),...(qv?{v:+cu.v}:{})});
    const co=arr(c.colecciones).filter(x=>!(l.colecciones||[]).includes(x));if(co.length)p.cols.push({libro:c.id,cols:co});
    if(c.pos&&(+c.prog||0)>(+l.prog||0))p.paginas.push({libro:c.id,titulo:l.titulo,pos:c.pos,prog:+c.prog,ahora:+l.prog||0})}
  // (los subrayados de libros que ya no están también vuelven: se guardan y aparecen al añadir otra vez el libro)
  const falta=(copia,ahora)=>{const ya=new Set(ahora.map(x=>x.id));return arr(copia).filter(x=>typeof x.id==="string"&&!ya.has(x.id))};
  const cu=cdTodos();p.cuad=falta(j.cuad,cu).filter(c=>Array.isArray(c.it));
  for(const c of arr(j.cuad)){const l=cu.find(x=>x.id===c.id);if(l&&Array.isArray(c.it))p.frag.push(...falta(c.it,l.it||[]).map(x=>({c:c.id,x})))}
  p.vocab=falta(j.vocab,vocTodas()).filter(v=>typeof v.w==="string");p.wiki=falta(j.wiki,wkTodas());
  p.vistas=[...falta(arr(j.vistas).filter(v=>!v.borr),vistas()).map(v=>({v,de:"lib"})),...falta(arr(j.ngVistas).filter(v=>!v.borr),ngVistas()).map(v=>({v,de:"ng"}))];
  p.total=SEG_CLASES.reduce((t,c)=>t+p[c[0]].length,0);
  return p;
}
// clases: las que se recuperan (de serie, las que salen marcadas)
async function segAplica(p,conPaginas,clases){
  await segCopia("antes");
  const quiere=new Set(clases||SEG_CLASES.filter(c=>c[3]).map(c=>c[0])),de=k=>quiere.has(k)?p[k]:[],ahora=Date.now();
  // subrayados, notas y etiquetas, sobre lo que haya ahora: cambiarMarcas los sella con la hora de ahora y los quita de «bib.borradas»
  const puts=new Map(de("marcas").map(m=>[m.id,{...m}]));
  const marca=async id=>{if(!puts.has(id)){const m=await DB.get("marcas",id);if(m)puts.set(id,m)}return puts.get(id)};
  for(const x of de("notas")){const m=await marca(x.id);if(m&&!segTiene(m.nota))m.nota=x.nota}
  for(const x of de("etiq")){const m=await marca(x.id);if(m)m.etiq=etqUnicas([...(m.etiq||[]),...x.etiq])}
  if(puts.size)await DB.cambiarMarcas([...puts.values()],[]);
  const porLibro=new Map();
  const toca=id=>{if(!porLibro.has(id))porLibro.set(id,{mk:[],caps:[],cols:[],intro:null,cua:null,pag:null});return porLibro.get(id)};
  de("marcadores").forEach(x=>toca(x.libro).mk.push({...x.m,mod:ahora}));
  de("intros").forEach(x=>{toca(x.libro).intro=x.intro});
  de("caps").forEach(x=>toca(x.libro).caps.push(x));de("cuas").forEach(x=>{toca(x.libro).cua=x});de("cols").forEach(x=>toca(x.libro).cols.push(...x.cols));
  if(conPaginas)p.paginas.forEach(x=>{toca(x.libro).pag=x});
  if(porLibro.size){
    const b=store.get("bib.borradas",{});porLibro.forEach(c=>c.mk.forEach(x=>delete b[x.id]));store.set("bib.borradas",b);
    const nc=[...new Set([...porLibro.values()].flatMap(c=>c.cols))],hay=store.get("bib.colecciones",[]);
    nc.filter(c=>!colViva(c)||!hay.includes(c)).forEach(colAlta);if(nc.length)store.set("bib.colecciones",[...new Set([...hay,...nc])]);
    for(const [id,c] of porLibro){
      const l=await DB.parche(id,r=>{
        if(c.mk.length){const ya=new Set((r.marcadores||[]).map(x=>x.id));r.marcadores=[...(r.marcadores||[]),...c.mk.filter(x=>!ya.has(x.id))]}
        if(c.intro!=null||c.caps.length){const s=Object.assign({},r.resumen||{},{mod:ahora});if(c.intro!=null)s.intro=c.intro;if(c.caps.length){s.caps={...(s.caps||{})};c.caps.forEach(x=>{s.caps[x.k]=x.v})}r.resumen=s}
        if(c.cua)r.cua={t:ahora,v:c.cua.v||(r.cua&&r.cua.v)||0,n:c.cua.n||(r.cua&&r.cua.n)||""};
        if(c.cols.length)r.colecciones=[...new Set([...(r.colecciones||[]),...c.cols])];
        if(c.pag){r.pos=c.pag.pos;r.prog=c.pag.prog;r.ultimo=ahora}});
      if(l&&L&&L.id===id){Object.assign(L,{marcadores:l.marcadores,resumen:l.resumen,cua:l.cua,colecciones:l.colecciones},c.pag?{pos:l.pos,prog:l.prog,ultimo:ahora}:{});L._f=fotoL(L)}}
  }
  // libros que ya no están: vuelven a la biblioteca sin archivo (2.9), con su página, marcadores y resumen; para leerlos, se elige su archivo.
  // «anadido» de ahora: cuentan como añadidos otra vez, así un «quitado» antiguo de otro dispositivo no los vuelve a quitar
  for(const l of de("fichas")){quitaFuera(l.id);const q=store.get("bib.quitados",{});if(q[l.id]){delete q[l.id];store.set("bib.quitados",q)}
    await DB.put("libros",{...fichaDe(l),anadido:ahora})}
  // cuadernos, palabras, artículos y vistas: vuelven como un cambio de ahora y se quitan de sus listas de borrados
  const sinBorr=(k,l)=>{const b=store.get(k,{});l.forEach(x=>delete b[x.id]);store.set(k,b)};
  de("cuad").forEach(c=>cdRecupera({...c,q:{},it:c.it.map(x=>({...x,u:ahora}))}));
  const fr=new Map();de("frag").forEach(x=>{if(!fr.has(x.c))fr.set(x.c,[]);fr.get(x.c).push(x.x)});
  fr.forEach((l,id)=>cdCambia(id,z=>{const ya=new Set(z.it.map(x=>x.id));for(const x of l){if(ya.has(x.id))continue;if(z.q)delete z.q[x.id];z.it.push({...x,u:ahora})}}));
  if(de("vocab").length){sinBorr("bib.vocab-borr",p.vocab);const ya=new Set(vocTodas().map(v=>v.id));vocGuarda([...vocTodas(),...p.vocab.filter(v=>!ya.has(v.id)).map(v=>({...v,mod:ahora}))])}
  if(de("wiki").length){sinBorr("bib.wiki-borr",p.wiki);const ya=new Set(wkTodas().map(w=>w.id));wkGuarda([...wkTodas(),...p.wiki.filter(w=>!ya.has(w.id)).map(w=>({...w,mod:ahora}))])}
  for(const x of de("vistas")){const v={...x.v,t:ahora};delete v.borr;if(x.de==="lib")guardaVista(v);else ngVistasGuarda([...ngVistasTodas().filter(y=>y.id!==v.id),v])}
  if(typeof nubeCambio==="function")nubeCambio();
  await renderBiblio();if(L)await recargaMarcasLector();
}

/* ---------- Ventanas ---------- */
const segFecha=t=>{const d=new Date(t),hoy=new Date();
  const h=d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
  if(d.toDateString()===hoy.toDateString())return "Hoy, "+h;
  const ay=new Date(hoy);ay.setDate(hoy.getDate()-1);if(d.toDateString()===ay.toDateString())return "Ayer, "+h;
  return d.toLocaleDateString("es-ES",{weekday:"short",day:"numeric",month:"long"})+", "+h};
const segPl=(n,s,p)=>n+" "+(n===1?s:p);

async function segPersistida(){try{return !!(navigator.storage&&navigator.storage.persisted&&await navigator.storage.persisted())}catch(e){return false}}

async function abrirCopiasAuto(){
  const loc=await segLista().catch(()=>[]);
  const persist=await segPersistida();
  const filaL=c=>`<li class="seg-f"><div><b>${esc(segFecha(c.t))}</b><div class="hint">${esc(SEG.NOMBRE[c.motivo]||"Copia")}${c.motivo==="actualizacion"&&c.de?" (desde la "+esc(c.de)+")":""} · ${segPl(c.n.marcas,"subrayado","subrayados")}, ${segPl(c.n.libros,"libro","libros")}</div></div>
    <button class="btn" data-segl="${c.t}">Ver qué falta<span class="sr"> de la copia de ${esc(segFecha(c.t))}</span></button></li>`;
  const h=abrirHoja("Recuperar lo perdido",`
    <p class="hint">Si se ha borrado algo que no querías (subrayados, notas, cuadernos, vocabulario, colecciones, marcadores o la página por la que ibas), elige una copia de antes. Se te enseña qué falta y recuperas lo que marques: <b>lo que tienes ahora no se toca</b>.</p>
    <h3>En este dispositivo</h3>
    ${loc.length?`<ul class="seg-l">${loc.map(filaL).join("")}</ul>`:`<p class="hint">Aún no hay copias automáticas: la primera se hace hoy.</p>`}
    <p class="hint">Se guardan solas: una al día, otra cada vez que la app se actualiza y otra antes de recuperar o fusionar. Guardan todo menos los archivos de los libros.</p>
    <h3>En tu servidor</h3>
    <div id="seg-srv">${nubeConectada()?`<p class="hint" role="status">Cargando el historial…</p>`:`<p class="hint">Conecta este dispositivo en «Sincronizar» para ver aquí el historial del servidor.</p>`}</div>
    <p class="hint seg-pers">${persist?icono("candado")+"Este dispositivo tiene el almacenamiento protegido: el navegador no lo vaciará por su cuenta.":"Consejo: en el iPhone y el iPad, usa Biblioteca desde el icono de la pantalla de inicio. Así Safari no borra tus datos aunque pases semanas sin abrirla."}</p>`,
    `<button class="btn primario block" data-cerrar="1">Cerrar</button>`);
  const cargaSrv=async()=>{
    const caja=h.querySelector("#seg-srv");if(!caja||!nubeConectada())return;
    try{const vs=await nubeHistorial();if(!document.contains(caja))return;
      caja.innerHTML=vs.length?`<ul class="seg-l">${vs.slice(0,40).map(v=>`<li class="seg-f"><div><b>${esc(segFecha(v.fecha))}</b><div class="hint">Versión ${v.v} del servidor</div></div>
        <button class="btn" data-segs="${v.v}">Ver qué falta<span class="sr"> de la versión ${v.v}</span></button></li>`).join("")}</ul>`
        :`<p class="hint">El servidor aún no tiene historial: empieza a guardarlo desde esta versión.</p>`}
    catch(e){caja.innerHTML=`<p class="hint">No se ha podido leer el historial del servidor (${esc(e.message||"sin conexión")}).</p>`}};
  cargaSrv();
  h.addEventListener("click",async e=>{
    const bl=e.target.closest("[data-segl]"),bs=e.target.closest("[data-segs]");if(!bl&&!bs)return;
    const b=bl||bs;b.disabled=true;
    try{
      let j,titulo;
      if(bl){const c=loc.find(x=>String(x.t)===bl.dataset.segl);j=await segDatos(c);titulo=segFecha(c.t)}
      else{const r=await nubeEstadoDe(+bs.dataset.segs);j=r.j;titulo=segFecha(r.fecha||Date.now())+" (servidor)"}
      if(!j||j.app!=="biblioteca")throw new Error("La copia no se puede leer.");
      await verPlan(j,titulo);
    }catch(err){toast(err.message||"No se ha podido abrir la copia");b.disabled=false}
  });
}
async function verPlan(j,titulo){
  const p=await segPlan(j);
  const filas=SEG_CLASES.filter(c=>p[c[0]].length).map(([k,uno,varios,si])=>`<li><label class="casilla"><input type="checkbox" data-sg="${k}"${si?" checked":""}> <span>${p[k].length.toLocaleString("es-ES")} ${p[k].length===1?uno:varios}</span></label></li>`).join("");
  const nada=!p.total&&!p.paginas.length,sueltas=SEG_CLASES.some(c=>!c[3]&&p[c[0]].length);
  const h=abrirHoja("Copia de "+esc(titulo),nada?`<p>✓ No falta nada: todo lo que había en esa copia sigue en tu biblioteca.</p>`:`
    ${p.total?`<p>Comparada con lo que tienes ahora, en esa copia hay esto. Marca lo que quieras recuperar:</p><ul class="seg-plan">${filas}</ul>
      ${sueltas?`<p class="hint">Las colecciones, las etiquetas y las vistas salen sin marcar: puede que les cambiaras el nombre o las quitaras a propósito.</p>`:""}`:`<p>No falta nada de lo que había en esa copia.</p>`}
    ${p.paginas.length?`<label class="seg-pag"><input type="checkbox" id="seg-pag"> Volver también a la página más avanzada de esa copia en ${segPl(p.paginas.length,"libro","libros")}: ${p.paginas.slice(0,4).map(x=>`«${esc(x.titulo)}» (${Math.round(x.prog)} % en vez de ${Math.round(x.ahora)} %)`).join(", ")}${p.paginas.length>4?"…":""}</label>`:""}
    <p class="hint">Lo que tienes ahora no se toca. Antes de recuperar se guarda otra copia automática, por si acaso.</p>`,
    `${nada?"":`<button class="btn primario block" data-x="seg-ok">Recuperar lo que falta</button>`}
     <button class="btn block" data-x="seg-json" style="margin-top:8px">Guardar esta copia como archivo (.json)</button>
     <button class="btn block" data-cerrar="1" style="margin-top:8px">${nada?"Cerrar":"Cancelar"}</button>`);
  const elegidas=()=>[...h.querySelectorAll("[data-sg]:checked")].map(x=>x.dataset.sg),mira=()=>{const b=h.querySelector("[data-x=seg-ok]"),g=h.querySelector("#seg-pag");if(b)b.disabled=!elegidas().length&&!(g&&g.checked)};
  h.addEventListener("change",mira);mira();
  h.addEventListener("click",async e=>{
    const b=e.target.closest("[data-x]");if(!b)return;
    if(b.dataset.x==="seg-json"){await entregar(new Blob([JSON.stringify(j)],{type:"application/json"}),"Biblioteca copia "+hoyK(new Date(j.fecha||Date.now()))+".json");return}
    if(b.dataset.x==="seg-ok"){b.disabled=true;const pg=!!(h.querySelector("#seg-pag")||{}).checked;
      try{const cl=elegidas();await segAplica(p,pg,cl);cerrarHoja(true);
        const NOM={marcas:["subrayado","subrayados"],notas:["nota","notas"],marcadores:["marcador","marcadores"],fichas:["ficha de libro","fichas de libros"],cuad:["cuaderno","cuadernos"],vocab:["palabra","palabras"]};
        const partes=cl.filter(k=>NOM[k]).map(k=>segPl(p[k].length,...NOM[k])),otras=cl.filter(k=>!NOM[k]).reduce((t,k)=>t+p[k].length,0);
        if(otras)partes.push(partes.length?segPl(otras,"cosa más","cosas más"):segPl(otras,"cosa","cosas"));
        if(pg&&p.paginas.length)partes.push(segPl(p.paginas.length,"página","páginas"));
        toast("Recuperado: "+(partes.join(", ")||"lo que faltaba"))}
      catch(err){b.disabled=false;toast("No se ha podido recuperar: "+(err.message||"error"))}}
  });
}

/* Copia del día al volver a la app */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")setTimeout(()=>segDiaria(),4000)});
