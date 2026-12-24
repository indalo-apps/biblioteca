/* Biblioteca · notas del libro, valoración y ficha de cierre (2.28). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Cada libro puede llevar unas notas propias, que no van atadas a ningún subrayado, y una valoración de 1 a 5:
     cua = { t: cuándo se cambió, v: valoración (0 = sin valorar, 1 a 5), n: notas del libro }
   «cua» va en la ficha del libro, en la copia, en la sincronización (gana el cambio más reciente), en «_subrayados»
   y en el resumen. La «idea general» de la ficha es la misma introducción del resumen (resumen.intro).
   Al terminar un libro se ofrece la ficha de cierre: valoración, fecha en que se terminó, idea general y notas.
   Aquí va también cómo se copia una cita (con referencia corta, completa o solo el texto).
   Se carga antes de app.js: aquí solo hay definiciones; lo que usa de app.js se pide al llamar. */
"use strict";
function normCua(c){
  if(!c||typeof c!=="object"||!(+c.t>0))return null;
  return {t:+c.t,v:Math.max(0,Math.min(5,Math.round(+c.v||0))),n:String(c.n||"").slice(0,20000)};
}
// fusión: gana el cambio más reciente
function uneCua(m,l){
  const c=normCua(l&&l.cua);if(!c||c.t<=((m.cua&&m.cua.t)||0))return false;
  m.cua=c;return true;
}
const cuaVacia=m=>!m||!m.cua||(!m.cua.v&&!(m.cua.n||"").trim());
const estrellas=v=>"★".repeat(v)+"☆".repeat(5-v);
const cuaFechaLarga=t=>new Date(t).toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});
// lo que el resumen y «_subrayados» sacan de la ficha (null si no hay nada)
function cuaFicha(m){
  const c=(m&&m.cua)||{},v=+c.v||0,n=String(c.n||"").trim();
  if(!v&&!n&&!(m&&m.terminado))return null;
  return {v,n,fin:m.terminado?cuaFechaLarga(m.terminado):""};
}
// la ficha en texto, para copiarla
function cuaTexto(m){
  const f=cuaFicha(m)||{v:0,n:"",fin:""},L=[m.titulo+(m.autor?"\n"+m.autor:"")],i=((m.resumen||{}).intro||"").trim();
  if(f.v)L.push("Valoración: "+estrellas(f.v)+" ("+f.v+" de 5)");
  if(f.fin)L.push("Terminado el "+f.fin);
  if(i)L.push("","Idea general: "+i);
  if(f.n)L.push("","Notas del libro:",f.n);
  return L.join("\n");
}
// el libro abierto en el lector y el del resumen guardan su ficha entera: se les pone lo mismo para que no lo pisen
function cuaVivos(id){
  const v=[];
  if(typeof L!=="undefined"&&L&&L.id===id)v.push(L);
  if(typeof R!=="undefined"&&R&&R.meta&&R.meta.id===id)v.push(R.meta);
  return v;
}
const fechaCampo=t=>{const d=new Date(t),p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())};

