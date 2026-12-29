/* Biblioteca · editar los datos del libro (2.20; Apple Books para las portadas, 2.33). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Cambiar a mano el título, el autor, la serie, el año, la editorial, el idioma o la portada, o traerlos de Open Library
   (por ISBN, o por título y autor), de la Biblioteca Nacional de España y de Apple Books (3.25). Al tocar un resultado se compara
   campo a campo («Ahora» y «Propuesto», con su fuente) y solo se pone lo que se marca. Lo cambiado va en «ed» dentro de la ficha del libro:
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
/* 3.25: se pide la edición que corresponde («editions»), no solo la obra: con la obra salían el título original, el año de la
   primera edición y la editorial de cualquier otra. Sin edición, la editorial solo si la obra tiene una. */
async function buscaOL(q){
  const ob=["title","subtitle","publisher","publish_date","publish_year","cover_i","language","isbn"];
  const campos="key,title,author_name,first_publish_year,publisher,cover_i,language,series,editions,"+ob.map(c=>"editions."+c).join(",");
  const len=String(q.idioma||"").slice(0,2),is=esIsbn(q.isbn)?isbnLimpio(q.isbn):"";
  const url=(is?`${OL}/search.json?isbn=${is}&fields=${campos}&limit=6`
    :`${OL}/search.json?title=${encodeURIComponent(q.titulo||"")}${q.autor?"&author="+encodeURIComponent(q.autor):""}&fields=${campos}&limit=8`)+(/^[a-z]{2}$/.test(len)?"&lang="+len:"");
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),12000);
  try{const r=await fetch(url,{signal:ctl.signal});if(!r.ok)throw new Error("http "+r.status);const j=await r.json();
    return (j.docs||[]).map(d=>{
      let e=d.editions&&(Array.isArray(d.editions)?d.editions[0]:(d.editions.docs||[])[0])||null;
      const suya=e&&is&&(e.isbn||[]).some(x=>mismoIsbn(x,is));
      if(is&&e&&(e.isbn||[]).length&&!suya)e=null;   // otra edición: sus datos no valen
      const ed=e||{},anioE=(/\b(1[4-9]|20)\d\d\b/.exec([].concat(ed.publish_date||[],ed.publish_year||[]).join(" "))||[])[0];
      const pub=e?ed.publisher||[]:(d.publisher||[]).length===1&&!d.editions?d.publisher:[];
      return {fuente:"ol",exacto:!!is,titulo:String(ed.title||d.title||"").slice(0,300),autor:(d.author_name||[]).slice(0,3).join("; "),
        anio:e?+anioE||0:d.editions?0:+d.first_publish_year||0,editorial:String([].concat(pub)[0]||""),idioma:OL_LENG[[].concat(ed.language||(d.editions?[]:d.language)||[])[0]]||"",
        serie:Array.isArray(d.series)?d.series[0]||"":(d.series||""),cover:ed.cover_i||d.cover_i||0}}).filter(x=>x.titulo)}
  finally{clearTimeout(t)}
}
// ISBN de 10 y de 13 cifras del mismo libro: coinciden sus nueve cifras centrales
const mismoIsbn=(a,b)=>{a=isbnLimpio(a);b=isbnLimpio(b);if(a.length===b.length)return !!a&&a===b;
  const [l,c]=a.length>b.length?[a,b]:[b,a];return l.length===13&&c.length===10&&l.startsWith("978")&&l.slice(3,12)===c.slice(0,9)};

/* ---------- autores: «Baker, Joanne» → «Joanne Baker» (3.25) ----------
   «Ana López, Juan Pérez» son dos personas: con dos palabras o más a cada lado no se toca, salvo que se sepa que va invertido
   (forzar: fichas de la Biblioteca Nacional; orden: el «Autor para ordenar» es igual). */
