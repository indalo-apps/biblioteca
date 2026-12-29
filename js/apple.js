/* Biblioteca · importar de Libros de Apple (2.34). © 2026 Carlos Moreno Otto. Todos los derechos reservados.

   Lee «libros-de-apple.json» (formato «libros-de-apple-1»), sacado de la base de datos de Libros del Mac, y por cada libro:
   · busca su EPUB (en la carpeta conectada, en una carpeta elegida o entre los archivos elegidos), lo añade si no está y
     comprueba que es el mismo libro (si casi ningún subrayado aparece en él, no lo añade y lo dice);
   · coloca cada subrayado en su sitio. Libros apunta la posición con un EPUB CFI: el capítulo y el camino hasta el texto en
     el XHTML original. Aquí se recorre ese XHTML, se cuentan los caracteres igual que al limpiar el capítulo (el texto del
     <body> sin script, style, svg…) y sale la posición en el texto limpio. Si el texto de esa posición no es el subrayado
     (otra edición, otro archivo), se busca el texto en el capítulo y luego en todo el libro. Lo que no aparece va a las
     notas del libro, para que no se pierda;
   · pone el color equivalente (amarillo, verde, azul, rosa; el morado como rosa; el subrayado en línea como línea);
   · añade los marcadores y la página por la que ibas (si en Biblioteca aún no lo habías empezado);
   · pone como fecha de adición la del primer subrayado (si es anterior), la última vez que lo abriste, si lo terminaste,
     la colección del año («Leídos en 2022») y (2.34.1) las colecciones que tenía en Libros y «Para leer».
   Se puede parar y seguir: los subrayados llevan id «ap-<uuid de Libros>», así que volver a importar no duplica nada, y un
   subrayado que borraste después de importarlo no vuelve. Mientras importa, la sincronización y «_subrayados» esperan.
   Se carga después de app.js y carpeta.js; solo define funciones y usa lo de ellos al llamarlas. */
"use strict";
const APIMP={ocupado:false,pend:false,parar:false};
const APPLE_COLOR={amarillo:"amarillo",verde:"verde",azul:"azul",rosa:"rosa",morado:"rosa",linea:"linea"};
const APPLE_BORRAR=new Set(["script","style","link","meta","iframe","object","embed","form","input","button","select","textarea","audio","video","canvas","title","head","noscript","base","template","map","area","source","track","param","svg"]);

/* ---------- EPUB CFI ---------- */
// «epubcfi(/6/16[id62]!/4[cap]/2/170/1,:590,:898)» → {spine:{n,id}, ini:{pasos,off}, fin:{pasos,off}}
function appleCfi(cfi){
  let s=String(cfi||"").trim();const m=s.match(/^epubcfi\((.*)\)$/);if(m)s=m[1];
  const i=s.indexOf("!");if(i<0)return null;
  const sp=appleCfiPasos(s.slice(0,i)),resto=s.slice(i+1);
  const ult=sp.pasos[sp.pasos.length-1];if(!ult)return null;
  // partes de un rango: «padre,inicio,fin» (las comas dentro de [] no cuentan)
  const trozos=[];let d=0,a="";for(const c of resto){if(c==="[")d++;else if(c==="]")d--;if(c===","&&d===0){trozos.push(a);a=""}else a+=c}trozos.push(a);
  const padre=appleCfiPasos(trozos[0]);
  const une=t=>{const x=appleCfiPasos(t);return {pasos:padre.pasos.concat(x.pasos),off:x.off!=null?x.off:(x.pasos.length?null:padre.off)}};
  const ini=trozos.length===3?une(trozos[1]):{pasos:padre.pasos,off:padre.off};
  const fin=trozos.length===3?une(trozos[2]):null;
  return {spine:{n:ult.n,id:ult.id},ini,fin};
}
function appleCfiPasos(t){
  const pasos=[];let off=null;const re=/\/(\d+)(?:\[([^\]]*)\])?|:(\d+)(?:\[[^\]]*\])?|~[\d.]+|@[\d.:]+/g;let m;
  while((m=re.exec(t||""))){if(m[1]!=null)pasos.push({n:+m[1],id:(m[2]||"").split(";")[0]});else if(m[3]!=null)off=+m[3]}
  return {pasos,off};
}
// capítulo (índice en libro.spine) del paso del spine: por el id del itemref si lo trae; si no, por la posición
function appleCapDe(libro,sp,itemrefs){
  if(sp.id){const k=libro.spine.findIndex(x=>x.id===sp.id);if(k>=0)return k}
  const n=sp.n/2-1,ir=itemrefs&&itemrefs[n];
  if(ir){const k=libro.spine.findIndex(x=>x.id===ir);if(k>=0)return k}
  return n>=0&&n<libro.spine.length?n:-1;
}
// itemrefs del OPF en orden (para los CFI sin id): se leen una vez por libro
async function appleItemrefs(libro){
  try{const cont=new DOMParser().parseFromString(await libro.Z.texto("META-INF/container.xml"),"application/xml");
    const rf=[...cont.getElementsByTagName("*")].find(e=>e.localName==="rootfile");const opf=new DOMParser().parseFromString(await libro.Z.texto(rf.getAttribute("full-path")),"application/xml");
    return [...opf.getElementsByTagName("*")].filter(e=>e.localName==="itemref").map(e=>e.getAttribute("idref"))}catch(e){return []}
}

