/* Biblioteca · libros en tu nube (3.15).
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.

   Los archivos de los libros se guardan también en tu servidor de Cloudflare (almacén R2), CIFRADOS en el dispositivo antes
   de salir: la llave sale de tu clave (PBKDF2, 310.000 vueltas) y no se guarda la clave, solo la llave, sin poder sacarla
   del navegador. Cloudflare solo guarda datos que no puede leer. Si se olvida la clave, los originales siguen en iCloud Drive.
   · Subida: cada dispositivo sube, uno a uno y en trozos de 8 MiB, los libros que tiene y que aún no están en tu nube.
   · Bajada: un libro que no está aquí pero sí en tu nube sale con la nube en la portada y se baja al tocarlo. Antes de
     guardarlo se comprueba que es exactamente el mismo archivo (su huella es su id) y entra por el mismo camino que al
     elegir el archivo a mano: su ficha, sus subrayados, notas, marcadores y página no se tocan.
   · Caché (si la eliges en Ajustes): este dispositivo guarda solo los últimos N libros o hasta un tope de espacio, más los
     fijados con «Tener siempre en este dispositivo». Solo se quita de aquí el archivo de un libro que tu servidor confirma,
     en ese mismo momento, que tiene entero y con tu llave. Nunca se borran subrayados, notas ni marcadores (van aparte).
   · Libros quitados de la biblioteca: se borran de tu nube 30 días después (por si los vuelves a añadir).
   · Portadas (3.16): cada dispositivo sube, cifrada igual, una miniatura pequeña (como mucho 200 × 300, JPEG: unos 10 KB) de la
     portada de los libros que tiene; los demás dispositivos bajan, por tandas de 60, solo las de los libros que NO tienen, y la
     guardan como su miniatura (PORT). Al bajar el libro, su portada buena sale del archivo y sustituye a la pequeña.
   Lo que no es de un libro (subrayados, notas…) sigue igual: va por la sincronización de siempre (nube.js). */
"use strict";
const LN_TROZO=8*1024*1024,LN_ITER=310000,LN_SAL="biblioteca·libros·v1",LN_FUERA_DIAS=30;
const LP_ANCHO=200,LP_ALTO=300,LP_CAL=.72,LP_LOTE=60;
const LN={port:store.get("bib.lp-lista",null),portT:0,portSube:null,portBaja:null,sinPort:false,viejas:new Map(),lista:store.get("bib.ln-lista",null),llave:null,fp:"",listaT:0,sube:null,estSube:null,baja:new Map(),sinR2:false,parar:false,ultLibera:0,otra:false};
const lnHex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const lnPl=(n,s,p)=>n.toLocaleString("es-ES")+" "+(n===1?s:p);

/* ---------- La llave (en su propia base, «biblioteca-llave»; la CryptoKey no se puede sacar) ---------- */
const LNK={db:null,
  abre(){if(this.db)return Promise.resolve(this.db);return new Promise((ok,no)=>{const r=indexedDB.open("biblioteca-llave",1);r.onupgradeneeded=()=>r.result.createObjectStore("k");r.onsuccess=()=>{this.db=r.result;ok(this.db)};r.onerror=()=>no(r.error)})},
  async op(modo,fn){const d=await this.abre();return new Promise((ok,no)=>{const t=d.transaction("k",modo),q=fn(t.objectStore("k"));let r;if(q)q.onsuccess=()=>{r=q.result};t.oncomplete=()=>ok(r);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})}
};
async function lnDeriva(clave){
  const te=new TextEncoder(),mat=await crypto.subtle.importKey("raw",te.encode(clave),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:te.encode(LN_SAL),iterations:LN_ITER},mat,256);
  const llave=await crypto.subtle.importKey("raw",bits,{name:"AES-GCM"},false,["encrypt","decrypt"]);
  const h=new Uint8Array(bits.byteLength+7);h.set(new Uint8Array(bits));h.set(te.encode("huella."),bits.byteLength);
  return {llave,fp:lnHex(await crypto.subtle.digest("SHA-256",h)).slice(0,16)};
}
async function lnCargaLlave(){try{const x=await LNK.op("readonly",s=>s.get("llave"));if(x&&x.llave&&x.fp){LN.llave=x.llave;LN.fp=x.fp}
  const v=await LNK.op("readonly",s=>s.get("viejas"));LN.viejas=new Map((v||[]).map(k=>[k.fp,k.llave]))}catch(e){}return !!LN.llave}
