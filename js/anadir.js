/* Biblioteca · añadir muchos libros de una vez (3.27). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   anadirVarios(lista, o): lista = [{f: archivo, col: colección o ""}]; o.col: colección para todos; o.fin(res) al acabar.
   Una sola ventana con el progreso y, al final, qué ha pasado con cada archivo. Si se cierra, sigue por detrás.
   También: añadir una carpeta entera (cada subcarpeta, una colección) y soltar archivos o carpetas en cualquier pantalla. */
"use strict";
const ANAD={on:null};
const anPl=(n,u,v)=>`${n.toLocaleString("es-ES")} ${n===1?u:v}`;
const colAbierta=()=>FILTRO.vista==="col"?FILTRO.col:"";
// pone un libro en una colección (y crea la colección si no estaba)
async function anPonCol(id,c){
  if(!id||!c)return;const ya=store.get("bib.colecciones",[]);
  if(!coleccionesDe().includes(c)){colAlta(c);store.set("bib.colecciones",[...new Set([...ya,c])])}
  await DB.parche(id,r=>{if(!(r.colecciones||[]).includes(c))r.colecciones=[...(r.colecciones||[]),c]});
}
async function anadirVarios(lista,o={}){
  lista=lista.filter(x=>x&&x.f);if(!lista.length)return null;
  if(ANAD.on){toast("Espera a que acaben de añadirse los libros de antes");return null}
  if(lista.length===1&&!o.siempre){const x=lista[0],id=await anadirLibro(x.f),c=x.col||o.col;if(id&&c){await anPonCol(id,c);await renderBiblio()}return null}
  const n=lista.length,T=ANAD.on={para:false,i:0},res={nuevos:[],unidos:[],ya:[],mal:[],para:0};
  let h=abrirHoja("Añadiendo libros",`<p id="an-t" role="status">Añadiendo 1 de ${n}…</p><div class="barra-p" style="height:8px"><i id="an-b" style="width:1%"></i></div><p class="hint an-n" id="an-n"></p>
    <p class="hint">Puedes cerrar esta ventana: sigue sola y te avisa al acabar. No cierres la app.</p>`,`<button class="btn block" data-an="parar">Parar aquí</button>`);
  h.addEventListener("click",e=>{const b=e.target.closest("[data-an=parar]");if(b){T.para=true;b.disabled=true;b.textContent="Parando…"}});
  let tPinta=Date.now();
  try{for(const x of lista){
    if(T.para){res.para=n-T.i;break}
    T.i++;if(h.isConnected){h.querySelector("#an-t").textContent=`Añadiendo ${T.i} de ${n}…`;h.querySelector("#an-n").textContent=x.f.name;h.querySelector("#an-b").style.width=Math.max(1,100*(T.i-1)/n)+"%"}
    const L0={};let id=null;try{id=await anadirLibro(x.f,{lote:L0,silencio:true})}catch(e){L0.motivo=motivoNo(e,x.f.name)}
    const r={n:x.f.name,t:L0.titulo||nombreSinExt(x.f.name),id,m:L0.motivo||""};
    if(id){(L0.estado==="ya"?res.ya:L0.estado==="unido"?res.unidos:res.nuevos).push(r);
      try{for(const c of new Set([x.col,o.col].filter(Boolean)))await anPonCol(id,c)}catch(e){}}
    else res.mal.push(r);
    if(Date.now()-tPinta>6000&&$("#lector").hidden){tPinta=Date.now();try{await renderBiblio()}catch(e){}}   // se van viendo entrar
    await sleep(0);
  }}finally{ANAD.on=null}   // 3.30: pase lo que pase, se puede volver a añadir
  await renderBiblio();if(o.fin)o.fin(res);
  if(h.isConnected){anResumen(res,o,lista)}
  else toast(anTexto(res)||"No se ha añadido ningún libro",{label:"Ver",fn:()=>anResumen(res,o,lista)});
  return res;
}
const anTexto=r=>[r.nuevos.length?anPl(r.nuevos.length,"añadido","añadidos"):"",r.unidos.length?anPl(r.unidos.length,"unido a su ficha","unidos a sus fichas"):"",r.ya.length?anPl(r.ya.length,"ya estaba","ya estaban"):"",r.mal.length?`${r.mal.length} no se ${r.mal.length===1?"ha":"han"} podido añadir`:""].filter(Boolean).join(" · ");
function anResumen(r,o,lista){
  const sec=(t,l,abre,motivo)=>l.length?`<details class="aj-d"${abre?" open":""}><summary><span class="aj-t">${t}</span><span class="aj-e">${l.length}</span></summary><div class="aj-c"><ul class="an-l">${l.map(x=>`<li><b>${esc(motivo?x.n:x.t)}</b>${motivo?`<small>${esc(x.m||"No se ha podido leer")}</small>`:""}</li>`).join("")}</ul></div></details>`:"";
  const col=o.col||"",cols=[...new Set(lista.map(x=>x.col).filter(Boolean))],bien=[...r.nuevos,...r.unidos];
  const h=abrirHoja(r.nuevos.length||r.unidos.length?"Libros añadidos":"Nada nuevo que añadir",`<p role="status">${esc(anTexto(r)||"No se ha añadido ningún libro")}.${r.para?` Has parado con ${anPl(r.para,"libro","libros")} sin añadir.`:""}</p>
    ${col?`<p>Están en la colección <b>«${esc(COL.nombre(col))}»</b>.</p>`:cols.length?`<p>Están en ${anPl(cols.length,"colección","colecciones")} con el nombre de sus carpetas.</p>`:""}
    ${sec("No se han podido añadir",r.mal,true,true)}${sec("Añadidos",r.nuevos)}${sec("Unidos a su ficha, con lo que ya tenías",r.unidos)}${sec("Ya estaban",r.ya)}`,
    bien.length&&!col&&!cols.length?`<button class="btn block" data-an="col">Ponerlos en una colección…</button>`:null);
  h.addEventListener("click",e=>{if(!e.target.closest("[data-an=col]"))return;
    cerrarHoja(true);SEL.ids=new Set(bien.map(x=>x.id));selColecciones();const s=$("#sheet");   // la misma hoja que al elegir varios
    const fin=new MutationObserver(()=>{if(s.hidden){fin.disconnect();if(!SEL.on)SEL.ids=new Set()}});fin.observe(s,{attributes:true,attributeFilter:["hidden"]})});
}
/* ---------- una carpeta entera ---------- */
const puedeCarpeta=()=>"webkitdirectory" in document.createElement("input");
// «Historia/Roma» → «Historia › Roma»; sin subcarpeta, "" (los nombres se limpian como los de cualquier colección)
const anColDe=partes=>partes.map(COL.limpia).filter(Boolean).slice(0,4).join(SEP);
const anVale=(ruta,nombre)=>ES_LIBRO.test(nombre)&&!nombre.startsWith(".")&&!nombre.startsWith("~$")&&!ruta.some(p=>p.startsWith(".")||p==="_subrayados"||p==="_escaneados originales");
function eligeCarpeta(){
  const i=document.createElement("input");i.type="file";i.multiple=true;i.webkitdirectory=true;
  i.addEventListener("change",()=>{const l=[...i.files].map(f=>{const p=(f.webkitRelativePath||f.name).split("/");return {f,raiz:p[0],ruta:p.slice(1,-1)}}).filter(x=>anVale(x.ruta,x.f.name));
    if(!l.length){toast("En esa carpeta no hay libros que Biblioteca sepa leer");return}hojaCarpeta(l,l[0].raiz)});
  i.click();
}
function hojaCarpeta(l,nombre){
  l.sort((a,b)=>a.ruta.join("/").localeCompare(b.ruta.join("/"),"es")||a.f.name.localeCompare(b.f.name,"es",{numeric:true}));
  const base=colAbierta(),cols=[...new Set(l.map(x=>anColDe(x.ruta)).filter(Boolean))],mb=Math.round(l.reduce((s,x)=>s+x.f.size,0)/1048576);
  const h=abrirHoja(`Añadir «${esc(nombre)}»`,`<p>Hay <b>${anPl(l.length,"libro","libros")}</b>${mb?` (${mb.toLocaleString("es-ES")} MB)`:""}${cols.length?` en ${anPl(cols.length,"subcarpeta","subcarpetas")}`:""}. Los que ya tengas no se repiten, y los que estén en gris se unen a su ficha.</p>
    ${base?`<p>Entrarán en la colección <b>«${esc(COL.nombre(base))}»</b>.</p>`:""}
    ${cols.length?`<label class="casilla"><input type="checkbox" id="an-c" checked> Hacer una colección con cada subcarpeta</label><p class="hint">${esc(cols.slice(0,6).join(", "))}${cols.length>6?` y ${cols.length-6} más`:""}</p>`:""}
    <p class="hint">Los archivos se copian dentro de la app, en este dispositivo; tu carpeta no se toca.</p>`,`<button class="btn primario block" data-an="si">Añadir ${anPl(l.length,"libro","libros")}</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
  h.addEventListener("click",e=>{if(!e.target.closest("[data-an=si]"))return;const c=h.querySelector("#an-c"),con=!!(c&&c.checked);
    cerrarHoja(true);anadirVarios(l.map(x=>({f:x.f,col:con&&x.ruta.length?COL.junta(base,anColDe(x.ruta)):""})),{col:base,siempre:true})});
}
/* ---------- arrastrar y soltar ---------- */
const traeArchivos=e=>!!e.dataTransfer&&[...e.dataTransfer.types||[]].includes("Files");
function sueltaVe(on){
  let c=$("#suelta");if(!c&&on){c=document.createElement("div");c.id="suelta";c.setAttribute("aria-hidden","true");document.body.append(c)}
  if(!c)return;if(on){const b=colAbierta();c.innerHTML=`<div><b>Suelta aquí tus libros</b><span>${b?`Entrarán en «${esc(COL.nombre(b))}»`:"EPUB, PDF, TXT, Markdown o CBZ, sueltos o en carpetas"}</span></div>`}c.hidden=!on;
}
let sueltaT=0;
document.addEventListener("dragover",e=>{if(!traeArchivos(e))return;e.preventDefault();e.dataTransfer.dropEffect="copy";if(!$("#suelta")||$("#suelta").hidden)sueltaVe(true);clearTimeout(sueltaT);sueltaT=setTimeout(()=>sueltaVe(false),400)});
// lo que hay dentro de una carpeta soltada (el navegador la da de cien en cien)
async function andaEntrada(en,ruta,out){
  if(en.isFile){const f=await new Promise((ok,no)=>en.file(ok,no)).catch(()=>null);if(f&&anVale(ruta,f.name))out.push({f,ruta});return}
  if(!en.isDirectory||ruta.length>8)return;const lr=en.createReader(),r2=ruta.concat(en.name);
  for(;;){const l=await new Promise((ok,no)=>lr.readEntries(ok,no)).catch(()=>[]);if(!l.length)break;for(const x of l)await andaEntrada(x,r2,out)}
}
document.addEventListener("drop",async e=>{
  if(!traeArchivos(e))return;e.preventDefault();clearTimeout(sueltaT);sueltaVe(false);
  const ens=[...e.dataTransfer.items||[]].map(i=>i.webkitGetAsEntry?i.webkitGetAsEntry():null).filter(Boolean),fs=[...e.dataTransfer.files||[]];
  const dirs=ens.filter(x=>x.isDirectory);
  if(dirs.length){const l=[];for(const x of ens)await andaEntrada(x,[],l);
    if(!l.length){toast("Ahí no hay libros que Biblioteca sepa leer");return}
    // una sola carpeta: su nombre es el título y no hace falta como colección; varias: cada una es una colección
    const una=ens.length===1;return hojaCarpeta(una?l.map(x=>({...x,ruta:x.ruta.slice(1)})):l,una?ens[0].name:`${ens.length} carpetas y archivos`)}
  const val=fs.filter(f=>ES_LIBRO.test(f.name));
  if(!val.length){toast(fs.length===1?`«${corto(fs[0].name,40)}» no es un libro que Biblioteca sepa leer`:"Ahí no hay libros que Biblioteca sepa leer");return}
  anadirVarios(val.map(f=>({f})),{col:colAbierta()});
});
