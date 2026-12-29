/* Biblioteca · sincronización entre dispositivos con tu propio servidor de Cloudflare (carpeta «servidor»).
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.

   Cómo funciona:
   1. Se pide al servidor su versión del estado y la lista de libros (/info).
   2. Si ha cambiado desde la última vez (otro dispositivo guardó algo), se baja el estado y se FUSIONA con lo de aquí
      (la misma fusión de «Recuperar o fusionar una copia»: nada se pisa, gana lo más reciente y se respetan los borrados).
      Desde la 2.9 los libros (EPUB) no se suben ni se bajan: cada dispositivo los coge de iCloud Drive o de donde estén, y los que
      faltan aquí entran como libros sin archivo (con su ficha). Los quitados a propósito se quitan también del servidor.
   3. Si aquí hay cambios, se sube el estado entero comprimido diciendo sobre qué versión se fusionó. Si otro dispositivo
      se ha adelantado (409), se vuelve al paso 1. Así nunca se pierde lo de nadie.
   Se sincroniza al abrir la app, al volver a ella, al recuperar la conexión y unos segundos después de cada cambio. */
"use strict";
const NUBE_SERVIDOR="https://biblioteca-nube.carlos-bd9.workers.dev";
const NUBE_MAX_LIBRO=95*1024*1024;   // el servidor guarda los libros grandes en partes; Cloudflare admite peticiones de hasta 100 MB
const NUBE={conf:store.get("bib.nube",null),corre:null,sucio:false,t:null,estado:"",fallos:0};
// conf = {url, token, v, lc}  (token: SHA-256 de la clave; v: versión del servidor con la que está al día este dispositivo;
//   lc (2.23): 1 si la clave tiene CLAVE_MIN caracteres o más, 0 si menos; sin lc, conectado antes de la 2.23 y no se sabe)
const CLAVE_MIN=12;

function nubeConectada(){return !!(NUBE.conf&&NUBE.conf.token&&NUBE.conf.url)}
function nubeGuarda(){store.set("bib.nube",NUBE.conf)}
async function nubeToken(clave){
  const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("biblioteca·"+clave));
  return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
/* 3.24: la huella que se envía al servidor sale de la llave lenta (PBKDF2, 310.000 vueltas), no de un SHA-256 de la clave: quien viera
   los datos del servidor ya no podría probar claves deprisa. Cada dispositivo con la llave (Libros en tu nube) pasa solo a la huella
   nueva; la de antes se sigue aceptando hasta que todos la tengan (nubePasaHuella). */