// la llama nube.js al conectar el dispositivo o al cambiar la clave (con la clave ya comprobada por el servidor)
async function lnLlaveDeClave(clave){
  try{const k=await lnDeriva(clave);
    // la llave de antes (clave cambiada) se guarda para poder pasar a la nueva los libros que solo estén en tu nube
    if(LN.llave&&LN.fp&&LN.fp!==k.fp){LN.viejas.set(LN.fp,LN.llave);LN.viejas.delete(k.fp);const l=[...LN.viejas].slice(-5).map(([fp,llave])=>({fp,llave}));await LNK.op("readwrite",s=>s.put(l,"viejas"))}
    await LNK.op("readwrite",s=>s.put(k,"llave"));LN.llave=k.llave;LN.fp=k.fp;LN.parar=false;return true}catch(e){return false}
}
async function lnOlvidaLlave(){LN.llave=null;LN.fp="";LN.viejas=new Map();LN.parar=true;try{await LNK.op("readwrite",s=>{s.delete("viejas");return s.delete("llave")})}catch(e){}}
const lnLista=y=>(LN.lista&&LN.lista.l)||{};
// un libro está en tu nube si está entero allí y cifrado con la llave de este dispositivo
const lnEnNube=id=>{const x=lnLista()[id];return !!(x&&LN.fp&&x.ll===LN.fp)};
const lnEnNubeOtraLlave=id=>{const x=lnLista()[id];return !!(x&&(!LN.fp||x.ll!==LN.fp))};
const lnFijos=()=>store.get("bib.ln-fijos",{});
const lnFijo=id=>!!lnFijos()[id];
function lnPonFijo(id,si){const f=lnFijos();if(si)f[id]=1;else delete f[id];store.set("bib.ln-fijos",f)}
const lnCache=()=>Object.assign({n:0,mb:0},store.get("bib.ln-cache",{}));
const lnSubirSolo=()=>store.get("bib.ln-subir",1)!==0;

