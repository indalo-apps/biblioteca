/* Biblioteca · resumen, rutas, Ajustes y copias. © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Parte de lo que era app.js (2.39): se carga justo después del anterior y comparte con él las variables globales. */
"use strict";
/* ===================== RESUMEN ===================== */
let R=null;
async function abrirResumen(id){
  const meta=await DB.get("libros",id);if(!meta){location.hash="";return false}
  const marcas=await DB.marcasDe(id);
  R={meta,marcas,tab:"editar",ret:null};
  R.meta.resumen=Object.assign(resBase(),R.meta.resumen||{});
  if(!R.meta.resumen.caps||typeof R.meta.resumen.caps!=="object")R.meta.resumen.caps={};
  R.foto=resFoto(R.meta.resumen);
  $("#biblio").hidden=true;$("#lector").hidden=true;$("#resumen").hidden=false;
  pintaResumen();$("#resumen").scrollTop=0;return true;
}
const modeloR=(todos)=>{const r=R.meta.resumen;return RESUMEN.modelo(R.meta,R.marcas,{agrupar:r.agrupar,notas:r.notas,intro:r.intro,ubicacion:r.ubicacion,excluir:r.excluir,caps:r.caps,indice:r.indice,saltos:r.saltos,glosario:r.glosario!==false,ficha:r.ficha===false?null:cuaFicha(R.meta),todos})};
const cuentaR=()=>{const ex=R.meta.resumen.excluir||[],incl=R.marcas.filter(m=>m.incluir!==false&&!ex.includes(m.color)).length;return `${incl} de ${R.marcas.length} subrayados en el resumen. Quita la marca a los que no quieras incluir.`};
let guardaRT=null;
/* 3.30: con el resumen abierto se guarda solo lo que has cambiado, sobre lo que haya guardado en ese momento. Antes se guardaban la ficha
   y los subrayados enteros que se leyeron al abrirlo, y se deshacía lo que hubiera llegado de otro dispositivo (colecciones, marcadores,
   notas, colores). R.foto: el resumen tal como está guardado, clave a clave. */