async function nubeHuella(llave){
  const te=new TextEncoder(),iv=new Uint8Array(await crypto.subtle.digest("SHA-256",te.encode("biblioteca·huella·iv"))).slice(0,12);
  const c=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:te.encode("huella-de-la-clave")},llave,te.encode("biblioteca·huella·2"));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256",c))].map(b=>b.toString(16).padStart(2,"0")).join("");
}
const nubeTokenDe=async clave=>nubeHuella((await lnDeriva(clave)).llave);
const HUELLA_DIAS=14;   // días con todos los dispositivos ya en la huella nueva antes de retirar la de antes
async function nubePasaHuella(info){
  const conf=NUBE.conf;if(!conf)return;
  if(conf.tk!==2){
    if(!LN.llave)await lnCargaLlave();if(!LN.llave)return;
    const t=await nubeHuella(LN.llave),r=await nubePide("/clave2",{metodo:"PUT",cuerpo:JSON.stringify({nuevo:t}),cabeceras:{"Content-Type":"application/json"}});
    if(!r.ok||NUBE.conf!==conf)return;
    conf.token=t;conf.tk=2;conf.tkT=Date.now();nubeGuarda();dispMarca(true);NUBE.sucio=true;store.set("bib.nube-sucio",1);return;
  }
  // todos los dispositivos vistos en los últimos 60 días la tienen: la de antes deja de valer
  if(!info.clave2||Date.now()-(conf.tkT||0)<HUELLA_DIAS*864e5)return;
  if(Object.entries(dispsTodos()).some(([id,x])=>id!==DISP_ID&&x.tk!==2&&Date.now()-(+x.t||0)<60*864e5))return;
  await nubePide("/clave",{metodo:"PUT",cuerpo:JSON.stringify({nuevo:conf.token}),cabeceras:{"Content-Type":"application/json"}});
}
async function nubePide(ruta,o={},conf=NUBE.conf){
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),o.espera||30000);
  try{
    return await fetch(conf.url.replace(/\/+$/,"")+ruta,{method:o.metodo||"GET",body:o.cuerpo,cache:"no-store",signal:ctl.signal,
      headers:Object.assign({Authorization:"Bearer "+conf.token},o.cabeceras||{})});
  }finally{clearTimeout(t)}
}
async function nubeError(r){let j={};try{j=await r.json()}catch(e){}const e=new Error(j.texto||("El servidor responde "+r.status));e.codigo=j.error||"";e.estado=r.status;return e}
// El estado viaja comprimido (gzip) si el navegador sabe hacerlo; al leer se reconoce por su cabecera
async function nubeComprime(texto){
  if(typeof CompressionStream!=="function")return new TextEncoder().encode(texto);
  return new Uint8Array(await new Response(new Blob([texto]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
}
async function nubeDescomprime(buf){
  const u=new Uint8Array(buf);
  if(u[0]===0x1f&&u[1]===0x8b)return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  return new TextDecoder().decode(u);
}
function nubeAviso(t){NUBE.estado=t;const e=document.getElementById("n-est");if(e)e.textContent=t;if(typeof nubeChips==="function")nubeChips()}

/* ---------- Estado partido en paquetes (2.24) ----------
   Antes se subía todo (subrayados y fichas de todos los libros) en un solo documento, con un tope de 1,9 MB comprimido.
   Ahora se parte en paquetes fijos: «base» (todo lo que no es de un libro), «vocab», «d:xx» (NP_D paquetes con las fichas y
   los subrayados de los libros: cada libro cae siempre en el mismo, según su id) e «i:x» (NP_I paquetes con los índices).
   Se guarda aquí (base «biblioteca-nube») el texto de cada paquete tal como lo tiene el servidor: al sincronizar se traen solo
   los que han cambiado, se rehace el estado entero para la misma fusión de siempre y se suben solo los que han cambiado aquí.
   Los paquetes se escriben con las claves ordenadas, para que dos dispositivos con lo mismo escriban exactamente lo mismo. */
const NP_D=24,NP_I=6,NP_INDICE=["nCap","longs","total","toc"];
function npHash(s){let h=2166136261;s=String(s||"");for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h}
const npD=id=>"d:"+(npHash(id)%NP_D).toString(16).padStart(2,"0"),npI=id=>"i:"+(npHash(id)%NP_I).toString(16);
function jsonEstable(v){
  if(v===null||typeof v!=="object")return JSON.stringify(v===undefined?null:v);
  if(Array.isArray(v))return "["+v.map(x=>x===undefined?"null":jsonEstable(x)).join(",")+"]";
  return "{"+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+":"+jsonEstable(v[k])).join(",")+"}";
}
// estado entero (el de datosCopia) → Map(clave → texto). 3.24: npPartirA hace lo mismo a ratos cortos, para no parar la pantalla mientras se lee
function npPartir(j){const g=npPartirG(j);let r;while(!(r=g.next()).done);return r.value}
async function npPartirA(j){const g=npPartirG(j);let r,t=performance.now();
  while(!(r=g.next()).done)if(performance.now()-t>10){await new Promise(ok=>setTimeout(ok,0));t=performance.now()}
  return r.value}
function* npPartirG(j){
  const out=new Map(),d=new Map(),ix=new Map(),en=(m,k,f)=>{if(!m.has(k))m.set(k,f());return m.get(k)};
  yield;const base={};for(const k of Object.keys(j))if(!["libros","marcas","fecha","vocab","vocabBorr","wiki","wikiBorr"].includes(k))base[k]=j[k];
  out.set("base",jsonEstable(base));
  // 3.9: las consultas de Wikipedia van en el mismo paquete que el vocabulario (el servidor solo admite base, vocab, d: e i:)
  const hayW=(j.wiki&&j.wiki.length)||(j.wikiBorr&&Object.keys(j.wikiBorr).length);
  if((j.vocab&&j.vocab.length)||(j.vocabBorr&&Object.keys(j.vocabBorr).length)||hayW)out.set("vocab",jsonEstable(hayW?{vocab:j.vocab||[],vocabBorr:j.vocabBorr||{},wiki:j.wiki||[],wikiBorr:j.wikiBorr||{}}:{vocab:j.vocab||[],vocabBorr:j.vocabBorr||{}}));
  for(const l of j.libros||[]){const f={},i={};for(const k of Object.keys(l))(NP_INDICE.includes(k)?i:f)[k]=l[k];
    en(d,npD(l.id),()=>({libros:{},marcas:[]})).libros[l.id]=f;en(ix,npI(l.id),()=>({}))[l.id]=i}
  for(const m of j.marcas||[])en(d,npD(m.libro),()=>({libros:{},marcas:[]})).marcas.push(m);
  for(const [k,v] of d){yield;v.marcas.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);out.set(k,jsonEstable(v))}
  for(const [k,v] of ix){yield;out.set(k,jsonEstable(v))}
  return out;
}
// Map(clave → texto) → estado entero, como el de datosCopia (para fusionarDatos y «Recuperar lo perdido»)
function npJuntar(m){
  const j={app:"biblioteca",version:5,fecha:new Date().toISOString(),libros:[],marcas:[]},ind={};
  if(m.has("base"))Object.assign(j,JSON.parse(m.get("base")));
  j.fecha=j.fecha||new Date().toISOString();
  if(m.has("vocab")){const v=JSON.parse(m.get("vocab"));j.vocab=v.vocab||[];j.vocabBorr=v.vocabBorr||{};if(v.wiki||v.wikiBorr){j.wiki=v.wiki||[];j.wikiBorr=v.wikiBorr||{}}}
  for(const [k,t] of m)if(k.startsWith("i:"))Object.assign(ind,JSON.parse(t));
  const libros=[],marcas=[];
  for(const [k,t] of m)if(k.startsWith("d:")){const v=JSON.parse(t);for(const id of Object.keys(v.libros||{}))libros.push(Object.assign({},v.libros[id],ind[id]||{}));marcas.push(...(v.marcas||[]))}
  j.libros=libros;j.marcas=marcas;return j;
}
// [4 bytes: largo de la cabecera][cabecera JSON][paquetes]
function npEmpaqueta(cab,trozos){
  const c=new TextEncoder().encode(JSON.stringify(cab)),o=new Uint8Array(4+c.length+trozos.reduce((s,t)=>s+t.length,0));
  new DataView(o.buffer).setUint32(0,c.length);o.set(c,4);let p=4+c.length;for(const t of trozos){o.set(t,p);p+=t.length}return o;
}
async function npDesempaqueta(buf){
  const u=new Uint8Array(buf),n=new DataView(u.buffer,u.byteOffset).getUint32(0),cab=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n)));
  let p=4+n;const m=new Map();
  for(const x of cab.partes){if(x.n<0){m.set(x.k,null);continue}m.set(x.k,await nubeDescomprime(u.slice(p,p+x.n)));p+=x.n}
  return {v:cab.v,completo:!!cab.completo,m};
}
// copia de los paquetes del servidor, en este dispositivo («__pv»: la versión del servidor a la que corresponden)
const NPC={db:null,
  abre(){return idbAbre("biblioteca-nube",1,d=>d.createObjectStore("c",{keyPath:"k"}))},
  async todo(){const d=await this.abre();const l=await new Promise((ok,no)=>{const q=d.transaction("c").objectStore("c").getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
    const m=new Map();let pv=0;for(const x of l){if(x.k==="__pv")pv=+x.t||0;else m.set(x.k,x.t)}return {m,pv}},
  async guarda(cambios,pv,todoNuevo){const d=await this.abre(),t=d.transaction("c","readwrite"),s=t.objectStore("c");
    if(todoNuevo)s.clear();for(const [k,v] of cambios){if(v===null)s.delete(k);else s.put({k,t:v})}s.put({k:"__pv",t:String(pv)});
    await new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})},
  async vacia(){try{const d=await this.abre(),t=d.transaction("c","readwrite");t.objectStore("c").clear();await new Promise(ok=>{t.oncomplete=ok;t.onerror=ok})}catch(e){}}
};
// sube los paquetes que difieren de los del servidor; devuelve la versión nueva, la de antes si no había nada, o null si otro se adelantó
async function npSube(local,serv,v,legado){
  const poner=[],quitar=[],trozos=[],cambios=new Map();
  for(const [k,t] of local)if(serv.get(k)!==t){const c=await nubeComprime(t);poner.push({k,n:c.length});trozos.push(c);cambios.set(k,t)}
  for(const k of serv.keys())if(!local.has(k)){quitar.push(k);cambios.set(k,null)}
  if(!poner.length&&!quitar.length&&legado===undefined)return {v,cambios};
  const r=await nubePide("/partes?v="+v+(legado!==undefined?"&legado="+legado:""),{metodo:"PUT",cuerpo:npEmpaqueta({poner,quitar},trozos),cabeceras:{"Content-Type":"application/octet-stream"},espera:60000});
  if(r.status===409)return null;
  if(!r.ok)throw await nubeError(r);
  return {v:(await r.json()).v,cambios};
}

// Llamada en cada cambio guardado (app.js › avisaCambio): sincroniza al rato
/* 3.24: la espera tiene tope. Un cambio de verdad (subrayar, anotar…) sube 15 s después del último y, si no paras, a los 30 s del primero.
   Pasar página o los minutos leídos («lento») suben a los 3 minutos (o al salir) y nunca retrasan lo demás. */