/* ---------- la hoja: notas del libro y ficha de cierre ---------- */
async function abrirCuaderno(id,btn,o){
  o=o||{};
  const m=await DB.get("libros",id);if(!m)return;
  const c=Object.assign({t:0,v:0,n:""},normCua(m.cua)||{}),intro=((m.resumen||{}).intro||"");
  const h=abrirHoja(o.cierre?"Ficha de cierre":"Notas del libro",
    `<p class="hint">${o.cierre?"Has terminado ":""}<b>«${esc(m.titulo)}»</b>${m.autor?" · "+esc(m.autor):""}</p>
    <div class="cua">
    <div><div class="lab" id="cua-lv">Tu valoración</div>
      <div class="cua-v" role="radiogroup" aria-labelledby="cua-lv">${[1,2,3,4,5].map(n=>`<button type="button" class="btn" role="radio" data-cv="${n}" aria-checked="${c.v===n}" aria-label="${n} de 5"><span class="cua-e" aria-hidden="true">${n<=c.v?"★":"☆"}</span><span class="cua-n" aria-hidden="true">${n}</span></button>`).join("")}</div>
      <p class="hint" id="cua-vt" aria-live="polite">${c.v?c.v+" de 5. Toca la misma estrella para quitarla.":"Sin valorar."}</p></div>
    ${m.terminado?`<div><label class="lab" for="cua-fin">Lo terminaste el</label><input type="date" id="cua-fin" value="${fechaCampo(m.terminado)}" max="${fechaCampo(Date.now())}"></div>`:""}
    <div><label class="lab" for="cua-idea">Idea general (sale al principio del resumen)</label><textarea id="cua-idea" rows="3" placeholder="De qué trata el libro o qué te llevas de él…">${esc(intro)}</textarea></div>
    <div><label class="lab" for="cua-n">Notas del libro</label><textarea id="cua-n" rows="6" placeholder="Lo que quieras apuntar del libro entero: a quién se lo recomendarías, qué te ha parecido, qué releer…">${esc(c.n)}</textarea>
      <p class="hint">Se guardan solas. Van en el resumen, en la copia de seguridad y, si sincronizas, en tus otros dispositivos.</p></div>
    </div>`,
    `<div class="fila"><button class="btn" data-cx="copiar"><span data-i="copiar"></span>Copiar ficha</button><button class="btn" data-cx="resumen"><span data-i="resumen"></span>Ver el resumen</button></div>`,
    ()=>{guarda(true);if(o.alCerrar)o.alCerrar()},{ancla:btn});
  let t=null,sucio=false,sucioI=false,sucioF=false;
  async function guarda(ya){
    clearTimeout(t);
    if(!ya){t=setTimeout(()=>guarda(true),500);return}
    if(!sucio&&!sucioI&&!sucioF)return;
    // 3.24: lo que hay que guardar se decide ya, y se pone sobre la ficha del momento. Antes, con dos cambios muy seguidos, el segundo
    // guardaba una ficha leída antes que el primero y se perdía (por ejemplo, la fecha en que terminaste el libro)
    const ahora=Date.now(),vivos=cuaVivos(id),q={c:sucio,i:sucioI,f:sucioF&&c.fin},cua={t:ahora,v:c.v,n:c.n},idea=c.idea,fin=c.fin;
    sucio=sucioI=sucioF=false;if(q.c)c.t=ahora;
    const pon=y=>{if(q.c)y.cua={...cua};if(q.i)y.resumen=Object.assign({intro:"",agrupar:"capitulos",notas:true},y.resumen||{},{intro:idea,mod:ahora});if(q.f){y.terminado=fin;y.estT=ahora}};
    vivos.forEach(pon);
    try{await DB.parche(id,pon)}catch(e){sucio=sucio||q.c;sucioI=sucioI||q.i;sucioF=sucioF||!!q.f;toast("No se ha podido guardar la ficha")}
  }
  h.addEventListener("input",e=>{
    const a=e.target;
    if(a.id==="cua-n"){c.n=a.value;sucio=true;guarda()}
    else if(a.id==="cua-idea"){c.idea=a.value;sucioI=true;guarda()}
  });
  h.addEventListener("change",e=>{
    const a=e.target;if(a.id!=="cua-fin"||!a.value)return;
    const d=new Date(a.value+"T12:00:00");if(isNaN(d)||d.getTime()>Date.now()+864e5)return;
    c.fin=d.getTime();sucioF=true;guarda(true);
  });
  const pintaV=()=>{h.querySelectorAll("[data-cv]").forEach(b=>{const n=+b.dataset.cv;b.setAttribute("aria-checked",String(c.v===n));b.querySelector(".cua-e").textContent=n<=c.v?"★":"☆"});
    h.querySelector("#cua-vt").textContent=c.v?c.v+" de 5. Toca la misma estrella para quitarla.":"Sin valorar."};
  h.addEventListener("click",async e=>{
    const b=e.target.closest("[data-cv]");
    if(b){const n=+b.dataset.cv;c.v=c.v===n?0:n;sucio=true;pintaV();guarda(true);return}
    const x=e.target.closest("[data-cx]");if(!x)return;
    await guarda(true);
    if(x.dataset.cx==="copiar"){const y=await DB.get("libros",id);toast(await copiarTexto(cuaTexto(y))?"Ficha copiada":"No se ha podido copiar")}
    else if(x.dataset.cx==="resumen"){cerrarHoja(true);location.hash="#resumen/"+id}
  });
  // flechas entre las estrellas, como en un grupo de opciones
  h.querySelector(".cua-v").addEventListener("keydown",e=>{
    const d=e.key==="ArrowRight"||e.key==="ArrowUp"?1:e.key==="ArrowLeft"||e.key==="ArrowDown"?-1:0;if(!d)return;
    const bs=[...h.querySelectorAll("[data-cv]")],i=bs.indexOf(document.activeElement);if(i<0)return;
    e.preventDefault();bs[(i+d+5)%5].focus();
  });
  return h;
}
// al terminar un libro: aviso con la ficha de cierre a un toque
function ofreceCierre(id,texto){
  toast(texto,{label:"Ficha de cierre",fn:()=>abrirCuaderno(id,null,{cierre:true,alCerrar:()=>{if(typeof renderBiblio==="function"&&!document.getElementById("biblio").hidden)renderBiblio()}})});
}