function autorNatural(a,orden="",forzar=false){
  const s=String(a||"").trim(),inv=forzar||(!!orden&&s===String(orden).trim()&&/,/.test(s));
  return s.split(/\s*;\s*/).map(x=>{const m=/^([^,]+),\s*([^,]+)$/.exec(x);if(!m||/^(jr|sr|ii|iii|iv|ph\.?d|m\.?d)\.?$/i.test(m[2]))return x;
    const n=t=>t.trim().split(/\s+/).length;return inv||n(m[1])<2||n(m[2])<2?m[2].trim()+" "+m[1].trim():x}).join("; ");
}
// lo que se busca: sin guiones bajos, paréntesis, extensión ni restos del nombre del archivo
const paraBuscar=t=>String(t||"").replace(/\.(epub|pdf|mobi|azw3?)$/i,"").replace(/_/g," ").replace(/\([^)]*\)|\[[^\]]*\]/g," ").replace(/["“”«»]/g," ").replace(/\s+/g," ").trim();

/* ---------- Biblioteca Nacional de España (3.25) ----------
   Su catálogo contesta en MARCXML (protocolo SRU). El navegador no suele dejar pedirlo desde otra web, así que va por el servidor
   de sincronización («/bne»); sin él, se intenta directamente. */
const BNE="https://catalogo.bne.es/view/sru/34BNE_INST";
const BNE_LENG={...OL_LENG,ara:"ar",rus:"ru",jpn:"ja",chi:"zh",dut:"nl",swe:"sv",pol:"pl"};
function leeMARC(texto,isbns=[]){
  const d=new DOMParser().parseFromString(texto,"application/xml");if(d.getElementsByTagName("parsererror").length)throw new Error("BNE");
  const NS="http://www.loc.gov/MARC21/slim",out=[];
  const lim=s=>String(s||"").replace(/[\u0080-\u009f\u00ac]/g,"").replace(/\s+/g," ").trim();
  const fin=s=>lim(s).replace(/\s*[\/:;,=]\s*$/,"").trim();
  for(const r of d.getElementsByTagNameNS(NS,"record")){
    const tipo=((r.getElementsByTagNameNS(NS,"leader")[0]||{}).textContent||"")[6]||"a";if(!/[amt]/.test(tipo))continue;   // ni música, ni mapas, ni vídeos
    const campos=t=>[...r.getElementsByTagNameNS(NS,"datafield")].filter(x=>x.getAttribute("tag")===t);
    const ss=(c,k)=>c?[...c.children].filter(x=>x.getAttribute("code")===k).map(x=>x.textContent):[],s1=(c,k)=>ss(c,k)[0]||"";
    const c8=([...r.getElementsByTagNameNS(NS,"controlfield")].find(x=>x.getAttribute("tag")==="008")||{}).textContent||"";
    const t=campos("245")[0],titulo=[fin(s1(t,"a")),fin(s1(t,"n")),fin(s1(t,"p"))].filter(Boolean).join(". ").replace(/\.\.\s/g,". ");if(!titulo)continue;
    const pers=[...campos("100"),...campos("700").filter(x=>{const e=ss(x,"e").concat(ss(x,"4")).join(" ");return /\b(aut|autor|autora|coautor|coautora)\b/i.test(e)})].map(x=>fin(s1(x,"a")).replace(/,$/,"")).filter(Boolean);
    let autor=autorNatural([...new Set(pers)].slice(0,3).join("; "),"",true),orden=pers[0]&&/,/.test(pers[0])?pers[0]:"";
    if(!autor){const c=fin(s1(t,"c")).split(/\s*;\s*/)[0].replace(/^(de|por|by|texto de|texto)\s+/i,"").replace(/\s*[\[(].*$/,"");if(c&&c.length<80&&!/\d|edici[oó]n|traduc|coord|dirig/i.test(c))autor=c}
    const pu=campos("264").find(x=>x.getAttribute("ind2")==="1")||campos("260")[0]||campos("264")[0];
    const anio=+((/(1[4-9]|20)\d\d/.exec(s1(pu,"c"))||/^(1[4-9]|20)\d\d/.exec(c8.slice(7,11))||[])[0]||0);
    const se=campos("490")[0]||campos("830")[0],nums=campos("020").flatMap(x=>ss(x,"a")).map(x=>isbnLimpio(x.split("(")[0]));
    out.push({fuente:"bne",exacto:isbns.some(i=>nums.some(n=>n&&mismoIsbn(n,i))),titulo:titulo.slice(0,300),autor:autor.slice(0,300),autorOrden:orden,anio,editorial:fin(s1(pu,"b")).replace(/^\[|\]$/g,""),
      idioma:BNE_LENG[c8.slice(35,38)]||"",coleccion:se?fin(s1(se,"a")):""});
  }
  return out;
}
async function buscaBNE(q){
  const isbns=(q.isbns||[]).filter(esIsbn).map(isbnLimpio),titulo=paraBuscar(q.titulo).slice(0,120),autor=String(q.autor||"").slice(0,80);
  if(!isbns.length&&!titulo)return [];
  if(typeof nubeConectada==="function"&&nubeConectada()){
    const r=await nubePide("/bne?"+(isbns.length?"isbn="+isbns.join(","):"titulo="+encodeURIComponent(titulo)+(autor?"&autor="+encodeURIComponent(autor):"")),{espera:25000});
    if(!r.ok)throw new Error("BNE "+r.status);
    return (await r.text()).split("\u0000").filter(x=>x.trim()).flatMap(x=>leeMARC(x,isbns));
  }
  const c=s=>'"'+s.replace(/["\\]/g," ")+'"',pide=async cql=>{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),12000);
    try{const r=await fetch(`${BNE}?version=1.2&operation=searchRetrieve&recordSchema=marcxml&maximumRecords=20&query=${encodeURIComponent(cql)}`,{signal:ctl.signal});if(!r.ok)throw new Error("BNE");return leeMARC(await r.text(),isbns)}finally{clearTimeout(t)}};
  try{
    if(isbns.length)return (await Promise.all(isbns.map(i=>pide("alma.isbn="+i)))).flat();
    const a=autor?await pide(`alma.title all ${c(titulo)} and alma.creator all ${c(autor)}`):[];
    return a.length>2?a:[...a,...await pide(`alma.title all ${c(titulo)}`)];
  }catch(e){throw Object.assign(new Error("BNE"),{sinNube:true})}
}
async function portadaOL(id){
  const r=await fetch(`https://covers.openlibrary.org/b/id/${id}-L.jpg`);if(!r.ok)throw new Error("portada");
  const b=await r.blob();if(b.size<1200)throw new Error("sin portada");return imagenPequena(b);
}

/* ---------- Apple Books (2.33): la portada y, desde la 3.25, también título, autor, año e idioma ----------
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
  const campo2=(...a)=>`<div>${campo(...a)}</div>`;
  const campo=(k,lab,extra="",tipo="text")=>`<label class="lab" for="${ids(k)}">${lab}</label><input type="${tipo}" id="${ids(k)}" value="${esc(v[k]===0?"":v[k])}" autocomplete="off"${extra}>`;
  const idis=[...new Set([...IDIOMAS_ED,String(v.idioma||"").slice(0,2)].filter(Boolean))];
  const h=abrirHoja("Datos del libro",`
    <div class="ed-por"><div class="ed-img" id="ed-img" aria-hidden="true"></div>
      <div class="ed-pb"><span class="hint" id="ed-pt" role="status"></span>
        <label class="btn">Elegir imagen<input type="file" id="ed-pf" accept="image/*" class="f-oc"></label>
        <button class="btn" data-e="p-arch">Portada del archivo</button>
        <button class="btn" data-e="p-no">Sin portada</button></div></div>
    ${campo("titulo","Título")}
    ${campo("autor","Autor",` aria-describedby="ed-ah"`)}<p class="hint" id="ed-ah">Si son varios, sepáralos con «;».</p><button type="button" class="btn ed-vol" data-e="volteo" hidden></button>
    ${campo("autorOrden","Autor para ordenar",` placeholder="Apellidos, Nombre" aria-describedby="ed-oh"`)}<p class="hint" id="ed-oh">Opcional. Por ejemplo, «García Márquez, Gabriel».</p>
    <div class="ed-2">${campo2("serie","Serie")}${campo2("serieN","Nº en la serie",` inputmode="decimal"`)}</div>
    <div class="ed-2">${campo2("anio","Año",` inputmode="numeric" maxlength="4"`)}${campo2("editorial","Editorial")}</div>
    <label class="lab" for="ed-idioma">Idioma</label><select id="ed-idioma">${idis.map(l=>`<option value="${l}"${l===String(v.idioma).slice(0,2)?" selected":""}>${esc(nombreIdioma(l))}</option>`).join("")}</select>
    <h3 class="ed-h">Buscar los datos y la portada</h3>
    <p class="hint">Con el ISBN (está en la página de créditos) sale tu edición exacta; sin él, se busca por el título y el autor de arriba. Se pregunta a la Biblioteca Nacional de España (a través de tu servidor), a Open Library y a Apple Books, y solo se envía eso.</p>
    <div class="busca-f"><input type="text" id="ed-isbn" inputmode="numeric" placeholder="ISBN (opcional)" aria-label="ISBN" value="${esc(arch&&arch.isbn||"")}" autocomplete="off" enterkeyhint="search"><button class="btn" data-e="ol">Buscar</button></div>
    <p class="hint" id="ed-ole" role="status"></p><ul class="lista-m" id="ed-olr"></ul><div id="ed-cmp"></div>`,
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
  // 3.25: «Baker, Joanne» → botón para ponerlo como se lee
  const el=k=>h.querySelector("#"+ids(k)),bv=h.querySelector("[data-e=volteo]");
  const pintaVolteo=()=>{const a=el("autor").value.trim(),n=autorNatural(a,el("autorOrden").value);bv.hidden=!a||n===a;if(!bv.hidden)bv.textContent=`Poner «${corto(n,60)}»`};
  pintaVolteo();h.addEventListener("input",e=>{if(e.target===el("autor")||e.target===el("autorOrden"))pintaVolteo()});
  const ponAutor=(a,orden)=>{const viejo=el("autor").value.trim(),o0=el("autorOrden").value.trim();el("autor").value=a;
    if(!(o0&&claveAutor(o0)===claveAutor(a.split(";")[0])))el("autorOrden").value=orden||(claveAutor(viejo)===claveAutor(a)&&/,/.test(viejo)&&!/;/.test(viejo)?viejo:"");
    pintaVolteo()};
  // el ISBN de la página de créditos, si la ficha del EPUB no lo trae
  let deTexto=[];
  const buscaIsbn=(async()=>{if((arch&&arch.isbn)||!arch)return;
    try{const f=await DB.get("archivos",id);if(!f)return;const l=await EPUB.isbnTexto(await f.arrayBuffer()),c=h.querySelector("#ed-isbn");
      if(!l.length||!h.isConnected||c.value.trim())return;deTexto=l;c.value=l[0];h.querySelector("#ed-ole").textContent="ISBN encontrado en la página de créditos del libro. Toca Buscar."}catch(e){}})();
  let res=[];
  const FU={ol:"Open Library",ab:"Apple Books",bne:"Biblioteca Nacional"};
  const busca=async()=>{
    const est=h.querySelector("#ed-ole"),ul=h.querySelector("#ed-olr"),cm=h.querySelector("#ed-cmp");await buscaIsbn;
    const isbn=h.querySelector("#ed-isbn").value.trim(),titulo=el("titulo").value.trim(),idioma=h.querySelector("#ed-idioma").value;
    if(isbn&&!esIsbn(isbn)){est.textContent="Ese ISBN no parece válido: debe tener 10 o 13 cifras.";return}
    if(!isbn&&!titulo){est.textContent="Escribe el ISBN o el título.";return}
    est.textContent="Buscando en la Biblioteca Nacional, Open Library y Apple Books…";ul.innerHTML="";cm.innerHTML="";res=[];
    const autor=(autorNatural(el("autor").value,el("autorOrden").value).split(";")[0]||"").trim(),tb=paraBuscar(titulo)||titulo;
    const isbns=isbn?[...new Set([isbnLimpio(isbn),...(deTexto.includes(isbnLimpio(isbn))?deTexto:[])])]:[];
    const olPor=async()=>{if(!isbns.length)return buscaOL({titulo:tb,autor,idioma});const l=await Promise.all(isbns.map(x=>buscaOL({isbn:x,idioma})));return l.flat()};
    let [a,b,c]=await Promise.allSettled([olPor(),buscaAB({titulo:tb,autor,idioma}),buscaBNE({isbns,titulo:tb,autor})]);
    const val=x=>x.status==="fulfilled"?x.value:[];
    // el ISBN no sale en ninguna: también por título y autor
    let porTitulo=false;
    if(isbns.length&&titulo&&!val(a).length&&!val(c).length&&(a.status==="fulfilled"||c.status==="fulfilled")){porTitulo=true;
      [a,c]=await Promise.allSettled([a.status==="fulfilled"?buscaOL({titulo:tb,autor,idioma}):Promise.reject(a.reason),c.status==="fulfilled"?buscaBNE({titulo:tb,autor}):Promise.reject(c.reason)])}
    if(!h.isConnected)return;
    const mal=[a.status!=="fulfilled"?"Open Library":"",b.status!=="fulfilled"?"Apple Books":"",c.status!=="fulfilled"&&!(c.reason&&c.reason.sinNube)?"la Biblioteca Nacional":""].filter(Boolean);
    if(a.status!=="fulfilled"&&b.status!=="fulfilled"&&c.status!=="fulfilled"){est.textContent=navigator.onLine===false?"Sin conexión: no se puede buscar ahora.":"Ninguna de las fuentes ha respondido. Prueba otra vez más tarde.";return}
    // primero la misma edición (por ISBN); luego, los que se parecen en título e idioma. Las traducciones y otros libros, fuera si hay algo mejor
    const nota=r=>(r.exacto?8:0)+(parecido(r.titulo,titulo)?4:0)+(!r.idioma||r.idioma===idioma.slice(0,2)?2:0)+(r.fuente==="bne"?1:0);
    res=[...val(c),...val(a),...val(b)];
    const bien=res.filter(r=>r.exacto||parecido(r.titulo,titulo));if(bien.length)res=res.filter(r=>bien.includes(r)||r.fuente==="ab");
    const vistos=new Set();res=res.map((r,k)=>[nota(r),k,r]).sort((x,y)=>y[0]-x[0]||x[1]-y[1]).map(x=>x[2])
      .filter(r=>{const k=[r.fuente,limpTitulo(r.titulo),claveAutor(r.autor||""),r.anio,plano(r.editorial||"")].join("|");if(vistos.has(k))return false;vistos.add(k);return true}).slice(0,12);
    est.textContent=(res.length?(porTitulo?"Ese ISBN no sale; estos son por título y autor. ":"")+(res.length===1?"1 resultado. Tócalo para compararlo con lo que tienes.":res.length+" resultados. Toca uno para compararlo con lo que tienes."):"No sale ese libro. Prueba con otro dato (o sin el autor).")
      +(mal.length?" Sin respuesta de "+mal.join(" ni de ")+".":"")+(c.status!=="fulfilled"&&c.reason&&c.reason.sinNube?" La Biblioteca Nacional necesita tener conectada la sincronización.":"");
    ul.innerHTML=res.map((r,k)=>`<li><button class="fila-m ed-r" data-olk="${k}" aria-pressed="false">${r.mini?`<img src="${esc(r.mini)}" alt="" loading="lazy">`:r.cover?`<img src="https://covers.openlibrary.org/b/id/${+r.cover}-S.jpg" alt="" loading="lazy">`:`<span class="ed-sin" aria-hidden="true"></span>`}<span class="bq-t"><b>${esc(r.titulo)}</b><small>${esc([r.autor,r.anio||"",r.editorial].filter(Boolean).join(" · "))}</small><small class="ed-f">${FU[r.fuente]}${r.exacto?" · mismo ISBN":""}${r.cover||r.mini?" · con portada":""}</small></span></button></li>`).join("");
  };
  /* comparar antes de poner: cada campo distinto, con lo de ahora, lo propuesto y de dónde sale. Marcar lo pone arriba; desmarcar lo devuelve.
     Lo que le falta al elegido se completa con otro resultado del mismo libro (año y editorial, solo si es la misma edición). */
  const propuesta=r=>{
    const mismo=q=>q!==r&&parecido(q.titulo,r.titulo)&&(!q.autor||!r.autor||claveAutor(q.autor).split(" ").some(w=>w.length>2&&claveAutor(r.autor).split(" ").includes(w)));
    const otros=res.filter(mismo),o={};
    for(const k of ["titulo","autor","serie","anio","editorial","idioma"]){const de=r[k]?r:otros.find(q=>q[k]&&(k==="anio"||k==="editorial"?q.exacto&&r.exacto:k!=="idioma"||q.idioma===r.idioma||!r.idioma));if(de)o[k]={v:de[k],de}}
    const cp=[r,...otros].find(q=>q.cover||q.mini);if(cp)o.portada={v:cp,de:cp};
    return o};
  const NOM={titulo:"Título",autor:"Autor",serie:"Serie",anio:"Año",editorial:"Editorial",idioma:"Idioma",portada:"Portada"};
  let cmp=null;
  const compara=k=>{
    if(cmp)cmp.antes=new Map();const r=res[k],pr=propuesta(r),cm=h.querySelector("#ed-cmp"),ahora=x=>x==="idioma"?h.querySelector("#ed-idioma").value:el(x).value.trim();
    h.querySelectorAll("[data-olk]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.olk===k)));
    const dif=[],igual=[];for(const x of Object.keys(NOM)){if(!pr[x])continue;(x!=="portada"&&String(pr[x].v)===ahora(x)?igual:dif).push(x)}
    cmp={pr,antes:new Map()};const ve=(x,v)=>x==="idioma"?nombreIdioma(v):v;
    cm.innerHTML=`<h3 class="ed-h" tabindex="-1">Ahora y propuesto</h3>${dif.length?`<p class="hint">Marca lo que quieras cambiar. No se guarda nada hasta que toques Guardar.</p><ul class="ed-cl">${dif.map(x=>{const p=pr[x],img=x==="portada"?(p.v.mini||`https://covers.openlibrary.org/b/id/${+p.v.cover}-M.jpg`):"";
      return `<li><label class="ed-c"><input type="checkbox" data-cmp="${x}"><span><b>${NOM[x]}</b>${x==="portada"?`<span class="ed-n"><img src="${esc(img)}" alt="Portada propuesta" loading="lazy"></span>`:`<span class="ed-a"><i>Ahora:</i> ${esc(ve(x,ahora(x)))||"(vacío)"}</span><span class="ed-n"><i>Propuesto:</i> ${esc(ve(x,p.v))}</span>`}<small class="ed-f">${FU[p.de.fuente]}</small></span></label></li>`}).join("")}</ul>${dif.length>1?`<button class="btn block" data-e="todo">Marcar todo</button>`:""}`:""}
      ${igual.length?`<p class="hint">Ya coincide: ${igual.map(x=>NOM[x].toLowerCase()).join(", ")}.</p>`:""}`;
    const t=cm.querySelector("h3");t.focus({preventScroll:true});t.scrollIntoView({block:"start"});
  };
  let pendP=0;
  const pasa=async(x,si)=>{const este=cmp,q=este&&este.pr[x];if(!q)return;
    if(x==="portada"){const n=++pendP;
      if(!si){if(este.antes.has(x)){p=este.antes.get(x);este.antes.delete(x)}pintaPor();return}
      este.antes.set(x,p);h.querySelector("#ed-pt").textContent="Trayendo la portada…";
      try{const im=q.v.mini?await portadaAB(q.v.mini):await portadaOL(q.v.cover);if(n!==pendP)return;p=im;pintaPor()}
      catch(_){if(n!==pendP)return;este.antes.delete(x);pintaPor();const c=h.querySelector("[data-cmp=portada]");if(c)c.checked=false;toast("No se ha podido traer esa portada")}
      return}
    if(!si){if(!este.antes.has(x))return;const v=este.antes.get(x);este.antes.delete(x);if(x==="autor"){el("autor").value=v[0];el("autorOrden").value=v[1];pintaVolteo()}else el(x).value=v}
    else if(x==="autor"){este.antes.set(x,[el("autor").value,el("autorOrden").value]);ponAutor(q.v,q.de.autorOrden)}
    else{este.antes.set(x,el(x).value);if(x==="idioma"&&![...el(x).options].some(o=>o.value===q.v))el(x).add(new Option(nombreIdioma(q.v),q.v));el(x).value=q.v}
    if(x==="titulo"||x==="autor")pintaPor()};
  h.addEventListener("change",e=>{const x=e.target.dataset&&e.target.dataset.cmp;if(x)pasa(x,e.target.checked)});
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
    const r=e.target.closest("[data-olk]");if(r){compara(+r.dataset.olk);return}
    const b=e.target.closest("[data-e]");if(!b)return;const a=b.dataset.e;
    if(a==="p-arch"){p=null;pintaPor()}else if(a==="p-no"){p="";pintaPor()}
    else if(a==="ol")busca();else if(a==="guardar")guardar();
    else if(a==="volteo"){ponAutor(autorNatural(el("autor").value,el("autorOrden").value));el("autor").focus();pintaPor()}
    else if(a==="todo")h.querySelectorAll("[data-cmp]").forEach(c=>{if(!c.checked){c.checked=true;pasa(c.dataset.cmp,true)}})
    else if(a==="volver"){const x=await DB.get("libros",id);if(!x)return;Object.assign(x,o);x.ed={t:Date.now(),f:{},o};
      await DB.put("libros",x);aplicaL(x);avisaCambio();cerrarHoja(true);await renderBiblio();toast("Vuelven los datos del archivo")}
  });
  h.querySelector("#ed-isbn").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();busca()}});
}
// el libro abierto también, o lo pisaría al guardar su página
function aplicaL(x){
  if(typeof L!=="undefined"&&L&&L.id===x.id){CAMPOS_ED.forEach(k=>{L[k]=x[k]});L.ed=x.ed;const t=document.getElementById("lt-titulo");if(t)t.textContent=x.titulo}
}
