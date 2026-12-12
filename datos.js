/* Biblioteca · editar los datos del libro (2.20; Apple Books para las portadas, 2.33). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Cambiar a mano el título, el autor, la serie, el año, la editorial, el idioma o la portada, o traerlos de Open Library
   (por ISBN, o por título y autor). Si a Open Library le falta la portada, se puede coger la de Apple Books. Lo cambiado va en «ed» dentro de la ficha del libro:
     ed = { t: cuándo se cambió, f: {campo: valor} lo cambiado, o: {campo: valor} lo que traía el archivo,
            p: portada propia en data:URL (JPEG pequeño) o "" para «sin portada»; sin p, la del archivo }
   «ed» viaja con la copia y la sincronización (gana el cambio más reciente) y se vuelve a poner cuando algo
   rehace la ficha desde el EPUB (añadir el archivo, completar datos de versiones anteriores).
   Se carga antes de app.js: aquí solo hay definiciones; lo que usa de app.js se pide al llamar. */
"use strict";
const CAMPOS_ED=["titulo","autor","autorOrden","serie","serieN","anio","editorial","idioma"];
const IDIOMAS_ED=["es","en","fr","it","pt","de","ca","gl","eu","la","el"];
// pone en la ficha lo cambiado a mano (después de cualquier cosa que la rehaga desde el EPUB)
function aplicaEd(m){
  if(!m||!m.ed||typeof m.ed!=="object")return m;
  const f=m.ed.f&&typeof m.ed.f==="object"?m.ed.f:{};
  for(const k of CAMPOS_ED)if(f[k]!==undefined)m[k]=f[k];
  return m;
}
// ed que llega de una copia o de otro dispositivo: solo lo que se espera, con tamaños acotados
function normEd(e){
  if(!e||typeof e!=="object"||!(+e.t>0))return null;
  const lim=(o)=>{const r={};if(o&&typeof o==="object")for(const k of CAMPOS_ED)if(o[k]!==undefined)r[k]=k==="serieN"||k==="anio"?(+o[k]||0):String(o[k]).slice(0,300);return r};
  const r={t:+e.t,f:lim(e.f),o:lim(e.o)};
  if(typeof e.p==="string"&&(e.p===""||(/^data:image\/(jpeg|png|webp);base64,/.test(e.p)&&e.p.length<400000)))r.p=e.p;
  return r;
}
// fusión: gana el cambio más reciente; antes se devuelve lo del archivo, por si el nuevo cambia menos campos
function uneEd(m,l){
  const e=normEd(l&&l.ed);if(!e||e.t<=((m.ed&&m.ed.t)||0))return false;
  const o=Object.assign({},e.o,(m.ed&&m.ed.o)||{});Object.assign(m,o);
  m.ed=Object.assign(e,{o:Object.keys(o).length?o:e.o});aplicaEd(m);
  return true;
}
const portadaPropia=m=>m&&m.ed&&typeof m.ed.p==="string"?m.ed.p:null;   // null: la del archivo; "": ninguna

/* imagen elegida o traída → JPEG pequeño en data:URL (va en la sincronización) */
async function imagenPequena(blob){
  const url=URL.createObjectURL(blob);
  try{
    const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error("imagen"));i.src=url});
    const k=Math.min(1,480/img.naturalHeight,320/img.naturalWidth),w=Math.max(1,Math.round(img.naturalWidth*k)),h=Math.max(1,Math.round(img.naturalHeight*k));
    const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
    return c.toDataURL("image/jpeg",.82);
  }finally{URL.revokeObjectURL(url)}
}

/* ---------- Open Library ---------- */
const OL="https://openlibrary.org";
const isbnLimpio=s=>String(s||"").toUpperCase().replace(/[^0-9X]/g,"");
const esIsbn=s=>{const x=isbnLimpio(s);return /^97[89]\d{10}$/.test(x)||/^\d{9}[\dX]$/.test(x)};
const OL_LENG={spa:"es",eng:"en",fre:"fr",fra:"fr",ita:"it",por:"pt",ger:"de",deu:"de",cat:"ca",glg:"gl",baq:"eu",eus:"eu",lat:"la",gre:"el",ell:"el"};
async function buscaOL(q){
  const campos="key,title,subtitle,author_name,first_publish_year,publish_year,publisher,cover_i,language,series,isbn";
  const url=esIsbn(q.isbn)?`${OL}/search.json?isbn=${isbnLimpio(q.isbn)}&fields=${campos}&limit=6`
    :`${OL}/search.json?title=${encodeURIComponent(q.titulo||"")}${q.autor?"&author="+encodeURIComponent(q.autor):""}&fields=${campos}&limit=8`;
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),12000);
  try{const r=await fetch(url,{signal:ctl.signal});if(!r.ok)throw new Error("http "+r.status);const j=await r.json();
    return (j.docs||[]).map(d=>({titulo:[d.title,d.subtitle].filter(Boolean).join(": "),autor:(d.author_name||[]).slice(0,3).join("; "),
      anio:+d.first_publish_year||0,editorial:(d.publisher||[])[0]||"",idioma:OL_LENG[(d.language||[])[0]]||"",
      serie:Array.isArray(d.series)?d.series[0]||"":(d.series||""),cover:d.cover_i||0}))}
  finally{clearTimeout(t)}
}
async function portadaOL(id){
  const r=await fetch(`https://covers.openlibrary.org/b/id/${id}-L.jpg`);if(!r.ok)throw new Error("portada");
  const b=await r.blob();if(b.size<1200)throw new Error("sin portada");return imagenPequena(b);
}

