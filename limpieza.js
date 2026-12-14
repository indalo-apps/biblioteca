/* Biblioteca · Limpiar la biblioteca (2.38). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Una hoja con cuatro apartados, pensada para bibliotecas grandes (por ejemplo, tras importar de Libros de Apple):
   - Libros repetidos: mismo título y autor (sin mayúsculas, tildes, artículo inicial ni lo que va entre paréntesis).
   - Libros sin portada: busca en Open Library y Apple Books, enseña lo encontrado y pone solo las portadas que se marquen.
   - Autores escritos de varias maneras («Robert Greene», «Greene, Robert», «ROBERT GREENE»): se unen en la que se elija.
   - Libros sin archivo en este dispositivo, agrupados por la carpeta donde están.
   Lo que se cambia va por los caminos de siempre: «Datos del libro» (ed, viaja y gana el cambio más reciente) y «Quitar»
   (los subrayados se guardan y vuelven si se añade otra vez el libro). Se carga después de app.js. */
"use strict";
const LIMP={abiertos:new Set(["rep"]),max:{rep:40,aut:40},portadas:null,buscando:false,parar:false};

/* ---------- claves para comparar ---------- */
const limpTitulo=t=>plano(String(t||"").replace(/\([^)]*\)|\[[^\]]*\]/g," "))
  .replace(/[^a-z0-9ñç ]+/g," ").replace(/\s+/g," ").trim().replace(/^(el|la|los|las|lo|un|una|the|a|an|le|les|il|der|die|das) /,"");