/* ---------- Con el servidor ---------- */
async function lnRefresca(){
  const r=await nubePide("/nube");
  if(r.status===503||r.status===404){LN.sinR2=true;return false}
  if(!r.ok)throw await nubeError(r);
  const j=await r.json(),l={};for(const x of j.libros||[])l[x.id]={tam:+x.tam,cif:+x.cif,p:+x.partes,ll:x.ll,t:+x.fecha};
  LN.sinR2=false;LN.lista={l,total:+j.total||0,max:+j.max||0,t:Date.now()};store.set("bib.ln-lista",LN.lista);LN.listaT=Date.now();
  return true;
}
const lnAad=(id,n,p)=>new TextEncoder().encode(id+":"+n+":"+p);
async function lnSubeUno(id,dado){
  const blob=dado||await DB.get("archivos",id);if(!blob||!blob.size)return false;
  // solo archivos íntegros: su huella tiene que ser su id (así lo que se baje será idéntico)
  if(blob.size<=200*1024*1024&&(await hashDe(await blob.arrayBuffer()))!==id)return false;
  const P=Math.max(1,Math.ceil(blob.size/LN_TROZO)),fp=LN.fp,llave=LN.llave;
  for(let n=0;n<P;n++){
    if(LN.parar)throw new Error("parado");
    const plano=await blob.slice(n*LN_TROZO,Math.min(blob.size,(n+1)*LN_TROZO)).arrayBuffer(),iv=crypto.getRandomValues(new Uint8Array(12));
    const c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:lnAad(id,n,P)},llave,plano)),cuerpo=new Uint8Array(12+c.length);cuerpo.set(iv);cuerpo.set(c,12);
    let r=null;
    for(let vez=0;vez<3;vez++){try{r=await nubePide(`/nube/${id}/${n}?partes=${P}&ll=${fp}`,{metodo:"PUT",cuerpo,cabeceras:{"Content-Type":"application/octet-stream"},espera:300000});if(r.ok||r.status<500)break}catch(e){if(vez===2)throw e}await new Promise(ok=>setTimeout(ok,2000*(vez+1)))}
    if(!r.ok)throw await nubeError(r);
    if(LN.estSube)LN.estSube.trozo=(n+1)/P;lnPintaEstado();
  }
  const r=await nubePide(`/nube/${id}?partes=${P}&tam=${blob.size}&ll=${fp}`,{metodo:"PUT"});if(!r.ok)throw await nubeError(r);
  const j=await r.json(),L0=LN.lista||{l:{},total:0};L0.l[id]={tam:blob.size,cif:+j.cif,p:P,ll:fp,t:Date.now()};L0.total=(L0.total||0)+(+j.cif||0);LN.lista=L0;store.set("bib.ln-lista",L0);
  return true;
}
// baja, descifra y comprueba un libro; devuelve un Blob idéntico al original (o lanza un error claro)
async function lnBajaBlob(id,progreso){
  const x=lnLista()[id];if(!x)throw new Error("Ese libro no está en tu nube.");
  if(!LN.llave)throw new Error("Escribe tu clave en Ajustes › Libros en tu nube para poder bajarlo en este dispositivo.");
  const llave=x.ll===LN.fp?LN.llave:LN.viejas.get(x.ll);
  if(!llave)throw new Error("Este libro se subió con otra clave. Se volverá a subir solo desde el dispositivo que lo tiene.");
  const trozos=[];
  for(let n=0;n<x.p;n++){
    const r=await nubePide(`/nube/${id}/${n}`,{espera:300000});if(!r.ok)throw await nubeError(r);
    if(r.headers.get("X-Llave")&&r.headers.get("X-Llave")!==x.ll)throw new Error("Este libro ha cambiado en tu nube mientras se bajaba: vuelve a probar.");
    const u=new Uint8Array(await r.arrayBuffer());
    let plano;try{plano=await crypto.subtle.decrypt({name:"AES-GCM",iv:u.subarray(0,12),additionalData:lnAad(id,n,x.p)},llave,u.subarray(12))}
    catch(e){throw new Error("No se ha podido descifrar el libro (¿otra clave?). No se ha cambiado nada.")}
    trozos.push(plano);if(progreso)progreso((n+1)/x.p);
  }
  const blob=new Blob(trozos);
  if((await hashDe(await blob.arrayBuffer()))!==id)throw new Error("Lo bajado no es idéntico al libro. No se ha cambiado nada; vuelve a probar.");
  return blob;
}
// baja un libro y lo une a su ficha por el mismo camino que «Elegir el archivo» (no toca subrayados, notas ni marcadores)
async function lnTrae(id){
  if(LN.baja.has(id))return LN.baja.get(id).p;
  const est={pct:0,p:null};LN.baja.set(id,est);lnPintaBarra(id);
  est.p=(async()=>{
    try{
      const antes=await DB.get("libros",id);if(!antes)throw new Error("Ese libro ya no está en tu biblioteca.");
      if(!antes.sinArchivo&&await DB.get("archivos",id))return true;
      const blob=await lnBajaBlob(id,f=>{est.pct=f;lnPintaBarra(id)});
      const tipo=antes.tipo==="pdf"&&antes.fmt!=="cbz"?"application/pdf":antes.fmt?"text/plain":"application/epub+zip";
      const nombre=antes.archivo||((antes.titulo||"libro")+(antes.tipo==="pdf"?".pdf":".epub"));
      const r=await anadirLibroFondo(new File([blob],nombre,{type:tipo}));
      if(r!==id)throw new Error("No se ha podido preparar el libro bajado.");
      // lo que no lleva el archivo se queda como estaba (fecha de alta)
      const m=await DB.get("libros",id);if(m&&antes.alta&&m.alta!==antes.alta){m.alta=antes.alta;await DB.put("libros",m)}
      return true;
    }finally{LN.baja.delete(id);lnPintaBarra(id)}
  })();
  return est.p;
}
// tocar un libro que está en tu nube: se baja y se abre
async function lnAbrir(id){
  const m=LIBROS.find(x=>x.id===id);
  if(!navigator.onLine){toast("Sin conexión: este libro está en tu nube y hace falta internet para bajarlo");return}
  toast("Bajando «"+(m?m.titulo:"el libro")+"» de tu nube…");
  try{await lnTrae(id);await renderBiblio();const l=LIBROS.find(x=>x.id===id);toast("«"+(l?l.titulo:"Libro")+"» ya está en este dispositivo");location.hash=(l&&l.tipo==="pdf"?"#pdf/":"#leer/")+id}
  catch(e){toast(e.message||"No se ha podido bajar el libro");if(m)hojaSinArchivo(id)}
}
const lnPuedeBajar=id=>!!(LN.llave&&lnEnNube(id));