const NUBE_ESPERA={pronto:15000,tope:30000,lento:180000};
function nubePrograma(ms){clearTimeout(NUBE.t);NUBE.prox=Date.now()+ms;NUBE.t=setTimeout(()=>nubeSincronizar(),ms)}
function nubeCambio(lento){
  if(!nubeConectada())return;   // 3.30: también mientras se fusiona: lo que guarda la fusión ya no avisa (DB.put con «_fus»), así que esto es tuyo
  NUBE.sucio=true;store.set("bib.nube-sucio",1);
  const ahora=Date.now(),E=NUBE_ESPERA;
  if(lento===true){if(!(NUBE.prox>ahora))nubePrograma(E.lento)}
  else{NUBE.desde=NUBE.desde||ahora;nubePrograma(Math.max(300,Math.min(E.pronto,NUBE.desde+E.tope-ahora)))}
  nubeChips();
}

function nubeSincronizar(manual){
  if(!nubeConectada())return Promise.resolve(null);
  if(NUBE.corre)return NUBE.corre;
  clearTimeout(NUBE.t);NUBE.prox=0;NUBE.desde=0;
  // si ha fallado, se reintenta cada vez más despacio (15 s, 30 s, 1 min… hasta 5 min) para no gastar batería sin cobertura
  NUBE.corre=nubeVuelta(manual).finally(()=>{NUBE.corre=null;if(NUBE.sucio&&nubeConectada())nubePrograma(NUBE.fallos||NUBE.desde?Math.min(300000,15000*Math.pow(2,NUBE.fallos)):NUBE_ESPERA.lento)});
  return NUBE.corre;
}
async function nubeVuelta(manual){
  const conf=NUBE.conf,cuenta={fichas:0,nuevas:0,cambiadas:0,quitar:0,fuera:0};let cambioAqui=false,pend=false;
  if(!navigator.onLine){nubeAviso("Sin conexión: se sincronizará cuando vuelva.");if(manual)toast("Sin conexión");return null}
  if(dispMarca())NUBE.sucio=true;   // 3.11: este dispositivo se apunta en la lista de dispositivos conectados
  try{
    for(let intento=0;intento<4;intento++){
      const sucio=NUBE.sucio||!!store.get("bib.nube-sucio",0)||!conf.v;
      /* 2.21.1: «hay cambios sin subir» solo se apaga cuando la subida ha ido bien. Antes se apagaba aquí y, si fallaba la red
         antes de subir, el cambio se quedaba sin subir hasta el siguiente cambio. En memoria sí se apaga, para ver si llega otro mientras tanto. */
      pend=pend||sucio;NUBE.sucio=false;
      nubeAviso("Sincronizando…");
      let r=await nubePide("/info");if(!r.ok)throw await nubeError(r);
      const info=await r.json(),enServidor=new Set(info.libros.map(l=>l.id));
      let v=info.v,j=null;
      // 2.24: servidor con el estado partido (o que sabe partirlo): paquetes. Un servidor sin actualizar (sin «pv»), como antes.
      const conPartes=info.pv!==undefined;
      let np=null;
      if(conPartes&&info.partes){
        np=await NPC.todo();if(np.pv!==(conf.pv||0)||!conf.pv)np={m:new Map(),pv:0};   // si la copia no cuadra, se pide todo
        if(info.pv!==np.pv){
          r=await nubePide("/partes?desde="+np.pv,{espera:60000});if(!r.ok)throw await nubeError(r);
          const x=await npDesempaqueta(await r.arrayBuffer());
          const m=x.completo?new Map():new Map(np.m);for(const [k,t] of x.m){if(t===null)m.delete(k);else m.set(k,t)}
          await NPC.guarda(x.completo?m:x.m,x.v,x.completo);np={m,pv:x.v};conf.pv=x.v;nubeGuarda();
          j=npJuntar(m);
        }
      }
      // 1) traer lo del servidor si ha cambiado (estado de un solo documento: servidor sin partir todavía)
      else if(info.v!==conf.v){
        r=await nubePide("/estado");if(!r.ok)throw await nubeError(r);
        if(r.status===200){v=+r.headers.get("X-Version")||info.v;j=JSON.parse(await nubeDescomprime(await r.arrayBuffer()));if(j.app!=="biblioteca"||!Array.isArray(j.marcas))j=null}
      }
      if(j){
        {
          const f=await fusionarDatos(j);
          cuenta.fichas+=f.fichas||0;cuenta.nuevas+=f.nuevas.length;cuenta.cambiadas+=f.cambiadas.length;cuenta.quitar+=f.quitar.length;cuenta.fuera+=f.fuera;
          if(f.fichas||f.nuevas.length||f.cambiadas.length||f.quitar.length||f.fuera)cambioAqui=true;
        }
      }
      // 2) los libros que se quitaron a propósito se borran también del servidor (de cuando se subían, hasta la 2.8)
      const fuera=store.get("bib.fuera",{}),locales=new Set((await DB.todos("libros")).map(l=>l.id));
      for(const id of enServidor)if(fuera[id]&&!locales.has(id)){const rd=await nubePide("/libro/"+id,{metodo:"DELETE"});if(!rd.ok)throw await nubeError(rd)}
      // 3) subir lo que el servidor no tiene
      if(conPartes&&!info.partes){
        // primer dispositivo con la 2.24: pasa el estado a paquetes (antes, una copia automática por si acaso)
        await segCopia("antes");
        const s=await npSube(await npPartirA(await datosCopia()),new Map(),0,info.v);
        if(!s){NUBE.sucio=true;continue}                    // otro se adelantó: volver a empezar, ya con paquetes
        await NPC.guarda(s.cambios,s.v,true);conf.pv=s.v;v=info.v;
      }
      else if(conPartes){
        if(sucio||!conf.pv){
          const s=await npSube(await npPartirA(await datosCopia()),np.m,np.pv);
          if(!s){NUBE.sucio=true;continue}
          if(s.v!==np.pv)await NPC.guarda(s.cambios,s.v,false);
          conf.pv=s.v;
        }else conf.pv=np.pv;
        v=info.v;
      }
      else if(sucio){
        const cuerpo=await nubeComprime(JSON.stringify(await datosCopia()));
        r=await nubePide("/estado?v="+v,{metodo:"PUT",cuerpo,cabeceras:{"Content-Type":"application/octet-stream"}});
        if(r.status===409){NUBE.sucio=true;continue}          // otro dispositivo se adelantó: fusionar otra vez
        if(!r.ok){NUBE.sucio=true;store.set("bib.nube-sucio",1);throw await nubeError(r)}
        v=(await r.json()).v;
      }
      pend=false;if(!NUBE.sucio)store.set("bib.nube-sucio",0);NUBE.fallos=0;nubeFallo(null);
      conf.v=v;nubeGuarda();store.set("bib.nube-ultima",Date.now());
      nubeAviso(nubeTextoEstado());
      if(info.clave2!==undefined)await nubePasaHuella(info).catch(()=>{});   // 3.24
      if(typeof lnTrasSincro==="function")setTimeout(lnTrasSincro,cambioAqui?1500:200);   // 3.15: libros en tu nube
      if(cambioAqui){await renderBiblio();if(typeof carpCambio==="function")carpCambio()}
      const pl=(n,s,p)=>n+" "+(n===1?s:p),partes=[];
      if(cuenta.fichas)partes.push(pl(cuenta.fichas,"libro de otro dispositivo","libros de otros dispositivos"));
      if(cuenta.nuevas)partes.push(pl(cuenta.nuevas,"subrayado nuevo","subrayados nuevos"));
      if(cuenta.cambiadas)partes.push(pl(cuenta.cambiadas,"nota puesta al día","notas puestas al día"));
      if(cuenta.quitar)partes.push(pl(cuenta.quitar,"subrayado borrado","subrayados borrados"));
      if(cuenta.fuera)partes.push(pl(cuenta.fuera,"libro quitado","libros quitados"));
      if(partes.length)toast("Sincronizado: "+partes.join(", "));
      else if(manual)toast("✓ Todo está al día en tus dispositivos");
      return cuenta;
    }
    throw new Error("Otro dispositivo está guardando a la vez. Se reintentará en un momento.");
  }catch(e){
    const t=e.codigo==="clave"?"La clave no es correcta: vuelve a conectar este dispositivo en Ajustes.":e.codigo==="demasiados"||e.codigo==="actualiza"?e.message:e.name==="AbortError"?"El servidor no responde. Se reintentará más tarde.":(e.message||"No se ha podido sincronizar.");
    nubeAviso(t);if(manual)toast(t);
    if(e.codigo==="clave"){NUBE.conf=null;nubeGuarda();if(typeof LN!=="undefined")LN.parar=true}   // 3.15: la llave se queda (al volver a conectar con la clave nueva pasa a «de antes»)
    if(pend){NUBE.sucio=true;store.set("bib.nube-sucio",1)}
    NUBE.sucio=NUBE.sucio||!!store.get("bib.nube-sucio",0);
    NUBE.fallos=Math.min(NUBE.fallos+1,6);nubeFallo(e.codigo==="clave"?"clave":e.codigo==="grande"?"grande":"red",t);
    return null;
  }
}
/* ---------- Aviso en la biblioteca cuando la sincronización lleva tiempo fallando (2.21.1) ----------
   Antes el fallo solo se veía en Ajustes. «bib.nube-fallo» = {t: desde cuándo falla, tipo: clave | grande | red, m: mensaje}. */
