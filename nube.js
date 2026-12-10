/* Biblioteca · sincronización entre dispositivos con tu propio servidor de Cloudflare (carpeta «servidor»).
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.

   Cómo funciona:
   1. Se pide al servidor su versión del estado y la lista de libros (/info).
   2. Si ha cambiado desde la última vez (otro dispositivo guardó algo), se baja el estado y se FUSIONA con lo de aquí
      (la misma fusión de «Recuperar o fusionar una copia»: nada se pisa, gana lo más reciente y se respetan los borrados).
      Los libros que faltan aquí se bajan; los de aquí que faltan allí se suben; los quitados a propósito se quitan.
   3. Si aquí hay cambios, se sube el estado entero comprimido diciendo sobre qué versión se fusionó. Si otro dispositivo
      se ha adelantado (409), se vuelve al paso 1. Así nunca se pierde lo de nadie.
   Se sincroniza al abrir la app, al volver a ella, al recuperar la conexión y unos segundos después de cada cambio. */
"use strict";
const NUBE_SERVIDOR="https://biblioteca-nube.carlos-bd9.workers.dev";
const NUBE_MAX_LIBRO=95*1024*1024;   // el servidor guarda los libros grandes en partes; Cloudflare admite peticiones de hasta 100 MB
const NUBE={conf:store.get("bib.nube",null),corre:null,sucio:false,t:null,fusionando:false,estado:"",grandes:[]};
// conf = {url, token, v}  (token: SHA-256 de la clave; v: versión del servidor con la que está al día este dispositivo)

function nubeConectada(){return !!(NUBE.conf&&NUBE.conf.token&&NUBE.conf.url)}
function nubeGuarda(){store.set("bib.nube",NUBE.conf)}
async function nubeToken(clave){
  const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("biblioteca·"+clave));
  return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,"0")).join("");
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
function nubeAviso(t){NUBE.estado=t;const e=document.getElementById("n-est");if(e)e.textContent=t}

// Llamada en cada cambio guardado (app.js › avisaCambio): sincroniza al rato
function nubeCambio(){
  if(!nubeConectada()||NUBE.fusionando)return;
  NUBE.sucio=true;store.set("bib.nube-sucio",1);
  clearTimeout(NUBE.t);NUBE.t=setTimeout(()=>nubeSincronizar(),15000);
}

