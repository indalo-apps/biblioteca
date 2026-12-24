/* Biblioteca · explorar la biblioteca (2.19). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   - Autores y Series: colecciones que se hacen solas con los datos de cada libro (autor; serie de calibre o EPUB 3).
     Vistas «autores» y «series» (índice) y «aut» y «ser» (los libros de uno); en FILTRO.col va la clave.
   - Buscar en todo: en la vista Buscar, además de títulos y autores, los subrayados y notas de todos los libros
     y el texto de dentro de los libros de este dispositivo. El texto de cada libro se saca una vez y se guarda
     en una base de datos aparte («biblioteca-texto»); si se borra, se vuelve a sacar sin perder nada.
     Desde la 2.23 se guarda también ya sin tildes (almacén «p»): buscar solo lee ese y compara; el texto original
     (almacén «t») se lee solo de los libros donde aparece, para enseñar el trozo. En memoria quedan los «p» que quepan.
   Se carga antes de app.js: aquí solo hay definiciones; lo que usa de app.js (LIBROS, FILTRO, DB…) se pide al llamar. */
"use strict";
const CON_CLAVE=["col","carp","vg","aut","ser"];   // vistas que llevan en FILTRO.col qué colección, carpeta, vista, autor o serie
const INDICES=["autores","series"];

/* ---------- autores y series ---------- */
// «Ana Ruiz; Luis Díez» o «Ana Ruiz y Luis Díez»: un libro sale en cada uno de sus autores
// varios autores del EPUB llegan unidos con comas («Ana Ruiz, Luis Díez»); «Garfield, Simon» es uno solo (apellido, nombre)
const autoresDe=m=>String(m.autor||"").split(/\s*;\s*|\s*&\s*|\s+y\s+|\s+and\s+/).flatMap(s=>{const p=s.split(/\s*,\s*/);return p.length>1&&p.every(x=>/\S\s+\S/.test(x))?p:[s]})
  .map(s=>s.replace(/\s+/g," ").trim()).filter(Boolean);
const claveNombre=s=>plano(s).replace(/[.\s]+/g," ").trim();
function gruposDe(tipo){
  const g=new Map();
  for(const m of LIBROS){
    const ns=tipo==="aut"?autoresDe(m):(m.serie?[String(m.serie).replace(/\s+/g," ").trim()]:[]);
    for(const n of ns){const k=claveNombre(n);if(!k)continue;
      if(!g.has(k))g.set(k,{k,nombres:new Map(),libros:[]});
      const x=g.get(k);x.nombres.set(n,(x.nombres.get(n)||0)+1);if(!x.libros.includes(m))x.libros.push(m)}
  }
  return [...g.values()].map(x=>{const n=[...x.nombres.entries()].sort((a,b)=>b[1]-a[1])[0][0];
    return {k:x.k,n,libros:x.libros,orden:tipo==="aut"?ordenAutor(n,x.libros):plano(n)}})
    .sort((a,b)=>a.orden.localeCompare(b.orden,"es",{numeric:true}));
}
// 3.23: si algún libro trae (o le has puesto en «Datos del libro») el autor para ordenar, vale para todos los de ese autor
function ordenAutor(n,libros){
  const c=libros.find(m=>/,/.test(m.autorOrden||"")&&autoresDe(m).length===1);
  return ORDEN.claveAutor({autor:n,autorOrden:c?c.autorOrden:"",idioma:(libros[0]||{}).idioma||"es"});
}
const grupoDe=(tipo,k)=>gruposDe(tipo).find(x=>x.k===k)||null;
const enAutor=(m,k)=>autoresDe(m).some(a=>claveNombre(a)===k);
const enSerie=(m,k)=>!!m.serie&&claveNombre(m.serie)===k;
const nLibros=n=>n+" libro"+(n===1?"":"s");
// índice de autores o de series: una ficha por cada uno, con su número de libros (y, en las series, cuántos has leído)
function pintaIndiceGrupos(cont,v){
  const tipo=v==="autores"?"aut":"ser",l=gruposDe(tipo);
  if(!l.length){cont.innerHTML=`<div class="vacio"><p>${v==="autores"?"Tus libros no traen autor.":"Ninguno de tus libros dice a qué serie pertenece. La serie sale sola si el EPUB la trae (por ejemplo, los preparados con calibre)."}</p></div>`;return}
  let letra="",html="";
  for(const g of l){
    if(tipo==="aut"&&l.length>12){const c=(g.orden[0]||"#").toUpperCase();if(c!==letra){letra=c;html+=`<h2 class="idx-l">${esc(c)}</h2>`}}
    const t=g.libros.filter(m=>m.terminado).length;
    html+=`<button class="sub-b" data-idx="${tipo}" data-k="${esc(g.k)}"><span data-i="${tipo==="aut"?"persona":"serie"}"></span><span class="sub-t"><b>${esc(g.n)}</b><small>${nLibros(g.libros.length)}${tipo==="ser"&&t?` · ${t} terminado${t===1?"":"s"}`:""}</small></span><span class="sub-f" aria-hidden="true">›</span></button>`;
  }
  cont.innerHTML=`<div class="idx" role="group" aria-label="${v==="autores"?"Autores":"Series"}">${html}</div>`;iconos(cont);
}
// migas «Autores › Nombre» en la vista de un autor o de una serie
function migasGrupo(v){
  const g=grupoDe(v,FILTRO.col);if(!g)return "";
  return `<nav class="migas" aria-label="Dónde estás"><button class="btn mig" data-indice="${v==="aut"?"autores":"series"}">${v==="aut"?"Autores":"Series"}</button><span aria-hidden="true">›</span><span class="mig-a" aria-current="page">${esc(g.n)}</span></nav>`;
}