// «García Márquez, Gabriel», «Gabriel García Márquez» y «G. García Márquez» no son lo mismo; las dos primeras sí
function claveAutor(a){
  let s=plano(a).replace(/[.\-'’·]/g," ").replace(/\s+/g," ").trim();
  const c=s.split(/\s*,\s*/);if(c.length===2&&c[0]&&c[1])s=c[1]+" "+c[0];
  const o=[];let ini="";
  for(const w of s.split(" ").filter(Boolean)){if(w.length===1)ini+=w;else{if(ini){o.push(ini);ini=""}o.push(w)}}
  if(ini)o.push(ini);
  return o.sort().join(" ");
}

/* ---------- lo que hay que mirar ---------- */
function limpRepetidos(){
  const g=new Map();
  for(const m of LIBROS){const t=limpTitulo(m.titulo);if(!t)continue;const k=t+"|"+claveAutor(autoresDe(m)[0]||"");
    if(!g.has(k))g.set(k,[]);g.get(k).push(m)}
  return [...g.values()].filter(l=>l.length>1).sort((a,b)=>a[0].titulo.localeCompare(b[0].titulo,"es"));
}
const limpSinPortada=()=>LIBROS.filter(m=>portadaPropia(m)===null&&!m.portada).sort((a,b)=>a.titulo.localeCompare(b.titulo,"es"));
function limpAutores(){
  const g=new Map();
  for(const m of LIBROS)for(const a of autoresDe(m)){const t=a.trim();if(!t)continue;const k=claveAutor(t);if(!k)continue;
    if(!g.has(k))g.set(k,new Map());const v=g.get(k);v.set(t,(v.get(t)||0)+1)}
  return [...g.values()].filter(v=>v.size>1).map(v=>[...v.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"es")))
    .sort((a,b)=>a[0][0].localeCompare(b[0][0],"es"));
}
function limpSinArchivo(){
  const g=new Map();
  for(const m of LIBROS.filter(x=>x.sinArchivo)){const u=(m.ubic||"").trim();if(!g.has(u))g.set(u,[]);g.get(u).push(m)}
  return [...g.entries()].sort((a,b)=>(!a[0])-(!b[0])||b[1].length-a[1].length||a[0].localeCompare(b[0],"es"))
    .map(([u,l])=>[u,l.sort((a,b)=>a.titulo.localeCompare(b.titulo,"es"))]);
}

/* ---------- cambiar los datos del libro como en «Datos del libro» ---------- */
async function cambiaEd(id,camb,p){
  const x=await DB.get("libros",id);if(!x)return null;
  const o=Object.assign({},x.ed&&x.ed.o),f=Object.assign({},x.ed&&x.ed.f);
  for(const k of Object.keys(camb||{})){if(o[k]===undefined)o[k]=x[k]===undefined?"":x[k];
    if(String(camb[k]??"")===String(o[k]??""))delete f[k];else f[k]=camb[k]}
  const ed={t:Date.now(),f,o};const pp=p!==undefined?p:portadaPropia(x);if(pp!==null)ed.p=pp;
  Object.assign(x,o,f);x.ed=ed;await DB.put("libros",x);if(typeof aplicaL==="function")aplicaL(x);
  if(p!==undefined){const u=portadas.get(id);if(u&&u.startsWith("blob:"))URL.revokeObjectURL(u);portadas.delete(id)}
  return x;
}

/* ---------- la hoja ---------- */
const limpFecha=t=>t?new Date(t).toLocaleDateString("es-ES",{day:"numeric",month:"short",year:"numeric"}):"";
function limpCopia(m){
  const n=NMARC.get(m.id)||0,d=[m.autor||"",n?n+" subrayado"+(n===1?"":"s"):"sin subrayados",textoProgreso(m)];
  const al=m.alta||m.anadido;if(al)d.push("añadido el "+limpFecha(al));
  if(m.sinArchivo)d.push("sin archivo aquí");if(m.archivo)d.push("«"+m.archivo+"»");
  return `<li class="lp-c" data-lid="${esc(m.id)}"><span class="lp-por" aria-hidden="true">${portadaHtml(m)}</span>
    <span class="lp-t"><b>${esc(m.titulo)}</b><small>${esc(d.filter(Boolean).join(" · "))}</small></span>
    <span class="lp-b"><button class="btn" data-lp="abrir" aria-label="Abrir «${esc(m.titulo)}»">Abrir</button><button class="btn peligro" data-lp="quitar" aria-label="Quitar «${esc(m.titulo)}»">Quitar</button></span></li>`;
}
function limpSeccion(k,titulo,estado,cuerpo){
  return `<details class="aj-d lp-d" data-lps="${k}"${LIMP.abiertos.has(k)?" open":""}><summary><span class="aj-t">${titulo}</span><span class="aj-e">${esc(estado)}</span></summary><div class="aj-c">${cuerpo}</div></details>`;
}
function limpCuerpo(){
  const rep=limpRepetidos(),sp=limpSinPortada(),aut=limpAutores(),sa=limpSinArchivo(),nsa=sa.reduce((t,x)=>t+x[1].length,0);
  const r1=rep.length?`<p class="hint">Libros con el mismo título y el mismo autor. Mira cuál tiene tus subrayados antes de quitar el otro. Al quitar uno, sus subrayados se guardan y vuelven si lo añades otra vez.</p>
      <ul class="lp-l">${rep.slice(0,LIMP.max.rep).map(g=>`<li class="lp-g"><ul class="lp-cs">${g.map(limpCopia).join("")}</ul></li>`).join("")}</ul>
      ${rep.length>LIMP.max.rep?`<button class="btn block" data-lp="mas-rep">Mostrar más (${rep.length-LIMP.max.rep} sin ver)</button>`:""}`
    :`<p class="hint">✓ No hay libros repetidos.</p>`;
  const r2=sp.length?`<p class="hint">Se busca cada libro por su título y su autor en Open Library y en Apple Books (se envía solo eso a openlibrary.org y a itunes.apple.com). Luego eliges qué portadas poner: no se cambia nada sin que lo marques.</p>
      <div id="lp-port">${limpPortadasHTML(sp)}</div>`
    :`<p class="hint">✓ Todos tus libros tienen portada.</p>`;
  const r3=aut.length?`<p class="hint">El mismo autor escrito de varias maneras sale repetido en «Autores». Elige cómo quieres que se escriba y toca «Unir»: se cambia en «Datos del libro» de cada libro, en todos tus dispositivos.</p>
      <ul class="lp-l">${aut.slice(0,LIMP.max.aut).map((v,i)=>`<li class="lp-a"><fieldset><legend class="sr">Cómo escribir este autor</legend>${v.map(([a,n],j)=>`<label class="lp-r"><input type="radio" name="lpa${i}" value="${esc(a)}"${j===0?" checked":""}><span>${esc(a)} <small>${n} libro${n===1?"":"s"}</small></span></label>`).join("")}</fieldset>
        <button class="btn" data-lp="unir" data-lpa="${i}">Unir</button></li>`).join("")}</ul>
      ${aut.length>LIMP.max.aut?`<button class="btn block" data-lp="mas-aut">Mostrar más (${aut.length-LIMP.max.aut} sin ver)</button>`:""}`
    :`<p class="hint">✓ Cada autor está escrito de una sola manera.</p>`;
  const r4=nsa?`<p class="hint">Agrupados por dónde está su archivo. Elige los archivos de una carpeta (puedes elegir todos a la vez) y cada uno se une solo a su libro.</p>
      <ul class="lp-l">${sa.map(([u,l],i)=>`<li class="lp-f"><details><summary><b>${u?"📍 "+esc(u):"Sin apuntar dónde está"}</b> <small>${l.length} libro${l.length===1?"":"s"}</small></summary>
        <ul class="lp-ft">${l.slice(0,200).map(m=>`<li>${esc(m.titulo)}${m.archivo?` <small>«${esc(m.archivo)}»</small>`:""}</li>`).join("")}${l.length>200?`<li class="hint">… y ${l.length-200} más</li>`:""}</ul></details>
        <label class="btn">Elegir archivos<input type="file" accept=".epub,.pdf,application/epub+zip,application/pdf" multiple data-lpf="${i}" hidden></label></li>`).join("")}</ul>`
    :`<p class="hint">✓ Todos tus libros tienen su archivo en este dispositivo.</p>`;
  LIMP.aut=aut;
  return limpSeccion("rep","Libros repetidos",rep.length?rep.length+" caso"+(rep.length===1?"":"s"):"Ninguno",r1)
    +limpSeccion("port","Libros sin portada",sp.length?String(sp.length):"Ninguno",r2)
    +limpSeccion("aut","Autores escritos de varias maneras",aut.length?String(aut.length):"Ninguno",r3)
    +limpSeccion("arch","Libros sin archivo aquí",nsa?String(nsa):"Ninguno",r4);
}
function limpEstado(){const n=limpRepetidos().length+limpAutores().length;return n?n+" por revisar":"Al día"}

/* ---------- portadas en lote ---------- */
function limpPortadasHTML(sp){
  const P=LIMP.portadas;
  if(!P)return `<button class="btn block primario" data-lp="buscar-p">Buscar portadas para ${sp.length} libro${sp.length===1?"":"s"}</button>`;
  const hechos=P.res.size,en=P.ids.filter(id=>P.res.get(id)&&P.res.get(id).r),sin=P.ids.filter(id=>P.res.has(id)&&!(P.res.get(id)||{}).r);
  const lb=id=>LIBROS.find(x=>x.id===id)||{titulo:"",autor:""};
  const marc=en.filter(id=>P.res.get(id).ok).length;
  return `<p class="hint" role="status" id="lp-pe">${LIMP.buscando?`Buscando… ${hechos} de ${P.ids.length}`:`Encontradas ${en.length} de ${P.ids.length}.`}${sin.length?` No se ha encontrado nada para ${sin.length}.`:""}</p>
    ${LIMP.buscando?`<button class="btn block" data-lp="parar-p">Parar</button>`:""}
    ${en.length?`<p class="hint">Marcadas las que parecen del mismo libro. Revísalas: toca una para marcarla o desmarcarla.</p>
    <ul class="lp-pl">${en.map(id=>{const x=P.res.get(id),m=lb(id);return `<li><label class="lp-p"><input type="checkbox" data-lpc="${esc(id)}"${x.ok?" checked":""}>
      <img src="${esc(x.r.mini)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}</small><small>${x.r.fuente==="ab"?"Apple Books":"Open Library"}: ${esc(corto(x.r.titulo,80))}${x.r.autor?" · "+esc(corto(x.r.autor,50)):""}</small></span></label></li>`}).join("")}</ul>
    ${LIMP.buscando?"":`<button class="btn block primario" data-lp="poner-p"${marc?"":" disabled"}>Poner ${marc} portada${marc===1?"":"s"}</button>`}`:""}
    ${!LIMP.buscando&&sin.length?`<details class="lp-sin"><summary>Sin resultado (${sin.length})</summary><ul class="lp-ft">${sin.map(id=>`<li>${esc(lb(id).titulo)}</li>`).join("")}</ul><p class="hint">Prueba con el ISBN en «Datos del libro» (botón ··· del libro) o pon una imagen tuya.</p></details>`:""}`;
}
const parecido=(a,b)=>{const x=limpTitulo(a),y=limpTitulo(b);if(!x||!y)return false;const n=Math.min(x.length,y.length,14);return x.slice(0,n)===y.slice(0,n)};
async function limpBuscaUno(m){
  const autor=(autoresDe(m)[0]||"").trim(),q={titulo:m.titulo,autor,idioma:m.idioma};
  const [a,b]=await Promise.allSettled([buscaOL(q),buscaAB(q)]);
  const ol=(a.status==="fulfilled"?a.value:[]).filter(r=>r.cover).map(r=>({fuente:"ol",titulo:r.titulo,autor:r.autor,cover:r.cover,mini:`https://covers.openlibrary.org/b/id/${r.cover}-M.jpg`}));
  const ab=b.status==="fulfilled"?b.value:[];
  const todos=[...ol,...ab],bueno=todos.find(r=>parecido(r.titulo,m.titulo));
  if(a.status!=="fulfilled"&&b.status!=="fulfilled")return {err:1};
  return bueno?{r:bueno,ok:true}:todos[0]?{r:todos[0],ok:false}:{};
}
async function limpBuscarPortadas(h){
  const sp=limpSinPortada();LIMP.portadas={ids:sp.map(m=>m.id),res:new Map()};LIMP.buscando=true;LIMP.parar=false;
  const pinta=()=>{const c=h.querySelector("#lp-port");if(c&&h.isConnected)c.innerHTML=limpPortadasHTML(limpSinPortada().length?limpSinPortada():sp)};
  pinta();let i=0,fallos=0,ult=0;
  const trabajador=async()=>{while(!LIMP.parar&&i<sp.length&&h.isConnected){const m=sp[i++];let x={};
    try{x=await limpBuscaUno(m)}catch(e){x={err:1}}
    if(x.err){fallos++;x={}}LIMP.portadas.res.set(m.id,x);
    if(Date.now()-ult>700){ult=Date.now();pinta()}}};
  await Promise.all([trabajador(),trabajador()]);
  LIMP.buscando=false;pinta();
  if(fallos&&fallos===LIMP.portadas.res.size)toast(navigator.onLine===false?"Sin conexión: no se puede buscar ahora":"Open Library y Apple Books no responden. Prueba más tarde");
}
async function limpPonerPortadas(h){
  const P=LIMP.portadas;if(!P)return;const ids=P.ids.filter(id=>{const x=P.res.get(id);return x&&x.r&&x.ok});
  const est=h.querySelector("#lp-pe"),b=h.querySelector("[data-lp=poner-p]");if(b)b.disabled=true;
  let n=0,mal=0;
  for(const id of ids){if(!h.isConnected)break;const x=P.res.get(id);if(est)est.textContent=`Poniendo portadas… ${n+mal+1} de ${ids.length}`;
    try{const p=x.r.fuente==="ab"?await portadaAB(x.r.mini):await portadaOL(x.r.cover);await cambiaEd(id,{},p);n++;P.res.delete(id);P.ids=P.ids.filter(z=>z!==id)}
    catch(e){mal++}}
  if(n)avisaCambio();
  await renderBiblio();limpRepinta(h);
  toast(n?`${n} portada${n===1?" puesta":"s puestas"}${mal?`; ${mal} no se ha${mal===1?"":"n"} podido traer`:""}`:"No se ha podido traer ninguna portada");
}

/* ---------- abrir y manejar ---------- */
function limpRepinta(h){const c=h.querySelector("#lp-c");if(!c)return;const y=h.scrollTop;c.innerHTML=limpCuerpo();iconos(c);h.scrollTop=y}
function abrirLimpieza(btn){
  LIMP.portadas=null;LIMP.buscando=false;LIMP.parar=true;
  const h=abrirHoja("Limpiar la biblioteca",`<p class="hint">${LIBROS.length.toLocaleString("es-ES")} libros. Aquí ves lo que conviene revisar; no se cambia nada sin que lo toques.</p><div id="lp-c">${limpCuerpo()}</div>`,null,()=>{LIMP.parar=true},{ancla:btn});
  h.addEventListener("toggle",e=>{const d=e.target.closest&&e.target.closest("[data-lps]");if(d&&e.target===d){if(d.open)LIMP.abiertos.add(d.dataset.lps);else LIMP.abiertos.delete(d.dataset.lps)}},true);
  h.addEventListener("click",async e=>{
    const c=e.target.closest("[data-lpc]");
    if(c&&LIMP.portadas){const x=LIMP.portadas.res.get(c.dataset.lpc);if(x)x.ok=c.checked;const b=h.querySelector("[data-lp=poner-p]");
      if(b){const n=LIMP.portadas.ids.filter(id=>(LIMP.portadas.res.get(id)||{}).ok&&(LIMP.portadas.res.get(id)||{}).r).length;b.textContent=`Poner ${n} portada${n===1?"":"s"}`;b.disabled=!n}return}
    const b=e.target.closest("[data-lp]");if(!b)return;const a=b.dataset.lp,li=b.closest("[data-lid]"),id=li&&li.dataset.lid;
    if(a==="abrir"){cerrarHoja(true);abrirLibro(id)}
    else if(a==="quitar"){
      if(b.dataset.seguro!=="1"){b.dataset.seguro="1";b.textContent="¿Quitar? Toca otra vez";b.setAttribute("aria-label","Confirmar: quitar este libro");return}
      const m=await DB.get("libros",id);if(!m)return;const n=NMARC.get(id)||0;await quitarLibroYa(m,false);await renderBiblio();limpRepinta(h);
      toast(n?"Libro quitado; sus subrayados quedan guardados":"Libro quitado")}
    else if(a==="mas-rep"||a==="mas-aut"){LIMP.max[a.slice(4)]+=40;limpRepinta(h)}
    else if(a==="buscar-p"){if(navigator.onLine===false){toast("Sin conexión: no se puede buscar ahora");return}limpBuscarPortadas(h)}
    else if(a==="parar-p"){LIMP.parar=true}
    else if(a==="poner-p")limpPonerPortadas(h);
    else if(a==="unir"){const v=LIMP.aut[+b.dataset.lpa];if(!v)return;const r=h.querySelector(`input[name=lpa${b.dataset.lpa}]:checked`);if(!r)return;
      const el=r.value,otras=v.map(x=>x[0]).filter(x=>x!==el);b.disabled=true;let n=0;
      for(const m of LIBROS.slice()){const as=autoresDe(m).map(x=>x.trim());if(!as.some(x=>otras.includes(x)))continue;
        let nuevo=String(m.autor||"");for(const o of otras)nuevo=nuevo.split(o).join(el);
        if(nuevo!==m.autor&&await cambiaEd(m.id,{autor:nuevo}))n++}
      if(n)avisaCambio();await renderBiblio();limpRepinta(h);toast(n?`Autor unido en ${n} libro${n===1?"":"s"}: «${el}»`:"No había nada que cambiar")}
  });
  h.addEventListener("change",async e=>{const f=e.target.closest("[data-lpf]");if(!f)return;const fs=[...f.files];f.value="";if(!fs.length)return;
    await unirVarios(fs);if(h.isConnected)limpRepinta(h)});
}
function limpAjustesHTML(){
  return `<h3>Limpiar la biblioteca</h3>
    <p class="hint">Libros repetidos, libros sin portada, autores escritos de varias maneras y libros sin archivo en este dispositivo.</p>
    <button class="btn block" data-x="limpieza"><span data-i="escoba"></span>Limpiar la biblioteca</button>`;
}
