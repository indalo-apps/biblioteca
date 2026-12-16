/* Biblioteca · red de seguridad (2.8). © 2026 Carlos Moreno Otto. Todos los derechos reservados.

   Para no perder nunca subrayados, notas, marcadores ni el progreso de lectura:
   1. Copias automáticas en este dispositivo (base de datos aparte, «biblioteca-copias», para no tocar la de los libros):
      una al día, una al actualizar la app (antes de que la versión nueva toque nada) y una antes de recuperar o fusionar.
      Solo subrayados, notas, posiciones y fichas (sin los libros), comprimidas.
   2. Historial en el servidor de sincronización (servidor › /historial): cada versión guardada del estado.
   3. «Recuperar lo que falta»: compara una copia con lo que hay ahora y devuelve solo lo que ya no está (subrayados,
      notas vacías que tenían texto, marcadores, introducción del resumen, fichas de libros quitados) y, si se quiere,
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
function segAbre(){
  if(SEG.db)return Promise.resolve(SEG.db);
  return new Promise((ok,no)=>{
    if(!window.indexedDB){no(new Error("sin indexedDB"));return}
    const r=indexedDB.open("biblioteca-copias",1);
    r.onupgradeneeded=()=>{r.result.createObjectStore("copias",{keyPath:"t"})};
    r.onsuccess=()=>{SEG.db=r.result;ok(SEG.db)};r.onerror=()=>no(r.error);
  });
}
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

/* ---------- Qué falta ahora respecto a una copia ---------- */
async function segPlan(j){
  const loc=new Map((await DB.todos("marcas")).map(m=>[m.id,m]));
  const libros=new Map((await DB.todos("libros")).map(l=>[l.id,l]));
  const p={marcas:[],notas:[],marcadores:[],intros:[],fichas:[],paginas:[]};
  for(const m of j.marcas||[]){if(!m||!m.id||!m.libro)continue;const l=loc.get(m.id);
    if(!l)p.marcas.push(m);
    else if(m.nota&&!(l.nota||"").trim())p.notas.push({...l,nota:m.nota})}
  for(const c of j.libros||[]){if(!c||!c.id)continue;const l=libros.get(c.id);
    if(!l){p.fichas.push(c);continue}
    const ya=new Set((l.marcadores||[]).map(x=>x.id));
    (c.marcadores||[]).filter(x=>x&&x.id&&!ya.has(x.id)).forEach(x=>p.marcadores.push({libro:c.id,m:x}));
    const ci=((c.resumen||{}).intro||"").trim();if(ci&&!((l.resumen||{}).intro||"").trim())p.intros.push({libro:c.id,intro:c.resumen.intro});
    if(c.pos&&(+c.prog||0)>(+l.prog||0)+0.005)p.paginas.push({libro:c.id,titulo:l.titulo,pos:c.pos,prog:+c.prog,ahora:+l.prog||0})}
  // (los subrayados de libros que ya no están también vuelven: se guardan y aparecen al añadir otra vez el libro)
  p.total=p.marcas.length+p.notas.length+p.marcadores.length+p.intros.length+p.fichas.length;
  return p;
}
async function segAplica(p,conPaginas){
  await segCopia("antes");
  const ahora=Date.now();
  // subrayados y notas: cambiarMarcas los sella con la hora de ahora y los quita de «bib.borradas»
  if(p.marcas.length||p.notas.length)await DB.cambiarMarcas([...p.marcas.map(m=>({...m})),...p.notas],[]);
  const porLibro=new Map();
  const toca=id=>{if(!porLibro.has(id))porLibro.set(id,{mk:[],intro:null,pag:null});return porLibro.get(id)};
  p.marcadores.forEach(x=>toca(x.libro).mk.push({...x.m,mod:ahora}));
  p.intros.forEach(x=>{toca(x.libro).intro=x.intro});
  if(conPaginas)p.paginas.forEach(x=>{toca(x.libro).pag=x});
  if(porLibro.size){
    const b=store.get("bib.borradas",{});
    for(const [id,c] of porLibro){const l=await DB.get("libros",id);if(!l)continue;
      if(c.mk.length){c.mk.forEach(x=>delete b[x.id]);l.marcadores=[...(l.marcadores||[]),...c.mk]}
      if(c.intro!=null){l.resumen=Object.assign({},l.resumen||{},{intro:c.intro,mod:ahora})}
      if(c.pag){l.pos=c.pag.pos;l.prog=c.pag.prog;l.ultimo=ahora}
      if(L&&L.id===id)Object.assign(L,{marcadores:l.marcadores,resumen:l.resumen},c.pag?{pos:l.pos,prog:l.prog,ultimo:ahora}:{});
      await DB.put("libros",l)}
    store.set("bib.borradas",b);
  }
  // libros que ya no están: vuelven a la biblioteca sin archivo (2.9), con su página, marcadores y resumen; para leerlos, se elige su archivo.
  // «anadido» de ahora: cuentan como añadidos otra vez, así un «quitado» antiguo de otro dispositivo no los vuelve a quitar
  for(const l of p.fichas){quitaFuera(l.id);const q=store.get("bib.quitados",{});if(q[l.id]){delete q[l.id];store.set("bib.quitados",q)}
    await DB.put("libros",{...fichaDe(l),anadido:ahora})}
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
    <p class="hint">Si se ha borrado algo que no querías (subrayados, notas, marcadores o la página por la que ibas), elige una copia de antes. Se te enseña qué falta y solo se recupera eso: <b>lo que tienes ahora no se toca</b>.</p>
    <h3>En este dispositivo</h3>
    ${loc.length?`<ul class="seg-l">${loc.map(filaL).join("")}</ul>`:`<p class="hint">Aún no hay copias automáticas: la primera se hace hoy.</p>`}
    <p class="hint">Se guardan solas: una al día, otra cada vez que la app se actualiza y otra antes de recuperar o fusionar. Guardan subrayados, notas, marcadores y páginas, no los libros.</p>
    <h3>En tu servidor</h3>
    <div id="seg-srv">${nubeConectada()?`<p class="hint" role="status">Cargando el historial…</p>`:`<p class="hint">Conecta este dispositivo en «Sincronizar entre dispositivos» para ver aquí el historial del servidor.</p>`}</div>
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
  const fila=(n,t)=>n?`<li>${t}</li>`:"";
  const nada=!p.total&&!p.paginas.length;
  const h=abrirHoja("Copia de "+esc(titulo),nada?`<p>✓ No falta nada: todo lo que había en esa copia sigue en tu biblioteca.</p>`:`
    ${p.total?`<p>Comparada con lo que tienes ahora, en esa copia hay:</p><ul class="seg-plan">
      ${fila(p.marcas.length,segPl(p.marcas.length,"subrayado que ya no está","subrayados que ya no están"))}
      ${fila(p.notas.length,segPl(p.notas.length,"nota que ahora está vacía","notas que ahora están vacías"))}
      ${fila(p.marcadores.length,segPl(p.marcadores.length,"marcador que ya no está","marcadores que ya no están"))}
      ${fila(p.intros.length,segPl(p.intros.length,"introducción de resumen que ahora está vacía","introducciones de resumen que ahora están vacías"))}
      ${fila(p.fichas.length,segPl(p.fichas.length,"libro que ya no está en la biblioteca (vuelve, con su página y marcadores; para leerlo, elige su archivo)","libros que ya no están en la biblioteca (vuelven, con su página y marcadores; para leerlos, elige sus archivos)"))}
    </ul>`:`<p>No falta ningún subrayado, nota ni marcador.</p>`}
    ${p.paginas.length?`<label class="seg-pag"><input type="checkbox" id="seg-pag"> Volver también a la página más avanzada de esa copia en ${segPl(p.paginas.length,"libro","libros")}: ${p.paginas.slice(0,4).map(x=>`«${esc(x.titulo)}» (${Math.round(x.prog*100)} % en vez de ${Math.round(x.ahora*100)} %)`).join(", ")}${p.paginas.length>4?"…":""}</label>`:""}
    <p class="hint">Lo que tienes ahora no se toca. Antes de recuperar se guarda otra copia automática, por si acaso.</p>`,
    `${nada?"":`<button class="btn primario block" data-x="seg-ok">Recuperar lo que falta</button>`}
     <button class="btn block" data-x="seg-json" style="margin-top:8px">Guardar esta copia como archivo (.json)</button>
     <button class="btn block" data-cerrar="1" style="margin-top:8px">${nada?"Cerrar":"Cancelar"}</button>`);
  h.addEventListener("click",async e=>{
    const b=e.target.closest("[data-x]");if(!b)return;
    if(b.dataset.x==="seg-json"){await entregar(new Blob([JSON.stringify(j)],{type:"application/json"}),"Biblioteca copia "+new Date(j.fecha||Date.now()).toISOString().slice(0,10)+".json");return}
    if(b.dataset.x==="seg-ok"){b.disabled=true;const pg=!!(h.querySelector("#seg-pag")||{}).checked;
      try{await segAplica(p,pg);cerrarHoja(true);
        const partes=[];if(p.marcas.length)partes.push(segPl(p.marcas.length,"subrayado","subrayados"));if(p.notas.length)partes.push(segPl(p.notas.length,"nota","notas"));
        if(p.marcadores.length)partes.push(segPl(p.marcadores.length,"marcador","marcadores"));if(p.fichas.length)partes.push(segPl(p.fichas.length,"ficha de libro","fichas de libros"));
        if(pg&&p.paginas.length)partes.push(segPl(p.paginas.length,"página","páginas"));
        toast("Recuperado: "+(partes.join(", ")||"lo que faltaba"))}
      catch(err){b.disabled=false;toast("No se ha podido recuperar: "+(err.message||"error"))}}
  });
}

/* Copia del día al volver a la app */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")setTimeout(()=>segDiaria(),4000)});