/* ---------- Subir lo que falta, limpiar lo quitado y liberar sitio (tras cada sincronización) ---------- */
// libros de este dispositivo que aún no están en tu nube (con tu llave)
async function lnPendientes(){
  const out=[];for(const m of await DB.crudo("libros")){if(m.sinArchivo||!/^[0-9a-f]{24}$/.test(m.id)||lnEnNube(m.id))continue;out.push(m)}
  return out.sort((a,b)=>(b.ultimo||0)-(a.ultimo||0));
}
function lnSubirTodo(manual){
  if(LN.sube){LN.otra=true;return LN.sube}   // 3.15.1: lo que se pide mientras sube (libros recién unidos) va en otra tanda al terminar
  if(!nubeConectada()||!LN.llave||LN.sinR2)return Promise.resolve(0);
  LN.parar=false;
  LN.sube=(async()=>{
    let hechos=0,fallo=null;
    try{
      if(Date.now()-LN.listaT>60000)await lnRefresca();
      if(LN.sinR2)return 0;
      const pend=await lnPendientes(),loc=new Set((await DB.crudo("libros")).filter(m=>!m.sinArchivo).map(m=>m.id));
      // clave cambiada en este dispositivo: lo que solo está en tu nube con la llave de antes se baja y se sube con la nueva
      for(const [id,x] of Object.entries(lnLista()))if(x.ll!==LN.fp&&LN.viejas.has(x.ll)&&!loc.has(id))pend.push({id,titulo:"",_vieja:1});
      if(!pend.length)return 0;
      LN.estSube={hecho:0,total:pend.length,titulo:"",trozo:0};lnPintaEstado();
      for(const m of pend){
        if(LN.parar||!navigator.onLine)break;
        if(lnEnNube(m.id)){LN.estSube.hecho++;continue}
        LN.estSube.titulo=m.titulo||"";LN.estSube.trozo=0;lnPintaEstado();
        try{if(await lnSubeUno(m.id,m._vieja?await lnBajaBlob(m.id):null))hechos++}catch(e){if(e.message==="parado")break;fallo=e;if(e.codigo==="lleno"||e.estado===401||e.estado===429||!navigator.onLine)break}
        LN.estSube.hecho++;lnPintaEstado();
      }
    }catch(e){fallo=e}
    finally{LN.estSube=null;LN.sube=null;lnPintaEstado();if(hechos)lnRepintaLibros();
      if(LN.otra){LN.otra=false;if(!fallo&&!LN.parar)setTimeout(()=>lnSubirTodo(),0)}}
    store.set("bib.ln-fallo",fallo?String(fallo.message||fallo).slice(0,200):"");
    if(manual)toast(fallo?(hechos?lnPl(hechos,"libro subido","libros subidos")+". ":"")+(fallo.message||"No se ha podido subir"):hechos?lnPl(hechos,"libro subido","libros subidos")+" a tu nube":"✓ Todos tus libros de este dispositivo ya están en tu nube");
    return hechos;
  })();
  return LN.sube;
}
// libros quitados de la biblioteca hace más de 30 días: fuera de tu nube
async function lnLimpiaQuitados(){
  const fuera=store.get("bib.fuera",{}),loc=new Set((await DB.crudo("libros")).map(m=>m.id));let n=0;
  for(const id of Object.keys(lnLista())){const t=fuera[id];if(!t||loc.has(id)||Date.now()-t<LN_FUERA_DIAS*864e5)continue;
    const r=await nubePide("/nube/"+id,{metodo:"DELETE"});if(r.ok){delete LN.lista.l[id];n++}}
  if(n)store.set("bib.ln-lista",LN.lista);
  try{if(LN.port&&!LN.sinPort)n+=await lpLimpia(fuera,loc)}catch(e){}   // 3.16: y su portada
  return n;
}
// caché: quita de este dispositivo los archivos que sobran (nunca los fijados, el abierto ni los que no estén enteros en tu nube)
async function lnLibera(o={}){
  const c=lnCache();if(!c.n&&!c.mb&&!o.forzar)return 0;
  if(!LN.llave||!navigator.onLine||(typeof CARP!=="undefined"&&CARP.h))return 0;   // con la carpeta conectada (ordenador) se leen de allí
  const todos=(await DB.crudo("libros")).filter(m=>!m.sinArchivo).sort((a,b)=>(b.ultimo||0)-(a.ultimo||0));
  let usados=0,guardados=0;const quitar=[];
  for(const m of todos){
    const b=await DB.get("archivos",m.id);if(!b)continue;
    const abierto=typeof L!=="undefined"&&L&&L.id===m.id,cabe=(!c.n||guardados<c.n)&&(!c.mb||usados+b.size<=c.mb*1048576);
    if(lnFijo(m.id)||abierto||cabe||!lnEnNube(m.id)||lnLista()[m.id].tam!==b.size){usados+=b.size;guardados++;continue}
    quitar.push(m);
  }
  if(!quitar.length)return 0;
  if(Date.now()-store.get("bib.ln-copia",0)>20*3600e3&&typeof segCopia==="function"){await segCopia("antes");store.set("bib.ln-copia",Date.now())}
  let n=0;
  for(const m of quitar){
    // tu servidor confirma ahora mismo que lo tiene entero, con tu llave y del mismo tamaño
    try{const r=await nubePide("/nube/"+m.id);if(!r.ok)continue;const x=await r.json(),b=await DB.get("archivos",m.id);
      if(!b||x.ll!==LN.fp||+x.tam!==b.size)continue}catch(e){break}
    if(typeof L!=="undefined"&&L&&L.id===m.id)continue;
    await quitarArchivo(m.id);if(typeof portadas!=="undefined")portadas.delete(m.id);n++;
  }
  if(n)lnRepintaLibros();
  return n;
}
async function lnTrasSincro(){
  if(!nubeConectada())return;
  if(!LN.llave)await lnCargaLlave();
  try{
    if(Date.now()-LN.listaT>5*60000)await lnRefresca();
    if(LN.llave)await lpTrasSincro();   // 3.16: portadas (en D1: no dependen de R2)
    if(LN.sinR2){lnPintaEstado();return}
    lnRepintaLibros();
    if(!LN.llave)return;
    await lnLimpiaQuitados();
    if(lnSubirSolo())await lnSubirTodo();
    if(Date.now()-LN.ultLibera>10*60000){LN.ultLibera=Date.now();await lnLibera()}
  }catch(e){}
  lnPintaEstado();
}