/* ---------- el capítulo: XHTML original y texto limpio ---------- */
// Igual que EPUB.capitulo: XHTML; si no se puede leer como XHTML, como HTML
function appleDoc(t){
  let d=new DOMParser().parseFromString(t||"","application/xhtml+xml");
  if(d.getElementsByTagName("parsererror").length)d=new DOMParser().parseFromString(t||"","text/html");
  return d;
}
async function appleCapitulo(libro,i,cache){
  if(cache.has(i))return cache.get(i);
  const doc=appleDoc(await libro.Z.texto(libro.spine[i].href));
  const body=doc.getElementsByTagName("body")[0]||doc.documentElement;
  // nodos de texto del body en orden, con su inicio en el texto limpio (los de dentro de script, style, svg… no cuentan)
  const nodos=[],ini=new Map();let off=0;
  const w=doc.createTreeWalker(body,NodeFilter.SHOW_TEXT);let n;
  while((n=w.nextNode())){let p=n.parentNode,fuera=false;while(p&&p!==body){if(APPLE_BORRAR.has((p.localName||"").toLowerCase())){fuera=true;break}p=p.parentNode}
    nodos.push(n);ini.set(n,fuera?-1:off);if(!fuera)off+=n.data.length}
  const {raiz}=await EPUB.capitulo(libro,i,false);const texto=EPUB.textoNodos(raiz).texto();
  const c={doc,body,nodos,ini,texto,norm:null};cache.set(i,c);return c;
}
// posición en el texto limpio de un camino del CFI (null si el camino no lleva a nada)
function applePos(c,pasos,off){
  let cur=c.doc.documentElement,trozo=null,antes=null;
  for(let k=0;k<pasos.length;k++){
    const n=pasos[k].n,els=[...cur.children];
    if(n%2===0){const e=els[n/2-1];if(!e)return null;cur=e;continue}
    // impar: el texto entre el elemento (n-1)/2 y el siguiente
    antes=els[(n-1)/2-1]||null;const despues=els[(n-1)/2]||null;trozo=[];
    let x=antes?antes.nextSibling:cur.firstChild;while(x&&x!==despues){if(x.nodeType===3||x.nodeType===4)trozo.push(x);x=x.nextSibling}
    break;
  }
  const textosDe=el=>{const r=[];const w=c.doc.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t;while((t=w.nextNode()))r.push(t);return r};
  const lista=trozo||textosDe(cur);let o=off||0,finUlt=null;
  for(const t of lista){const st=c.ini.get(t);if(st==null||st<0)continue;
    if(o<=t.data.length)return st+o;o-=t.data.length;finUlt=st+t.data.length}
  if(finUlt!=null)return finUlt;          // el desplazamiento se pasa: al final de ese texto
  // sin texto que cuente en ese sitio: donde empiece el primer texto que venga después
  // (en un hueco vacío: después del elemento de antes, o al principio del padre si no hay)
  const ref=trozo?(trozo[trozo.length-1]||antes):cur,dentro=!trozo||(!trozo.length&&!antes);
  for(const t of c.nodos){const st=c.ini.get(t);if(st<0)continue;
    if(dentro?(ref||cur).contains(t):(ref.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING)&&!(ref.nodeType===1&&ref.contains(t)))return st}
  return c.texto.length;
}