/* ---------- buscar en todo ---------- */
const BT={tok:0,t:null,ult:null,p:new Map(),tam:0};
const BT_MEM=24e6;   // letras sin tildes que se quedan en memoria (unos 48 MB); más, se leen de la base de datos al buscar
const TXTDB={db:null,
  abre(){if(this.db)return Promise.resolve(this.db);
    return new Promise((ok,no)=>{const r=indexedDB.open("biblioteca-texto",2);
      r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains("t"))d.createObjectStore("t",{keyPath:"id"});if(!d.objectStoreNames.contains("p"))d.createObjectStore("p",{keyPath:"id"})};
      r.onsuccess=()=>{this.db=r.result;this.db.onversionchange=()=>{this.db.close();this.db=null};ok(this.db)};r.onerror=()=>no(r.error)})},
  async get(id,al="t"){try{const d=await this.abre();return await new Promise(ok=>{const r=d.transaction(al).objectStore(al).get(id);r.onsuccess=()=>ok(r.result||null);r.onerror=()=>ok(null)})}catch(e){return null}},
  async put(v,al="t"){try{const d=await this.abre();const t=d.transaction(al,"readwrite");t.objectStore(al).put(v);await new Promise(ok=>{t.oncomplete=ok;t.onerror=ok;t.onabort=ok})}catch(e){}},
  async ids(){try{const d=await this.abre();return await new Promise(ok=>{const r=d.transaction("t").objectStore("t").getAllKeys();r.onsuccess=()=>ok(r.result||[]);r.onerror=()=>ok([])})}catch(e){return []}},
  async del(id){try{const d=await this.abre();const t=d.transaction(["t","p"],"readwrite");t.objectStore("t").delete(id);t.objectStore("p").delete(id)}catch(e){}}
};
// texto de cada capítulo de un libro, sacado igual que en «Buscar en el libro» (mismas posiciones para ir al sitio)
async function textoLibro(m,alAvisar){
  const r=await TXTDB.get(m.id);if(r&&!(r.v<2&&m.tipo!=="pdf"&&Array.isArray(r.caps)&&r.caps.some(t=>t.includes("\uFFFD"))))return r.caps;   // 3.24: si se sacó con letras rotas, otra vez
  const f=await DB.get("archivos",m.id);if(!f)return null;
  alAvisar&&alAvisar();
  // 3.2: en los PDF, un «capítulo» por página, con el mismo texto que usa el lector (las posiciones valen para ir al sitio)
  if(m.tipo==="pdf"&&m.fmt==="cbz")return [];
  if(m.tipo==="pdf"){try{const caps=await textoPDF(f,(i,n)=>alAvisar&&alAvisar(i,n));await TXTDB.put({id:m.id,v:1,caps});return caps}catch(e){return null}}
  try{const lib=await EPUB.abrir(await f.arrayBuffer()),caps=[];
    for(let i=0;i<lib.spine.length;i++){const {raiz}=await EPUB.capitulo(lib,i,false);caps.push(EPUB.textoNodos(raiz).texto())}
    await TXTDB.put({id:m.id,v:2,caps});return caps}catch(e){return null}
}
// el mismo texto, sin tildes y en minúsculas (lo que se compara al buscar); se hace una vez y se guarda
async function planoLibro(m,alAvisar){
  if(BT.p.has(m.id)){const v=BT.p.get(m.id);BT.p.delete(m.id);BT.p.set(m.id,v);return v}   // al final: lo último usado es lo último en salir
  let ps=null;const r=await TXTDB.get(m.id,"p");if(r&&Array.isArray(r.ps)&&!(r.v!==2&&m.tipo!=="pdf"&&r.ps.some(t=>t.includes("\uFFFD"))))ps=r.ps;
  if(!ps){const caps=await textoLibro(m,alAvisar);if(!caps)return null;ps=caps.map(plano);await TXTDB.put({id:m.id,v:2,ps},"p")}
  BT.p.set(m.id,ps);BT.tam+=ps.reduce((s,t)=>s+t.length,0);
  while(BT.tam>BT_MEM&&BT.p.size>1){const [k,v]=BT.p.entries().next().value;BT.p.delete(k);BT.tam-=v.reduce((s,t)=>s+t.length,0)}   // memoria acotada en el iPhone
  return ps;
}
const reBusca=q=>new RegExp(plano(q).trim().split(/\s+/).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+"),"g");
/* 3.24: hay libros con «guiones blandos» dentro de las palabras («de·re·cho»), que no se ven pero hacían que no se encontraran. En los textos
   que los traen se busca saltándolos. Devuelve la expresión que toca para cada texto, lista para usar desde el principio */
function busca2(q){
  const re=reBusca(q),rb=new RegExp(plano(q).trim().split(/\s+/).map(w=>[...w].map(c=>c.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\u00ad*")).join("[\\s\\u00ad]+"),"g");
  return t=>{const r=t.includes("\u00ad")?rb:re;r.lastIndex=0;return r};
}
const trozo=(t,ini,fin,a=60,b=80)=>{const sp=x=>x.replace(/\s+/g," "),i=Math.max(0,ini-a),j=Math.min(t.length,fin+b);
  return `${i>0?"…":""}${esc(sp(t.slice(i,ini)))}<mark>${esc(t.slice(ini,fin))}</mark>${esc(sp(t.slice(fin,j)))}${j<t.length?"…":""}`};
function dondeEn(m,cap,ini){
  if(m.tipo==="pdf")return `pág. ${cap+1}${m.nPag?" de "+m.nPag:""}`;
  const toc=(m.toc||[]).filter(x=>x.cap<=cap);const t=toc.length?toc[toc.length-1].label:"";
  let pc="";if(m.total&&Array.isArray(m.longs)&&m.longs.length){let s=0;for(let i=0;i<cap&&i<m.longs.length;i++)s+=m.longs[i];pc=Math.min(100,Math.round((s+ini)/m.total*100))+" %"}
  return [t,pc].filter(Boolean).join(" · ");
}
// libros, notas y texto. Se llama desde pintaEstante cuando la vista es «buscar»; cont es #estante
/* 3.11: todos los resultados, en grupos que se abren y se cierran (Libros, Autores, Cuadernos, Subrayados, Notas y
   Dentro de los libros), cada uno con su número. Antes los subrayados y las notas se cortaban en los 40 más recientes;
   ahora se ven por tandas con «Mostrar más». Lo que dejas cerrado se queda cerrado mientras no cierres la app. */
const BT_TANDA={lib:24,aut:30,cua:20,t:50,n:50};
const BT_CERR=new Set();
let BT_R=null;   // resultados de la búsqueda de ahora: {q, lib, aut, cua, t, n, mk, max}
const btSec=(k,tit,n,cuerpo)=>`<details class="bt-d" data-btsec="${k}"${BT_CERR.has(k)?"":" open"}><summary><h2 class="bt-h">${tit}${n!=null?` <span class="bt-c">${n.toLocaleString("es-ES")}</span>`:""}</h2></summary><div class="bt-cu" id="bt-${k}">${cuerpo}</div></details>`;
const btMas=(k,n,vis)=>n>vis?`<button class="btn block bt-mas" data-btmas="${k}">Mostrar más (${(n-vis).toLocaleString("es-ES")} sin ver)</button>`:"";
function btCuerpo(k){
  const R=BT_R,l=R[k],vis=Math.min(l.length,R.max[k]);
  const titulo=id=>{const b=ngLibro(id);return b?b.titulo:""};
  if(k==="lib")return l.length?`<div class="bt-g">${R.mk(l.slice(0,vis))}</div>${btMas(k,l.length,vis)}`:`<p class="bt-n">Ningún título coincide.</p>`;
  if(k==="aut")return `<div class="idx">${l.slice(0,vis).map(g=>`<button class="sub-b" data-idx="aut" data-k="${esc(g.k)}"><span data-i="persona"></span><span class="sub-t"><b>${esc(g.n)}</b><small>${nLibros(g.libros.length)}</small></span><span class="sub-f" aria-hidden="true">›</span></button>`).join("")}</div>${btMas(k,l.length,vis)}`;
  if(k==="cua")return `<ul class="lista-m bt-l">${l.slice(0,vis).map(c=>`<li><button class="fila-m" data-btcua="${esc(c.id)}"><span class="bq-t"><b>${esc(c.t)}</b>${c.trozo?`<br>${c.trozo}`:""}<small>${cdCuenta(c)}</small></span></button></li>`).join("")}</ul>${btMas(k,l.length,vis)}`;
  return `<ul class="lista-m bt-l">${l.slice(0,vis).map(({m,en,i,f})=>
    `<li><button class="fila-m" data-btm="${esc(m.id)}"><span class="bq-t">${en==="t"?trozo(m.texto,i,f):`«${esc(corto(m.texto,70))}»<br>Nota: ${trozo(m.nota,i,f,40,60)}`}<small>${esc(titulo(m.libro))} · ${esc(fechaCorta(m.mod||m.fecha))}</small></span></button></li>`).join("")}</ul>${btMas(k,l.length,vis)}`;
}
/* 3.23: Buscar sin nada escrito: lo último que has buscado (en este dispositivo, «bib.buscadas») y atajos */
const BT_REC=8,btRecientes=()=>{const l=store.get("bib.buscadas",[]);return Array.isArray(l)?l.filter(x=>typeof x==="string"&&x):[]};
function btApunta(q){q=String(q||"").trim().replace(/\s+/g," ").slice(0,80);if(plano(q).length<3)return;
  store.set("bib.buscadas",[q,...btRecientes().filter(x=>plano(x)!==plano(q))].slice(0,BT_REC))}
const btLeyendo=()=>LIBROS.filter(m=>!m.terminado&&!esNuevo(m)&&!m.sinArchivo&&m.tipo!=="pdf").sort((a,b)=>(b.ultimo||0)-(a.ultimo||0))[0];
function btVacio(){
  const rec=btRecientes(),ley=btLeyendo(),duda=COLORES.find(c=>c.id==="rosa"),hay=NMARC.size>0;
  const fila=(at,ic,t,s)=>`<button class="sub-b" ${at}><span data-i="${ic}"></span><span class="sub-t"><b>${esc(t)}</b>${s?`<small>${esc(s)}</small>`:""}</span><span class="sub-f" aria-hidden="true">›</span></button>`;
  return `<div class="bt-vac"><p class="hint">Busca el título o el autor de un libro, o una palabra de tus subrayados, tus notas, tus cuadernos o del texto de tus libros.</p>
    ${rec.length?`<section aria-labelledby="bt-rh"><div class="ini-h"><h2 class="bt-h" id="bt-rh">Búsquedas recientes</h2><button class="btn mini" data-btrec0>Borrar</button></div><div class="chips envuelve">${rec.map(q=>`<button data-btrec="${esc(q)}">${esc(corto(q,40))}</button>`).join("")}</div></section>`:""}
    ${hay||ley?`<section aria-labelledby="bt-ah"><h2 class="bt-h" id="bt-ah">Ir directamente a</h2><div class="idx">${ley?fila(`data-btir="libro"`,"lupa","Buscar en el libro que lees",ley.titulo):""}${hay?(duda?fila(`data-btir="duda"`,"notas","Subrayados de «"+duda.nombre+"»","De todos los libros"):"")+fila(`data-btir="nota"`,"lapiz","Subrayados con nota","De todos los libros")+fila(`data-btir="esencial"`,"esencial","Esenciales","Los que has marcado como imprescindibles"):""}</div></section>`:""}</div>`;
}
function btIr(k){
  if(k==="libro"){const m=btLeyendo();if(!m)return;BUSCA_EN={libro:m.id,q:""};location.hash="#leer/"+m.id;return}
  ngPonFiltro(k==="duda"?{tipos:["rosa"]}:k==="nota"?{conNota:true}:{fijadas:true});NG.sel=null;NG.pest="res";store.set("bib.ng-pest","res");irVista("notas");
}
async function pintaBuscarTodo(cont,q,libros,mk){
  const qq=q.trim();
  if(plano(qq).replace(/\s+/g,"").length<2){BT_R=null;cont.innerHTML=btVacio();iconos(cont);return}
  const tok=++BT.tok;clearTimeout(BT.t);
  const re=reBusca(qq),ids=new Set(LIBROS.map(l=>l.id)),ms=(await DB.todos("marcas")).filter(m=>ids.has(m.libro));if(tok!==BT.tok)return;
  const t=[],n=[];for(const m of ms){re.lastIndex=0;const tx=String(m.texto||""),no=String(m.nota||"");
    let x=re.exec(plano(tx));if(x){t.push({m,en:"t",i:x.index,f:x.index+x[0].length});continue}
    re.lastIndex=0;x=re.exec(plano(no));if(x)n.push({m,en:"n",i:x.index,f:x.index+x[0].length})}
  const rec=(a,b)=>(b.m.mod||b.m.fecha||0)-(a.m.mod||a.m.fecha||0);t.sort(rec);n.sort(rec);
    const cq=claveNombre(qq),aut=cq.length>=2?gruposDe("aut").filter(g=>claveNombre(g.n).includes(cq)):[];
  const cua=typeof cdBusca==="function"?cdBusca(qq):[];
  const prev=BT_R&&BT_R.q===qq?BT_R.max:null;
  BT_R={q:qq,lib:libros,aut,cua,t,n,mk,max:prev||{...BT_TANDA}};
  let html=btSec("lib","Libros",libros.length,btCuerpo("lib"));
  if(aut.length)html+=btSec("aut","Autores",aut.length,btCuerpo("aut"));
  if(cua.length)html+=btSec("cua","En tus cuadernos",cua.length,btCuerpo("cua"));
  html+=btSec("t","En tus subrayados",t.length,t.length?btCuerpo("t"):`<p class="bt-n">Ningún subrayado lo dice.</p>`);
  html+=btSec("n","En tus notas",n.length,n.length?btCuerpo("n"):`<p class="bt-n">${t.length?"Ninguna nota más lo dice (las de los subrayados de arriba no se repiten).":"Ninguna nota lo dice."}</p>`);
  const corto3=plano(qq).replace(/\s+/g,"").length<3;
  html+=btSec("txt","Dentro de los libros",null,`<div id="bt-texto"><p class="bt-n" role="status">${corto3?"Escribe al menos tres letras para buscar también dentro de los libros.":"Buscando…"}</p></div>`);
  cont.innerHTML=`<p class="sr" role="status">${[libros.length&&nLibros(libros.length),aut.length&&aut.length+" autor"+(aut.length===1?"":"es"),cua.length&&cua.length+" cuaderno"+(cua.length===1?"":"s"),t.length+" subrayado"+(t.length===1?"":"s"),n.length+" nota"+(n.length===1?"":"s")].filter(Boolean).join(", ")}</p>`+html;iconos(cont);
  if(corto3)return;
  if(BT.ult&&BT.ult.q===qq&&BT.ult.n===LIBROS.length){const d=document.getElementById("bt-texto");if(d)d.innerHTML=BT.ult.html;return}
  BT.t=setTimeout(()=>buscaTexto(qq,tok),450);
}
async function buscaTexto(q,tok){
  const caja=()=>document.getElementById("bt-texto");
  const est=t=>{const c=caja();if(c&&tok===BT.tok){let s=c.querySelector(".bt-est");if(!s){s=document.createElement("p");s.className="bt-n bt-est";s.setAttribute("role","status");c.prepend(s)}s.textContent=t}};
  const con=LIBROS.filter(m=>!m.sinArchivo).sort(ORDEN.comparador("ultimo")),sin=LIBROS.length-con.length,reDe=busca2(q),res=[];let total=0;
  {const c=caja();if(c)c.innerHTML=""}
  for(let k=0;k<con.length;k++){const m=con[k];
    est(`Buscando en «${corto(m.titulo,40)}» (${k+1} de ${con.length})…`);
    const ps=await planoLibro(m,(i,n)=>est(`Preparando «${corto(m.titulo,40)}» para buscar (solo la primera vez, ${k+1} de ${con.length}${n?` · página ${i} de ${n}`:""})…`));
    if(tok!==BT.tok)return;if(!ps)continue;
    const h=[];let n=0;
    for(let i=0;i<ps.length;i++){const re=reDe(ps[i]);let x;while((x=re.exec(ps[i]))){n++;if(h.length<3)h.push({cap:i,ini:x.index,fin:x.index+x[0].length});if(n>=999)break}if(n>=999)break}
    if(n){const t=await textoLibro(m);if(tok!==BT.tok)return;if(!t)continue;
      total+=n;res.push({m,n,h,caps:t.map(x=>({t:x}))});pintaTexto(res,null,sin)}
    await new Promise(r=>setTimeout(r,0));   // deja respirar a la pantalla entre libro y libro
  }
  if(tok!==BT.tok)return;
  const html=pintaTexto(res,true,sin);BT.ult={q,n:LIBROS.length,html};
  // texto guardado de libros que ya no están en este dispositivo: fuera
  const vivos=new Set(con.map(m=>m.id));for(const id of await TXTDB.ids())if(!vivos.has(id)){TXTDB.del(id);if(BT.p.has(id)){BT.tam-=BT.p.get(id).reduce((s,t)=>s+t.length,0);BT.p.delete(id)}}
}
function pintaTexto(res,fin,sin){
  const c=document.getElementById("bt-texto");
  const lista=res.map(({m,n,h,caps})=>`<div class="bt-libro"><div class="bt-lt"><b>${esc(m.titulo)}</b><small>${n>=999?"Más de 999 veces":n===1?"1 vez":n+" veces"}</small></div>
    <ul class="lista-m bt-l">${h.map(r=>`<li><button class="fila-m" data-btt="${esc(m.id)}" data-cap="${r.cap}" data-ini="${r.ini}" data-fin="${r.fin}"><span class="bq-t">${trozo(caps[r.cap].t,r.ini,r.fin)}<small>${esc(dondeEn(m,r.cap,r.ini))}</small></span></button></li>`).join("")}</ul>
    ${n>h.length?`<button class="btn bt-ver" data-btv="${esc(m.id)}">Ver ${n>=999?"todas":"las "+n} en el libro</button>`:""}</div>`).join("");
  const pie=fin?(res.length?"":`<p class="bt-n" role="status">No aparece dentro de ninguno de tus libros.</p>`)+(sin?`<p class="bt-n">${sin===1?"Un libro no está":sin+" libros no están"} en este dispositivo y no se ha${sin===1?"":"n"} mirado por dentro.</p>`:""):"";
  const html=lista+pie;
  if(c){const e=c.querySelector(".bt-est");c.innerHTML=html;if(!fin&&e)c.prepend(e)}
  return html;
}
// pinta los libros con el mismo aspecto que en el estante (la función la pone app.js)
document.getElementById("b-buscar").addEventListener("change",e=>btApunta(e.target.value));   // al terminar de escribir (Buscar, o tocar un resultado)
document.getElementById("estante").addEventListener("click",e=>{
  const rq=e.target.closest("[data-btrec]");if(rq){const i=document.getElementById("b-buscar");FILTRO.q=i.value=rq.dataset.btrec;btApunta(FILTRO.q);pintaEstante();return}
  if(e.target.closest("[data-btrec0]")){store.set("bib.buscadas",[]);pintaEstante();document.getElementById("b-buscar").focus({preventScroll:true});return}
  const ai=e.target.closest("[data-btir]");if(ai)return btIr(ai.dataset.btir);
  const ix=e.target.closest("[data-idx]");if(ix){irVista(ix.dataset.idx,ix.dataset.k);return}
  const bm=e.target.closest("[data-btm]");if(bm){DB.get("marcas",bm.dataset.btm).then(m=>{if(m)ngIr(m)});return}
  const mas=e.target.closest("[data-btmas]");if(mas&&BT_R){const k=mas.dataset.btmas,c=document.getElementById("bt-"+k);BT_R.max[k]+=BT_TANDA[k]*2;
    if(c){const vis=c.querySelectorAll(k==="lib"?".bt-g > *":k==="aut"?".idx > *":".bt-l > li").length;c.innerHTML=btCuerpo(k);iconos(c);
      const sig=c.querySelectorAll(k==="lib"?".bt-g > *":k==="aut"?".idx > *":".bt-l > li")[vis];const f=sig&&sig.querySelector("button,a,[tabindex]")||sig;if(f&&f.focus)f.focus({preventScroll:false})}return}
  const bc=e.target.closest("[data-btcua]");if(bc&&typeof cdAbrir==="function"){cdAbrirDesde(bc.dataset.btcua);return}
  const bt=e.target.closest("[data-btt]");if(bt){const id=bt.dataset.btt,l=LIBROS.find(x=>x.id===id);if(l&&l.sinArchivo)return abrirLibro(id);
    SALTO={libro:id,cap:+bt.dataset.cap,ini:+bt.dataset.ini,fin:+bt.dataset.fin};location.hash="#leer/"+id;return}
  const bv=e.target.closest("[data-btv]");if(bv){BUSCA_EN={libro:bv.dataset.btv,q:FILTRO.q.trim()};location.hash="#leer/"+bv.dataset.btv;return}
});
document.getElementById("estante").addEventListener("toggle",e=>{const d=e.target;if(!d||!d.dataset||!d.dataset.btsec)return;if(d.open)BT_CERR.delete(d.dataset.btsec);else BT_CERR.add(d.dataset.btsec)},true);
let BUSCA_EN=null;   // al abrir el libro desde «Ver todas en el libro», se abre «Buscar en el libro» con lo buscado