/* ---------- En pantalla ---------- */
function lnRepintaLibros(){if(typeof renderBiblio==="function"&&!$("#biblio").hidden)renderBiblio();if(typeof avisoSinArchivo==="function")avisoSinArchivo()}
function lnPintaBarra(id){
  const est=LN.baja.get(id);
  document.querySelectorAll(`.lib-p[data-abrir="${CSS.escape(id)}"]`).forEach(b=>{
    let bar=b.querySelector(".ln-bar");
    if(!est){if(bar)bar.remove();b.removeAttribute("aria-busy");return}
    if(!bar){bar=document.createElement("span");bar.className="ln-bar";bar.innerHTML="<i></i><b>Bajando…</b>";bar.setAttribute("aria-hidden","true");b.appendChild(bar)}
    b.setAttribute("aria-busy","true");bar.querySelector("i").style.width=Math.round(5+95*est.pct)+"%";
  });
}
// distintivo de la portada: en tu nube (se baja al tocarlo) o en ningún sitio que la app conozca
function lnBadge(m){
  if(!m.sinArchivo)return "";
  // 3.16.1: círculo claro con icono de línea; se distinguen por la forma (flecha o tachado), no por el color
  return lnEnNube(m.id)?`<span class="nube-b nb-nube" aria-hidden="true" title="En tu nube: se baja al tocarlo">${icono("nubebaja")}</span>`:`<span class="nube-b" aria-hidden="true" title="No está en este dispositivo">${icono("nubeno")}</span>`;
}
const lnClase=m=>m.sinArchivo?(lnEnNube(m.id)?" sin-arch en-nube":" sin-arch"):"";
// una línea con dónde está el archivo, con texto (no solo color)
function lnDondeHtml(m){
  if(!nubeConectada())return "";
  const enN=lnEnNube(m.id),otra=lnEnNubeOtraLlave(m.id);
  const t=!m.sinArchivo?(enN?"En este dispositivo y en tu nube":LN.sube&&LN.estSube&&LN.estSube.titulo===m.titulo?"En este dispositivo · subiéndose a tu nube…":"En este dispositivo · aún no está en tu nube")
    :enN?(LN.llave?"En tu nube: se baja al tocarlo":"En tu nube: escribe tu clave en Ajustes › Libros en tu nube para bajarlo aquí")
    :otra&&!LN.llave?"En tu nube: escribe tu clave en Ajustes › Libros en tu nube para bajarlo aquí":otra?"En tu nube, pero subido con otra clave: se volverá a subir desde el dispositivo que lo tiene":"No está en este dispositivo ni en tu nube";
  const fijo=!m.sinArchivo&&lnCache().n+lnCache().mb>0?`<button class="btn block" data-ln-fijo="${esc(m.id)}" aria-pressed="${lnFijo(m.id)}"><span data-i="candado"></span>Tener siempre en este dispositivo</button>`:"";
  return `<p class="hint ln-donde">${icono("ubic")}<b>${esc(t)}</b></p>${fijo}`;
}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-ln-fijo]");if(!b)return;
  const id=b.dataset.lnFijo,si=!lnFijo(id);lnPonFijo(id,si);b.setAttribute("aria-pressed",si);toast(si?"Se queda siempre en este dispositivo":"Ya no está fijado: puede quitarse de aquí si hace falta sitio")});

