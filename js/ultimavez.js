/* Biblioteca · «La última vez…» (3.4). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Al volver a un libro (EPUB, PDF, texto o cómic) que no se abría desde hacía tres días o más, una tarjeta recuerda dónde
   ibas: las últimas líneas que leíste antes de este punto y tus dos últimos subrayados del libro (tocar uno lleva a él, con
   «Volver a donde estaba»). Se quita al pasar página, con «Seguir leyendo» o con ✕. Se apaga en Ajustes › «Al abrir la app»
   (PREF.ultVez = false) o desde la misma tarjeta. No sale si se entra a un sitio concreto (desde una nota, una búsqueda…). */
"use strict";
const UV_DIAS=3;
let UV={el:null,t:0,k:null};
const uvActivo=()=>PREF.ultVez!==false;
function uvHace(t){const d=Math.floor((Date.now()-t)/864e5);
  if(d<7)return `hace ${d} días`;if(d<14)return "hace una semana";if(d<60)return `hace ${Math.floor(d/7)} semanas`;
  const m=Math.floor(d/30.4);return m<12?`hace ${m} meses`:"hace más de un año"}
// ¿Toca enseñarla? (antes: la fecha de la última lectura, tomada antes de abrir el libro)
function uvToca(m,antes){
  if(!uvActivo()||!m||!antes||Date.now()-antes<UV_DIAS*864e5)return false;
  if(m.terminado)return false;
  return (m.prog||0)>0||!!(m.pos&&(m.pos.cap>0||m.pos.off>0));
}
// recorta el trozo para que empiece en una frase (o en una palabra) y no acabe a medias
function uvTrozo(t){
  t=String(t||"").replace(/\s+/g," ").trim();if(!t)return "";
  if(t.length>260){t=t.slice(-260);const f=t.search(/[.!?»]\s+\S/);t=f>=0&&f<150?t.slice(f+1).trim():t.replace(/^\S*\s+/,"")}
  return t;
}
function uvQuita(){if(!UV.el)return;const el=UV.el;UV.el=null;el.remove()}
// la pide el lector al cambiar de página (k: la página): se quita si es otra que la de al abrir
function uvAlPasar(k){if(UV.el&&k!==UV.k&&Date.now()-UV.t>600)uvQuita()}
function uvPinta({cont,hace,donde,trozo,subs,irSub,k}){
  uvQuita();
  const d=document.createElement("div");d.id="ultvez";d.className="ultvez";d.setAttribute("role","dialog");d.setAttribute("aria-labelledby","ultvez-t");
  d.innerHTML=`<div class="uv-c"><div class="uv-h"><h2 id="ultvez-t">La última vez <small>· ${esc(hace)}</small></h2><button class="btn icono" data-uv="x" aria-label="Cerrar «La última vez»">✕</button></div>
    ${donde?`<p class="uv-d">${esc(donde)}</p>`:""}
    ${trozo?`<p class="uv-x"><span class="sr">Lo último que leíste: </span>…${esc(trozo)}</p>`:""}
    ${subs.length?`<h3 class="uv-s">Tus últimos subrayados</h3><ul class="lista-m uv-l">${subs.map(m=>{const c=colorInfo(m.color);return `<li><button class="fila-m" data-uvs="${esc(m.id)}"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto,150))}</span><small>${esc(fechaCorta(m.fecha))}${c.sim?" · "+c.sim:""} · ${esc(c.nombre)}</small></button></li>`}).join("")}</ul>`:""}
    <div class="uv-b"><button class="btn primario" data-uv="seguir">Seguir leyendo</button><button class="btn" data-uv="nunca">No enseñarlo más</button></div></div>`;
  cont.appendChild(d);UV.el=d;UV.t=Date.now();UV.k=k;
  d.addEventListener("click",e=>{
    const s=e.target.closest("[data-uvs]");if(s){const m=subs.find(x=>x.id===s.dataset.uvs);uvQuita();if(m)irSub(m);return}
    const b=e.target.closest("[data-uv]");if(!b)return;
    if(b.dataset.uv==="nunca"){PREF.ultVez=false;guardaPref();toast("No saldrá más. Se puede volver a poner en Ajustes › «Al abrir la app».")}
    uvQuita()});
  d.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();uvQuita()}});
  setTimeout(()=>{const b=d.querySelector("[data-uv=seguir]");if(b&&UV.el===d)b.focus({preventScroll:true})},60);
}
const uvClaveEPUB=()=>{try{return lector.cap+":"+lector.pag}catch(e){return ""}};
const uvUltimas=l=>l.filter(m=>m&&m.texto).sort((a,b)=>(b.fecha||0)-(a.fecha||0)).slice(0,2);
// EPUB, TXT y Markdown (leer.js, al abrir el libro)
async function ultimaVezEPUB(m,antes){
  if(!uvToca(m,antes)||!lector||!lector.T)return;
  const libro=LIB;let trozo="";
  try{const off=lector.offActual?lector.offActual():(m.pos&&m.pos.off)||0;trozo=lector.sacar(Math.max(0,off-400),off).trim();
    // al principio de un capítulo, lo último leído es el final del anterior
    if(trozo.length<80&&lector.cap>0){const {raiz}=await EPUB.capitulo(libro,lector.cap-1,false),t=EPUB.textoNodos(raiz).nodos.map(x=>x.data).join(" ");trozo=(t.slice(-400)+" "+trozo).trim()}
    trozo=uvTrozo(trozo)}catch(e){}
  if(LIB!==libro||$("#lector").hidden)return;
  let donde="";try{const p=m.pos||{cap:0,off:0},t=(m.toc||[]).filter(x=>x.cap<p.cap||(x.cap===p.cap&&(x.off||0)<=p.off)).pop();donde=[t&&t.label,`${Math.round(m.prog||0)} % del libro`].filter(Boolean).join(" · ")}catch(e){}
  uvPinta({cont:$("#lector"),hace:uvHace(antes),donde,trozo,subs:uvUltimas([...MARC.values()].flat()),
    k:uvClaveEPUB(),irSub:async x=>{await irA(Math.min(x.cap,L.nCap-1),x.ini);senalaMarca(x.cap,x.ini,x.fin)}});
}
// PDF y cómics (visorpdf.js, al abrir)
async function ultimaVezPDF(m,antes,p0){
  if(!uvToca(m,antes))return;
  let trozo="";if(m.fmt!=="cbz"&&p0>0){try{const r=await vpTexto(p0-1);trozo=uvTrozo(r.t)}catch(e){}}
  if(VP.m!==m)return;
  const sec=typeof vpSeccion==="function"?vpSeccion(p0):"";
  uvPinta({cont:$("#visor-pdf"),hace:uvHace(antes),donde:[sec,`Página ${p0+1} de ${VP.n}`].filter(Boolean).join(" · "),trozo,subs:uvUltimas([...VP.marcas.values()].flat()),k:"p"+p0,irSub:x=>vpVeMarca(x)});
}
function ultVezAjustesHTML(){
  return `<label class="vp-ck" style="margin-top:1rem"><input type="checkbox" id="aj-ultvez"${uvActivo()?" checked":""} aria-describedby="aj-ultvez-h"> <span>«La última vez…» al volver a un libro</span></label>
    <p class="hint" id="aj-ultvez-h">Si no abrías un libro desde hace ${UV_DIAS} días o más, al entrar verás las últimas líneas que leíste y tus últimos subrayados.</p>`;
}
document.addEventListener("change",e=>{if(e.target&&e.target.id==="aj-ultvez"){PREF.ultVez=e.target.checked;guardaPref()}});