/* ---------- Apple Books (2.33): solo para la portada, cuando Open Library no la tiene ----------
   Se busca por título y autor en la tienda del país del idioma del libro (no admite ISBN). No hace falta clave. */
const AB_PAIS={es:"es",ca:"es",gl:"es",eu:"es",en:"us",fr:"fr",it:"it",pt:"pt",de:"de"};
const esPortadaAB=u=>/^https:\/\/[a-z0-9-]+\.mzstatic\.com\/[^"'<>\s]+$/.test(String(u||""));
async function buscaAB(q){
  const term=[String(q.titulo||"").slice(0,90),String(q.autor||"").slice(0,60)].filter(Boolean).join(" ");if(!term.trim())return [];
  const url=`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=ebook&country=${AB_PAIS[String(q.idioma||"").slice(0,2)]||"es"}&limit=6`;
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),12000);
  try{const r=await fetch(url,{signal:ctl.signal});if(!r.ok)throw new Error("http "+r.status);const j=await r.json();
    return (j.results||[]).filter(d=>d&&d.trackName&&esPortadaAB(d.artworkUrl100)).map(d=>({fuente:"ab",titulo:String(d.trackName).slice(0,300),
      autor:String(d.artistName||"").split(/\s+&\s+/).slice(0,3).join("; ").slice(0,300),anio:+String(d.releaseDate||"").slice(0,4)||0,mini:d.artworkUrl100}))}
  finally{clearTimeout(t)}
}
async function portadaAB(mini){
  const u=String(mini).replace(/\/\d+x\d+[a-z]*\.(jpg|jpeg|png|webp)$/i,"/600x600bb.jpg");if(!esPortadaAB(u))throw new Error("portada");
  const r=await fetch(u);if(!r.ok)throw new Error("portada");
  const b=await r.blob();if(b.size<1200)throw new Error("sin portada");return imagenPequena(b);
}