/* ---------- Ajustes › Libros en tu nube ---------- */
const lnMB=n=>n>=1073741824?(n/1073741824).toLocaleString("es-ES",{maximumFractionDigits:1})+" GB":Math.max(0,Math.round(n/1048576)).toLocaleString("es-ES")+" MB";
function lnAjustesHTML(){
  if(!nubeConectada())return "";
  const t=`<h3>Libros en tu nube</h3>`;
  if(LN.sinR2)return t+`<p class="hint"><b>Tu servidor aún no tiene sitio para los libros.</b> Hay que activar R2 en tu cuenta de Cloudflare (es gratis hasta 10 GB; puede pedir un método de pago aunque no cobre) y volver a desplegar el servidor. Mientras tanto todo sigue como antes.</p>`;
  if(!LN.llave)return t+`<p class="hint">Guarda también los archivos de tus libros en tu servidor, <b>cifrados en este dispositivo</b> con tu clave: Cloudflare no puede leerlos. Así, en el iPad o el iPhone, un libro que no tengas se baja solo al tocarlo. Escribe tu clave una vez en cada dispositivo (la misma de la sincronización).</p>
    <label class="hint" for="ln-clave">Tu clave</label><input type="password" id="ln-clave" autocomplete="current-password" autocapitalize="off" spellcheck="false">
    <p class="nube-est" id="ln-est" role="status"></p><button class="btn block" data-x="ln-activar">${icono("candado")}Activar en este dispositivo</button>`;
  const c=lnCache(),opN=[0,5,10,30,100],opMB=[0,500,1000,2000,5000];
  return t+`<p class="hint">Tus libros se guardan cifrados en tu servidor y se bajan solos al tocarlos. Lo que no es del archivo (subrayados, notas, marcadores, página) va por la sincronización y no cambia.</p>
    <div id="ln-resumen" role="status">${lnResumenHTML()}</div>
    <div class="fila"><button class="btn" data-x="ln-subir"><span data-i="sincro"></span>Subir lo que falta</button></div>
    <label class="aj-sw"><input type="checkbox" data-x="ln-auto" ${lnSubirSolo()?"checked":""}> Subir solos los libros que añadas en este dispositivo</label>
    <h4 class="ln-h">Sitio en este dispositivo</h4>
    <label class="hint" for="ln-n">Guardar aquí</label><select id="ln-n" data-ln="n">${opN.map(v=>`<option value="${v}"${c.n===v?" selected":""}>${v?"Los "+v+" últimos libros que has abierto":"Todos los libros"}</option>`).join("")}</select>
    <label class="hint" for="ln-mb">Y como mucho</label><select id="ln-mb" data-ln="mb">${opMB.map(v=>`<option value="${v}"${c.mb===v?" selected":""}>${v?lnMB(v*1048576):"Sin tope de espacio"}</option>`).join("")}</select>
    <p class="hint">${typeof CARP!=="undefined"&&CARP.h?"En este ordenador los libros se leen de tu carpeta conectada: aquí no se quita ninguno.":"Solo se quitan de aquí archivos que tu servidor tiene enteros (lo comprueba en ese momento); se vuelven a bajar al tocarlos. Los fijados con «Tener siempre en este dispositivo» no se quitan nunca."}</p>
    <div class="fila"><button class="btn" data-x="ln-liberar"${c.n||c.mb?"":" hidden"}>${icono("escoba")}Liberar sitio ahora</button></div>`;
}
function lnResumenHTML(){
  const l=lnLista(),ids=Object.keys(l),mios=ids.filter(lnEnNube),total=mios.reduce((a,id)=>a+(l[id].cif||l[id].tam||0),0);
  const aqui=(typeof LIBROS!=="undefined"?LIBROS:[]),con=aqui.filter(m=>!m.sinArchivo).length,soloNube=aqui.filter(m=>m.sinArchivo&&lnEnNube(m.id)).length;
  const s=LN.estSube,f=store.get("bib.ln-fallo","");
  return `<p class="nube-est">${icono("nube")}<b>${lnPl(mios.length,"libro","libros")} en tu nube</b> · ${lnMB(total)} de 9 GB</p>
    <p class="hint">En este dispositivo: ${lnPl(con,"libro","libros")}${soloNube?" · "+lnPl(soloNube,"más se baja","más se bajan")+" al tocarlos":""}.${LN.port&&!LN.sinPort?" Portadas en tu nube: "+Object.values(lpLista()).filter(x=>x.ll===LN.fp).length.toLocaleString("es-ES")+".":""}</p>
    ${s?`<p class="nube-est" aria-live="polite">↑ Subiendo ${s.hecho+1} de ${s.total}${s.titulo?": «"+esc(s.titulo)+"»":""}${s.trozo&&s.trozo<1?" ("+Math.round(s.trozo*100)+" %)":""}</p><div class="barra-p" style="height:6px"><i style="width:${Math.round(100*(s.hecho+(s.trozo||0))/s.total)}%"></i></div>`:f?`<p class="hint">⚠ La última subida no terminó: ${esc(f)}. Se reintentará sola.</p>`:""}`;
}
function lnEstadoCorto(){
  if(!nubeConectada())return "Primero, sincronizar";if(LN.sinR2)return "Falta activar R2";if(!LN.llave)return "Sin activar aquí";
  if(LN.estSube)return "Subiendo "+(LN.estSube.hecho+1)+" de "+LN.estSube.total;
  return lnPl(Object.keys(lnLista()).filter(lnEnNube).length,"libro","libros");
}
function lnPintaEstado(){const e=document.getElementById("ln-resumen");if(e){e.innerHTML=lnResumenHTML();iconos(e)}}
async function lnAjustesAccion(x,h,b){
  const est=t=>{const e=h.querySelector("#ln-est");if(e)e.textContent=t};
  if(x==="ln-activar"){
    const clave=h.querySelector("#ln-clave").value;if(!clave){est("Escribe tu clave.");return}
    if((await nubeToken(clave))!==NUBE.conf.token){est("Esa no es la clave de tu biblioteca (la de la sincronización).");h.querySelector("#ln-clave").focus();return}
    b.disabled=true;est("Preparando la llave…");
    if(!(await lnLlaveDeClave(clave))){est("Este navegador no ha podido preparar la llave.");b.disabled=false;return}
    try{await lnRefresca()}catch(e){}
    cerrarHoja(true);abrirAjustesLn();toast("Libros en tu nube: activado en este dispositivo");lnRepintaLibros();lnTrasSincro();return}
  if(x==="ln-subir"){if(LN.sube){toast("Ya se están subiendo");return}lnPintaEstado();lpSubir();await lnSubirTodo(true);lnPintaEstado();return}
  if(x==="ln-auto"){store.set("bib.ln-subir",b.querySelector?(b.querySelector("input")||b).checked?1:0:1);return}
  if(x==="ln-liberar"){b.disabled=true;const n=await lnLibera({forzar:true});b.disabled=false;toast(n?lnPl(n,"libro quitado","libros quitados")+" de este dispositivo; siguen en tu nube":"No hay nada que quitar: los que sobran aún no están enteros en tu nube");lnPintaEstado();return}
}
document.addEventListener("change",e=>{
  const s=e.target.closest&&e.target.closest("[data-ln]");if(s){const c=lnCache();c[s.dataset.ln]=+s.value||0;store.set("bib.ln-cache",c);
    const lb=document.querySelector("[data-x=ln-liberar]");if(lb)lb.hidden=!(c.n||c.mb);toast(c.n||c.mb?"Guardado. Los que sobren se quitarán de aquí cuando estén en tu nube.":"Este dispositivo guarda todos sus libros");return}
  const a=e.target.closest&&e.target.closest("input[data-x=ln-auto]");if(a)store.set("bib.ln-subir",a.checked?1:0);
});
function abrirAjustesLn(){
  abrirAjustes();
  const d=[...document.querySelectorAll("#sheet details.aj-d")].find(x=>(x.querySelector(".aj-t")||{}).textContent==="Libros en tu nube");
  if(d){d.open=true;setTimeout(()=>d.scrollIntoView({block:"start",behavior:"instant"}),60)}
}