/* ---------- copiar una cita: con referencia corta, completa o solo el texto ---------- */
const CITA_EJ=[{texto:"Texto que has subrayado.",nota:""},{titulo:"Título del libro",autor:"Nombre Apellido",autorOrden:"Apellido, Nombre",editorial:"Editorial",anio:2020},45,"Capítulo 3"];
const CITA_FORMAS=[["corta","Corta","Referencia corta"],["completa","Completa","Referencia completa"],["texto","Solo el texto","Solo el texto"]];   // clave, botón y estado en Ajustes
const citaForma=()=>{const f=store.get("bib.cita",null);return f&&CITA_FORMAS.some(x=>x[0]===f.f)?f.f:"corta"};
// m: el subrayado; meta: el libro; pag y lugar: la página y el apartado donde está
function citaTexto(m,meta,pag,lugar,forma){
  forma=forma||citaForma();
  if(forma==="texto")return m.texto;
  const nota=(m.nota||"").trim()?"\nNota: "+m.nota.trim():"";
  if(forma==="completa"){
    const autor=String(meta.autorOrden||meta.autor||"").trim(),ed=[String(meta.editorial||"").trim(),meta.anio?String(meta.anio):""].filter(Boolean).join(", ");
    return `«${m.texto}»\n— ${autor?autor+": ":""}${meta.titulo}.${ed?" "+ed+".":""} ${lugar?lugar+", ":""}pág. ${pag}.${nota}`;
  }
  return `«${m.texto}»\n— ${meta.titulo}${meta.autor?", "+meta.autor:""}, pág. ${pag}${lugar?" ("+lugar+")":""}${nota}`;
}
function citaAjustesHTML(){
  const f=citaForma();
  return `<h3>Al copiar una cita</h3><div class="seg cita-seg" role="group" aria-label="Al copiar una cita">${CITA_FORMAS.map(([k,t])=>`<button data-citaf="${k}" aria-pressed="${f===k}">${t}</button>`).join("")}</div>
    <p class="hint">Así se copia o se comparte un subrayado: con referencia corta (título, autor y página), completa o solo el texto. La completa añade la editorial y el año (los que pongas en «Datos del libro») y el autor por apellido. Por ejemplo:</p>
    <pre class="cita-ej" id="cita-ej">${esc(citaTexto(...CITA_EJ,f))}</pre>`;
}
function citaEnlaza(h){
  h.addEventListener("click",e=>{const b=e.target.closest("[data-citaf]");if(!b)return;
    store.set("bib.cita",{f:b.dataset.citaf,t:Date.now()});
    h.querySelectorAll("[data-citaf]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
    const ej=h.querySelector("#cita-ej");if(ej)ej.textContent=citaTexto(...CITA_EJ,b.dataset.citaf);
    const est=b.closest("details.aj-d");if(est){const s=est.querySelector(".aj-e");if(s)s.textContent=(CITA_FORMAS.find(y=>y[0]===b.dataset.citaf)||[])[2]||""}
    if(typeof avisaCambio==="function")avisaCambio();
  });
}
// la forma de citar viaja con la copia y la sincronización: gana el cambio más reciente
function citaFusiona(x){
  if(!x||typeof x!=="object"||!CITA_FORMAS.some(y=>y[0]===x.f))return;
  const l=store.get("bib.cita",null);if((+x.t||0)>((l&&l.t)||0))store.set("bib.cita",{f:x.f,t:+x.t});
}