function resBase(){return {intro:"",agrupar:"capitulos",notas:true,ubicacion:false,excluir:[],caps:{},indice:false,saltos:false}}
function resFoto(r){const o={};for(const k of Object.keys(r||{}))if(k!=="mod"&&r[k]!==undefined)o[k]=JSON.stringify(r[k]);return o}
const guardaResumen=()=>{clearTimeout(guardaRT);guardaRT=setTimeout(()=>resYa(),500)};
function resYa(r=R){
  clearTimeout(guardaRT);if(!r)return Promise.resolve();
  const a=r.foto,n=resFoto(r.meta.resumen),ks=Object.keys(n).filter(k=>n[k]!==a[k]);if(!ks.length)return Promise.resolve();
  const mod=r.meta.resumen.mod=Date.now();r.foto=n;
  return DB.parche(r.meta.id,x=>{const s=Object.assign({intro:"",agrupar:"capitulos",notas:true},x.resumen||{});
    for(const k of ks){const v=JSON.parse(n[k]);
      if(k==="caps"){const c0=JSON.parse(a.caps||"{}"),c={...(s.caps||{})};for(const q of new Set([...Object.keys(c0),...Object.keys(v)]))if(c0[q]!==v[q]){if(v[q]===undefined)delete c[q];else c[q]=v[q]}s.caps=c}
      else s[k]=v}
    s.mod=mod;x.resumen=s}).catch(()=>{if(r.foto===n)r.foto=a;avisoNoGuarda("El resumen no se ha guardado.")});
}
// cambia solo unos datos de un subrayado, sobre el que haya guardado
let resP=Promise.resolve();
function resMarca(id,campos){return resP=resP.then(async()=>{const m=await DB.get("marcas",id);if(m)await DB.cambiarMarcas([{...m,...campos}],[])}).catch(()=>{avisoNoGuarda("Lo último no se ha guardado.")})}
// ha llegado algo de otro dispositivo con el resumen abierto: se enseña (si no estás escribiendo)
async function recargaResumen(){
  const r=R;if(!r)return;await resYa(r);await resP;
  const m=await DB.get("libros",r.meta.id),ms=await DB.marcasDe(r.meta.id);if(R!==r||!m)return;
  const pend=Object.keys(resFoto(r.meta.resumen)).some(k=>resFoto(r.meta.resumen)[k]!==r.foto[k]);if(pend)return;   // se ha tocado algo mientras se leía: ya se verá
  const s=Object.assign(resBase(),m.resumen||{}),sin=l=>JSON.stringify(l.map(x=>({...x,mod:0})).sort((a,b)=>a.id<b.id?-1:1)),igual=JSON.stringify(resFoto(s))===JSON.stringify(resFoto(r.meta.resumen))&&sin(ms)===sin(r.marcas);
  r.meta=m;r.meta.resumen=s;r.foto=resFoto(s);if(igual)return;
  const a=document.activeElement,escribe=a&&a.tagName==="TEXTAREA"&&a.closest("#resumen");
  if(escribe&&a._pend){const k=r.marcas.find(x=>x.id===a._pend),n=k&&ms.find(x=>x.id===k.id);if(n){n.nota=k.nota;n.textoRes=k.textoRes}}
  r.marcas=ms;if(!escribe)pintaResumen();
}
function pintaResumen(){
  const r=R.meta.resumen,total=R.marcas.length;
  const el=$("#resumen");
  let cuerpo="";
  if(!total){
    cuerpo=`<div class="vacio"><div class="grande" aria-hidden="true">${icono("subrayador")}</div><h2>Todavía no hay subrayados</h2><p>Abre el libro, toca el centro de la página y elige <b>Subrayar</b>. Después pasa el dedo sobre el texto.</p><button class="btn primario" data-r="leer">Abrir el libro</button></div>`;
  }else if(R.tab==="editar"){
    const M=modeloR(true);
    cuerpo=`<div class="opc">
      <div><div class="hint" id="l-ag">Ordenar por</div><div class="seg" role="group" aria-labelledby="l-ag"><button data-ag="capitulos" aria-pressed="${r.agrupar==="capitulos"}">Capítulos</button><button data-ag="colores" aria-pressed="${r.agrupar==="colores"}">Tipo de subrayado</button></div></div>
      <label class="cita-f"><input type="checkbox" id="o-notas" ${r.notas?"checked":""}> Incluir mis notas en el resumen</label>
      <label class="cita-f"><input type="checkbox" id="o-ubic" ${r.ubicacion?"checked":""}> Indicar el apartado y el % de cada cita</label>
      ${r.agrupar==="capitulos"?`<label class="cita-f"><input type="checkbox" id="o-idx" ${r.indice?"checked":""}> Índice de capítulos al principio</label>
      <label class="cita-f"><input type="checkbox" id="o-saltos" ${r.saltos?"checked":""}> Cada capítulo en una página nueva (Word y PDF)</label>`:""}
      ${(()=>{const us=COLORES.filter(c=>R.marcas.some(m=>m.color===c.id));return us.length>1?`<div><div class="hint" id="l-tip">Tipos de subrayado que entran</div><div class="tipos" role="group" aria-labelledby="l-tip">${us.map(c=>`<label><input type="checkbox" data-tipo="${c.id}" ${r.excluir.includes(c.id)?"":"checked"}><span class="chip ${c.id==="linea"?"linea":""}" style="${c.id==="linea"?"":"background:"+c.css}"></span>${esc(c.nombre)}</label>`).join("")}</div></div>`:""})()}
      <div class="fila"><button class="btn" data-r="todos-si">Incluir todos</button><button class="btn" data-r="todos-no">Quitar todos</button></div>
      <label class="cita-f"><input type="checkbox" id="o-ficha" ${r.ficha===false?"":"checked"}> Incluir mi valoración, la fecha en que lo terminé y las notas del libro</label>
      <label class="cita-f"><input type="checkbox" id="o-glo" ${r.glosario===false?"":"checked"}> Incluir el glosario (lo que he consultado en Wikipedia)</label>
      <div class="fila"><button class="btn" data-r="cua"><span data-i="notas"></span>Notas del libro y valoración${R.meta.cua&&R.meta.cua.v?` <small aria-hidden="true">${estrellas(R.meta.cua.v)}</small>`:""}</button></div>
      <div><label class="lab" for="o-intro" style="margin-top:0">Introducción o idea general (opcional)</label><textarea id="o-intro" rows="3" placeholder="Unas líneas sobre qué trata el libro o qué te llevas de él…">${esc(r.intro)}</textarea></div>
    </div>
    <p class="hint" id="r-cuenta">${cuentaR()}</p>`+
    M.secciones.map((s,si)=>s.cabeceras.map(h=>`<h2 class="res-sec n${Math.min(h.nivel,2)}">${esc(h.texto)}</h2>`).join("")+
      (r.agrupar==="capitulos"&&s.clave?`<div class="res-capr"><label for="rc-${si}">Tu resumen de «${esc(s.apartado)}» (opcional)</label><textarea id="rc-${si}" data-rcap="${esc(s.clave)}" rows="1" placeholder="Qué te llevas de este capítulo, con tus palabras…">${esc((r.caps||{})[s.clave]||"")}</textarea></div>`:"")+
      s.items.map(it=>{
      const c=colorInfo(it.color);
      const ed=R.ret===it.id;
      return `<div class="cita ${it.incl?"":"fuera"}" data-id="${esc(it.id)}">${ed?`<textarea class="ret" data-ret="${esc(it.id)}" rows="3" style="--c:${c.css}" aria-label="Texto de la cita en el resumen">${esc(it.texto)}</textarea>`:`<div class="cita-t${it.retocado?" retocado":""}" style="--c:${c.css}">«${esc(it.texto)}»</div>`}
        <div class="cita-f"><label><input type="checkbox" data-inc="${esc(it.id)}" ${it.marcado?"checked":""}> Incluir</label><button class="btn" data-ret-b="${esc(it.id)}">${ed?"Hecho":"Retocar texto"}</button>${it.retocado?`<button class="btn" data-orig="${esc(it.id)}">Volver al original</button>`:""}<span class="etq">${esc(c.nombre)}${it.ubic?" · "+esc(it.ubic):""}${it.tipoFuera?" · tipo no incluido":""}${it.retocado?" · retocado":""}</span></div>
        <textarea data-nota="${esc(it.id)}" rows="1" placeholder="Añadir nota…" aria-label="Nota del subrayado">${esc(R.marcas.find(m=>m.id===it.id).nota||"")}</textarea></div>`}).join("")).join("");
  }else{
    cuerpo=`<div class="doc">${RESUMEN.aHtml(modeloR(false))}</div>`;
  }
  const exp=total?`<div class="exportar" role="group" aria-label="Exportar"><button class="btn" data-r="docx"><span data-i="resumen"></span><span>Word</span></button><button class="btn" data-r="md"><span data-i="md"></span><span>Markdown</span></button><button class="btn" data-r="copiar"><span data-i="copiar"></span><span>Copiar texto</span></button><button class="btn" data-r="imprimir"><span data-i="imprimir"></span><span>Imprimir o PDF</span></button></div>`:"";
  el.innerHTML=`<div class="res-cab"><button class="btn volver" data-r="atras"><span data-i="atras"></span><span>Volver</span></button><h1>Resumen · ${esc(R.meta.titulo)}</h1></div>
    <div class="res-c">${total?`<div class="tab-s"><div class="seg" role="group" aria-label="Vista"><button data-tab="editar" aria-pressed="${R.tab==="editar"}">Editar</button><button data-tab="ver" aria-pressed="${R.tab==="ver"}">Vista previa</button></div></div>`:""}${exp}${cuerpo}</div>`;
  iconos(el);el.querySelectorAll("textarea[data-nota],textarea.ret,textarea[data-rcap]").forEach(autosize);
  const tr=el.querySelector("textarea.ret");if(tr)tr.focus({preventScroll:true});
}
function autosize(t){t.style.height="auto";t.style.height=Math.max(44,t.scrollHeight+2)+"px"}
$("#resumen").addEventListener("input",e=>{
  const t=e.target;
  if(t.matches("textarea[data-nota]")){autosize(t);const m=R.marcas.find(x=>x.id===t.dataset.nota);if(!m)return;m.nota=t.value;t._pend=m.id;const id=m.id,v=t.value;clearTimeout(t._g);t._g=setTimeout(()=>{t._pend="";resMarca(id,{nota:v})},400)}
  else if(t.id==="o-intro"){autosize(t);R.meta.resumen.intro=t.value;guardaResumen()}
  else if(t.matches("textarea[data-rcap]")){autosize(t);const c=Object.assign({},R.meta.resumen.caps);if(t.value.trim())c[t.dataset.rcap]=t.value;else delete c[t.dataset.rcap];R.meta.resumen.caps=c;guardaResumen()}
  else if(t.matches("textarea[data-ret]")){autosize(t);const m=R.marcas.find(x=>x.id===t.dataset.ret);if(!m)return;const v=t.value.replace(/\s+/g," ").trim();m.textoRes=v&&v!==m.texto?v:"";t._pend=m.id;const id=m.id,tr=m.textoRes;clearTimeout(t._g);t._g=setTimeout(()=>{t._pend="";resMarca(id,{textoRes:tr})},400)}
});
$("#resumen").addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.inc){const m=R.marcas.find(x=>x.id===t.dataset.inc);if(!m)return;m.incluir=t.checked;resMarca(m.id,{incluir:t.checked});t.closest(".cita").classList.toggle("fuera",!t.checked||(R.meta.resumen.excluir||[]).includes(m.color));
    const c=$("#r-cuenta");if(c)c.textContent=cuentaR()}
  else if(t.id==="o-notas"){R.meta.resumen.notas=t.checked;guardaResumen()}
  else if(t.id==="o-ubic"){R.meta.resumen.ubicacion=t.checked;guardaResumen();pintaResumen()}
  else if(t.id==="o-idx"){R.meta.resumen.indice=t.checked;guardaResumen()}
  else if(t.id==="o-ficha"){R.meta.resumen.ficha=t.checked;guardaResumen()}
  else if(t.id==="o-glo"){R.meta.resumen.glosario=t.checked;guardaResumen()}   // 3.9
  else if(t.id==="o-saltos"){R.meta.resumen.saltos=t.checked;guardaResumen()}
  else if(t.dataset.tipo){const ex=new Set(R.meta.resumen.excluir||[]);if(t.checked)ex.delete(t.dataset.tipo);else ex.add(t.dataset.tipo);R.meta.resumen.excluir=[...ex];guardaResumen();pintaResumen()}
});
$("#resumen").addEventListener("click",async e=>{
  const ag=e.target.closest("[data-ag]");if(ag){R.meta.resumen.agrupar=ag.dataset.ag;guardaResumen();pintaResumen();return}
  const tab=e.target.closest("[data-tab]");if(tab){R.tab=tab.dataset.tab;pintaResumen();$("#resumen").scrollTop=0;return}
  const rb=e.target.closest("[data-ret-b]");if(rb){const ya=R.ret===rb.dataset.retB;if(ya){const t=$("#resumen textarea.ret");if(t){clearTimeout(t._g);const m=R.marcas.find(x=>x.id===rb.dataset.retB);if(m)await resMarca(m.id,{textoRes:m.textoRes||""})}if(!R)return}R.ret=ya?null:rb.dataset.retB;pintaResumen();return}
  const ob=e.target.closest("[data-orig]");if(ob){const m=R.marcas.find(x=>x.id===ob.dataset.orig);if(!m)return;const tr=$("#resumen textarea.ret");if(tr)clearTimeout(tr._g);m.textoRes="";await resMarca(m.id,{textoRes:""});if(!R)return;R.ret=null;pintaResumen();toast("Cita con el texto original");return}
  const b=e.target.closest("[data-r]");if(!b)return;
  const a=b.dataset.r;
  if(a==="atras"){history.back();return}
  if(a==="todos-si"||a==="todos-no"){const si=a==="todos-si",id=R.meta.id;R.marcas.forEach(m=>{m.incluir=si});
    await (resP=resP.then(async()=>{const l=(await DB.marcasDe(id)).filter(m=>(m.incluir!==false)!==si).map(m=>({...m,incluir:si}));if(l.length)await DB.cambiarMarcas(l,[])}).catch(()=>{avisoNoGuarda("Lo último no se ha guardado.")}));if(R)pintaResumen();return}
  if(a==="leer"){location.hash="#leer/"+R.meta.id;return}
  if(a==="cua"){await resYa();if(!R)return;abrirCuaderno(R.meta.id,b,{alCerrar:()=>setTimeout(()=>{if(R&&!$("#resumen").hidden)pintaResumen()},650)});return}
  const M=modeloR(false);
  if(!M.total){toast("No hay ningún subrayado incluido");return}
  if(a==="docx"){b.disabled=true;try{const blob=await RESUMEN.aDocx(M);await entregar(blob,RESUMEN.nombreArchivo(M.titulo,"docx"))}finally{b.disabled=false}}
  else if(a==="md"){await entregar(new Blob([RESUMEN.aMd(M)],{type:"text/markdown"}),RESUMEN.nombreArchivo(M.titulo,"md"))}
  else if(a==="copiar"){toast(await copiarTexto(RESUMEN.aTexto(M))?"Resumen copiado":"No se ha podido copiar")}
  else if(a==="imprimir"){$("#imprimir").innerHTML=RESUMEN.aHtml(M);setTimeout(()=>print(),60)}
});
async function entregar(blob,nombre){
  const f=new File([blob],nombre,{type:blob.type});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:nombre});return true}catch(e){if(e&&e.name==="AbortError")return false}}
  const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=nombre;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
  toast("Archivo guardado: "+nombre);return true;
}