/* ---------- comparar y buscar texto (sin espacios repetidos, guiones blandos ni comillas distintas) ---------- */
const appleCar=ch=>/[\s  -​ 　]/.test(ch)?" ":ch==="­"?"":/[«»“”„"]/.test(ch)?'"':/[‘’‚']/.test(ch)?"'":ch.toLowerCase();
function appleNorm(s){
  let out="",map=[],esp=true;
  for(let i=0;i<s.length;i++){const ch=appleCar(s[i]);if(!ch)continue;if(ch===" "){if(esp)continue;esp=true}else esp=false;out+=ch;map.push(i)}
  if(out.endsWith(" ")){out=out.slice(0,-1);map.pop()}
  return {s:out,map};
}
const appleN=s=>appleNorm(s||"").s;
function appleNormCap(c){if(!c.norm)c.norm=appleNorm(c.texto);return c.norm}
// busca el texto del subrayado en el capítulo; con «cerca», el hallazgo más cercano a esa posición
function appleBusca(c,texto,cerca){
  const N=appleNormCap(c),q=appleN(texto);if(q.length<3)return null;
  const hall=[];let i=N.s.indexOf(q);while(i>=0&&hall.length<50){hall.push(i);i=N.s.indexOf(q,i+1)}
  if(!hall.length){
    // sin espacios (saltos de línea de Libros donde el libro tiene <br>)
    if(!N.sin){let t="",mp=[];for(let k=0;k<N.s.length;k++)if(N.s[k]!==" "){t+=N.s[k];mp.push(N.map[k])}N.sin={s:t,map:mp}}
    const q2=q.replace(/ /g,"");if(q2.length>=8){const S=N.sin;let j=S.s.indexOf(q2),best=-1,d=Infinity;
      while(j>=0){const dd=cerca==null?0:Math.abs(S.map[j]-cerca);if(dd<d){d=dd;best=j}if(cerca==null)break;j=S.s.indexOf(q2,j+1)}
      if(best>=0)return {ini:S.map[best],fin:S.map[best+q2.length-1]+1}}
    // textos largos: por el principio y el final (otra edición puede cambiar alguna palabra en medio)
    if(q.length<60)return null;
    const a=q.slice(0,30),z=q.slice(-30);let ia=N.s.indexOf(a);
    while(ia>=0){const iz=N.s.indexOf(z,ia+a.length);if(iz>=0&&iz-ia<q.length*1.3+40){hall.push([ia,iz+z.length]);break}ia=N.s.indexOf(a,ia+1)}
    if(!hall.length)return null;
    const [x,y]=hall[0];return {ini:N.map[x],fin:N.map[y-1]+1};
  }
  let mejor=hall[0];
  if(cerca!=null){let d=Infinity;for(const h of hall){const dd=Math.abs(N.map[h]-cerca);if(dd<d){d=dd;mejor=h}}}
  return {ini:N.map[mejor],fin:N.map[mejor+q.length-1]+1};
}
// el texto de [ini,fin) coincide con el del subrayado
function appleCoincide(c,ini,fin,texto){
  if(ini==null||fin==null||fin<=ini)return false;
  // sin espacios: Libros pone un salto de línea donde el libro tiene <br>, y en el texto limpio no hay nada
  const a=appleN(c.texto.slice(ini,fin)).replace(/ /g,""),b=appleN(texto).replace(/ /g,"");if(!a||!b)return false;
  if(a===b)return true;
  const corto=Math.min(a.length,b.length);
  return corto>=8&&(a.includes(b)||b.includes(a))&&corto/Math.max(a.length,b.length)>.9;
}
// quita espacios del principio y el final
function appleRecorta(t,ini,fin){while(ini<fin&&/\s/.test(t[ini]))ini++;while(fin>ini&&/\s/.test(t[fin-1]))fin--;return [ini,fin]}