/* ---------- Portadas en tu nube (3.16) ---------- */
const lpLista=()=>(LN.port&&LN.port.l)||{};
const lpAad=id=>new TextEncoder().encode("portada:"+id);
const lpLlaveDe=ll=>ll===LN.fp?LN.llave:LN.viejas.get(ll)||null;
async function lpRefresca(){
  const r=await nubePide("/portadas");
  if(r.status===404||r.status===503){LN.sinPort=true;return false}   // servidor aún sin la 3.16
  if(!r.ok)throw await nubeError(r);
  const j=await r.json(),l={};for(const x of j.portadas||[])l[x.id]={ll:x.ll,tam:+x.tam||0};
  LN.sinPort=false;LN.port={l,t:Date.now()};LN.portT=Date.now();store.set("bib.lp-lista",LN.port);return true;
}
// miniatura pequeña (JPEG) de una portada: la que se sube
async function lpPequena(blob){
  let bm;try{bm=await createImageBitmap(blob)}catch(e){return null}
  try{const k=Math.min(1,LP_ANCHO/bm.width,LP_ALTO/bm.height),w=Math.max(1,Math.round(bm.width*k)),h=Math.max(1,Math.round(bm.height*k));
    const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,w,h);g.drawImage(bm,0,0,w,h);
    const j=await new Promise(ok=>c.toBlob(ok,"image/jpeg",LP_CAL));return j&&j.size?j:null}
  finally{bm.close&&bm.close()}
}
// libros de este dispositivo cuya portada aún no está en tu nube (con tu llave)
async function lpPendientes(){
  await PORT.listo();const l=lpLista(),txt=store.get("bib.por-txt",{}),out=[];
  for(const m of await DB.crudo("libros")){
    if(m.sinArchivo||!/^[0-9a-f]{24}$/.test(m.id))continue;
    if(m.ed&&typeof m.ed.p==="string")continue;   // la elegida a mano ya viaja con la sincronización
    if(txt[m.id]===1||!PORT.mapa.has(m.id))continue;
    if(l[m.id]&&l[m.id].ll===LN.fp)continue;
    out.push(m.id);
  }
  return out;
}
function lpSubir(){
  if(LN.portSube)return LN.portSube;
  if(!nubeConectada()||!LN.llave||LN.sinPort)return Promise.resolve(0);
  LN.portSube=(async()=>{let n=0;
    try{
      if(Date.now()-LN.portT>60000)await lpRefresca();
      if(LN.sinPort)return 0;
      for(const id of await lpPendientes()){
        if(LN.parar||!navigator.onLine)break;
        const b=PORT.mapa.get(id);if(!b)continue;
        const peq=await lpPequena(b);if(!peq)continue;
        const iv=crypto.getRandomValues(new Uint8Array(12)),fp=LN.fp;
        const c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:lpAad(id)},LN.llave,await peq.arrayBuffer())),cuerpo=new Uint8Array(12+c.length);cuerpo.set(iv);cuerpo.set(c,12);
        if(cuerpo.length>64*1024)continue;
        const r=await nubePide(`/portadas/${id}?ll=${fp}`,{metodo:"PUT",cuerpo,cabeceras:{"Content-Type":"application/octet-stream"}});
        if(!r.ok){if(r.status===401||r.status===429||r.status===507)break;continue}
        const L0=LN.port||{l:{}};L0.l[id]={ll:fp,tam:cuerpo.length};LN.port=L0;n++;
        if(n%25===0)store.set("bib.lp-lista",LN.port);
      }
    }catch(e){}
    finally{if(n)store.set("bib.lp-lista",LN.port);LN.portSube=null}
    return n})();
  return LN.portSube;
}
// libros que no están aquí, sin portada en este dispositivo y con portada en tu nube
async function lpFaltan(){
  await PORT.listo();const l=lpLista(),out=[];
  for(const m of await DB.crudo("libros")){
    if(!m.sinArchivo||PORT.mapa.has(m.id)||(m.ed&&typeof m.ed.p==="string"))continue;
    const x=l[m.id];if(x&&lpLlaveDe(x.ll))out.push(m.id);
  }
  return out;
}
function lpBajar(){
  if(LN.portBaja)return LN.portBaja;
  if(!nubeConectada()||!LN.llave||LN.sinPort)return Promise.resolve(0);
  LN.portBaja=(async()=>{let n=0;
    try{
      const ids=await lpFaltan();
      for(let i=0;i<ids.length;i+=LP_LOTE){
        if(LN.parar||!navigator.onLine)break;
        const r=await nubePide("/portadas/lote?ids="+ids.slice(i,i+LP_LOTE).join(","),{espera:60000});if(!r.ok)break;
        const u=new Uint8Array(await r.arrayBuffer()),lc=new DataView(u.buffer,u.byteOffset).getUint32(0),cab=JSON.parse(new TextDecoder().decode(u.subarray(4,4+lc)));
        let o=4+lc,tanda=0;
        for(const c of cab){const d=u.subarray(o,o+c.n);o+=c.n;const llave=lpLlaveDe(c.ll);if(!llave)continue;
          let plano;try{plano=await crypto.subtle.decrypt({name:"AES-GCM",iv:d.subarray(0,12),additionalData:lpAad(c.id)},llave,d.subarray(12))}catch(e){continue}
          // si entretanto ha llegado el libro (o su portada), no se pisa la buena
          const m=await DB.crudo1(c.id);if(!m||!m.sinArchivo||PORT.mapa.has(c.id))continue;
          if(await PORT.poner(c.id,new Blob([plano],{type:"image/jpeg"}))){n++;tanda++}
        }
        if(tanda)lnRepintaLibros();
      }
    }catch(e){}
    finally{LN.portBaja=null}
    return n})();
  return LN.portBaja;
}
async function lpLimpia(fuera,loc){
  let n=0;for(const id of Object.keys(lpLista())){const t=fuera[id];if(!t||loc.has(id)||Date.now()-t<LN_FUERA_DIAS*864e5)continue;
    const r=await nubePide("/portadas/"+id,{metodo:"DELETE"});if(r.ok){delete LN.port.l[id];n++}}
  if(n)store.set("bib.lp-lista",LN.port);return n;
}
async function lpTrasSincro(){
  if(!LN.llave)return;
  try{if(Date.now()-LN.portT>5*60000||!LN.port)await lpRefresca();if(LN.sinPort)return;
    await lpBajar();
    if(lnSubirSolo())await lpSubir();
  }catch(e){}
}

/* ---------- Arranque ---------- */
lnCargaLlave().then(si=>{if(si&&LN.lista&&typeof LIBROS!=="undefined"&&LIBROS.length)lnRepintaLibros()});