function nubeSincronizar(manual){
  if(!nubeConectada())return Promise.resolve(null);
  if(NUBE.corre)return NUBE.corre;
  clearTimeout(NUBE.t);
  NUBE.corre=nubeVuelta(manual).finally(()=>{NUBE.corre=null;if(NUBE.sucio&&nubeConectada()){clearTimeout(NUBE.t);NUBE.t=setTimeout(()=>nubeSincronizar(),15000)}});
  return NUBE.corre;
}
async function nubeVuelta(manual){
  const conf=NUBE.conf,cuenta={bajados:0,subidos:0,nuevas:0,cambiadas:0,quitar:0,fuera:0};let cambioAqui=false;
  if(!navigator.onLine){nubeAviso("Sin conexión: se sincronizará cuando vuelva.");if(manual)toast("Sin conexión");return null}
  try{
    for(let intento=0;intento<4;intento++){
      const sucio=NUBE.sucio||!!store.get("bib.nube-sucio",0)||!conf.v;
      NUBE.sucio=false;store.set("bib.nube-sucio",0);
      nubeAviso("Sincronizando…");
      let r=await nubePide("/info");if(!r.ok)throw await nubeError(r);
      const info=await r.json(),enServidor=new Set(info.libros.map(l=>l.id));
      let v=info.v,j=null;
      const locales0=new Set((await DB.todos("libros")).map(l=>l.id)),fuera0=store.get("bib.fuera",{});
      const faltan=[...enServidor].filter(id=>!locales0.has(id)&&!fuera0[id]);
      // 1) traer lo del servidor si ha cambiado
      if(info.v!==conf.v||faltan.length){
        r=await nubePide("/estado");if(!r.ok)throw await nubeError(r);
        if(r.status===200){v=+r.headers.get("X-Version")||info.v;j=JSON.parse(await nubeDescomprime(await r.arrayBuffer()));if(j.app!=="biblioteca"||!Array.isArray(j.marcas))j=null}
      }
      if(j){
        // libros que faltan aquí (salvo los que alguien quitó después de añadirlos)
        const fuera=Object.assign({},fuera0);for(const [id,ts] of Object.entries(j.fuera||{}))if(+ts>(fuera[id]||0))fuera[id]=+ts;
        const meta=new Map((j.libros||[]).map(l=>[l.id,l]));
        const bajar=[...enServidor].filter(id=>!locales0.has(id)&&!(fuera[id]&&fuera[id]>=((meta.get(id)||{}).anadido||0)));
        NUBE.fusionando=true;
        try{
          for(let i=0;i<bajar.length;i++){
            const id=bajar[i],l=meta.get(id)||{};
            nubeAviso(`Bajando ${bajar.length===1?"un libro":"libro "+(i+1)+" de "+bajar.length}${l.titulo?": «"+l.titulo+"»":""}…`);
            const rb=await nubePide("/libro/"+id,{espera:900000});if(!rb.ok)continue;
            const blob=await rb.blob();
            if(await anadirLibro(new File([blob],(l.titulo||id)+".epub",{type:"application/epub+zip"}),{silencio:true,fondo:true})){cuenta.bajados++;quitaFuera(id)}
          }
          const f=await fusionarDatos(j);
          cuenta.nuevas+=f.nuevas.length;cuenta.cambiadas+=f.cambiadas.length;cuenta.quitar+=f.quitar.length;cuenta.fuera+=f.fuera;
          if(cuenta.bajados||f.nuevas.length||f.cambiadas.length||f.quitar.length||f.fuera)cambioAqui=true;
        }finally{NUBE.fusionando=false}
      }
      // 2) libros: subir los de aquí que faltan allí y quitar allí los quitados a propósito
      const fuera=store.get("bib.fuera",{});NUBE.grandes=[];
      const subir=(await DB.todos("libros")).filter(l=>!enServidor.has(l.id)&&!fuera[l.id]);
      for(let i=0;i<subir.length;i++){
        const l=subir[i],blob=await DB.get("archivos",l.id);if(!blob)continue;
        if(blob.size>NUBE_MAX_LIBRO){NUBE.grandes.push(l.titulo);continue}
        nubeAviso(`Subiendo ${subir.length===1?"un libro":"libro "+(i+1)+" de "+subir.length}: «${l.titulo}»…`);
        const ru=await nubePide("/libro/"+l.id,{metodo:"PUT",cuerpo:blob,espera:900000,cabeceras:{"Content-Type":"application/epub+zip"}});
        if(!ru.ok)throw await nubeError(ru);
        cuenta.subidos++;
      }
      const locales=new Set((await DB.todos("libros")).map(l=>l.id));
      for(const id of enServidor)if(fuera[id]&&!locales.has(id)){const rd=await nubePide("/libro/"+id,{metodo:"DELETE"});if(!rd.ok)throw await nubeError(rd)}
      // 3) subir el estado si aquí hay algo que el servidor no tiene
      if(sucio||cuenta.subidos){
        const cuerpo=await nubeComprime(JSON.stringify(await datosCopia()));
        r=await nubePide("/estado?v="+v,{metodo:"PUT",cuerpo,cabeceras:{"Content-Type":"application/octet-stream"}});
        if(r.status===409){NUBE.sucio=true;continue}          // otro dispositivo se adelantó: fusionar otra vez
        if(!r.ok){NUBE.sucio=true;store.set("bib.nube-sucio",1);throw await nubeError(r)}
        v=(await r.json()).v;
      }
      conf.v=v;nubeGuarda();store.set("bib.nube-ultima",Date.now());
      nubeAviso(nubeTextoEstado());
      if(cambioAqui){await renderBiblio()}
      const pl=(n,s,p)=>n+" "+(n===1?s:p),partes=[];
      if(cuenta.bajados)partes.push(pl(cuenta.bajados,"libro nuevo","libros nuevos"));
      if(cuenta.nuevas)partes.push(pl(cuenta.nuevas,"subrayado nuevo","subrayados nuevos"));
      if(cuenta.cambiadas)partes.push(pl(cuenta.cambiadas,"nota puesta al día","notas puestas al día"));
      if(cuenta.quitar)partes.push(pl(cuenta.quitar,"subrayado borrado","subrayados borrados"));
      if(cuenta.fuera)partes.push(pl(cuenta.fuera,"libro quitado","libros quitados"));
      if(partes.length)toast("Sincronizado: "+partes.join(", "));
      else if(manual)toast("✓ Todo está al día en tus dispositivos");
      if(NUBE.grandes.length&&manual)toast("No se ha subido «"+NUBE.grandes[0]+"»: pasa de 95 MB");
      return cuenta;
    }
    throw new Error("Otro dispositivo está guardando a la vez. Se reintentará en un momento.");
  }catch(e){
    const t=e.codigo==="clave"?"La clave no es correcta: vuelve a conectar este dispositivo en Ajustes.":e.name==="AbortError"?"El servidor no responde. Se reintentará más tarde.":(e.message||"No se ha podido sincronizar.");
    nubeAviso(t);if(manual)toast(t);
    if(e.codigo==="clave"){NUBE.conf=null;nubeGuarda()}
    NUBE.sucio=NUBE.sucio||!!store.get("bib.nube-sucio",0);
    return null;
  }
}
function nubeTextoEstado(){
  const u=store.get("bib.nube-ultima",0);if(!u)return "Conectado. Aún no se ha sincronizado.";
  const d=new Date(u),hoy=new Date().toDateString()===d.toDateString();
  return "✓ Sincronizado "+(hoy?"hoy a las "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}):"el "+d.toLocaleDateString("es-ES",{day:"numeric",month:"long"})+" a las "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}))+"."+
    (NUBE.grandes.length?" No se ha subido «"+NUBE.grandes.join("», «")+"» porque pasa de 95 MB.":"");
}