/* ===================== RUTAS ===================== */
async function ruta(){
  const tok=++ruta0,h=location.hash.slice(1),m=h.match(/^(leer|resumen|pdf)\/(.+)$/);
  if(m)sitioGuarda();   // 3.23: para volver al mismo sitio de la lista
  cerrarHoja(true);
  // 3.0: un PDF se abre en su propio lector (también si llega por #leer/, como «Al abrir: ir al último libro»)
  if(m&&m[1]==="leer"&&typeof esLibroPDF==="function"&&esLibroPDF(LIBROS.find(x=>x.id===m[2])||await DB.get("libros",m[2]).catch(()=>null)))m[1]="pdf";
  if(typeof cerrarVisorPDF==="function"&&!(m&&m[1]==="pdf"&&VP.id===m[2]))cerrarVisorPDF();
  if(m&&m[1]==="pdf"){if(tok!==ruta0)return;cerrarLector();$("#resumen").hidden=true;if(VP.id!==m[2]||document.getElementById("visor-pdf").hidden)await abrirVisorPDF(m[2]);return}
  if(R&&!(m&&m[1]==="resumen"&&m[2]===R.meta.id)){resYa(R);if(!m||m[1]!=="resumen")R=null}
  if(!m){
    cerrarLector();$("#resumen").hidden=true;const vuelve=$("#biblio").hidden;$("#biblio").hidden=false;if(vuelve)sitioVuelve(SITIO.get(sitioK()));
    try{await renderBiblio();if(TRAS_RUTA){const i=TRAS_RUTA;TRAS_RUTA=null;hojaSinArchivo(i)}}catch(e){$("#estante").innerHTML='<div class="vacio"><h2>No se puede usar el almacenamiento</h2><p>Este navegador no deja guardar libros aquí. Prueba a abrir la app desde Safari, fuera de la navegación privada.</p></div>'}
    $("#biblio").focus({preventScroll:true});return;
  }
  if(m[1]==="leer"){
    if(L&&L.id===m[2]&&!$("#lector").hidden)return;
    cerrarLector();const ok=await abrirLector(m[2]);if(tok!==ruta0)return;if(!ok)return;
  }else{
    cerrarLector();$("#resumen").hidden=true;await abrirResumen(m[2]);
  }
}
addEventListener("hashchange",ruta);