/* ---------- colocar los subrayados de un libro ---------- */
// → {cap,ini,fin,como:"cfi"|"texto"} o null
async function appleColoca(libro,itemrefs,cache,s,orden){
  const c0=appleCfi(s.cfi);let cap=-1,ini=null,fin=null;
  if(c0){cap=appleCapDe(libro,c0.spine,itemrefs);
    if(cap>=0){const c=await appleCapitulo(libro,cap,cache);
      ini=applePos(c,c0.ini.pasos,c0.ini.off);fin=c0.fin?applePos(c,c0.fin.pasos,c0.fin.off):(ini!=null?ini+(s.texto||"").length:null);
      if(appleCoincide(c,ini,fin,s.texto)){const [a,b]=appleRecorta(c.texto,ini,fin);return {cap,ini:a,fin:b,como:"cfi"}}
      const h=appleBusca(c,s.texto,ini);if(h){const [a,b]=appleRecorta(c.texto,h.ini,h.fin);return {cap,ini:a,fin:b,como:"texto"}}}}
  // en el resto del libro, empezando por los capítulos de alrededor
  const n=libro.spine.length,caps=orden||[...Array(n).keys()];
  const lista=cap>=0?[...caps].sort((a,b)=>Math.abs(a-cap)-Math.abs(b-cap)):caps;
  for(const k of lista){if(k===cap)continue;const c=await appleCapitulo(libro,k,cache);const h=appleBusca(c,s.texto,null);
    if(h){const [a,b]=appleRecorta(c.texto,h.ini,h.fin);return {cap:k,ini:a,fin:b,como:"texto"}}}
  return null;
}
async function applePosCfi(libro,itemrefs,cache,cfi){
  const c0=appleCfi(cfi);if(!c0)return null;const cap=appleCapDe(libro,c0.spine,itemrefs);if(cap<0)return null;
  const c=await appleCapitulo(libro,cap,cache);const off=applePos(c,c0.ini.pasos,c0.ini.off);
  return off==null?null:{cap,off:Math.max(0,Math.min(off,c.texto.length))};
}
const appleT=s=>{const t=Date.parse(s||"");return isFinite(t)?t:0};
const appleIdMarcador=cfi=>"ap-k"+(typeof npHash==="function"?npHash(cfi):String(cfi).length).toString(36);

/* Importa un libro. b: el libro del JSON; file: su EPUB. Devuelve un informe:
   {estado:"bien"|"otro"|"error", id, titulo, nuevos, cfi, texto, sueltos, yaEstaban, error} */