/* ---------- la hoja «Datos del libro» ---------- */
async function editarDatos(id,btn){
  const m=await DB.get("libros",id);if(!m)return;
  // lo que trae el archivo (para «Volver a los datos del archivo» y para sacar el ISBN)
  let arch=null;try{const f=await DB.get("archivos",id);if(f)arch=await EPUB.soloMeta(await f.arrayBuffer())}catch(e){}
  const o=Object.assign({},m.ed&&m.ed.o);
  if(arch)for(const k of CAMPOS_ED)if(o[k]===undefined&&arch[k]!==undefined)o[k]=arch[k];
  const v={};CAMPOS_ED.forEach(k=>v[k]=m[k]==null?"":m[k]);
  let p=portadaPropia(m);   // null: la del archivo
  const ids=k=>"ed-"+k;
  const campo=(k,lab,extra="",tipo="text")=>`<label class="lab" for="${ids(k)}">${lab}</label><input type="${tipo}" id="${ids(k)}" value="${esc(v[k]===0?"":v[k])}" autocomplete="off"${extra}>`;
  const idis=[...new Set([...IDIOMAS_ED,String(v.idioma||"").slice(0,2)].filter(Boolean))];
  const h=abrirHoja("Datos del libro",`
    <div class="ed-por"><div class="ed-img" id="ed-img" aria-hidden="true"></div>
      <div class="ed-pb"><span class="hint" id="ed-pt" role="status"></span>
        <label class="btn">Elegir imagen<input type="file" id="ed-pf" accept="image/*" hidden></label>
        <button class="btn" data-e="p-arch">Portada del archivo</button>
        <button class="btn" data-e="p-no">Sin portada</button></div></div>
    ${campo("titulo","Título")}
    ${campo("autor","Autor",` aria-describedby="ed-ah"`)}<p class="hint" id="ed-ah">Si son varios, sepáralos con «;».</p>
    ${campo("autorOrden","Autor para ordenar",` placeholder="Apellidos, Nombre" aria-describedby="ed-oh"`)}<p class="hint" id="ed-oh">Opcional. Por ejemplo, «García Márquez, Gabriel».</p>
    <div class="ed-2">${campo("serie","Serie")}${campo("serieN","Nº en la serie",` inputmode="decimal"`)}</div>
    <div class="ed-2">${campo("anio","Año",` inputmode="numeric" maxlength="4"`)}${campo("editorial","Editorial")}</div>
    <label class="lab" for="ed-idioma">Idioma</label><select id="ed-idioma">${idis.map(l=>`<option value="${l}"${l===String(v.idioma).slice(0,2)?" selected":""}>${esc(nombreIdioma(l))}</option>`).join("")}</select>
    <h3 class="ed-h">Buscar los datos y la portada</h3>
    <p class="hint">Escribe el ISBN (está en la página de créditos del libro) o deja el hueco vacío para buscar por el título y el autor de arriba. Se busca en Open Library (datos y portada) y en Apple Books (solo la portada, por título y autor). Se envía solo eso a openlibrary.org y a itunes.apple.com.</p>
    <div class="busca-f"><input type="text" id="ed-isbn" inputmode="numeric" placeholder="ISBN (opcional)" aria-label="ISBN" value="${esc(arch&&arch.isbn||"")}" autocomplete="off" enterkeyhint="search"><button class="btn" data-e="ol">Buscar</button></div>
    <p class="hint" id="ed-ole" role="status"></p><ul class="lista-m" id="ed-olr"></ul>`,
    `<button class="btn primario block" data-e="guardar">Guardar</button>
     <div class="fila-b">${m.ed?`<button class="btn" data-e="volver">Volver a los datos del archivo</button>`:""}<button class="btn" data-cerrar="1">Cancelar</button></div>`,null,{ancla:btn});
  const pintaPor=()=>{const el=h.querySelector("#ed-img"),t=h.querySelector("#ed-pt");
    const u=p===null?(m.portada?urlPortada({...m,ed:null}):""):p;
    el.innerHTML=u?`<img src="${u}" alt="">`:`<div class="falsa" style="background:${colorDe(m.id)}"><b>${esc(h.querySelector("#ed-titulo").value)}</b><span>${esc(h.querySelector("#ed-autor").value)}</span></div>`;
    t.textContent=p===null?(m.portada?"Portada del archivo":"El archivo no trae portada"):p?"Portada elegida por ti":"Sin portada: se ve el título";
    h.querySelector("[data-e=p-arch]").hidden=p===null;h.querySelector("[data-e=p-no]").hidden=p==="";};
  pintaPor();
  h.querySelector("#ed-pf").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
    try{p=await imagenPequena(f);pintaPor()}catch(_){toast("No se ha podido leer esa imagen")}});
  h.addEventListener("input",e=>{if(e.target.id==="ed-titulo"||e.target.id==="ed-autor")if(p!==null?!p:!m.portada)pintaPor()});
  let res=[];
  const busca=async()=>{
    const est=h.querySelector("#ed-ole"),ul=h.querySelector("#ed-olr"),isbn=h.querySelector("#ed-isbn").value.trim(),titulo=h.querySelector("#ed-titulo").value.trim();
    if(isbn&&!esIsbn(isbn)){est.textContent="Ese ISBN no parece válido: debe tener 10 o 13 cifras.";return}
    if(!isbn&&!titulo){est.textContent="Escribe el ISBN o el título.";return}
    est.textContent="Buscando en Open Library y en Apple Books…";ul.innerHTML="";res=[];
    const autor=h.querySelector("#ed-autor").value.split(";")[0].trim();
    const [a,b]=await Promise.allSettled([buscaOL({isbn,titulo,autor}),buscaAB({titulo,autor,idioma:h.querySelector("#ed-idioma").value})]);
    if(!h.isConnected)return;
    const ol=a.status==="fulfilled"?a.value:[],ab=b.status==="fulfilled"?b.value:[];
    if(a.status!=="fulfilled"&&b.status!=="fulfilled"){est.textContent=navigator.onLine===false?"Sin conexión: no se puede buscar ahora.":"Ni Open Library ni Apple Books han respondido. Prueba otra vez más tarde.";return}
    res=[...ol,...ab];
    const cuantos=res.length===1?"1 resultado. Tócalo para usarlo.":res.length+" resultados. Toca uno para usarlo.";
    est.textContent=(res.length?cuantos+(ab.length?" Los de Apple Books traen solo la portada.":""):"No sale ese libro. Prueba con otro dato (o sin el autor).")
      +(a.status!=="fulfilled"?" Open Library no ha respondido.":b.status!=="fulfilled"?" Apple Books no ha respondido.":"");
    ul.innerHTML=res.map((r,k)=>{const ap=r.fuente==="ab";
      return `<li><button class="fila-m ed-r" data-olk="${k}">${ap?`<img src="${esc(r.mini)}" alt="" loading="lazy">`:r.cover?`<img src="https://covers.openlibrary.org/b/id/${r.cover}-S.jpg" alt="" loading="lazy">`:`<span class="ed-sin" aria-hidden="true"></span>`}<span class="bq-t"><b>${esc(r.titulo)}</b><small>${esc([r.autor,r.anio||"",ap?"":r.editorial].filter(Boolean).join(" · "))}</small><small class="ed-f">${ap?"Apple Books · solo la portada":r.cover?"Open Library · datos y portada":"Open Library · datos, sin portada"}</small></span></button></li>`}).join("");
  };
  const usa=async r=>{
    if(r.fuente==="ab"){h.querySelector("#ed-pt").textContent="Trayendo la portada…";   // de Apple Books, solo la portada: los datos no se tocan
      try{p=await portadaAB(r.mini);pintaPor();toast("Portada puesta. Revísala y toca Guardar.")}catch(_){pintaPor();toast("No se ha podido traer esa portada")}
      return}
    const pon=(k,x)=>{if(x!==""&&x!=null&&x!==0)h.querySelector("#"+ids(k)).value=x};
    pon("titulo",r.titulo);pon("autor",r.autor);pon("anio",r.anio);pon("editorial",r.editorial);pon("serie",r.serie);
    if(r.idioma){const s=h.querySelector("#ed-idioma");if(![...s.options].some(o=>o.value===r.idioma))s.add(new Option(nombreIdioma(r.idioma),r.idioma));s.value=r.idioma}
    if(r.autor&&r.autor!==v.autor)h.querySelector("#ed-autorOrden").value="";   // otro autor: el orden se deduce de nuevo
    toast("Datos puestos. Revísalos y toca Guardar.");
    if(r.cover){h.querySelector("#ed-pt").textContent="Trayendo la portada…";
      try{p=await portadaOL(r.cover);pintaPor()}catch(_){pintaPor();toast("No se ha podido traer la portada; los demás datos sí")}}
    else if(res.some(x=>x.fuente==="ab"))toast("Datos puestos. Open Library no tiene la portada: elige una de Apple Books, más abajo.");
  };
  const guardar=async()=>{
    const x=await DB.get("libros",id);if(!x)return;
    const nv={};CAMPOS_ED.forEach(k=>{const el=h.querySelector("#"+ids(k));let val=el?el.value.replace(/\s+/g," ").trim():"";
      if(k==="anio"){val=parseInt(val,10)||0}else if(k==="serieN"){val=parseFloat(String(val).replace(",","."))||0}else if(k==="idioma")val=val||x.idioma||"";
      nv[k]=val});
    if(!nv.titulo){toast("El título no puede quedar vacío");h.querySelector("#ed-titulo").focus();return}
    const orig=Object.assign({},o,x.ed&&x.ed.o);CAMPOS_ED.forEach(k=>{if(orig[k]===undefined&&!x.ed)orig[k]=x[k]});
    const f={};CAMPOS_ED.forEach(k=>{if(String(nv[k]??"")!==String(orig[k]??""))f[k]=nv[k]});
    if(!Object.keys(f).length&&p===null&&!x.ed){cerrarHoja(true);return}   // nada cambiado
    const ed={t:Date.now(),f,o:orig};if(p!==null)ed.p=p;   // con f vacío y sin p: los datos del archivo (también en los demás dispositivos)
    Object.assign(x,orig,f);x.ed=ed;
    await DB.put("libros",x);aplicaL(x);avisaCambio();cerrarHoja(true);await renderBiblio();toast("Datos del libro guardados");
  };
  h.addEventListener("click",async e=>{
    const r=e.target.closest("[data-olk]");if(r){usa(res[+r.dataset.olk]);return}
    const b=e.target.closest("[data-e]");if(!b)return;const a=b.dataset.e;
    if(a==="p-arch"){p=null;pintaPor()}else if(a==="p-no"){p="";pintaPor()}
    else if(a==="ol")busca();else if(a==="guardar")guardar();
    else if(a==="volver"){const x=await DB.get("libros",id);if(!x)return;Object.assign(x,o);x.ed={t:Date.now(),f:{},o};
      await DB.put("libros",x);aplicaL(x);avisaCambio();cerrarHoja(true);await renderBiblio();toast("Vuelven los datos del archivo")}
  });
  h.querySelector("#ed-isbn").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();busca()}});
}
// el libro abierto también, o lo pisaría al guardar su página
function aplicaL(x){
  if(typeof L!=="undefined"&&L&&L.id===x.id){CAMPOS_ED.forEach(k=>{L[k]=x[k]});L.ed=x.ed;const t=document.getElementById("lt-titulo");if(t)t.textContent=x.titulo}
}