function nubeFallo(tipo,m){
  if(!tipo){if(store.get("bib.nube-fallo",null)){store.set("bib.nube-fallo",null);nubeAvisoBiblio()}return}
  const f=store.get("bib.nube-fallo",null);
  store.set("bib.nube-fallo",{t:f&&f.t?f.t:Date.now(),tipo,m:String(m||"").slice(0,200)});nubeAvisoBiblio();
}
function nubeAvisoBiblio(){
  const c=document.getElementById("aviso-nube");if(!c)return;
  const f=store.get("bib.nube-fallo",null),D=864e5;
  // un fallo de red suelto no se avisa (se reintenta solo); la clave o el tamaño no se arreglan solos y se avisan en seguida
  if(!f||(f.tipo==="red"&&(!nubeConectada()||Date.now()-f.t<D))){c.innerHTML="";return}
  const dias=Math.floor((Date.now()-f.t)/D),desde=dias<=1?"desde ayer":"desde hace "+dias+" días";
  const html=f.tipo==="clave"?[`⚠ Este dispositivo ha dejado de sincronizarse: su clave ya no vale.`,`Lo que subrayas aquí se guarda aquí, pero no llega a tus otros dispositivos. Vuelve a conectarlo en Ajustes.`,`<button class="btn" data-nb="ajustes">Abrir Ajustes</button>`]
    :f.tipo==="grande"?[`⚠ No se puede sincronizar: tus subrayados y notas ocupan más de lo que admite tu servidor.`,`Siguen guardados en este dispositivo, pero no llegan a los demás. Guarda una copia de seguridad en Ajustes.`,`<button class="btn" data-nb="ajustes">Abrir Ajustes</button>`]
    :[`⚠ Sin sincronizar ${desde}.`,`${esc(f.m||"No se llega a tu servidor.")} Lo que subrayas se guarda en este dispositivo y se subirá cuando vuelva a funcionar.`,`<button class="btn" data-nb="ya">Reintentar</button>`];
  c.innerHTML=`<div class="aviso" role="note"><div><b>${html[0]}</b><br>${html[1]}</div>${html[2]}<button class="x" data-nb="x" aria-label="Ocultar este aviso">×</button></div>`;
}
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("[data-nb]");if(!b)return;
  if(b.dataset.nb==="ajustes")abrirAjustes();
  else if(b.dataset.nb==="ya"){b.disabled=true;await nubeSincronizar(true);nubeAvisoBiblio()}
  else{const f=store.get("bib.nube-fallo",null);if(f&&f.tipo==="red"){f.t=Date.now();store.set("bib.nube-fallo",f)}else store.set("bib.nube-fallo",null);nubeAvisoBiblio()}});
function nubeTextoEstado(){
  const u=store.get("bib.nube-ultima",0);if(!u)return "Conectado. Aún no se ha sincronizado.";
  const d=new Date(u),hoy=new Date().toDateString()===d.toDateString();
  return ((NUBE.sucio||store.get("bib.nube-sucio",0))?"Última sincronización: ":"✓ Sincronizado ")+(hoy?"hoy a las "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}):"el "+d.toLocaleDateString("es-ES",{day:"numeric",month:"long"})+" a las "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}))+".";
}

/* ---------- Historial del servidor (2.8): versiones anteriores del estado, para «Recuperar lo perdido» ---------- */
async function nubeHistorial(){
  const r=await nubePide("/historial");if(!r.ok)throw await nubeError(r);
  return (await r.json()).versiones||[];
}
async function nubeEstadoDe(v){
  const r=await nubePide("/historial/"+v,{espera:60000});if(!r.ok)throw await nubeError(r);
  const vs=await nubeHistorial().catch(()=>[]),f=(vs.find(x=>x.v===v)||{}).fecha;
  // versión del estado partido (2.24): paquetes que hay que juntar
  if(r.headers.get("X-Formato")==="partes"){const x=await npDesempaqueta(await r.arrayBuffer());const m=new Map();for(const [k,t] of x.m)if(t!==null)m.set(k,t);return {j:npJuntar(m),fecha:f}}
  return {j:JSON.parse(await nubeDescomprime(await r.arrayBuffer())),fecha:f};
}