async function appleImportaLibro(b,file){
  const inf={estado:"bien",titulo:b.titulo,nuevos:0,cfi:0,texto:0,sueltos:0,yaEstaban:0};
  try{
    const buf=await file.arrayBuffer(),id=await hashDe(buf);inf.id=id;
    const libro=await EPUB.abrir(buf),itemrefs=await appleItemrefs(libro),cache=new Map();
    const subs=(b.subrayados||[]).filter(s=>s&&s.texto&&String(s.texto).trim());
    const borr=store.get("bib.borradas",{}),antes=new Map((await DB.marcasDe(id)).map(m=>[m.id,m]));
    const pend=subs.filter(s=>{const mid="ap-"+(s.uuid||npHash(s.cfi+s.texto).toString(36));s._id=mid;if(antes.has(mid)){inf.yaEstaban++;return false}return !borr[mid]});
    const puestos=[],sueltos=[];
    for(let k=0;k<pend.length;k++){const s=pend[k];const p=await appleColoca(libro,itemrefs,cache,s);
      if(p&&p.fin>p.ini)puestos.push([s,p]);else sueltos.push(s);
      if(k%25===24)await new Promise(r=>setTimeout(r,0));if(APIMP.parar)break}
    if(APIMP.parar&&puestos.length+sueltos.length<pend.length){inf.estado="parado";return inf}
    // ¿es el mismo libro? Si de 5 o más subrayados no aparece ni un tercio (o, con menos, ninguno), no se añade
    const prob=pend.length;
    if(!inf.yaEstaban&&((prob>=5&&puestos.length<prob/3)||(prob>0&&!puestos.length))){inf.estado="otro";inf.puestos=puestos.length;inf.total=prob;return inf}
    // el libro, si no está (o está sin archivo)
    const ya=await DB.get("libros",id),nuevo=!ya;
    if(!ya||ya.sinArchivo){const nom=(b.archivoBiblioteca||file.name||"libro.epub").split("/").pop();
      const r=await anadirLibroFondo(new File([buf],nom,{type:"application/epub+zip"}));if(r!==id){inf.estado="error";inf.error="No se ha podido añadir el libro";return inf}}
    const m=await DB.get("libros",id);if(!m){inf.estado="error";inf.error="No se ha podido añadir el libro";return inf}
    // subrayados
    const puts=puestos.map(([s,p])=>{const c=cache.get(p.cap);const t=c.texto.slice(p.ini,p.fin);
      if(p.como==="cfi")inf.cfi++;else inf.texto++;
      return {id:s._id,libro:id,cap:p.cap,ini:p.ini,fin:p.fin,texto:t,color:APPLE_COLOR[s.color]||"amarillo",nota:"",fecha:appleT(s.creado)||Date.now(),incluir:true}});
    if(puts.length)await DB.cambiarMarcas(puts,[]);
    inf.nuevos=puts.length;inf.sueltos=sueltos.length;
    // ficha: fechas, terminado, colección del año, marcadores, página
    const ad=appleT(b.anadido);if(ad&&(nuevo||!(m.anadido>0)||ad<m.anadido))m.anadido=ad;
    const uv=appleT(b.ultimaVez);if(uv>(m.ultimo||0))m.ultimo=uv;
    if(b.terminado&&!m.terminado){m.terminado=appleT(b.terminadoEl)||uv||Date.now();m.paraLeer=false;m.estT=Date.now()}
    // la colección del año y (2.34.1) las colecciones que tenía en Libros, con el mismo nombre
    const cols=[b.coleccionAnio,...(Array.isArray(b.colecciones)?b.colecciones:[])].map(x=>COL.limpia(x)).filter(Boolean);
    if(cols.length){m.colecciones=[...new Set([...(m.colecciones||[]),...cols])];
      const cs=store.get("bib.colecciones",[]),nuevas=cols.filter(x=>!cs.includes(x));
      if(nuevas.length){nuevas.forEach(colAlta);store.set("bib.colecciones",[...new Set([...cs,...nuevas])])}}
    if(b.paraLeer&&!m.terminado&&!m.paraLeer){m.paraLeer=true;m.estT=Date.now()}
    const cum=[];let t=0;(m.longs||[]).forEach(x=>{cum.push(t);t+=x});
    const ids=new Set((m.marcadores||[]).map(x=>x.id));
    for(const k of b.marcadores||[]){const mid=appleIdMarcador(k.cfi);if(ids.has(mid)||borr[mid])continue;
      const p=await applePosCfi(libro,itemrefs,cache,k.cfi);if(!p)continue;m.marcadores=[...(m.marcadores||[]),{id:mid,cap:p.cap,off:p.off,fecha:appleT(k.creado)||Date.now()}];ids.add(mid)}
    if(b.posicion&&!(m.prog>0)&&!(m.pos&&(m.pos.cap||m.pos.off))){const p=await applePosCfi(libro,itemrefs,cache,b.posicion);
      if(p){m.pos={cap:p.cap,off:p.off};m.prog=Math.min(100,Math.round(100*((cum[p.cap]||0)+p.off)/Math.max(1,m.total||t)))}}
    // lo que no se ha podido colocar va a las notas del libro (una vez)
    if(sueltos.length){const cab="Subrayados de Libros de Apple que no he encontrado en este archivo:";
      const n0=(m.cua&&m.cua.n)||"",nuevosT=sueltos.map(s=>"«"+String(s.texto).replace(/\s+/g," ").trim()+"»").filter(x=>!n0.includes(x));
      if(nuevosT.length){const n=(n0?n0.replace(/\s+$/,"")+"\n\n":"")+(n0.includes(cab)?"":cab+"\n")+nuevosT.join("\n");
        m.cua={t:Date.now(),v:(m.cua&&m.cua.v)||0,n:n.slice(0,20000)}}}
    m.apple={id:b.idApple,t:Date.now()};
    await DB.put("libros",m);
    return inf;
  }catch(e){inf.estado="error";inf.error=(e&&e.message)||"Error";return inf}
}