/* ---------- Historial del servidor (2.8): versiones anteriores del estado, para «Recuperar lo perdido» ---------- */
async function nubeHistorial(){
  const r=await nubePide("/historial");if(!r.ok)throw await nubeError(r);
  return (await r.json()).versiones||[];
}
async function nubeEstadoDe(v){
  const r=await nubePide("/historial/"+v,{espera:60000});if(!r.ok)throw await nubeError(r);
  const vs=await nubeHistorial().catch(()=>[]),f=(vs.find(x=>x.v===v)||{}).fecha;
  return {j:JSON.parse(await nubeDescomprime(await r.arrayBuffer())),fecha:f};
}

/* ---------- Ajustes › Sincronizar entre dispositivos ---------- */
function nubeAjustesHTML(){
  const titulo=`<h3>Sincronizar entre dispositivos</h3>`;
  if(nubeConectada())return titulo+`<p class="hint">Tus libros, subrayados, notas y por dónde vas son los mismos en todos los dispositivos conectados con tu clave.</p>
    <p class="nube-est" id="n-est" role="status">${esc(NUBE.corre?NUBE.estado||"Sincronizando…":NUBE.estado&&!/^✓/.test(NUBE.estado)?NUBE.estado:nubeTextoEstado())}</p>
    <div class="fila"><button class="btn" data-x="n-ya">🔄 Sincronizar ahora</button><button class="btn" data-x="n-salir">Desconectar este dispositivo</button></div>`;
  return titulo+`<p class="hint">Ten los mismos libros, subrayados, notas y página en el iPhone, el iPad y el Mac. Se guardan en tu propio servidor de Cloudflare, protegidos con una clave que solo sabes tú. Pon la misma clave en cada dispositivo.</p>
    <label class="hint" for="n-clave">Clave de tu biblioteca (8 caracteres o más)</label>
    <input type="password" id="n-clave" autocomplete="current-password" autocapitalize="off" spellcheck="false" minlength="8">
    <p class="nube-est" id="n-est" role="status"></p>
    <button class="btn block" data-x="n-conectar">Conectar este dispositivo</button>
    <details class="nube-av"><summary>Dirección del servidor</summary><label class="hint" for="n-url">Solo hay que cambiarla si tu servidor tiene otra dirección.</label><input type="text" id="n-url" inputmode="url" autocapitalize="off" spellcheck="false" value="${esc((NUBE.conf&&NUBE.conf.url)||store.get("bib.nube-url",NUBE_SERVIDOR))}"></details>`;
}
async function nubeAjustesAccion(x,h){
  const est=t=>{const e=h.querySelector("#n-est");if(e)e.textContent=t};
  if(x==="n-ya"){await nubeSincronizar(true);est(NUBE.estado||nubeTextoEstado());return}
  if(x==="n-salir"){
    NUBE.conf=null;nubeGuarda();store.set("bib.nube-ultima",0);NUBE.estado="";
    cerrarHoja(true);abrirAjustes();toast("Desconectado. Lo que hay en este dispositivo se queda aquí.");return}
  if(x==="n-conectar"||x==="n-nueva"){
    const clave=h.querySelector("#n-clave").value,url=h.querySelector("#n-url").value.trim();
    if(clave.length<8){est("La clave tiene que tener al menos 8 caracteres.");h.querySelector("#n-clave").focus();return}
    if(!/^https:\/\/[^\s/]+\.[^\s/]+|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(url)){est("La dirección del servidor no es válida.");return}
    if(!navigator.onLine){est("Sin conexión: conéctate a internet para enlazar este dispositivo.");return}
    const conf={url,token:await nubeToken(clave),v:0},b=h.querySelector("[data-x=n-conectar],[data-x=n-nueva]");
    est("Conectando…");b.disabled=true;
    try{
      const r=await nubePide("/info",{cabeceras:x==="n-nueva"?{"X-Nueva":"1"}:{}},conf);
      if(!r.ok){const e=await nubeError(r);
        if(e.codigo==="sin-clave"){est("Es el primer dispositivo que conectas: esta clave quedará como la de tu biblioteca. Si es la que quieres, pulsa el botón otra vez.");b.dataset.x="n-nueva";b.textContent="Sí, usar esta clave para mi biblioteca";return}
        throw e}
      store.set("bib.nube-url",url);NUBE.conf=conf;nubeGuarda();NUBE.sucio=true;
      cerrarHoja(true);abrirAjustes();await nubeSincronizar(true);
      const e2=document.getElementById("n-est");if(e2)e2.textContent=NUBE.estado;
    }catch(e){est(e.codigo==="clave"?"Esa clave no es la de tu biblioteca. Usa la misma que pusiste en tu primer dispositivo.":e.name==="AbortError"||e instanceof TypeError?"No se llega al servidor. Comprueba la conexión y la dirección.":e.message)}
    finally{b.disabled=false}
  }
}

/* ---------- Cuándo se sincroniza ---------- */
if(nubeConectada())setTimeout(()=>nubeSincronizar(),1500);
document.addEventListener("visibilitychange",()=>{
  if(!nubeConectada())return;
  if(document.visibilityState==="visible"){if(Date.now()-store.get("bib.nube-ultima",0)>20000)nubeSincronizar()}
  else if(NUBE.sucio)nubeSincronizar();          // al salir de la app, sube lo pendiente
});
addEventListener("online",()=>{if(nubeConectada())nubeSincronizar()});
setInterval(()=>{if(nubeConectada()&&document.visibilityState==="visible"&&Date.now()-store.get("bib.nube-ultima",0)>180000)nubeSincronizar()},60000);
