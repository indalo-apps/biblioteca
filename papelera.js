/* Biblioteca · Papelera de subrayados y notas (2.36). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Lo que se borra a propósito (en el lector, en Notas, en el resumen o con «Borrar esos subrayados») se guarda aquí 30 días,
   en una base aparte de este dispositivo («biblioteca-papelera»). Recuperar lo vuelve a guardar como un cambio nuevo:
   vuelve a su sitio en el libro y viaja a los demás dispositivos con la sincronización. */
"use strict";
const PAPEL=(()=>{
  const DIAS=30,MAX=20000;let db=null,n=null;
  const abre=()=>db||(db=new Promise((ok,ko)=>{const r=indexedDB.open("biblioteca-papelera",1);
    r.onupgradeneeded=()=>{const s=r.result.createObjectStore("m",{keyPath:"pid"});s.createIndex("t","t")};
    r.onsuccess=()=>ok(r.result);r.onerror=()=>{db=null;ko(r.error)}}));
  const fin=t=>new Promise((ok,ko)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>ko(t.error)});
  async function todas(){
    const d=await abre(),lim=Date.now()-DIAS*864e5;
    const l=await new Promise((ok,ko)=>{const r=d.transaction("m").objectStore("m").getAll();r.onsuccess=()=>ok(r.result||[]);r.onerror=()=>ko(r.error)});
    // fuera lo caducado y lo que ya vuelve a estar en la biblioteca (Deshacer, o recuperado de otra forma)
    let vivas=new Set();try{vivas=new Set((await DB.crudo("marcas")).map(m=>m.id))}catch(e){}
    const fuera=l.filter(x=>x.t<lim||vivas.has(x.id));if(fuera.length)await quita(fuera.map(x=>x.pid));
    const v=l.filter(x=>x.t>=lim&&!vivas.has(x.id)).sort((a,b)=>b.t-a.t);n=v.length;return v;
  }
  async function guarda(ms){
    const d=await abre(),t=d.transaction("m","readwrite"),s=t.objectStore("m"),ahora=Date.now();
    ms.forEach((m,i)=>s.put({pid:m.id+":"+ahora+":"+i,id:m.id,t:ahora,m:{...m}}));await fin(t);
    n=(n||0)+ms.length;if(n>MAX){const l=await todas();await quita(l.slice(MAX).map(x=>x.pid))}
  }
  async function quita(pids){if(!pids.length)return;const d=await abre(),t=d.transaction("m","readwrite"),s=t.objectStore("m");pids.forEach(p=>s.delete(p));await fin(t);if(n!=null)n=Math.max(0,n-pids.length)}
  // recupera: vuelve a guardar las marcas (la más reciente de cada id) y las saca de la papelera
  async function recupera(items){
    const porId=new Map();items.forEach(x=>{const y=porId.get(x.id);if(!y||x.t>y.t)porId.set(x.id,x)});
    const ms=[...porId.values()].map(x=>{const m={...x.m};delete m.mod;return m});
    await DB.cambiarMarcas(ms,[]);await quita(items.map(x=>x.pid));
    return ms;
  }
  async function cuenta(){if(n==null)try{await todas()}catch(e){n=0}return n}
  return {todas,guarda,quita,recupera,cuenta,get n(){return n||0},DIAS};
})();
setTimeout(()=>PAPEL.cuenta().catch(()=>{}),2500);

function papelAjustesHTML(){
  return `<h3>Papelera</h3>
    <p class="hint">Los subrayados y notas que borras se guardan aquí ${PAPEL.DIAS} días, por si te arrepientes. Solo en este dispositivo.</p>
    <button class="btn block" data-x="papelera"><span data-i="papelera"></span>Abrir la papelera${PAPEL.n?` (${PAPEL.n.toLocaleString("es-ES")})`:""}</button>`;
}
const hacePapel=t=>{const d=Math.floor((Date.now()-t)/864e5);return d<1?"hoy":d===1?"ayer":"hace "+d+" días"};
async function abrirPapelera(){
  let items=[],max=100;
  try{items=await PAPEL.todas()}catch(e){toast("No se puede abrir la papelera");return}
  const lb=id=>LIBROS.find(l=>l.id===id);
  const fila=x=>{const m=x.m,b=lb(m.libro),c=colorInfo(m.color),q=Math.max(0,PAPEL.DIAS-Math.floor((Date.now()-x.t)/864e5));
    return `<li class="pp-i"><div class="pp-t"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto||"",220))}</span>
      ${(m.nota||"").trim()?`<small class="pp-n">${icono("lapiz")}${esc(corto(m.nota,140))}</small>`:""}
      <small>${esc(b?b.titulo:"Libro que ya no está en la biblioteca")} · borrado ${hacePapel(x.t)} · ${q===1?"queda 1 día":"quedan "+q+" días"}</small></div>
      <button class="btn" data-pp="${esc(x.pid)}" aria-label="Recuperar «${esc(corto(m.texto||"",60))}»">Recuperar</button></li>`};
  const cuerpo=()=>items.length?`<p class="hint" role="status">${items.length.toLocaleString("es-ES")} borrado${items.length===1?"":"s"} en los últimos ${PAPEL.DIAS} días. Al recuperar, vuelve a su sitio en el libro y a tus otros dispositivos.</p>
      <ul class="lista-m pp-l">${items.slice(0,max).map(fila).join("")}</ul>
      ${items.length>max?`<button class="btn block" data-ppmas>Mostrar más (${items.length-max} sin ver)</button>`:""}`
    :`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="papelera"></span></div><h2>La papelera está vacía</h2><p>Cuando borres un subrayado o una nota, se guardará aquí ${PAPEL.DIAS} días.</p></div>`;
  const pie=()=>items.length?`<div class="lista-b"><button class="btn primario block" data-pptodo>Recuperar todo</button><button class="btn block peligro" data-ppvaciar>Vaciar la papelera</button></div>`:`<button class="btn primario block" data-cerrar="1">Cerrar</button>`;
  const h=abrirHoja("Papelera",`<div id="pp-c">${cuerpo()}</div>`,`<div id="pp-pie">${pie()}</div>`);
  const pinta=()=>{h.querySelector("#pp-c").innerHTML=cuerpo();h.querySelector("#pp-pie").innerHTML=pie();iconos(h)};
  iconos(h);
  const despues=async ms=>{await renderBiblio();
    if(typeof L!=="undefined"&&L&&ms.some(m=>m.libro===L.id))await recargaMarcasLector()};
  h.addEventListener("click",async e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.dataset.pp){const x=items.find(i=>i.pid===b.dataset.pp);if(!x)return;b.disabled=true;
      const ms=await PAPEL.recupera(items.filter(i=>i.id===x.id));items=items.filter(i=>i.id!==x.id);pinta();toast("Recuperado");await despues(ms)}
    else if(b.hasAttribute("data-ppmas")){max+=200;pinta()}
    else if(b.hasAttribute("data-pptodo")){b.disabled=true;const ms=await PAPEL.recupera(items);const k=ms.length;items=[];pinta();toast(k===1?"1 recuperado":k.toLocaleString("es-ES")+" recuperados");await despues(ms)}
    else if(b.hasAttribute("data-ppvaciar")){
      if(!b.dataset.seguro){b.dataset.seguro="1";b.textContent=`Sí, borrar ${items.length===1?"el borrado":"los "+items.length.toLocaleString("es-ES")} para siempre`;return}
      await PAPEL.quita(items.map(i=>i.pid));items=[];pinta();toast("Papelera vacía")}
  });
}