/* ---------- de dónde salen los archivos ---------- */
// Devuelve una función libro → File (o null). Rutas del JSON: relativas a la carpeta Biblioteca («Libros/…/x.epub»).
function appleFuenteArchivos(files){
  const porRuta=new Map(),porNombre=new Map();
  for(const f of files){const r=(f.webkitRelativePath||"").split("/").slice(1).join("/");if(r)porRuta.set(r.normalize("NFC"),f);
    const n=f.name.normalize("NFC");if(!porNombre.has(n))porNombre.set(n,f)}
  return async b=>{const r=(b.archivoBiblioteca||"").normalize("NFC");return porRuta.get(r)||porNombre.get(r.split("/").pop())||null};
}
async function appleFuenteCarpeta(){
  const lista=(await carpListar()).filter(x=>x.tipo==="epub");
  const porRuta=new Map(lista.map(x=>[x.ruta.concat(x.nombre).join("/").normalize("NFC"),x])),porNombre=new Map();
  lista.forEach(x=>{const n=x.nombre.normalize("NFC");if(!porNombre.has(n))porNombre.set(n,x)});
  return async b=>{const r=(b.archivoBiblioteca||"").normalize("NFC");const x=porRuta.get(r)||porNombre.get(r.split("/").pop());
    if(!x)return null;const f=await x.h.getFile();return new File([f],x.nombre,{type:"application/epub+zip"})};
}

/* ---------- importar todo ---------- */
const appleHechos=()=>store.get("bib.apple-hecho",{});
// libros que se pueden importar: con su archivo apuntado y sin emparejamiento dudoso
const appleImportables=j=>(j&&Array.isArray(j.libros)?j.libros:[]).filter(b=>b&&b.archivoBiblioteca&&b.emparejado!=="dudoso");
async function appleImportar(j,fuente,alPaso,otraVez){
  APIMP.ocupado=true;APIMP.parar=false;APIMP.pend=false;
  const hechos=appleHechos(),libros=appleImportables(j).filter(b=>otraVez||!hechos[b.idApple]);
  const res={libros:0,nuevos:0,cfi:0,texto:0,sueltos:0,yaEstaban:0,faltan:[],otros:[],errores:[],parado:false,total:libros.length};
  try{
    for(let k=0;k<libros.length;k++){
      if(APIMP.parar){res.parado=true;break}
      const b=libros[k];b.titulo=b.titulo||(b.archivoBiblioteca||"Sin título").split("/").pop().replace(/\.epub$/i,"");alPaso&&alPaso(k,libros.length,b);
      let f=null;try{f=await fuente(b)}catch(e){}
      if(!f){res.faltan.push(b.titulo);continue}
      const inf=await appleImportaLibro(b,f);
      if(inf.estado==="parado"){res.parado=true;break}
      if(inf.estado==="otro"){res.otros.push(b.titulo+" ("+inf.puestos+" de "+inf.total+")");continue}
      if(inf.estado==="error"){res.errores.push(b.titulo+": "+inf.error);continue}
      res.libros++;["nuevos","cfi","texto","sueltos","yaEstaban"].forEach(x=>res[x]+=inf[x]||0);
      hechos[b.idApple]={id:inf.id,n:inf.nuevos,s:inf.sueltos,t:Date.now()};store.set("bib.apple-hecho",hechos);
      await new Promise(r=>setTimeout(r,0));
    }
  }finally{
    APIMP.ocupado=false;
    if(APIMP.pend){APIMP.pend=false;avisaCambio()}
  }
  return res;
}