/* ===================== AJUSTES ===================== */
$("#b-ajustes").addEventListener("click",()=>abrirAjustes());
function abrirAjustes(){
  const h=abrirHoja("Ajustes",ajustesPlegados(`
    <h3>Apariencia</h3>
    <div class="hint" id="a-t">Apariencia de la app</div><div class="seg" role="group" aria-labelledby="a-t"><button data-tema="auto" aria-pressed="${PREF.tema==="auto"}">Automática</button><button data-tema="claro" aria-pressed="${PREF.tema==="claro"}">Clara</button><button data-tema="oscuro" aria-pressed="${PREF.tema==="oscuro"}">Oscura</button></div>
    <div class="hint" id="a-l" style="margin-top:.7rem">Tamaño de letra de la app</div><div class="seg" role="group" aria-labelledby="a-l"><button data-fsapp="m" aria-pressed="${PREF.fsApp==="m"}">Normal</button><button data-fsapp="g" aria-pressed="${PREF.fsApp==="g"}">Grande</button><button data-fsapp="xg" aria-pressed="${PREF.fsApp==="xg"}">Muy grande</button></div>
    ${typeof alAbrirAjustesHTML==="function"?alAbrirAjustesHTML():""}
    ${citaAjustesHTML()}
    <h3>Instalar la app</h3>
    <button class="btn block" data-x="instalar">${isStandalone()?"✓ Ya la estás usando como app instalada":"<span data-i=\"movil\"></span>Cómo añadirla a la pantalla de inicio"}</button>
    ${nubeAjustesHTML()}
    ${typeof lnAjustesHTML==="function"?lnAjustesHTML():""}
    ${carpAjustesHTML()}
    ${typeof appleAjustesHTML==="function"?appleAjustesHTML():""}
    ${typeof papelAjustesHTML==="function"?papelAjustesHTML():""}
    ${typeof limpAjustesHTML==="function"?limpAjustesHTML():""}
    <h3>Copia de seguridad</h3>
    <p class="hint">${nubeConectada()?(typeof LN!=="undefined"&&LN.llave?"Los subrayados, las notas y los marcadores se guardan en este dispositivo y en tu servidor de sincronización; los archivos de los libros, aquí y cifrados en tu nube.":"Los subrayados, las notas y los marcadores se guardan en este dispositivo y en tu servidor de sincronización; los archivos de los libros, solo en este dispositivo."):"Los libros, los subrayados y las notas se guardan solo en este dispositivo."} ${(()=>{const fd=t=>new Date(t).toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"}),u=store.get("bib.ultima-copia",0),c=store.get("bib.copia-carp",0);return (u?"Última copia: "+fd(u)+".":c?"":"Aún no has hecho ninguna copia.")+(c?(u?" ":"")+"La carpeta «_subrayados» se puso al día por última vez el "+fd(c)+".":"")})()}</p>
    <div class="lista-b"><button class="btn block" data-x="exportar">Guardar copia de subrayados y notas (.json)</button>
    <button class="btn block" data-x="exportar-todo">Guardar copia completa, con los libros (.zip)</button>
    <button class="btn block" data-x="perdido"><span data-i="salvavidas"></span>Recuperar lo perdido (copias automáticas)</button>
    <label class="btn block">Recuperar o fusionar una copia<input type="file" id="f-copia" accept=".json,.zip,application/json,application/zip" class="f-oc"></label></div>
    <p class="hint">Para tener lo mismo en otro iPhone, iPad o Mac: guarda aquí la copia completa en iCloud Drive y ábrela allí con «Recuperar o fusionar». No pisa lo que ya tienes: suma los libros y subrayados nuevos y se queda con la versión más reciente de cada nota.</p>
    ${HUERF?`<p class="hint">Hay ${HUERF} subrayado${HUERF===1?"":"s"} guardado${HUERF===1?"":"s"} de libros que quitaste. Vuelven solos si añades otra vez el mismo libro.</p><button class="btn block peligro" data-x="huerfanos">Borrar esos subrayados</button>`:""}
    <h3>Acerca de</h3>
    <div class="about"><img src="iconos/icon-192.png" alt="" width="56" height="56"><div><b>Biblioteca</b><div class="hint" style="margin:0">Versión ${esc(VERSION)}</div></div></div>
    <p class="hint">Autor: Carlos Moreno Otto.<br>© 2026 Carlos Moreno Otto. Todos los derechos reservados. Uso personal y educativo gratuito.</p>
    <div class="fila"><a class="btn" href="https://github.com/indalo-apps/biblioteca/issues" target="_blank" rel="noopener"><span data-i="sobre"></span>Contacto y sugerencias</a><button class="btn" data-x="privacidad"><span data-i="candado"></span>Privacidad</button></div>
    <h3>Fuentes</h3>
    <p class="hint">Letra Literata: de TypeTogether para Google Fonts, licencia SIL Open Font License 1.1 (va dentro de la app, solo con las letras latinas).</p><p class="hint">Libros en PDF: PDF.js 6.5 de Mozilla (licencia Apache 2.0), con sus letras estándar (Foxit y Liberation) y sus descodificadores de imágenes (OpenJPEG, JBIG2 y qcms), cada uno con su licencia en la carpeta pdfjs. Se carga solo al usar un PDF.</p><p class="hint">«PDF con tus subrayados» y los cómics CBZ (se pasan a PDF al abrirlos): pdf-lib 1.17 de Andrew Dillon (licencia MIT, en la carpeta pdflib). Se carga solo al usarlo.</p><p class="hint">Lectura de archivos .zip: JSZip 3.10 (licencia MIT). Los libros son tuyos: la app no incluye ni descarga ninguno. El botón de diccionario abre el <i>Diccionario de la lengua española</i> de la RAE (dle.rae.es), o Wiktionary en libros de otros idiomas. Las definiciones en inglés de Vocabulario vienen de Free Dictionary API (dictionaryapi.dev, licencia CC BY-SA 3.0, textos de Wiktionary); los enlaces de traducción llevan a WordReference. Pistas de palabras: lista hecha con las frecuencias de wordfreq (Robyn Speer, CC BY-SA 4.0), WordNet 3.0 de la Universidad de Princeton (licencia de WordNet) y las traducciones al español del Multilingual Central Repository (CC BY 3.0); la lista se distribuye con licencia CC BY-SA 4.0 (carpeta datos). Artículos de la web: Readability.js de Mozilla (licencia Apache 2.0), que se carga solo al usarlo. La búsqueda de Datos del libro usa los datos y las portadas de <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a> (Internet Archive) y, para las portadas que le faltan, las de Apple Books (buscador público de Apple; las portadas son de sus editoriales).</p>
    <h3>Aviso</h3>
    <p class="hint">Esta app es una ayuda de lectura y puede contener errores. Si vas a citar un texto, comprueba la cita en el libro original. Abre libros EPUB sin protección (sin DRM), PDF, texto (TXT y Markdown) y cómics CBZ.</p>
    <h3>Versión</h3>
    <div class="fila"><button class="btn" data-x="buscar"><span data-i="actualizar"></span>Buscar actualizaciones</button><button class="btn" data-x="novedades">Ver novedades</button></div><p class="hint" id="a-act" role="status">Se actualiza sola cuando hay una versión nueva.</p>
    ${typeof diagAjustesHTML==="function"?diagAjustesHTML():""}`),
    `<button class="btn primario block" data-cerrar="1">Cerrar</button>`,null,{clase:"h-aj"});
  if(typeof PAPEL!=="undefined")PAPEL.cuenta().then(()=>ajRefresca("Papelera")).catch(()=>{});
  if(typeof alAbrirEnlaza==="function")alAbrirEnlaza(h);
  citaEnlaza(h);
  if(typeof diagEnlaza==="function")diagEnlaza(h);
  h.addEventListener("click",async e=>{
    const b=e.target.closest("button,label");if(!b||b.dataset.alabrir)return;
    if(b.dataset.tema){PREF.tema=b.dataset.tema;guardaPref();aplicaTema();ajRefresca("Apariencia");h.querySelectorAll("[data-tema]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
    if(b.dataset.fsapp){PREF.fsApp=b.dataset.fsapp;guardaPref();aplicaTema();ajRefresca("Apariencia");h.querySelectorAll("[data-fsapp]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
    const x=b.dataset.x;
    if(x&&x.startsWith("ln-")){lnAjustesAccion(x,h,b);return}
    if(x&&x.startsWith("n-")){nubeAjustesAccion(x,h,b);return}
    if(x==="instalar"){cerrarHoja(true);abrirInstalar()}
    else if(x==="perdido")abrirCopiasAuto();
    else if(x==="apple"){if(typeof abrirImportarApple==="function")abrirImportarApple()}
    else if(x==="papelera"){if(typeof abrirPapelera==="function")abrirPapelera()}
    else if(x==="limpieza"){if(typeof abrirLimpieza==="function")abrirLimpieza()}
    else if(x==="exportar")exportarCopia(false);
    else if(x==="exportar-todo")exportarCopia(true);
    else if(x==="huerfanos"){const h2=abrirHoja("¿Borrar esos subrayados?",`<p>${HUERF===1?"Se borrará el subrayado":`Se borrarán los ${HUERF} subrayados`} de libros que ya no están en la biblioteca, aquí y en tus otros dispositivos. ${HUERF===1?"Queda":"Quedan"} ${PAPEL.DIAS} días en la Papelera.</p>`,`<button class="btn block peligro" data-hb="1">Sí, borrarlos</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h2.querySelector("[data-hb]").addEventListener("click",async()=>{const ids=new Set((await DB.todos("libros")).map(l=>l.id));await DB.cambiarMarcas([],(await DB.todos("marcas")).filter(m=>!ids.has(m.libro)).map(m=>m.id));store.set("bib.quitados",{});cerrarHoja(true);await renderBiblio();toast("Subrayados borrados")})}
    else if(x==="privacidad")abrirHoja("Privacidad",`<p>Esta app <b>no recoge ningún dato</b>. No hay cuentas, ni publicidad, ni rastreo.</p><p>Tus libros, subrayados, notas y ajustes se guardan en este dispositivo, dentro del navegador o de la app instalada. Si borras los datos del navegador o desinstalas la app, se pierden: por eso conviene guardar de vez en cuando una copia de seguridad.</p><p>Si activas «Sincronizar», tus subrayados, notas, marcadores, posiciones de lectura y los datos de cada libro (título, autor, índice) se guardan también en tu propio servidor de Cloudflare (no en uno de la app ni de nadie más), protegidos con tu clave. La clave no sale del dispositivo: solo se envía una huella de ella.</p><p>Si activas «Libros en tu nube», los archivos de tus libros se suben también a ese servidor tuyo, <b>cifrados en el dispositivo</b> (AES-256) con una llave que sale de tu clave y que no sale nunca del dispositivo: Cloudflare solo guarda datos que no puede leer. Sin tu clave nadie puede abrirlos. Con ellos van, cifradas igual, unas miniaturas pequeñas de sus portadas, para verlas en los dispositivos que no tienen el libro.</p><p>«Traducir», en los subrayados de libros en otro idioma, envía solo el texto de ese subrayado al servicio gratuito de traducción MyMemory; «Traductor de Google» lo abre en la web de Google.</p><p>Los botones de consulta («Buscar en Google», «Imágenes», «Mapa», «Sinónimos», «Diccionario jurídico», «Dudas») abren la web de Google, Apple Maps, WordReference o la RAE con el texto de ese subrayado, y solo cuando los tocas. «Escuchar» lo lee el propio dispositivo.</p><p>«Wikipedia», en los subrayados cortos, envía solo el texto de ese subrayado a Wikipedia para buscar el artículo. El artículo que eliges (título, principio y enlace) se guarda en este dispositivo y viaja con tu copia y tu sincronización; las imágenes pequeñas de esos artículos no se guardan: se piden a Wikimedia cada vez que se ven en Notas › Wikipedia.</p><p>El botón «en el diccionario» abre la web de la RAE (o de Wiktionary) en el navegador: solo se envía la palabra que buscas.</p><p>Para las palabras de la lista Inglés de Vocabulario, la app pide su definición a Free Dictionary API (dictionaryapi.dev): también se envía solo la palabra.</p><p>Las letras que añades en Aa se guardan solo en este dispositivo; no se suben a ningún sitio.</p><p>«Añadir un artículo de la web» envía la dirección del artículo a tu propio servidor de sincronización, que abre esa página y devuelve su contenido; la página solo ve que la pide tu servidor. El texto del artículo se guarda en este dispositivo como un libro más. Las pistas de palabras y el X-Ray se hacen en el dispositivo: no envían nada (la lista de palabras de las pistas se baja una vez de la propia app).</p><p>«Buscar», en Datos del libro, solo envía a openlibrary.org y a la Biblioteca Nacional de España (catalogo.bne.es, a través de tu servidor si tienes conectada la sincronización) el ISBN o el título y el autor que tengas escritos, y a Apple (itunes.apple.com) el título y el autor, y solo cuando tocas Buscar. «Limpiar la biblioteca › Libros sin portada» hace lo mismo, solo cuando lo eliges, con los libros que no tienen portada.</p>`);
    else if(x==="buscar"){const v=await buscarVersion(true);$("#a-act").textContent=!v?"No se ha podido comprobar (¿sin conexión?).":(verCmp(v,VERSION)>0?"Hay una versión nueva ("+v+"): se está instalando…":"✓ Tienes la última versión ("+VERSION+")")}
    else if(x==="novedades")verNovedades();
  });
  h.querySelector("#f-copia").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(f)importarCopia(f)});
}
async function datosCopia(){
  await GRANDE.listo();
  const libros=(await DB.todos("libros")).map(m=>({id:m.id,titulo:m.titulo,autor:m.autor,idioma:m.idioma||"",archivo:m.archivo||"",
    tam:m.tam||0,nCap:m.nCap||0,longs:m.longs||[],total:m.total||0,toc:tocCorto(m.toc),autorOrden:m.autorOrden||"",editorial:m.editorial||"",anio:m.anio||0,serie:m.serie||"",serieN:m.serieN||0,
    pos:m.pos,prog:m.prog,resumen:m.resumen,ultimo:m.ultimo,...(m.alta?{alta:m.alta}:{}),marcadores:m.marcadores||[],colecciones:m.colecciones||[],...(m.colM&&Object.keys(m.colM).length?{colM:m.colM}:{}),paraLeer:!!m.paraLeer,terminado:m.terminado||0,estT:m.estT||0,abierto:!!m.abierto,anadido:m.anadido||0,tiempo:m.tiempo||0,posD:m.posD||"",posN:m.posN||"",...ubicDe(m),ed:m.ed||null,cua:m.cua||null,...(m.xr&&m.xr.t?{xr:m.xr}:{}),...(m.tipo==="pdf"?{tipo:"pdf",nPag:m.nPag||0}:{}),...(m.fmt?{fmt:m.fmt}:{})}));
  return {app:"biblioteca",version:5,fecha:new Date().toISOString(),libros,marcas:await DB.todos("marcas"),borradas:store.get("bib.borradas",{}),quitados:store.get("bib.quitados",{}),fuera:store.get("bib.fuera",{}),
    colecciones:store.get("bib.colecciones",[]),colFuera:store.get("bib.col-fuera",{}),colAlta:store.get("bib.col-alta",{}),colOrden:store.get("bib.col-orden",null),vistas:vistasTodas(),lectura:store.get("bib.lectura",{}),objetivo:store.get("bib.objetivo",null),ritmo:store.get("bib.ritmo",null),subrayado:PREF.lector.sub,
    vocab:store.get("bib.vocab",[]),vocabBorr:store.get("bib.vocab-borr",{}),wiki:store.get("bib.wiki",[]),wikiBorr:store.get("bib.wiki-borr",{}),cita:store.get("bib.cita",null),consultas:store.get("bib.consultas",null),letra:typeof letraParaCopia==="function"?letraParaCopia():null,copiaCarp:store.get("bib.copia-carp",0),
    disps:store.get("bib.disps",{}),dispsBorr:store.get("bib.disps-borr",{}),cuad:store.get("bib.cuad",[]),cuadBorr:store.get("bib.cuad-borr",{}),rep:store.get("bib.rep",{}),ngVistas:store.get("bib.ng-vistas",[])};   // 3.17: repaso y vistas de Notas
}
/* 3.24: una copia con muchos libros no cabe en un solo .zip (se monta en memoria y la librería no pasa de 4 GB). Si pesa más de lo que este
   aparato aguanta, se ofrece en partes; cada una lleva todos los subrayados y unos cuantos libros, y se recuperan una detrás de otra. */
const COPIA_PARTE=()=>COPIA_PARTE.v||(IS_IOS||IS_ANDROID?300:1000)*1048576;
async function copiaTrozos(libros){
  const t=[];let u=null;const tope=COPIA_PARTE();
  for(const l of libros){const b=await DB.get("archivos",l.id);if(!b||!b.size)continue;if(!u||(u.tam+b.size>tope&&u.ids.length)){u={ids:[],tam:0};t.push(u)}u.ids.push(l.id);u.tam+=b.size}
  return t;
}
async function copiaZip(j,ids){
  const z=new JSZip();z.file("biblioteca.json",JSON.stringify(j));
  for(const l of j.libros){if(ids&&!ids.has(l.id))continue;const b=await DB.get("archivos",l.id);if(b)z.file("libros/"+l.id+(l.fmt&&/^(txt|md|cbz)$/.test(l.fmt)?"."+l.fmt:l.tipo==="pdf"?".pdf":".epub"),b)}
  return z.generateAsync({type:"blob",mimeType:"application/zip",compression:"STORE"});
}
function copiaEnPartes(j,f,trozos){
  const tam=n=>n>=1073741824?(n/1073741824).toLocaleString("es-ES",{maximumFractionDigits:1})+" GB":Math.max(1,Math.round(n/1048576))+" MB",tot=trozos.reduce((a,t)=>a+t.tam,0),hechas=new Set();
  const h=abrirHoja("Copia en partes",`<p>Tus libros ocupan <b>${tam(tot)}</b>: no caben en un solo archivo. Guarda las ${trozos.length} partes, una a una. Cada una lleva todos tus subrayados y una parte de los libros.</p>
    <p class="hint">Para recuperarlas: Ajustes › Copia de seguridad › «Recuperar o fusionar una copia», una detrás de otra.${typeof LN!=="undefined"&&LN.llave?" Si tus libros ya están en tu nube, te basta con la copia de subrayados y notas.":""}</p>
    <div class="lista-b">${trozos.map((t,i)=>`<button class="btn block" data-parte="${i}">Guardar la parte ${i+1} de ${trozos.length} (${t.ids.length===1?"1 libro":t.ids.length+" libros"}, ${tam(t.tam)})</button>`).join("")}
    <button class="btn block" data-parte="solo">Solo los subrayados y las notas (.json)</button></div><p class="hint" role="status" id="cp-e"></p>`);
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-parte]");if(!b)return;const k=b.dataset.parte,est=h.querySelector("#cp-e");
    if(k==="solo"){cerrarHoja(true);exportarCopia(false);return}
    b.disabled=true;est.textContent=`Preparando la parte ${+k+1}…`;
    try{const blob=await copiaZip(j,new Set(trozos[k].ids));if(await entregar(blob,`Biblioteca copia completa ${f} parte ${+k+1} de ${trozos.length}.zip`)){hechas.add(k);b.textContent="✓ "+b.textContent.replace(/^✓ /,"")}
      est.textContent=hechas.size===trozos.length?"✓ Copia completa: están todas las partes.":"";if(hechas.size===trozos.length){store.set("bib.ultima-copia",Date.now());store.set("bib.copia-pospuesta",0)}}
    catch(err){est.textContent="No se ha podido hacer esa parte. Prueba en el ordenador."}
    b.disabled=false});
}
async function exportarCopia(completa){
  const j=await datosCopia(),f=hoyK();let ok=false;
  if(completa){const t=await copiaTrozos(j.libros);if(t.length>1){copiaEnPartes(j,f,t);return}}
  if(completa){
    abrirHoja("Preparando la copia",`<p>Juntando ${j.libros.length} libro${j.libros.length===1?"":"s"} y sus subrayados…</p>`,null);
    try{
      const blob=await copiaZip(j);
      cerrarHoja(true);ok=await entregar(blob,"Biblioteca copia completa "+f+".zip");
    }catch(e){cerrarHoja(true);toast("No se ha podido hacer la copia");return}
  }else ok=await entregar(new Blob([JSON.stringify(j)],{type:"application/json"}),"Biblioteca copia "+f+".json");
  if(ok){store.set("bib.ultima-copia",Date.now());store.set("bib.copia-pospuesta",0)}
}
/* FUSIÓN de una copia (archivo) o del estado del servidor de sincronización con lo de este dispositivo. Devuelve qué ha cambiado. */
const meta0=m=>({r:m.resumen,p:m.pos,g:m.prog,u:m.ultimo,k:m.marcadores,c:m.colecciones,cm:m.colM||null,l:!!m.paraLeer,t:m.terminado||0,e:m.estT||0,a:!!m.abierto,s:m.tiempo||0,d:(m.ed&&m.ed.t)||0,q:(m.cua&&m.cua.t)||0,x:(m.xr&&m.xr.t)||0,w:[m.ubic||"",!!m.ubicA,m.ubicT||0],n:m.anadido||0,h:m.alta||0});
async function fusionarDatos(j){
  await GRANDE.listo();
  /* FUSIÓN: cada subrayado se queda en su versión más reciente (campo «mod»; en copias antiguas, su fecha);
     un subrayado borrado en un sitio después de su última edición en el otro se borra también. Nada se pisa a ciegas. */
  const tm=m=>m.mod||m.fecha||0,loc=new Map((await DB.todos("marcas")).map(m=>[m.id,m]));
  const bl=store.get("bib.borradas",{}),bj=j.borradas&&typeof j.borradas==="object"?j.borradas:{};
  const nuevas=[],cambiadas=[],quitar=[];
  for(const m of j.marcas){if(!m||!m.id||!m.libro)continue;if(m.texto)m.texto=sinBlandos(m.texto);const l=loc.get(m.id);
    if(!l){if(!(bl[m.id]&&bl[m.id]>=tm(m)))nuevas.push(m)}
    else if(tm(m)>tm(l))cambiadas.push(m)}
  for(const [id,ts] of Object.entries(bj)){const l=loc.get(id);if(l&&+ts>tm(l))quitar.push(id)}
  await DB.cambiarMarcas([...nuevas,...cambiadas],quitar,true);
  for(const [id,ts] of Object.entries(bj))if(+ts>(bl[id]||0))bl[id]=+ts;
  store.set("bib.borradas",bl);
  // 2.18: colecciones borradas o renombradas y vistas guardadas, antes de unir las colecciones de cada libro
  if(j.colFuera&&typeof j.colFuera==="object")store.set("bib.col-fuera",unePorFecha(store.get("bib.col-fuera",{}),j.colFuera));
  if(j.colAlta&&typeof j.colAlta==="object")store.set("bib.col-alta",unePorFecha(store.get("bib.col-alta",{}),j.colAlta));
  uneVistas(j.vistas);
  if(j.colOrden&&Array.isArray(j.colOrden.l)&&+j.colOrden.t>colOrden().t)store.set("bib.col-orden",{l:j.colOrden.l.map(String),t:+j.colOrden.t});   // 3.13
  for(const l of j.libros||[]){const m=await DB.get("libros",l.id);if(!m)continue;const antes=JSON.stringify(meta0(m));
    // cuándo se añadió (2.24): la primera vez en cualquier dispositivo. Así todos tienen la misma ficha y no se pisan su paquete al sincronizar
    if(+l.anadido>0&&!(+m.anadido>0&&+m.anadido<=+l.anadido))m.anadido=+l.anadido;
    if(+l.alta>(+m.alta||0))m.alta=+l.alta;   // 2.36.1: la entrada más reciente (para los quitados en otro dispositivo)
    const rl=m.resumen||{},rc=l.resumen||{};   // el resumen: gana el cambiado más tarde («mod»); en copias sin fecha, como antes
    if(rl.mod||rc.mod){if((rc.mod||0)>(rl.mod||0))m.resumen=rc}else m.resumen=Object.assign({},rc,rl.intro?rl:{});
    if(l.pos&&(l.ultimo||0)>(m.ultimo||0)){   // la posición de lectura más reciente
      // 2.21: si viene de otro dispositivo, la de este se guarda aparte («posAqui») para preguntar al abrir el libro
      if(typeof DISP_ID!=="undefined"&&l.posD&&l.posD!==DISP_ID){if(m.pos&&(!m.posD||m.posD===DISP_ID))m.posAqui={pos:m.pos,prog:m.prog};if(L&&L.id===m.id&&typeof otroEnVivo==="function")otroEnVivo(l)}
      m.pos=l.pos;m.prog=l.prog;m.ultimo=l.ultimo;m.posD=l.posD||"";m.posN=l.posN||""}
    else if(l.pos&&!m.prog){m.pos=l.pos;m.prog=l.prog}
    const ids=new Set((m.marcadores||[]).map(x=>x.id));m.marcadores=[...(m.marcadores||[]),...(l.marcadores||[]).filter(x=>x&&!ids.has(x.id))].filter(x=>!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0)));   // borrado después de su última vez: fuera
    colUne(m,l);   // 3.24: gana el último cambio de cada colección
    /* «Para leer» y «Terminado» (2.19): gana el último cambio («estT»). Si ninguno de los dos lo sabe (copias de antes), como antes */
    const te=+l.estT||0;
    if(te||m.estT){if(te>(m.estT||0)){m.paraLeer=!!l.paraLeer;m.terminado=+l.terminado||0;m.estT=te}}
    else{if(l.paraLeer)m.paraLeer=true;if(l.terminado&&!m.terminado)m.terminado=l.terminado}
    if(l.abierto)m.abierto=true;
    if((+l.tiempo||0)>(m.tiempo||0))m.tiempo=+l.tiempo;   // tiempo de lectura: el mayor de los dos
    if(typeof l.ubic==="string"&&(+l.ubicT||0)>(m.ubicT||0)){m.ubic=l.ubic.slice(0,300);m.ubicA=!!l.ubicA;m.ubicT=+l.ubicT}   // dónde está el archivo: la nota más reciente
    if(uneEd(m,l)&&L&&L.id===m.id)aplicaL(m);
    uneCua(m,l);if(typeof uneXr==="function")uneXr(m,l);   // 3.14: correcciones del X-Ray
      // 2.28: notas del libro y valoración: gana el cambio más reciente   // datos del libro cambiados a mano (2.20): gana el cambio más reciente
    let completa=false;   // una ficha sin archivo que aún no tenía el índice o los capítulos (llegó de una versión anterior)
    if(m.sinArchivo&&((!m.tam&&+l.tam)||(!m.archivo&&l.archivo))){m.tam=m.tam||+l.tam||0;m.archivo=m.archivo||l.archivo||"";completa=true}   // para buscarlo en la carpeta (2.10)
    if(m.sinArchivo&&!m.nCap&&+l.nCap){Object.assign(m,{nCap:+l.nCap,longs:l.longs||[],total:+l.total||0,toc:tocCorto(l.toc),idioma:l.idioma||m.idioma||"",archivo:l.archivo||m.archivo||""},metaOrden(l));completa=true}
    if(JSON.stringify(meta0(m))===antes&&!completa)continue;   // sin cambios: no se vuelve a guardar
    if(L&&L.id===m.id){Object.assign(L,{ubic:m.ubic,ubicA:m.ubicA,ubicT:m.ubicT,marcadores:m.marcadores,colecciones:m.colecciones,paraLeer:m.paraLeer,terminado:m.terminado,estT:m.estT,resumen:m.resumen,cua:m.cua,xr:m.xr,tiempo:Math.max(L.tiempo||0,m.tiempo||0)});m.tiempo=L.tiempo;m.pos=L.pos;m.prog=L.prog;m.ultimo=L.ultimo;m.posD=L.posD;m.posN=L.posN;delete m.posAqui;L._f=fotoL(L)} // el libro abierto manda en su página
    m._fus=1;await DB.put("libros",m)}
  if(Array.isArray(j.colecciones))store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),...j.colecciones])].filter(colViva));
  if(j.lectura&&typeof j.lectura==="object"){const l=store.get("bib.lectura",{});Object.entries(j.lectura).forEach(([k,v])=>{l[k]=Math.max(l[k]||0,+v||0)});store.set("bib.lectura",l)}
  {const o=store.get("bib.objetivo",null);if(j.objetivo&&(!o||(+j.objetivo.t||0)>(+o.t||0)))store.set("bib.objetivo",j.objetivo)}   // 3.24: gana el último cambio
  if(j.ritmo&&j.ritmo.s>ritmoDatos().s&&j.ritmo.c>0)store.set("bib.ritmo",{c:+j.ritmo.c,s:+j.ritmo.s});
  // Ajustes del subrayado: gana el cambio más reciente
  if(j.subrayado&&typeof j.subrayado==="object"&&(+j.subrayado.t||0)>(PREF.lector.sub.t||0)){PREF.lector.sub=normSub(j.subrayado);guardaPref();subColores(PREF.lector.sub);if(lector)lector.setSub(PREF.lector.sub);if(typeof pintaColores==="function"&&lector)pintaColores()}
  citaFusiona(j.cita);   // 2.28: cómo se copia una cita
  if(typeof consFusiona==="function")consFusiona(j.consultas);   // 3.20: botones del aviso al subrayar
  if(typeof letraFusiona==="function")letraFusiona(j.letra);   // 2.21: la letra elegida
  if(typeof vocFusiona==="function")vocFusiona(j.vocab,j.vocabBorr);   // 2.21: vocabulario
  if(typeof wkFusiona==="function")wkFusiona(j.wiki,j.wikiBorr);   // 3.9: consultas de Wikipedia
  if(typeof dispsFusiona==="function")dispsFusiona(j.disps,j.dispsBorr);   // 3.11: dispositivos conectados
  if(typeof cdFusiona==="function")cdFusiona(j.cuad,j.cuadBorr);   // 3.11: cuadernos
  if(typeof repFusiona==="function")repFusiona(j.rep);   // 3.17: lo repasado (gana el mayor)
  if(typeof ngVistasFusiona==="function")ngVistasFusiona(j.ngVistas);   // 3.17: vistas guardadas de Notas
  if(+j.copiaCarp>store.get("bib.copia-carp",0))store.set("bib.copia-carp",+j.copiaCarp);   // 2.26: «_subrayados» puesta al día en otro dispositivo
  if(j.quitados&&typeof j.quitados==="object")store.set("bib.quitados",Object.assign({},j.quitados,store.get("bib.quitados",{})));
  /* Libros de la copia que no están aquí (2.9): entran en la biblioteca como libros sin archivo, con su página, marcadores,
     colecciones y resumen; al elegir el archivo se leen donde se dejaron. Los quitados a propósito (bib.fuera) no entran:
     se guardan como antes en «bib.quitados», para que vuelvan solos si se añade otra vez el EPUB */
  let fichas=0;
  {const ya=new Set((await DB.todos("libros")).map(x=>x.id)),q=store.get("bib.quitados",{}),flm=Object.assign({},store.get("bib.fuera",{}));let c=false;
    for(const [id,ts] of Object.entries(j.fuera&&typeof j.fuera==="object"?j.fuera:{}))if(+ts>(flm[id]||0))flm[id]=+ts;
    for(const l of j.libros||[]){if(!l||!l.id||ya.has(l.id))continue;
      if(!(flm[l.id]&&!entroDespues(l,flm[l.id]))){
        const f=fichaDe(l,bl),prev=q[l.id];
        if(prev){const ids=new Set(f.marcadores.map(x=>x.id));f.marcadores.push(...(prev.marcadores||[]).filter(x=>x&&!ids.has(x.id)&&!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0))));
          if((prev.fecha||0)>(f.ultimo||0)&&prev.pos){f.pos=prev.pos;f.prog=prev.prog||0}delete q[l.id];c=true}
        f._fus=1;await DB.put("libros",f);ya.add(l.id);fichas++;continue}
      const fe=l.ultimo||0;if(q[l.id]&&(q[l.id].fecha||0)>=fe)continue;
      q[l.id]={titulo:l.titulo,pos:l.pos,prog:l.prog,resumen:l.resumen,marcadores:(l.marcadores||[]).filter(x=>x&&!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0))),colecciones:l.colecciones||[],paraLeer:!!l.paraLeer,terminado:l.terminado||0,estT:+l.estT||0,cua:normCua(l.cua),fecha:fe,quitado:1};c=true}
    if(c)store.set("bib.quitados",q)}
  // Libros quitados a propósito en otro dispositivo: se quitan aquí si no se han añadido aquí después (los subrayados se guardan)
  const fl=store.get("bib.fuera",{}),fj=j.fuera&&typeof j.fuera==="object"?j.fuera:{};
  for(const [id,ts] of Object.entries(fj))if(+ts>(fl[id]||0))fl[id]=+ts;
  let fuera=0;
  for(const m of await DB.todos("libros")){const ts=fl[m.id];if(!ts)continue;
    if(entroDespues(m,ts)){delete fl[m.id];continue}
    const q=store.get("bib.quitados",{});q[m.id]=Object.assign({titulo:m.titulo,pos:m.pos,prog:m.prog,resumen:m.resumen,marcadores:m.marcadores||[],colecciones:m.colecciones||[],paraLeer:!!m.paraLeer,terminado:m.terminado||0,estT:m.estT||0,cua:m.cua||null,fecha:Date.now()},q[m.id]||{},{quitado:1});store.set("bib.quitados",q);
    await DB.borrarLibro(m.id,false,true);portadas.delete(m.id);fuera++;if(L&&L.id===m.id)location.hash="";}
  for(const l of j.libros||[])if(fl[l.id]&&entroDespues(l,fl[l.id]))delete fl[l.id];
  store.set("bib.fuera",fl);
  fichas+=await fichasDeQuitados(true);
  if(L&&(nuevas.length||cambiadas.length||quitar.length))await recargaMarcasLector();
  if(typeof VP!=="undefined"&&VP.id&&(nuevas.length||cambiadas.length||quitar.length))await vpRecargaMarcas();   // 3.24
  if(R)recargaResumen().catch(()=>{});   // 3.30
  return {nuevas,cambiadas,quitar,fuera,fichas};
}
async function importarCopia(f){
  await segCopia("antes");   // por si la copia que se fusiona no es la que se quería
  try{
    let j,nl=0;const antes=new Set((await DB.crudo("libros")).map(l=>l.id));
    const NOCOPIA="Este archivo no es una copia de Biblioteca. Elige el archivo «Biblioteca copia completa (fecha).zip» o «Biblioteca copia (fecha).json».";
    const buf=await f.arrayBuffer(),cab=new Uint8Array(buf.slice(0,2));
    // Se reconoce el zip por su contenido (empieza por «PK»), no por el nombre: el iPhone y el Mac a veces cambian el nombre o el tipo.
    if((cab[0]===0x50&&cab[1]===0x4b)||/\.zip$/i.test(f.name)||/zip/.test(f.type)){
      const z=await JSZip.loadAsync(buf);
      const rutas=Object.keys(z.files).filter(r=>!z.files[r].dir&&!/(^|\/)(__MACOSX|\.)/.test(r));
      // Si al elegirla se escogió la carpeta ya descomprimida, el iPhone la vuelve a comprimir y todo queda dentro de una carpeta: se busca donde esté.
      const rj=rutas.filter(r=>/(^|\/)biblioteca\.json$/.test(r)).sort((a,b)=>a.length-b.length)[0];
      if(!rj){
        // Un EPUB también es un zip: si se ha elegido un libro, se añade como libro en vez de dar error.
        if(z.file("META-INF/container.xml")||/\.epub$/i.test(f.name)){
          if(await anadirLibro(new File([buf],/\.epub$/i.test(f.name)?f.name:f.name+".epub",{type:"application/epub+zip"}),{silencio:true})){await renderBiblio();toast("Ese archivo era un libro, no una copia: lo he añadido a tu biblioteca")}
          else toast("Ese archivo es un libro, no una copia, y no se ha podido añadir");
          return;
        }
        throw new Error(NOCOPIA);
      }
      const pre=rj.slice(0,-"biblioteca.json".length);
      try{j=JSON.parse(await z.file(rj).async("string"))}catch(e){throw new Error(NOCOPIA)}
      if(!j||j.app!=="biblioteca")throw new Error(NOCOPIA);
      const ya=new Set((await DB.todos("libros")).filter(l=>!l.sinArchivo).map(l=>l.id));   // 3.24: a los que están sin archivo, la copia les pone el suyo
      for(const ruta of rutas.filter(r=>r.startsWith(pre+"libros/")&&/\.(epub|pdf|txt|md|cbz)$/i.test(r)&&!r.slice(pre.length+7).includes("/"))){
        const id=ruta.slice(pre.length+7).replace(/\.(epub|pdf|txt|md|cbz)$/i,"");if(ya.has(id))continue;
        const l=(j.libros||[]).find(x=>x.id===id),b=await z.file(ruta).async("blob");
        if(await anadirLibro(new File([b],((l&&l.titulo)||id)+".epub",{type:"application/epub+zip"}),{silencio:true}))nl++;
      }
    }else{try{j=JSON.parse(new TextDecoder().decode(buf))}catch(e){throw new Error(NOCOPIA)}}
    if(!j||j.app!=="biblioteca"||!Array.isArray(j.marcas))throw new Error(NOCOPIA);
    const {nuevas,cambiadas,quitar,fuera}=await fusionarDatos(j);
    /* 3.30: los libros que vuelven con esta copia traen todos sus subrayados, también si se quitaron con el libro (están apuntados como
       borrados y la fusión sola no los devolvería) */
    const vuelven=new Set((await DB.crudo("libros")).map(l=>l.id).filter(id=>!antes.has(id))),hay=new Set((await DB.todos("marcas")).map(m=>m.id));
    const faltan=j.marcas.filter(m=>m&&m.id&&vuelven.has(m.libro)&&!hay.has(m.id)).map(m=>({...m}));if(faltan.length){await DB.cambiarMarcas(faltan,[]);nuevas.push(...faltan)}
    avisaCambio();   // 3.30: lo recuperado sube a los demás dispositivos
    cerrarHoja(true);await renderBiblio();
    const pl=(n,s,p)=>n+" "+(n===1?s:p),partes=[];
    if(nl)partes.push(pl(nl,"libro nuevo","libros nuevos"));
    if(nuevas.length)partes.push(pl(nuevas.length,"subrayado nuevo","subrayados nuevos"));
    if(cambiadas.length)partes.push(pl(cambiadas.length,"puesto al día","puestos al día"));
    if(quitar.length)partes.push(pl(quitar.length,"borrado","borrados"));
    if(fuera)partes.push(pl(fuera,"libro quitado","libros quitados"));
    toast(partes.length?"Copia fusionada: "+partes.join(", "):"Todo estaba al día: la copia no traía nada nuevo");
  }catch(e){cerrarHoja(true);toast(e.message||"No se ha podido leer la copia")}
}

