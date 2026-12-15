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
    return {k:x.k,n,libros:x.libros,orden:tipo==="aut"?ORDEN.claveAutor({autor:n,idioma:(x.libros[0]||{}).idioma||"es"}):plano(n)}})
    .sort((a,b)=>a.orden.localeCompare(b.orden,"es",{numeric:true}));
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
  const r=await TXTDB.get(m.id);if(r)return r.caps;
  const f=await DB.get("archivos",m.id);if(!f)return null;
  alAvisar&&alAvisar();
  // 3.2: en los PDF, un «capítulo» por página, con el mismo texto que usa el lector (las posiciones valen para ir al sitio)
  if(m.tipo==="pdf"&&m.fmt==="cbz")return [];
  if(m.tipo==="pdf"){try{const caps=await textoPDF(f,(i,n)=>alAvisar&&alAvisar(i,n));await TXTDB.put({id:m.id,v:1,caps});return caps}catch(e){return null}}
  try{const lib=await EPUB.abrir(await f.arrayBuffer()),caps=[];
    for(let i=0;i<lib.spine.length;i++){const {raiz}=await EPUB.capitulo(lib,i,false);caps.push(EPUB.textoNodos(raiz).texto())}
    await TXTDB.put({id:m.id,v:1,caps});return caps}catch(e){return null}
}
// el mismo texto, sin tildes y en minúsculas (lo que se compara al buscar); se hace una vez y se guarda
async function planoLibro(m,alAvisar){
  if(BT.p.has(m.id)){const v=BT.p.get(m.id);BT.p.delete(m.id);BT.p.set(m.id,v);return v}   // al final: lo último usado es lo último en salir
  let ps=null;const r=await TXTDB.get(m.id,"p");if(r&&Array.isArray(r.ps))ps=r.ps;
  if(!ps){const caps=await textoLibro(m,alAvisar);if(!caps)return null;ps=caps.map(plano);await TXTDB.put({id:m.id,ps},"p")}
  BT.p.set(m.id,ps);BT.tam+=ps.reduce((s,t)=>s+t.length,0);
  while(BT.tam>BT_MEM&&BT.p.size>1){const [k,v]=BT.p.entries().next().value;BT.p.delete(k);BT.tam-=v.reduce((s,t)=>s+t.length,0)}   // memoria acotada en el iPhone
  return ps;
}
const reBusca=q=>new RegExp(plano(q).trim().split(/\s+/).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+"),"g");
const trozo=(t,ini,fin,a=60,b=80)=>{const sp=x=>x.replace(/\s+/g," "),i=Math.max(0,ini-a),j=Math.min(t.length,fin+b);
  return `${i>0?"…":""}${esc(sp(t.slice(i,ini)))}<mark>${esc(t.slice(ini,fin))}</mark>${esc(sp(t.slice(fin,j)))}${j<t.length?"…":""}`};
function dondeEn(m,cap,ini){
  if(m.tipo==="pdf")return `pág. ${cap+1}${m.nPag?" de "+m.nPag:""}`;
  const toc=(m.toc||[]).filter(x=>x.cap<=cap);const t=toc.length?toc[toc.length-1].label:"";
  let pc="";if(m.total&&Array.isArray(m.longs)&&m.longs.length){let s=0;for(let i=0;i<cap&&i<m.longs.length;i++)s+=m.longs[i];pc=Math.min(100,Math.round((s+ini)/m.total*100))+" %"}
  return [t,pc].filter(Boolean).join(" · ");
}
// libros, notas y texto. Se llama desde pintaEstante cuando la vista es «buscar»; cont es #estante
async function pintaBuscarTodo(cont,q,libros,tarjetas){
  const qq=q.trim();
  if(plano(qq).replace(/\s+/g,"").length<2){cont.innerHTML=`<div class="vacio"><p>Escribe arriba qué buscar: el título o el autor de un libro, o una palabra de tus subrayados, tus notas o del texto de tus libros.</p></div>`;return}
  const tok=++BT.tok;clearTimeout(BT.t);
  // 1. libros por título o autor
  let html=`<h2 class="bt-h">Libros</h2>`+(libros.length?tarjetas:`<p class="bt-n">Ningún título ni autor coincide.</p>`);
  // 2. subrayados y notas de todos los libros
  const re=reBusca(qq),ms=(await DB.todos("marcas")).filter(m=>LIBROS.some(l=>l.id===m.libro));if(tok!==BT.tok)return;
  const hall=[];for(const m of ms){re.lastIndex=0;const t=String(m.texto||""),n=String(m.nota||"");
    let x=re.exec(plano(t));if(x){hall.push({m,en:"t",i:x.index,f:x.index+x[0].length});continue}
    re.lastIndex=0;x=re.exec(plano(n));if(x)hall.push({m,en:"n",i:x.index,f:x.index+x[0].length})}
  hall.sort((a,b)=>(b.m.mod||b.m.fecha||0)-(a.m.mod||a.m.fecha||0));
  const titulo=id=>{const l=LIBROS.find(x=>x.id===id);return l?l.titulo:""};
  html+=`<h2 class="bt-h">En tus subrayados y notas${hall.length?` <span class="bt-c">${hall.length}</span>`:""}</h2>`+(hall.length?`<ul class="lista-m bt-l">${hall.slice(0,40).map(({m,en,i,f})=>
    `<li><button class="fila-m" data-btm="${esc(m.id)}"><span class="bq-t">${en==="t"?trozo(m.texto,i,f):`«${esc(corto(m.texto,70))}»<br>Nota: ${trozo(m.nota,i,f,40,60)}`}<small>${esc(titulo(m.libro))}</small></span></button></li>`).join("")}</ul>${hall.length>40?`<p class="bt-n">Se ven los 40 más recientes de ${hall.length}. Busca en «Notas» para verlos todos.</p>`:""}`
    :`<p class="bt-n">Ningún subrayado ni nota lo dice.</p>`);
  // 3. dentro de los libros (se hace un poco después de dejar de escribir)
  html+=`<h2 class="bt-h">Dentro de los libros</h2><div id="bt-texto"><p class="bt-n" role="status">${plano(qq).replace(/\s+/g,"").length<3?"Escribe al menos tres letras para buscar también dentro de los libros.":"Buscando…"}</p></div>`;
  cont.innerHTML=html;iconos(cont);
  if(plano(qq).replace(/\s+/g,"").length<3)return;
  if(BT.ult&&BT.ult.q===qq&&BT.ult.n===LIBROS.length){const d=document.getElementById("bt-texto");if(d)d.innerHTML=BT.ult.html;return}
  BT.t=setTimeout(()=>buscaTexto(qq,tok),450);
}
async function buscaTexto(q,tok){
  const caja=()=>document.getElementById("bt-texto");
  const est=t=>{const c=caja();if(c&&tok===BT.tok){let s=c.querySelector(".bt-est");if(!s){s=document.createElement("p");s.className="bt-n bt-est";s.setAttribute("role","status");c.prepend(s)}s.textContent=t}};
  const con=LIBROS.filter(m=>!m.sinArchivo).sort(ORDEN.comparador("ultimo")),sin=LIBROS.length-con.length,re=reBusca(q),res=[];let total=0;
  {const c=caja();if(c)c.innerHTML=""}
  for(let k=0;k<con.length;k++){const m=con[k];
    est(`Buscando en «${corto(m.titulo,40)}» (${k+1} de ${con.length})…`);
    const ps=await planoLibro(m,(i,n)=>est(`Preparando «${corto(m.titulo,40)}» para buscar (solo la primera vez, ${k+1} de ${con.length}${n?` · página ${i} de ${n}`:""})…`));
    if(tok!==BT.tok)return;if(!ps)continue;
    const h=[];let n=0;
    for(let i=0;i<ps.length;i++){re.lastIndex=0;let x;while((x=re.exec(ps[i]))){n++;if(h.length<3)h.push({cap:i,ini:x.index,fin:x.index+x[0].length});if(n>=999)break}if(n>=999)break}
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
document.getElementById("estante").addEventListener("click",e=>{
  const ix=e.target.closest("[data-idx]");if(ix){irVista(ix.dataset.idx,ix.dataset.k);return}
  const bm=e.target.closest("[data-btm]");if(bm){DB.get("marcas",bm.dataset.btm).then(m=>{if(m)ngIr(m)});return}
  const bt=e.target.closest("[data-btt]");if(bt){const id=bt.dataset.btt,l=LIBROS.find(x=>x.id===id);if(l&&l.sinArchivo)return abrirLibro(id);
    SALTO={libro:id,cap:+bt.dataset.cap,ini:+bt.dataset.ini,fin:+bt.dataset.fin};location.hash="#leer/"+id;return}
  const bv=e.target.closest("[data-btv]");if(bv){BUSCA_EN={libro:bv.dataset.btv,q:FILTRO.q.trim()};location.hash="#leer/"+bv.dataset.btv;return}
});
let BUSCA_EN=null;   // al abrir el libro desde «Ver todas en el libro», se abre «Buscar en el libro» con lo buscado