/* ---------- pantalla ---------- */
function appleAjustesHTML(){
  const h=Object.keys(appleHechos()).length;
  return `<h3>Importar de Libros de Apple</h3>
    <p class="hint">Trae los libros que tenías en Libros del Mac, con sus subrayados en su sitio y en su color, los marcadores, la página por la que ibas y tus colecciones. Necesita el archivo «libros-de-apple.json» y los EPUB en tu carpeta Biblioteca.${h?` Ya has importado ${h} libro${h===1?"":"s"}.`:""}</p>
    <button class="btn block" data-x="apple"><span data-i="libros"></span>Importar de Libros de Apple…</button>`;
}
function abrirImportarApple(){
  let J=null,F=null,otraVez=false;
  const soportaDir=(()=>{const i=document.createElement("input");return "webkitdirectory" in i&&!/iPhone|iPad|iPod/.test(navigator.userAgent)&&!(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)})();
  const carp=typeof CARP!=="undefined"&&CARP.h&&CARP.permiso==="granted";
  const h=abrirHoja("Importar de Libros de Apple",`<div id="ap-c">
    <p>1. Elige el archivo <b>libros-de-apple.json</b> (está en iCloud Drive › Apps (Claude) › 6 Vida › biblioteca › importar-libros).</p>
    <label class="btn block"><span data-i="sobre"></span>Elegir libros-de-apple.json<input type="file" id="ap-json" accept=".json,application/json" class="f-oc"></label>
    <div id="ap-2"></div></div>`,null);
  const c2=()=>h.querySelector("#ap-2");
  const pinta=()=>{
    const ok=appleImportables(J),hechos=appleHechos(),pend=ok.filter(b=>!hechos[b.idApple]),dud=J.libros.filter(b=>b.emparejado==="dudoso").length,sin=J.libros.length-ok.length-dud;
    const ns=ok.reduce((a,b)=>a+(b.subrayados||[]).length,0);
    c2().innerHTML=`<p class="hint" role="status">En el archivo: <b>${J.libros.length}</b> libros. Se pueden importar <b>${ok.length}</b>, con ${ns.toLocaleString("es-ES")} subrayados${dud?`; ${dud} con dudas se dejan para más tarde`:""}${sin?`; ${sin} sin archivo`:""}.${ok.length-pend.length?` Ya importados: ${ok.length-pend.length}.`:""}</p>
      <p>2. ¿Dónde están los libros?</p>
      <div class="lista-b">
      ${carp?`<button class="btn block primario" data-ap="carpeta"><span data-i="carpeta"></span>Usar la carpeta conectada${CARP.nombre?" («"+esc(CARP.nombre)+"»)":""}</button>`:""}
      ${soportaDir?`<label class="btn block${carp?"":" primario"}"><span data-i="carpeta"></span>Elegir la carpeta Biblioteca<input type="file" id="ap-dir" webkitdirectory multiple class="f-oc"></label>`:""}
      <label class="btn block"><span data-i="libros"></span>Elegir los libros (EPUB)<input type="file" id="ap-fs" accept=".epub,application/epub+zip" multiple class="f-oc"></label></div>
      <p class="hint">${carp||soportaDir?"Lo más cómodo es la carpeta: se buscan los libros por su ruta (por ejemplo, Libros › - de Apple Books -). ":""}También puedes elegir los EPUB a mano: se buscan por el nombre del archivo.</p>
      ${ok.length-pend.length?`<label class="fila" style="gap:.5rem;align-items:center"><input type="checkbox" id="ap-otra"> Repasar también los ya importados (no se duplica nada)</label>`:""}`;
    const ot=c2().querySelector("#ap-otra");if(ot)ot.addEventListener("change",()=>{otraVez=ot.checked});
    const elegidos=e=>{const fs=[...e.target.files];e.target.value="";if(fs.length)empieza(appleFuenteArchivos(fs))};
    const d=c2().querySelector("#ap-dir");if(d)d.addEventListener("change",elegidos);
    c2().querySelector("#ap-fs").addEventListener("change",elegidos);
    const bc=c2().querySelector("[data-ap=carpeta]");if(bc)bc.addEventListener("click",async()=>{try{empieza(await appleFuenteCarpeta())}catch(e){toast("No se puede leer la carpeta: "+(e.message||e))}});
  };
  h.querySelector("#ap-json").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
    try{const j=JSON.parse(await f.text());if(!j||j.formato!=="libros-de-apple-1"||!Array.isArray(j.libros))throw new Error("Este archivo no es «libros-de-apple.json».");J=j;pinta()}
    catch(err){c2().innerHTML=`<p class="hint" role="alert">${esc(err.message||"No se ha podido leer el archivo.")}</p>`}});
  async function empieza(fuente){
    const c=h.querySelector("#ap-c");
    c.innerHTML=`<p id="ap-t" role="status" aria-live="polite">Preparando…</p><div class="barra-p" style="height:8px"><i id="ap-b" style="width:2%"></i></div>
      <p class="hint">Puede tardar un buen rato: cada libro se lee entero para colocar sus subrayados. Puedes parar cuando quieras y seguir otro día: lo ya importado se queda.</p>
      <button class="btn block" data-ap="parar">Parar</button>`;
    c.querySelector("[data-ap=parar]").addEventListener("click",e=>{APIMP.parar=true;e.target.disabled=true;e.target.textContent="Parando al acabar este libro…"});
    const res=await appleImportar(J,fuente,(k,n,b)=>{const t=h.querySelector("#ap-t"),bar=h.querySelector("#ap-b");if(t)t.textContent=`Libro ${k+1} de ${n}: «${b.titulo}»`;if(bar)bar.style.width=Math.max(2,Math.round(100*k/Math.max(1,n)))+"%"},otraVez);
    await renderBiblio();
    const lista=(t,l)=>l.length?`<details><summary>${t} (${l.length})</summary><ul class="hint">${l.slice(0,300).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>`:"";
    const nf=x=>Number(x).toLocaleString("es-ES");
    c.innerHTML=`<p role="status"><b>${res.parado?"Importación parada.":"Importación terminada."}</b></p>
      <ul class="hint"><li>${nf(res.libros)} libro${res.libros===1?"":"s"} importado${res.libros===1?"":"s"}${res.total>res.libros?` de ${nf(res.total)}`:""}.</li>
      <li>${nf(res.nuevos)} subrayados colocados: ${nf(res.cfi)} en su sitio exacto y ${nf(res.texto)} buscando su texto.</li>
      ${res.yaEstaban?`<li>${nf(res.yaEstaban)} ya estaban de antes.</li>`:""}
      ${res.sueltos?`<li>${nf(res.sueltos)} no se han encontrado en el libro: están en «Notas del libro» de cada uno.</li>`:""}</ul>
      ${lista("Libros cuyo archivo no he encontrado",res.faltan)}${lista("Archivos que no parecen el mismo libro (no se han añadido)",res.otros)}${lista("Errores",res.errores)}
      <p class="hint">${res.parado||res.faltan.length?"Puedes volver a importar cuando quieras: solo se hará lo que falta. ":""}Los libros importados están en tus colecciones de Libros y en las de «Leídos en …» de cada año, y «Ordenar y ver › Añadidos» los ordena por cuándo empezaste a subrayarlos.</p>
      <button class="btn block primario" data-cerrar="1">Hecho</button>`;
  }
}