/* ---------- Libros que aún guarda el servidor (2.11): limpiar Cloudflare sin riesgo ---------- */
// Un libro del servidor solo se puede borrar si ESTE dispositivo tiene su archivo y es idéntico (misma huella): así nunca se pierde el único ejemplar.
async function nubeLibrosEstado(){
  const r=await nubePide("/info");if(!r.ok)throw await nubeError(r);
  const salida=[];
  for(const s of (await r.json()).libros||[]){
    const m=await DB.get("libros",s.id).catch(()=>null);let aqui=false;
    try{const a=await DB.get("archivos",s.id);if(a&&a.size)aqui=(await hashDe(await a.arrayBuffer()))===s.id}catch(e){}
    salida.push({id:s.id,tam:s.tam,titulo:m&&m.titulo?m.titulo:"",aqui});
  }
  return salida;
}
const nubeMB=n=>(n/1048576).toLocaleString("es-ES",{maximumFractionDigits:1})+" MB";
async function nubeVerLibros(){
  const h=abrirHoja("Libros de antes de la 2.9",`<p class="hint" role="status">Mirando qué hay en tu servidor…</p><div id="nl"></div>`,`<button class="btn primario block" data-cerrar="1">Cerrar</button>`);
  const cont=h.querySelector("#nl"),est=h.querySelector("[role=status]");
  let lista;
  try{lista=await nubeLibrosEstado()}catch(e){est.textContent=e.name==="AbortError"||e instanceof TypeError?"No se llega al servidor. Comprueba la conexión.":(e.message||"No se ha podido consultar el servidor.");return}
  if(!lista.length){const nn=typeof lnLista==="function"?Object.keys(lnLista()).length:0;
    est.textContent="✓ No queda ninguno de los libros que se subían sin cifrar antes de la 2.9. Está limpio."+(nn?` Los de «Libros en tu nube» (${nn===1?"1 libro":nn.toLocaleString("es-ES")+" libros"}, cifrados) son otra cosa: siguen ahí y no se tocan.`:"");return}
  const listos=lista.filter(x=>x.aqui),faltan=lista.filter(x=>!x.aqui);
  est.textContent="Desde la 2.9 los libros ya no hacen falta en el servidor. Estos siguen ahí, ocupando sitio. Solo se pueden borrar los que ya tienes en este dispositivo, comprobados uno a uno; así nunca te quedas sin ellos.";
  cont.innerHTML=`<ul class="lista-n">${lista.map(x=>`<li><b>${esc(x.titulo||"Libro que no está en este dispositivo")}</b> · ${nubeMB(x.tam)}<br><span class="hint">${x.aqui?"✓ Lo tienes aquí, idéntico: se puede borrar del servidor.":"Aún no lo tienes aquí: no se borra. Tócalo en la biblioteca y elige su archivo (o «Bajarlo de tu servidor») y vuelve."}</span></li>`).join("")}</ul>
    ${listos.length?`<button class="btn block peligro" data-nl="borrar">Borrar del servidor ${listos.length===1?"el libro que ya tengo aquí":"los "+listos.length+" libros que ya tengo aquí"}</button>`:""}`;
  const b=cont.querySelector("[data-nl=borrar]");if(!b)return;
  b.addEventListener("click",()=>{
    const tot=listos.reduce((a,x)=>a+x.tam,0);
    const h2=abrirHoja("¿Borrar de tu servidor?",`<p>Se borrará${listos.length===1?"":"n"} de Cloudflare ${listos.length===1?"la copia de":"las copias de"}:</p><ul class="lista-n">${listos.map(x=>`<li><b>${esc(x.titulo||"Libro")}</b> · ${nubeMB(x.tam)}</li>`).join("")}</ul>
      <p>Comprobado: ${listos.length===1?"el archivo de este dispositivo es idéntico":"los archivos de este dispositivo son idénticos"} (misma huella). Siguen aquí, con todos sus subrayados, notas y marcadores, que no se tocan. En tus otros dispositivos saldrán en gris hasta que elijas su archivo (el de iCloud Drive, por ejemplo). Se liberan ${nubeMB(tot)}.</p>`,
      `<button class="btn block peligro" data-nl="si">Sí, borrar del servidor</button><button class="btn block" data-nl="copia" style="margin-top:8px">Guardar antes una copia de ${listos.length===1?"este archivo":"estos archivos"}</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
    h2.addEventListener("click",async e=>{
      const x=e.target.closest("[data-nl]");if(!x)return;
      if(x.dataset.nl==="copia"){
        for(const l of listos){const a=await DB.get("archivos",l.id),m=await DB.get("libros",l.id).catch(()=>null);if(!a)continue;
          const u=URL.createObjectURL(a),el=document.createElement("a");el.href=u;el.download=(m&&m.archivo)||((l.titulo||l.id)+".epub");document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
        toast("Copia guardada en Descargas");return}
      if(x.dataset.nl!=="si")return;
      x.disabled=true;x.textContent="Borrando…";let n=0;
      try{
        for(const l of listos){
          // última comprobación justo antes de borrar: el archivo de aquí sigue ahí y su huella coincide
          const a=await DB.get("archivos",l.id);
          if(!a||(await hashDe(await a.arrayBuffer()))!==l.id)throw new Error("El archivo de «"+(l.titulo||"un libro")+"» ya no está en este dispositivo. No se ha borrado nada más.");
          const rd=await nubePide("/libro/"+l.id,{metodo:"DELETE"});if(!rd.ok)throw await nubeError(rd);n++}
        cerrarHoja(true);toast(n===1?"Libro borrado del servidor":n+" libros borrados del servidor");nubeVerLibros();
      }catch(err){x.disabled=false;x.textContent="Sí, borrar del servidor";toast((n?n+" borrados. ":"")+(err.message||"No se ha podido borrar"))}
    });
  });
}

/* ---------- Ajustes › Sincronizar ---------- */
function nubeAjustesHTML(){
  const titulo=`<h3>Sincronizar</h3>`;
  if(nubeConectada())return titulo+`<p class="hint">Tus subrayados, notas, marcadores y por dónde vas son los mismos en todos los dispositivos conectados con tu clave. ${typeof LN!=="undefined"&&LN.llave&&!LN.sinR2?"Los archivos de los libros van aparte, cifrados: están en «Libros en tu nube».":"Los archivos de los libros van aparte: con «Libros en tu nube» se guardan cifrados en tu servidor y se bajan solos; sin activarlo, en cada dispositivo eliges tú el archivo (de iCloud Drive, por ejemplo)."}</p>
    <p class="nube-est" id="n-est" role="status">${esc(NUBE.corre?NUBE.estado||"Sincronizando…":NUBE.estado&&!/^✓/.test(NUBE.estado)?NUBE.estado:nubeTextoEstado())}</p>
    ${nubeEstadoHTML()}
    <div class="fila"><button class="btn" data-x="n-ya"><span data-i="sincro"></span>Sincronizar ahora</button><button class="btn" data-x="n-salir">Desconectar este dispositivo</button></div>
    <button class="btn block" data-x="n-libros" style="margin-top:8px">${icono("escoba")}Limpiar los libros de antes de la 2.9</button>
    ${nubeClaveHTML()}`;
  return titulo+`<p class="hint">Ten los mismos subrayados, notas, marcadores y página en el iPhone, el iPad y el Mac. Después, si quieres, puedes guardar también los libros, cifrados. Se guardan en tu propio servidor de Cloudflare, protegidos con una clave que solo sabes tú. Pon la misma clave en cada dispositivo.</p>
    <label class="hint" for="n-clave">Clave de tu biblioteca. Si es el primer dispositivo, elige una de ${CLAVE_MIN} caracteres o más: por ejemplo, cuatro palabras que recuerdes («gato negro sobre libros»).</label>
    <input type="password" id="n-clave" autocomplete="current-password" autocapitalize="off" spellcheck="false" minlength="8">
    <p class="nube-est" id="n-est" role="status"></p>
    <button class="btn block" data-x="n-conectar">Conectar este dispositivo</button>
    <details class="nube-av"><summary>Dirección del servidor</summary><label class="hint" for="n-url">Solo hay que cambiarla si tu servidor tiene otra dirección.</label><input type="text" id="n-url" inputmode="url" autocapitalize="off" spellcheck="false" value="${esc((NUBE.conf&&NUBE.conf.url)||store.get("bib.nube-url",NUBE_SERVIDOR))}"></details>`;
}
async function nubeAjustesAccion(x,h,b){
  const est=t=>{const e=h.querySelector("#n-est");if(e)e.textContent=t};
  if(x==="n-libros"){nubeVerLibros();return}
  if(x==="n-nombre"){const i=h.querySelector("#n-nombre"),v=String(i.value||"").replace(/\s+/g," ").trim().slice(0,30);store.set("bib.disp-nombre",v===DISP?"":v);dispMarca(true);nubeCambio();
    const l=h.querySelector("#n-disps");if(l)l.outerHTML=nubeDispsHTML();iconos(h);toast("Nombre guardado: «"+dispNombre()+"»");return}
  if(x==="n-olvida"&&b&&b.dataset.id){const id=b.dataset.id,d=dispsTodos(),antes=d[id];if(!antes)return;delete d[id];store.set("bib.disps",d);
    const bo=store.get("bib.disps-borr",{});bo[id]=Date.now();store.set("bib.disps-borr",bo);nubeCambio();
    const l=h.querySelector("#n-disps");if(l)l.outerHTML=nubeDispsHTML();
    toast("«"+antes.n+"» quitado de la lista. Si vuelve a sincronizarse, volverá a salir.");return}
  if(x==="n-clave-cambia"){await nubeCambiaClave(h);return}
  if(x==="n-ya"){await nubeSincronizar(true);est(NUBE.estado||nubeTextoEstado());return}
  if(x==="n-salir"){
    NUBE.conf=null;nubeGuarda();store.set("bib.nube-ultima",0);NUBE.estado="";nubeFallo(null);await NPC.vacia();if(typeof lnOlvidaLlave==="function")await lnOlvidaLlave();
    cerrarHoja(true);abrirAjustes();toast("Desconectado. Lo que hay en este dispositivo se queda aquí.");return}
  if(x==="n-conectar"||x==="n-nueva"){
    const clave=h.querySelector("#n-clave").value,url=h.querySelector("#n-url").value.trim();
    if(clave.length<8){est("La clave tiene que tener al menos 8 caracteres.");h.querySelector("#n-clave").focus();return}
    if(!/^https:\/\/[^\s/]+\.[^\s/]+|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(url)){est("La dirección del servidor no es válida.");return}
    if(!navigator.onLine){est("Sin conexión: conéctate a internet para enlazar este dispositivo.");return}
    let conf={url,token:"",v:0,lc:clave.length>=CLAVE_MIN?1:0};const b=h.querySelector("[data-x=n-conectar],[data-x=n-nueva]");
    est("Conectando…");b.disabled=true;
    try{
      conf.token=await nubeTokenDe(clave);conf.tk=2;conf.tkT=Date.now();
      let r=await nubePide("/info",{cabeceras:x==="n-nueva"?{"X-Nueva":"1"}:{}},conf),e0=r.ok?null:await nubeError(r);
      // una biblioteca conectada antes de la 3.24: el servidor aún solo conoce la huella de antes
      if(e0&&e0.codigo==="clave"){const c1={...conf,token:await nubeToken(clave)};delete c1.tk;delete c1.tkT;const r1=await nubePide("/info",{},c1);if(r1.ok){r=r1;conf=c1;e0=null}else e0=await nubeError(r1)}
      if(e0){const e=e0;
        if(e.codigo==="sin-clave"){
          // 2.23: la clave de una biblioteca nueva, más larga (la dirección del servidor es pública)
          if(clave.length<CLAVE_MIN){est(`Es el primer dispositivo que conectas, así que esta clave será la de tu biblioteca. Usa una de ${CLAVE_MIN} caracteres o más: por ejemplo, cuatro palabras que recuerdes.`);h.querySelector("#n-clave").focus();return}
          est("Es el primer dispositivo que conectas: esta clave quedará como la de tu biblioteca. Si es la que quieres, pulsa el botón otra vez.");b.dataset.x="n-nueva";b.textContent="Sí, usar esta clave para mi biblioteca";return}
        throw e}
      store.set("bib.nube-url",url);NUBE.conf=conf;nubeGuarda();if(typeof lnLlaveDeClave==="function")await lnLlaveDeClave(clave);NUBE.sucio=true;NUBE.fallos=0;nubeFallo(null);await NPC.vacia();
      cerrarHoja(true);abrirAjustes();await nubeSincronizar(true);
      const e2=document.getElementById("n-est");if(e2)e2.textContent=NUBE.estado;
    }catch(e){est(e.codigo==="clave"?"Esa clave no es la de tu biblioteca. Usa la misma que pusiste en tu primer dispositivo.":e.codigo==="demasiados"?e.message:e.name==="AbortError"||e instanceof TypeError?"No se llega al servidor. Comprueba la conexión y la dirección.":e.message)}
    finally{b.disabled=false}
  }
}

/* ---------- Cambiar la clave (2.23) ----------
   La app no guarda la clave, solo su huella: de lo conectado antes de la 2.23 no se sabe si es corta, y se recomienda sin más.
   Al cambiarla, los demás dispositivos dejan de sincronizar y sale el aviso para volver a conectarlos (no se pierde nada:
   lo de cada uno se queda allí y se une al volver a conectar). */
function nubeClaveHTML(){
  const lc=NUBE.conf&&NUBE.conf.lc;
  const aviso=lc===0?`<p class="hint"><b>Tu clave tiene menos de ${CLAVE_MIN} caracteres.</b> Conviene cambiarla por una más larga: la dirección de tu servidor está en el código de la app, que es público.</p>`
    :lc===1?"":`<p class="hint">Si tu clave tiene menos de ${CLAVE_MIN} caracteres, conviene cambiarla por una más larga (por ejemplo, cuatro palabras que recuerdes): la dirección de tu servidor está en el código de la app, que es público.</p>`;
  return `<details class="nube-av"${lc===0?" open":""}><summary>${icono("candado")}Cambiar la clave</summary>${aviso}
    <label class="hint" for="n-clave1">Clave nueva (${CLAVE_MIN} caracteres o más)</label>
    <input type="password" id="n-clave1" autocomplete="new-password" autocapitalize="off" spellcheck="false" minlength="${CLAVE_MIN}">
    <label class="hint" for="n-clave2">Repite la clave nueva</label>
    <input type="password" id="n-clave2" autocomplete="new-password" autocapitalize="off" spellcheck="false" minlength="${CLAVE_MIN}">
    <p class="hint">Después tendrás que volver a conectar tus otros dispositivos con la clave nueva (les saldrá un aviso). No se pierde nada: lo de cada uno se une al volver a conectarlo.</p>
    <p class="nube-est" id="n-est2" role="status"></p>
    <button class="btn block" data-x="n-clave-cambia">Cambiar la clave</button></details>`;
}
async function nubeCambiaClave(h){
  const est=t=>{const e=h.querySelector("#n-est2");if(e)e.textContent=t};
  const c1=h.querySelector("#n-clave1").value,c2=h.querySelector("#n-clave2").value;
  if(c1.length<CLAVE_MIN){est(`La clave nueva tiene que tener al menos ${CLAVE_MIN} caracteres.`);h.querySelector("#n-clave1").focus();return}
  if(c1!==c2){est("Las dos claves no coinciden.");h.querySelector("#n-clave2").focus();return}
  if(!navigator.onLine){est("Sin conexión: hace falta internet para cambiar la clave.");return}
  const b=h.querySelector("[data-x=n-clave-cambia]");b.disabled=true;est("Cambiando…");
  try{
    const nuevo=await nubeTokenDe(c1);
    if(nuevo===NUBE.conf.token||await nubeToken(c1)===NUBE.conf.token){est("Es la misma clave que ya tienes.");return}
    const r=await nubePide("/clave",{metodo:"PUT",cuerpo:JSON.stringify({nuevo}),cabeceras:{"Content-Type":"application/json"}});
    if(!r.ok)throw await nubeError(r);
    NUBE.conf.token=nuevo;NUBE.conf.tk=2;NUBE.conf.tkT=Date.now();NUBE.conf.lc=1;nubeGuarda();if(typeof lnLlaveDeClave==="function")await lnLlaveDeClave(c1);
    cerrarHoja(true);abrirAjustes();toast("Clave cambiada. Vuelve a conectar tus otros dispositivos con la clave nueva.");
  }catch(e){est(e.codigo==="clave"?"La clave de este dispositivo ya no vale: vuelve a conectarlo antes de cambiarla.":e.name==="AbortError"||e instanceof TypeError?"No se llega al servidor. Comprueba la conexión.":e.message)}
  finally{b.disabled=false}
}

/* ---------- Cuándo se sincroniza ---------- */
if(nubeConectada())setTimeout(()=>nubeSincronizar(),1500);
nubeAvisoBiblio();
document.addEventListener("visibilitychange",()=>{
  if(!nubeConectada())return;
  if(document.visibilityState==="visible"){if(Date.now()-store.get("bib.nube-ultima",0)>20000)nubeSincronizar()}
  else if(NUBE.sucio)nubeSincronizar();          // al salir de la app, sube lo pendiente
});
addEventListener("online",()=>{if(nubeConectada())nubeSincronizar()});
setInterval(()=>{if(nubeConectada()&&document.visibilityState==="visible"&&Date.now()-store.get("bib.nube-ultima",0)>180000)nubeSincronizar()},60000);

/* ---------- 3.11: el estado de la sincronización, a la vista ----------
   «Al día», «Sincronizando…», «Cambios por subir» o «Sin sincronizar desde…», con la hora de la última vez que fue bien.
   Sale abajo en la barra lateral (pantallas anchas) y al final de Inicio; al tocarlo se abre Ajustes › Sincronizar.
   Dispositivos conectados: cada uno se apunta en «bib.disps» = {id: {n: nombre, t: cuándo se sincronizó, ver: versión}}
   como mucho cada 6 horas (o al cambiar de nombre o de versión) y la lista viaja en el paquete «base».
   Al fusionar gana la fecha más reciente; los quitados de la lista van en «bib.disps-borr» (id → fecha) y vuelven si se
   sincronizan después. El nombre de cada uno es el tipo (iPhone, iPad, Mac…) o el que le pongas en Ajustes. */
const DISPS_CADA=6*3600e3;
const dispNombre=()=>store.get("bib.disp-nombre","")||DISP;
function dispsTodos(){const v=store.get("bib.disps",{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}
function dispMarca(forzar){
  if(!nubeConectada())return false;
  const d=dispsTodos(),y=d[DISP_ID],n=dispNombre(),ahora=Date.now();
  if(!forzar&&y&&y.n===n&&y.ver===VERSION&&ahora-(+y.t||0)<DISPS_CADA)return false;
  d[DISP_ID]={n,t:ahora,ver:VERSION,...(NUBE.conf.tk===2?{tk:2}:{})};store.set("bib.disps",d);return true;
}
function dispsFusiona(l,b){
  const d=dispsTodos(),bo=store.get("bib.disps-borr",{});let c=false;
  if(b&&typeof b==="object")for(const [id,ts] of Object.entries(b))if(+ts>(bo[id]||0)){bo[id]=+ts;c=true}
  if(l&&typeof l==="object")for(const [id,x] of Object.entries(l)){if(!x||!(+x.t>0)||id===DISP_ID)continue;
    if(!d[id]||+x.t>(+d[id].t||0)){d[id]={n:String(x.n||"").slice(0,30)||"Dispositivo",t:+x.t,ver:String(x.ver||"").slice(0,12),...(x.tk===2?{tk:2}:{})};c=true}}
  for(const id of Object.keys(d))if(id!==DISP_ID&&bo[id]&&bo[id]>=(+d[id].t||0)){delete d[id];c=true}
  if(c){store.set("bib.disps",d);store.set("bib.disps-borr",bo)}
}
// «hace un momento», «hace 5 min», «hoy a las 9:05», «ayer a las 22:10», «el 3 de diciembre»
function haceCuanto(t){
  const s=(Date.now()-t)/1000,d=new Date(t),h=d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
  if(s<60)return "hace un momento";if(s<3600)return "hace "+Math.floor(s/60)+" min";
  const hoy=new Date();if(d.toDateString()===hoy.toDateString())return "hoy a las "+h;
  const ay=new Date(hoy);ay.setDate(hoy.getDate()-1);if(d.toDateString()===ay.toDateString())return "ayer a las "+h;
  return "el "+d.toLocaleDateString("es-ES",d.getFullYear()===hoy.getFullYear()?{day:"numeric",month:"long"}:{day:"numeric",month:"long",year:"numeric"});
}
// cuándo se vio por última vez otro dispositivo (se apunta cada 6 horas como mucho: se dice por días)
function vistoCuando(t){
  const dd=Math.floor((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);
  return dd<=0?"hoy":dd===1?"ayer":dd<30?"hace "+dd+" días":"hace más de un mes";
}
const otrosDisps=()=>Object.entries(dispsTodos()).filter(([id,x])=>id!==DISP_ID&&Date.now()-(+x.t||0)<30*864e5).map(([id,x])=>({id,...x})).sort((a,b)=>b.t-a.t);
// estado en pocas palabras: {k: al-dia | sincro | pend | fallo, t: texto, sub: detalle}
function nubeResumen(){
  if(!nubeConectada())return null;
  const u=store.get("bib.nube-ultima",0),f=store.get("bib.nube-fallo",null),pend=NUBE.sucio||!!store.get("bib.nube-sucio",0);
  const otros=otrosDisps().map(x=>x.n),con=otros.length?"con "+(otros.length===1?otros[0]:otros.slice(0,-1).join(", ")+" y "+otros[otros.length-1]):"";
  if(NUBE.corre)return {k:"sincro",t:"Sincronizando…",sub:con};
  if(f&&f.tipo!=="red")return {k:"fallo",t:f.tipo==="clave"?"Sin sincronizar: la clave ya no vale":"Sin sincronizar: no cabe en tu servidor",sub:"Toca para verlo"};
  if(f&&Date.now()-f.t>36e5)return {k:"fallo",t:"Sin sincronizar desde "+haceCuanto(f.t),sub:u?"Última vez bien: "+haceCuanto(u):""};
  if(pend)return {k:"pend",t:navigator.onLine?"Cambios de este "+DISP+" por subir":"Sin conexión: cambios por subir",sub:u?"Última vez: "+haceCuanto(u):""};
  if(!u)return {k:"pend",t:"Aún sin sincronizar",sub:""};
  return {k:"al-dia",t:"Sincronizado "+haceCuanto(u),sub:con};
}
const NUBE_ICO={"al-dia":"✓",sincro:"↻",pend:"↑",fallo:"⚠"};
function nubeChipHTML(r,clase){
  return `<button class="nube-chip ${clase} nc-${r.k}" data-nubechip><span class="nc-i" aria-hidden="true">${NUBE_ICO[r.k]}</span><span class="nc-t"><b>${esc(r.t)}</b>${r.sub?`<small>${esc(r.sub)}</small>`:""}</span></button>`;
}
function nubeChips(){
  const r=nubeResumen();
  if(typeof ajRefresca==="function")ajRefresca("Sincronizar");
  for(const [sel,cl] of [["#lat-nube","nc-lat"],["#ini-nube","nc-ini"]]){const e=document.querySelector(sel);if(!e)continue;
    const html=r?nubeChipHTML(r,cl):"";if(e.dataset.h!==html){e.dataset.h=html;e.innerHTML=html}}
}
function abrirAjustesNube(){
  abrirAjustes();
  const d=[...document.querySelectorAll("#sheet details.aj-d")].find(x=>(x.querySelector(".aj-t")||{}).textContent==="Sincronizar");
  if(d){d.open=true;setTimeout(()=>d.scrollIntoView({block:"start",behavior:"instant"}),60);const s=d.querySelector("summary");if(s)s.focus({preventScroll:true})}
}
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("[data-nubechip]"))abrirAjustesNube()});
// lo que se ve en Ajustes: si queda algo por subir, cuántos libros tienen aquí su archivo y la lista de dispositivos
function nubeDispsHTML(){
  const t0=dispsTodos();if(!t0[DISP_ID])t0[DISP_ID]={n:dispNombre(),t:0,ver:VERSION};   // este, aunque aún no se haya apuntado
  const l=Object.entries(t0).map(([id,x])=>({id,...x})).sort((a,b)=>(b.id===DISP_ID)-(a.id===DISP_ID)||b.t-a.t);
  const u=store.get("bib.nube-ultima",0);
  return `<div id="n-disps"><div class="lab" id="n-dl">Dispositivos conectados</div><ul class="lista-n disps" aria-labelledby="n-dl">${l.map(x=>{const yo=x.id===DISP_ID;
    return `<li><span class="dp-i" aria-hidden="true">${icono(/iPhone|iPad|móvil/i.test(x.n)?"movil":"libros")}</span><span class="dp-t"><b>${esc(x.n)}${yo?" (este)":""}</b><small>${yo?(u?"Sincronizado "+haceCuanto(u):"Aún sin sincronizar"):"Se sincronizó "+vistoCuando(x.t)}${x.ver?" · versión "+esc(x.ver):""}</small></span>${yo?"":`<button class="btn" data-x="n-olvida" data-id="${esc(x.id)}" aria-label="Quitar «${esc(x.n)}» de la lista">Quitar</button>`}</li>`}).join("")||`<li class="hint">Aún no se ha apuntado ninguno: aparecen al sincronizar.</li>`}</ul>
    <div class="busca-f"><input type="text" id="n-nombre" maxlength="30" value="${esc(dispNombre())}" aria-label="Nombre de este dispositivo" autocomplete="off" enterkeyhint="done"><button class="btn" data-x="n-nombre">Cambiar nombre</button></div>
    <p class="hint">El nombre sirve para distinguir este dispositivo de los demás (por ejemplo, «Mac del despacho»).</p></div>`;
}
function nubeEstadoHTML(){
  const pend=NUBE.sucio||!!store.get("bib.nube-sucio",0),con=LIBROS.filter(m=>!m.sinArchivo).length;
  return `<ul class="lista-n nube-sit">
    <li><span aria-hidden="true">${pend?"↑":"✓"}</span> ${pend?"Hay cambios de este dispositivo que aún no se han subido. Se suben solos en unos segundos o al volver la conexión.":"Todo lo de este dispositivo está subido."}</li>
    <li><span aria-hidden="true">${icono("libros")}</span> Sin conexión, aquí puedes abrir ${con===LIBROS.length?"todos tus libros":con+" de tus "+LIBROS.length+" libros"} (los que tienen su archivo en este dispositivo)${con<LIBROS.length?". Los demás salen en gris: sus subrayados sí están sincronizados":""}.</li>
  </ul>${nubeDispsHTML()}`;
}
setInterval(()=>{if(document.visibilityState==="visible")nubeChips()},30000);
addEventListener("online",()=>nubeChips());addEventListener("offline",()=>nubeChips());
nubeChips();
