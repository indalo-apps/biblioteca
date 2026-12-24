/* Biblioteca · cuadernos temáticos y enlaces entre libros (3.11). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   (No confundir con cuaderno.js, que son las notas de un solo libro y su ficha de cierre.)

   CUADERNOS: reúnen subrayados de varios libros alrededor de un tema, en el orden que quieras, con apartados, notas propias
   y un comentario en cada fragmento; se exportan como un documento (Word, Markdown, texto o PDF).
   Cada cuaderno es una entrada de «bib.cuad»:
     {id, t: título, d: de qué trata, it: [elementos], f: cuándo se creó, mod: último cambio}
   y cada elemento:
     {k:"m", id, a: cuándo se añadió, m: id del subrayado, l: libro, cap, ini, fin, x: texto, c: color, p: tu comentario}
     {k:"h", id, a, x: título del apartado}     {k:"n", id, a, x: nota propia}
   Un fragmento guarda su texto y su sitio en el libro: si un día se borra el subrayado, el cuaderno no lo pierde y sigue
   sabiendo volver al pasaje. Mientras el subrayado exista, manda el suyo (si cambias el texto o el color, se ve aquí).
   Viajan con la copia y la sincronización (paquete «base»). Los cuadernos borrados van en «bib.cuad-borr» (id → fecha).
   3.24.1: la fusión va elemento a elemento (cdUne). Cada elemento lleva «u» (su último cambio; si falta, «a»), el título «tu»,
   la descripción «du», y el cuaderno apunta lo quitado en «q» (id del elemento → fecha). Así lo añadido o escrito en un
   dispositivo sin conexión no se pierde cuando otro cambia después el mismo cuaderno.

   ENLACES ENTRE LIBROS: el campo «rel» de cada subrayado (2.1) ya enlazaba notas de un mismo libro en los dos sentidos;
   ahora puede enlazar con cualquier subrayado de la biblioteca (relEnlaza), y el enlace lleva al otro libro. */
"use strict";
const CD={abierto:store.get("bib.cd-ab","")||null,mm:null,foco:null};
const cdTodos=()=>{const v=store.get("bib.cuad",[]);return Array.isArray(v)?v.filter(c=>c&&c.id):[]};
const cdDe=id=>cdTodos().find(c=>c.id===id)||null;
const cdId=p=>p+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);
function cdGuarda(l,sinAviso){store.set("bib.cuad",l);if(!sinAviso&&typeof avisaCambio==="function")avisaCambio()}
function cdCambia(id,fn){
  const l=cdTodos(),i=l.findIndex(c=>c.id===id);if(i<0)return null;
  const c=JSON.parse(JSON.stringify(l[i]));if(fn(c)===false)return null;c.mod=Date.now();l[i]=c;cdGuarda(l);return c;
}
function cdNuevo(t){
  const ahora=Date.now(),c={id:cdId("c"),t:String(t||"").replace(/\s+/g," ").trim().slice(0,120)||"Cuaderno sin título",d:"",it:[],f:ahora,mod:ahora};
  const l=cdTodos();l.push(c);cdGuarda(l);return c;
}
function cdBorra(id){
  const l=cdTodos(),c=l.find(x=>x.id===id);if(!c)return null;
  const b=store.get("bib.cuad-borr",{});b[id]=Date.now();store.set("bib.cuad-borr",b);cdGuarda(l.filter(x=>x.id!==id));return c;
}
function cdRecupera(c){
  const b=store.get("bib.cuad-borr",{});delete b[c.id];store.set("bib.cuad-borr",b);
  const l=cdTodos().filter(x=>x.id!==c.id);l.push({...c,mod:Date.now()});cdGuarda(l);
}
const fragDe=m=>({k:"m",id:cdId("i"),a:Date.now(),m:m.id,l:m.libro,cap:+m.cap||0,ini:+m.ini||0,fin:+m.fin||0,x:String(m.texto||"").slice(0,4000),c:m.color||"",p:""});
/* fusión con lo que llega de una copia o de otro dispositivo */
const cdU=x=>+x.u||+x.a||0;
// l: el de aquí · c: el que llega → el cuaderno con lo de los dos (da lo mismo en los dos dispositivos)
function cdUne(l,c){
  const ml=l.mod||0,mc=c.mod||0,nuevo=mc>ml?c:ml>mc?l:(canonJ(c)>canonJ(l)?c:l),viejo=nuevo===c?l:c;
  const q={},lim=Date.now()-400*864e5;
  for(const o of [l.q,c.q])if(o&&typeof o==="object")for(const [k,t] of Object.entries(o))if(+t>lim&&+t>(q[k]||0))q[k]=+t;
  const vivo=x=>!(q[x.id]&&q[x.id]>=cdU(x)),pv=new Map((viejo.it||[]).map(x=>[x.id,x])),ya=new Set((nuevo.it||[]).map(x=>x.id));
  const it=[];for(const x of nuevo.it||[]){const y=pv.get(x.id),z=y&&cdU(y)>cdU(x)?y:x;if(vivo(z))it.push(z)}
  // lo que solo tiene el más viejo: se queda si no está quitado y es de después de FUS_ERA, detrás del que llevaba delante
  let ant=null;
  for(const x of viejo.it||[]){
    if(ya.has(x.id)){ant=x.id;continue}
    if(!x||!x.id||!vivo(x)||!((+x.a||0)>FUS_ERA))continue;
    const k=ant==null?-1:it.findIndex(y=>y.id===ant);
    if(ant==null)it.unshift(x);else if(k<0)it.push(x);else it.splice(k+1,0,x);
    ant=x.id}
  const f={...nuevo,it},fa=Math.min(l.f||Infinity,c.f||Infinity);if(isFinite(fa))f.f=fa;
  if((+viejo.tu||0)>(+nuevo.tu||0)){f.t=viejo.t;f.tu=viejo.tu}
  if((+viejo.du||0)>(+nuevo.du||0)){f.d=viejo.d;f.du=viejo.du}
  if(Object.keys(q).length)f.q=q;else delete f.q;
  // si lleva algo que el más reciente no tenía, es un cambio más (así lo aceptan también los dispositivos sin actualizar)
  f.mod=nuevo.mod||0;if(canonJ(f)!==canonJ(nuevo))f.mod=Math.max(ml,mc)+1;
  return f;
}
function cdFusiona(lista,borr){
  if(!Array.isArray(lista)&&!(borr&&typeof borr==="object"))return 0;
  const loc=new Map(cdTodos().map(c=>[c.id,c])),b=store.get("bib.cuad-borr",{});let n=0,subir=false;
  if(borr&&typeof borr==="object")for(const [id,ts] of Object.entries(borr))if(+ts>(b[id]||0))b[id]=+ts;
  for(const c of Array.isArray(lista)?lista:[]){
    if(!c||typeof c.id!=="string"||!Array.isArray(c.it))continue;
    if(b[c.id]&&b[c.id]>=(c.mod||0))continue;
    const l=loc.get(c.id);
    if(!l){loc.set(c.id,c);n++;continue}
    const f=cdUne(l,c),kf=canonJ(f);
    if(kf!==canonJ(c))subir=true;   // aquí queda algo que el otro no tiene
    if(kf!==canonJ(l)){loc.set(c.id,f);n++}
  }
  for(const id of Object.keys(b))if(loc.has(id)&&b[id]>=(loc.get(id).mod||0)){loc.delete(id);n++}
  store.set("bib.cuad-borr",b);if(n){cdGuarda([...loc.values()],true);try{if(FILTRO.vista==="notas"&&NG.pest==="cua")cdPinta()}catch(e){}}
  if(subir)marcaPorSubir();
  return n;
}
/* ---------- datos para pintar ---------- */
async function cdMarcas(forzar){
  if(CD.mm&&!forzar)return CD.mm;
  let ms=[];try{ms=await DB.todos("marcas")}catch(e){}
  CD.mm=new Map(ms.map(m=>[m.id,m]));return CD.mm;
}
// lo que se ve de un fragmento: el subrayado vivo si existe; si no, lo que se guardó
function fragVivo(x){
  const m=CD.mm&&CD.mm.get(x.m);
  return m?{texto:m.texto,color:m.color,libro:m.libro,cap:m.cap,ini:m.ini,fin:m.fin,vivo:true}:{texto:x.x,color:x.c,libro:x.l,cap:x.cap,ini:x.ini,fin:x.fin,vivo:false};
}
function fragDonde(v){
  const b=ngLibro(v.libro);if(!b)return {titulo:"Libro que ya no está en tu biblioteca",autor:"",pag:"",b:null};
  let pag="";try{pag=pagDeMeta(b,v.cap,v.ini)}catch(e){}
  return {titulo:b.titulo,autor:b.autor||"",pag,b};
}
function cdCuenta(c){
  const ms=c.it.filter(x=>x.k==="m"),lib=new Set(ms.map(x=>x.l)).size,ns=c.it.filter(x=>x.k==="n").length;
  const vv=c.vv&&c.vv.f?(typeof cdVivos==="function"&&CD.mm?cdVivos(c).length:null):null;
  return [ms.length?`${ms.length} fragmento${ms.length===1?"":"s"} de ${lib} libro${lib===1?"":"s"}`:"Sin fragmentos todavía",ns?`${ns} nota${ns===1?"":"s"} propia${ns===1?"":"s"}`:"",c.vv&&c.vv.f?(vv!=null?`se rellena solo (${vv})`:"se rellena solo"):"","cambiado "+fechaCorta(c.mod)].filter(Boolean).join(" · ");
}
// buscar en los cuadernos (para «Buscar»): título, de qué trata, apartados, notas, comentarios y textos
function cdBusca(q){
  const re=reBusca(q),out=[];
  for(const c of cdTodos()){
    const piezas=[c.t,c.d,...c.it.map(x=>x.k==="m"?(x.x+"\n"+(x.p||"")):x.x)];let tz="";
    for(const p of piezas){const t=String(p||"");re.lastIndex=0;const r=re.exec(plano(t));if(r){tz=p===c.t?"":trozo(t,r.index,r.index+r[0].length,40,60);out.push({...c,trozo:tz});break}}
  }
  return out.sort((a,b)=>(b.mod||0)-(a.mod||0));
}

/* ---------- Notas › Cuadernos ---------- */
async function cdPinta(cont){
  cont=cont||$("#estante");
  const c=CD.abierto?cdDe(CD.abierto):null;
  if(CD.abierto&&!c){CD.abierto=null;store.set("bib.cd-ab","")}
  if(c){await cdMarcas();if(FILTRO.vista!=="notas"||NG.pest!=="cua")return;cont.innerHTML=pestNotasHTML()+cdDetalle(c);iconos(cont);cdAjusta(cont);cdFocoVuelve(cont);return}
  const l=cdTodos().sort((a,b)=>(b.mod||0)-(a.mod||0));
  const nuevo=`<div class="cd-nuevo"><label class="sr" for="cd-nt">Título del cuaderno nuevo</label><input type="text" id="cd-nt" maxlength="120" placeholder="Tema del cuaderno nuevo (por ejemplo, Sesgos cognitivos)" autocomplete="off" enterkeyhint="done"><button class="btn primario" data-cdnuevo>${icono("mas")}Crear cuaderno</button></div>`;
  if(!l.length){cont.innerHTML=pestNotasHTML()+`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="cuaderno"></span></div><h2>Reúne ideas de varios libros</h2><p>Un cuaderno junta subrayados de distintos libros alrededor de un tema, en el orden que quieras, con apartados, tus comentarios y notas propias. Cada fragmento sabe volver a su página. Se exporta como un documento.</p></div>${nuevo}<p class="hint">También puedes añadir un subrayado a un cuaderno desde el propio libro: tócalo y elige «Añadir a un cuaderno».</p>`;iconos(cont);cdFocoVuelve(cont);return}
  cont.innerHTML=pestNotasHTML()+nuevo+`<p class="hint nt-cuenta" role="status">${l.length} cuaderno${l.length===1?"":"s"}</p>
    <ul class="lista-m cd-l">${l.map(c=>`<li><button class="fila-m cd-tj" data-cdab="${esc(c.id)}"><span class="cd-ico" aria-hidden="true">${icono("cuaderno")}</span><span class="nt-t"><b>${esc(c.t)}</b>${c.d?`<span class="nt-n">${esc(corto(c.d,160))}</span>`:""}<small>${esc(cdCuenta(c))}</small></span><span class="sub-f" aria-hidden="true">›</span></button></li>`).join("")}</ul>`;
  iconos(cont);cdFocoVuelve(cont);
}
function cdDetalle(c){
  const n=c.it.length,id=esc(c.id);
  const items=c.it.map((x,i)=>cdItem(x,i,n)).join("");
  return `<nav class="migas" aria-label="Dónde estás"><button class="btn mig" data-cdvolver>Cuadernos</button><span aria-hidden="true">›</span><span class="mig-a" aria-current="page">${esc(corto(c.t,60))}</span></nav>
  <div class="cd-cab" data-cd="${id}">
    <label class="lab" for="cd-t">Título</label><input type="text" id="cd-t" maxlength="120" value="${esc(c.t)}" autocomplete="off">
    <label class="lab" for="cd-d">De qué trata (sale al principio al exportarlo)</label><textarea id="cd-d" rows="2" placeholder="La idea que une estos fragmentos, qué buscas en ellos…">${esc(c.d||"")}</textarea>
    <p class="sr" role="status" id="cd-an"></p><p class="hint" id="cd-cuenta">${esc(cdCuenta(c))}</p>
  </div>
  ${n?`<ol class="cd-its">${items}</ol>`:c.vv&&c.vv.f?"":`<p class="hint cd-vacio">Este cuaderno está vacío. Empieza por «Añadir subrayados»: puedes buscar en todos tus libros a la vez y elegir varios.</p>`}
  <div class="cd-anadir" role="group" aria-label="Añadir al final">
    <button class="btn primario" data-cdadd="m">${icono("mas")}Añadir subrayados</button>
    <button class="btn" data-cdadd="h">${icono("mas")}Apartado</button>
    <button class="btn" data-cdadd="n">${icono("lapiz")}Nota propia</button>
  </div>
  ${c.vv&&c.vv.f?cdVivosHTML(c):""}
  ${c.it.some(x=>x.k==="m"||x.k==="n")||(c.vv&&c.vv.f&&cdVivos(c).length)?`<h2 class="cd-exp-h">Exportar</h2><div class="exportar" role="group" aria-label="Exportar el cuaderno"><button class="btn" data-cdexp="docx"><span data-i="resumen"></span><span>Word</span></button><button class="btn" data-cdexp="md"><span data-i="md"></span><span>Markdown</span></button><button class="btn" data-cdexp="copiar"><span data-i="copiar"></span><span>Copiar texto</span></button><button class="btn" data-cdexp="imprimir"><span data-i="imprimir"></span><span>Imprimir o PDF</span></button></div>`:""}
  <button class="btn peligro cd-borra" data-cdborra>${icono("papelera")}Borrar el cuaderno</button>`;
}
function cdItem(x,i,n){
  const iid=esc(x.id),nom=x.k==="m"?"«"+corto(fragVivo(x).texto,30)+"»":x.k==="h"?"el apartado «"+corto(x.x,30)+"»":"la nota «"+corto(x.x,30)+"»";
  const mov=`<div class="cd-bs"><button class="btn icono" data-cdmov="-1" data-iid="${iid}"${i===0?" disabled":""} aria-label="Subir ${esc(nom)}">↑</button><button class="btn icono" data-cdmov="1" data-iid="${iid}"${i===n-1?" disabled":""} aria-label="Bajar ${esc(nom)}">↓</button><button class="btn icono" data-cdquita="${iid}" aria-label="Quitar del cuaderno ${esc(nom)}">✕</button></div>`;
  if(x.k==="h")return `<li class="cd-i cd-h" data-iid="${iid}"><label class="sr" for="cdx-${iid}">Apartado</label><input type="text" id="cdx-${iid}" class="cd-hx" data-cdx="${iid}" maxlength="140" value="${esc(x.x)}" placeholder="Título del apartado">${mov}</li>`;
  if(x.k==="n")return `<li class="cd-i cd-n" data-iid="${iid}"><label class="lab" for="cdx-${iid}">${icono("lapiz")}Nota propia</label><textarea id="cdx-${iid}" data-cdx="${iid}" rows="2" placeholder="Tu reflexión, la relación entre estas ideas…">${esc(x.x)}</textarea>${mov}</li>`;
  const v=fragVivo(x),d=fragDonde(v),col=colorInfo(v.color||"amarillo");
  return `<li class="cd-i cd-m" data-iid="${iid}">
    <blockquote class="cd-q${v.color==="linea"?" linea":""}" style="--c:${col.css}">${esc(v.texto)}</blockquote>
    <p class="cd-ref">${esc(d.titulo)}${d.autor?" · "+esc(d.autor):""}${d.pag?" · pág. "+esc(String(d.pag)):""}${col.sim?` · <span aria-hidden="true">${col.sim}</span> ${esc(col.nombre)}`:""}</p>
    ${v.vivo?"":`<p class="hint">El subrayado ya no está en el libro; el cuaderno conserva el texto y el sitio.</p>`}
    <label class="lab" for="cdp-${iid}">Tu comentario</label><textarea id="cdp-${iid}" data-cdp="${iid}" rows="1" placeholder="Por qué está aquí, qué te sugiere…">${esc(x.p||"")}</textarea>
    <div class="cd-pie"><button class="btn" data-cdir="${iid}">${icono("libros")}Abrir en el libro</button>${mov}</div></li>`;
}
function cdAjusta(cont){cont.querySelectorAll(".cd-its textarea, #cd-d").forEach(t=>autosize(t))}
// tras repintar, el foco vuelve al botón equivalente (subir, bajar…) o al campo nuevo
function cdFocoVuelve(cont){
  const f=CD.foco;CD.foco=null;if(!f)return;
  const e=cont.querySelector(f);if(e&&!e.disabled){e.focus({preventScroll:false});if(e.scrollIntoView)e.scrollIntoView({block:"nearest"})}
}
function cdIr(x){
  const v=fragVivo(x),b=LIBROS.find(l=>l.id===v.libro);
  if(!b){toast("Ese libro ya no está en tu biblioteca");return}
  if(b.sinArchivo&&typeof hojaSinArchivo==="function"){hojaSinArchivo(b.id);return}
  ngIr({libro:v.libro,cap:v.cap,ini:v.ini,fin:v.fin});
}
// abrir un cuaderno desde cualquier sitio (Buscar, el aviso de «Añadido», el lector)
function cdAbrirDesde(id){
  CD.abierto=id;store.set("bib.cd-ab",id);NG.pest="cua";store.set("bib.ng-pest","cua");
  if(location.hash&&location.hash!=="#"){FILTRO.vista="notas";store.set("bib.vista","notas");location.hash="";return}
  irVista("notas");
}
const cdAbrir=cdAbrirDesde;

/* ---------- cuadernos que se rellenan solos (3.17) ----------
   c.vv = {f: filtro de Notas, d: cómo se dice}: cada subrayado que cumple el filtro sale en el cuaderno (y al exportarlo),
   sin copiarlo; «Pasar al cuaderno» lo copia como un fragmento normal, para comentarlo y moverlo. */
function cdVivos(c){
  if(!(c.vv&&c.vv.f)||!CD.mm)return [];
  const ids=new Set(LIBROS.map(l=>l.id)),ya=new Set(c.it.filter(x=>x.k==="m").map(x=>x.m));
  const l=filtraMarcas([...CD.mm.values()].filter(m=>ids.has(m.libro)&&!ya.has(m.id)),c.vv.f);
  const col=new Intl.Collator("es"),tit=m=>(ngLibro(m.libro)||{titulo:""}).titulo;
  return l.sort((a,b)=>(a.libro===b.libro?0:col.compare(tit(a),tit(b)))||a.cap-b.cap||a.ini-b.ini);
}
function cdVivosHTML(c){
  const l=cdVivos(c),MAX=200;
  return `<section class="cd-vivo" aria-labelledby="cdv-h"><h2 id="cdv-h">${icono("vista")}Se añaden solos</h2>
    <p class="hint">Entra solo cada subrayado con: <b>${esc(c.vv.d||filtroTexto(c.vv.f))}</b>. ${l.length?`Ahora son ${l.length}.`:"Ahora no hay ninguno."} Pásalo al cuaderno para comentarlo o moverlo.</p>
    ${l.length?`<ol class="cd-its cd-vv">${l.slice(0,MAX).map(m=>{const d=fragDonde(m),col=colorInfo(m.color||"amarillo");
      return `<li class="cd-i cd-m"><blockquote class="cd-q${m.color==="linea"?" linea":""}" style="--c:${col.css}">${esc(m.texto)}</blockquote>
        <p class="cd-ref">${esc(d.titulo)}${d.autor?" · "+esc(d.autor):""}${d.pag?" · pág. "+esc(String(d.pag)):""}${col.sim?` · <span aria-hidden="true">${col.sim}</span> ${esc(col.nombre)}`:""}</p>
        <div class="cd-pie"><button class="btn" data-cdvir="${esc(m.id)}">${icono("libros")}Abrir en el libro</button><button class="btn" data-cdvfija="${esc(m.id)}">${icono("mas")}Pasar al cuaderno</button></div></li>`}).join("")}</ol>${l.length>MAX?`<p class="hint">Y ${l.length-MAX} más (salen todos al exportar).</p>`:""}`:""}
    <button class="btn" data-cdvquita>Dejar de rellenarlo solo</button></section>`;
}

/* ---------- exportar ---------- */
function cdModelo(c){
  const secs=[];let s={cabeceras:[],items:[]};
  for(const x of c.it){
    if(x.k==="h"){if(s.items.length||s.cabeceras.length)secs.push(s);s={cabeceras:[{texto:x.x||"Apartado",nivel:0}],items:[]};continue}
    if(x.k==="n"){if(String(x.x||"").trim())s.items.push({texto:String(x.x).trim(),propia:true});continue}
    const v=fragVivo(x),d=fragDonde(v);
    s.items.push({texto:v.texto,ubic:[d.titulo,d.autor,d.pag?"pág. "+d.pag:""].filter(Boolean).join(", "),etiqueta:"",nota:String(x.p||"").trim(),notaEt:"Comentario: "});
  }
  if(s.items.length||s.cabeceras.length)secs.push(s);
  if(c.vv&&c.vv.f){const vs=cdVivos(c);if(vs.length)secs.push({cabeceras:[{texto:"Se añaden solos · "+(c.vv.d||filtroTexto(c.vv.f)),nivel:0}],items:vs.map(m=>{const d=fragDonde(m);return {texto:m.texto,ubic:[d.titulo,d.autor,d.pag?"pág. "+d.pag:""].filter(Boolean).join(", "),etiqueta:"",nota:String(m.nota||"").trim(),notaEt:"Nota: "}})})}   // 3.17
  return {titulo:c.t,autor:"",sub:"Cuaderno",fecha:new Date().toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"}),intro:String(c.d||"").trim(),ficha:null,secciones:secs,glosario:[]};
}
function cdMd(c){
  const M=cdModelo(c),L=["# "+M.titulo,"*Cuaderno · "+M.fecha+"*",""];if(M.intro)L.push(M.intro,"");
  for(const s of M.secciones){for(const h of s.cabeceras)L.push("## "+h.texto,"");
    for(const it of s.items){if(it.propia){L.push(it.texto,"");continue}
      L.push(...String(it.texto).split("\n").map(t=>"> "+t),">","> — "+it.ubic,"");if(it.nota)L.push("**Comentario:** "+it.nota.replace(/\n/g,"  \n"),"")}}
  return L.join("\n");
}
function cdTexto(c){
  const M=cdModelo(c),L=[M.titulo.toUpperCase(),"Cuaderno · "+M.fecha,""];if(M.intro)L.push(M.intro,"");
  for(const s of M.secciones){for(const h of s.cabeceras)L.push(h.texto,"-".repeat(Math.min(60,h.texto.length)),"");
    for(const it of s.items){if(it.propia){L.push(it.texto,"");continue}L.push("«"+it.texto+"»","   — "+it.ubic);if(it.nota)L.push("   Comentario: "+it.nota);L.push("")}}
  return L.join("\n");
}
async function cdExporta(c,a,b){
  await cdMarcas(true);
  if(a==="docx"){b.disabled=true;try{await entregar(await RESUMEN.aDocx(cdModelo(c)),RESUMEN.nombreArchivo(c.t,"docx","Cuaderno"))}finally{b.disabled=false}}
  else if(a==="md")await entregar(new Blob([cdMd(c)],{type:"text/markdown"}),RESUMEN.nombreArchivo(c.t,"md","Cuaderno"));
  else if(a==="copiar")toast(await copiarTexto(cdTexto(c))?"Cuaderno copiado":"No se ha podido copiar");
  else if(a==="imprimir"){$("#imprimir").innerHTML=RESUMEN.aHtml(cdModelo(c));setTimeout(()=>print(),60)}
}

/* ---------- elegir subrayados de toda la biblioteca (para el cuaderno o para enlazar) ----------
   o: {titulo, multi, ya:Set (ya están: salen marcados y no se pueden elegir), fuera:Set (no salen), libro (filtro inicial),
       boton(n) → texto del botón, alElegir(ids)} */
async function elegirMarcas(o){
  const ids=new Set(LIBROS.map(l=>l.id));let ms=[];try{ms=(await DB.todos("marcas")).filter(m=>ids.has(m.libro)&&!(o.fuera&&o.fuera.has(m.id)))}catch(e){}
  const ya=o.ya||new Set(),sel=[],E={q:"",libro:o.libro||"",etiq:"",max:120};
  const libros=LIBROS.filter(b=>ms.some(m=>m.libro===b.id)).sort((a,b)=>a.titulo.localeCompare(b.titulo,"es"));
  const etqs=typeof etqDe==="function"?etqDe(ms):[];
  const plan=new Map(ms.map(m=>{const b=ngLibro(m.libro);return [m.id,plano(m.texto+" "+(m.nota||"")+" "+(m.etiq||[]).join(" ")+" "+(b?b.titulo+" "+(b.autor||""):"")).replace(/\s+/g," ")]}));
  ms.sort((a,b)=>(b.mod||b.fecha||0)-(a.mod||a.fecha||0));
  const h=abrirHoja(esc(o.titulo),`<div class="cde">
    <input type="search" id="cde-q" placeholder="Buscar en tus subrayados y notas" aria-label="Buscar en los subrayados y notas de todos tus libros" autocomplete="off">
    <div class="cde-f">${libros.length>1?`<label class="sr" for="cde-l">Libro</label><select id="cde-l"><option value="">Todos los libros</option>${libros.map(b=>`<option value="${esc(b.id)}"${b.id===E.libro?" selected":""}>${esc(corto(b.titulo,50))}</option>`).join("")}</select>`:""}
    ${etqs.length?`<label class="sr" for="cde-e">Etiqueta</label><select id="cde-e"><option value="">Todas las etiquetas</option>${etqs.map(t=>`<option value="${esc(t)}">#${esc(t)}</option>`).join("")}</select>`:""}</div>
    <p class="hint" id="cde-n" role="status"></p><ul class="lista-m cde-l" id="cde-lista"></ul></div>`,
    `<button class="btn primario block" data-cde-ok disabled>${esc(o.boton(0))}</button>`,null,{clase:"h-cde"});
  const lista=h.querySelector("#cde-lista"),ok=h.querySelector("[data-cde-ok]"),cuenta=h.querySelector("#cde-n");
  const vis=()=>{const q=plano(E.q.trim()).replace(/\s+/g," ");return ms.filter(m=>(!E.libro||m.libro===E.libro)&&(!E.etiq||tieneEtq(m,E.etiq))&&(!q||plan.get(m.id).includes(q)))};
  const pinta=()=>{
    const l=vis(),v=l.slice(0,E.max);
    cuenta.textContent=(l.length===ms.length?`${ms.length} subrayado${ms.length===1?"":"s"}`:`${l.length} de ${ms.length} subrayados`)+(o.multi&&sel.length?` · ${sel.length} elegido${sel.length===1?"":"s"}`:"");
    lista.innerHTML=v.map(m=>{const b=ngLibro(m.libro)||{titulo:""},c=colorInfo(m.color),y=ya.has(m.id),e=sel.includes(m.id);let pag="";try{pag=pagDeMeta(b,m.cap,m.ini)}catch(_){}
      return `<li><label class="cde-i${y?" ya":""}"><input type="${o.multi?"checkbox":"radio"}" name="cde" value="${esc(m.id)}"${y||e?" checked":""}${y?" disabled":""}><span class="nt-t"><span class="nt-tx"><span class="nt-x${m.color==="linea"?" linea":""}" style="--c:${c.css}">${esc(corto(m.texto,240))}</span></span>${(m.nota||"").trim()?`<span class="nt-n">${esc(corto(m.nota,120))}</span>`:""}<small>${esc(corto(b.titulo,60))}${pag?" · pág. "+pag:""}${y?" · ya está":""}</small></span></label></li>`}).join("")+
      (l.length>v.length?`<li><button class="btn block" data-cde-mas>Mostrar más (${l.length-v.length} sin ver)</button></li>`:"")+(l.length?"":`<li class="hint">Nada con este filtro.</li>`);
  };
  const boton=()=>{ok.disabled=!sel.length;ok.textContent=o.boton(sel.length)};
  pinta();
  let t=null;
  h.addEventListener("input",e=>{if(e.target.id==="cde-q"){E.q=e.target.value;E.max=120;clearTimeout(t);t=setTimeout(pinta,180)}});
  h.addEventListener("change",e=>{const x=e.target;
    if(x.id==="cde-l"){E.libro=x.value;E.max=120;pinta();return}
    if(x.id==="cde-e"){E.etiq=x.value;E.max=120;pinta();return}
    if(x.name==="cde"){const id=x.value;if(!o.multi){sel.length=0;if(x.checked)sel.push(id)}else if(x.checked){if(!sel.includes(id))sel.push(id)}else sel.splice(sel.indexOf(id),1);boton();
      if(o.multi)cuenta.textContent=cuenta.textContent.replace(/ · \d+ elegidos?$/,"")+(sel.length?` · ${sel.length} elegido${sel.length===1?"":"s"}`:"")}});
  h.addEventListener("click",e=>{
    if(e.target.closest("[data-cde-mas]")){const n=lista.querySelectorAll("li").length-1;E.max+=200;pinta();const f=lista.querySelectorAll("input")[n];if(f)f.focus();return}
    if(e.target.closest("[data-cde-ok]")&&sel.length){const l=sel.map(id=>ms.find(m=>m.id===id)).filter(Boolean);cerrarHoja(true);o.alElegir(l)}
  });
  setTimeout(()=>{const q=h.querySelector("#cde-q");if(q&&innerWidth>=760)q.focus()},80);
}

/* ---------- añadir un subrayado a un cuaderno (desde el lector, el panel del libro o Notas) ---------- */
function cdAnadirMarca(m){
  const l=cdTodos().sort((a,b)=>(b.mod||0)-(a.mod||0));
  const h=abrirHoja("Añadir a un cuaderno",`<p class="cita-t" style="--c:${colorInfo(m.color).css};font-family:inherit">«${esc(corto(m.texto,200))}»</p>
    ${l.length?`<ul class="lista-m cd-el">${l.map(c=>{const y=c.it.some(x=>x.k==="m"&&x.m===m.id);return `<li><button class="fila-m" data-cdel="${esc(c.id)}"${y?" disabled":""}><span class="cd-ico" aria-hidden="true">${icono("cuaderno")}</span><span class="nt-t"><b>${esc(c.t)}</b><small>${y?"✓ Ya está en este cuaderno":esc(cdCuenta(c))}</small></span></button></li>`}).join("")}</ul>`:`<p class="hint">Aún no tienes ningún cuaderno. Crea el primero: reunirá subrayados de varios libros sobre un mismo tema.</p>`}
    <div class="cd-nuevo"><label class="sr" for="cd-nt2">Título del cuaderno nuevo</label><input type="text" id="cd-nt2" maxlength="120" placeholder="Cuaderno nuevo (por ejemplo, Sesgos cognitivos)" autocomplete="off" enterkeyhint="done"><button class="btn" data-cdel-nuevo>${icono("mas")}Crear y añadir</button></div>`,null);
  const pon=c=>{const r=cdCambia(c.id,x=>{if(x.it.some(y=>y.k==="m"&&y.m===m.id))return false;x.it.push(fragDe(m))});cerrarHoja(true);
    toast(r?`Añadido a «${corto(c.t,40)}»`:"Ya estaba en ese cuaderno",{label:"Abrir",fn:()=>cdAbrirDesde(c.id)})};
  h.addEventListener("click",e=>{
    const b=e.target.closest("[data-cdel]");if(b){const c=cdDe(b.dataset.cdel);if(c)pon(c);return}
    if(e.target.closest("[data-cdel-nuevo]")){const i=h.querySelector("#cd-nt2");if(!i.value.trim()){i.focus();toast("Escribe el tema del cuaderno");return}pon(cdNuevo(i.value))}
  });
  h.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="cd-nt2"){e.preventDefault();h.querySelector("[data-cdel-nuevo]").click()}});
}

/* ---------- enlaces entre subrayados de distintos libros ---------- */
const REL={m:new Map()};   // subrayados de otros libros que salen como enlace (se leen de la base de datos)
async function relCarga(ids){
  const f=ids.filter(id=>!REL.m.has(id));if(!f.length)return false;
  for(const id of f){try{const m=await DB.get("marcas",id);REL.m.set(id,m||null)}catch(e){REL.m.set(id,null)}}
  return true;
}
const relRef=m=>{const b=ngLibro(m.libro);let pag="";try{pag=pagDeMeta(b,m.cap,m.ini)}catch(e){}return {id:m.id,texto:m.texto,pag,libro:m.libro,tit:b?b.titulo:""}};
/* enlaza (o desenlaza) dos subrayados en los dos sentidos; los que el contexto tiene en memoria se cambian a través de él
   (para que el lector o Notas no los pisen luego con su copia), los demás directamente en la base de datos */
async function relEnlaza(ctx,a,b,quitar){
  const fn=x=>{const otro=x.id===a?b:a,r=new Set(x.rel||[]);if(quitar)r.delete(otro);else r.add(otro);return {...x,rel:[...r]}};
  const enCtx=[a,b].filter(id=>ctx.marca(id)),fuera=[a,b].filter(id=>!enCtx.includes(id));
  if(enCtx.length)await ctx.cambia(enCtx,fn);
  const puts=[];for(const id of fuera){const m=await DB.get("marcas",id);if(m)puts.push(fn(m))}
  if(puts.length){await DB.cambiarMarcas(puts,[]);puts.forEach(m=>REL.m.set(m.id,m));if(CD.mm)puts.forEach(m=>CD.mm.set(m.id,m))}
}
function relElegir(ctx,id){
  const m=ctx.marca(id);if(!m)return;
  elegirMarcas({titulo:"Enlazar con otra nota",multi:false,fuera:new Set([id,...(m.rel||[])]),boton:()=>"Enlazar",
    alElegir:async l=>{const o=l[0];if(!o)return;REL.m.set(o.id,o);await relEnlaza(ctx,id,o.id,false);ctx.repinta();
      const b=ngLibro(o.libro);toast(o.libro===m.libro?"Notas enlazadas":`Enlazada con «${corto(b?b.titulo:"otro libro",40)}»`)}});
}

/* ---------- eventos de Notas › Cuadernos ---------- */
(()=>{
  const est=$("#estante"),activo=()=>FILTRO.vista==="notas"&&NG.pest==="cua";
  const actual=()=>CD.abierto?cdDe(CD.abierto):null;
  const quita=(c,iid)=>{const antes=c.it.map(x=>({...x})),x=c.it.find(y=>y.id===iid);
    cdCambia(c.id,z=>{z.it=z.it.filter(y=>y.id!==iid);(z.q=z.q||{})[iid]=Date.now()});const i=antes.findIndex(y=>y.id===iid),sig=antes[i+1]||antes[i-1];
    CD.foco=sig?`[data-iid="${CSS.escape(sig.id)}"] [data-cdquita]`:"[data-cdadd=m]";cdPinta();
    toast(x&&x.k==="m"?"Fragmento quitado del cuaderno":x&&x.k==="h"?"Apartado quitado":"Nota quitada",{label:"Deshacer",fn:()=>{cdCambia(c.id,z=>{const t=Date.now();z.it=antes.map(y=>y.id===iid?{...y,u:t}:y);if(z.q)delete z.q[iid]});if(activo())cdPinta()}})};
  est.addEventListener("click",async e=>{
    if(!activo())return;const t=e.target;
    if(t.closest("[data-ngpest]"))return;   // las pestañas las lleva vocab.js
    e.stopImmediatePropagation();
    cdYa();   // 3.24.1: lo que se estaba escribiendo se guarda antes de repintar
    if(t.closest("[data-cdnuevo]")){const i=est.querySelector("#cd-nt");if(!i||!i.value.trim()){if(i)i.focus();toast("Escribe el tema del cuaderno");return}
      const c=cdNuevo(i.value);CD.abierto=c.id;store.set("bib.cd-ab",c.id);CD.foco="[data-cdadd=m]";await cdPinta();toast(`Cuaderno «${corto(c.t,40)}» creado`);return}
    const ab=t.closest("[data-cdab]");if(ab){CD.abierto=ab.dataset.cdab;store.set("bib.cd-ab",CD.abierto);CD.mm=null;CD.foco="#cd-t";await cdPinta();scrollTo(0,0);return}
    if(t.closest("[data-cdvolver]")){const id=CD.abierto;CD.abierto=null;store.set("bib.cd-ab","");CD.foco=`[data-cdab="${CSS.escape(id||"")}"]`;cdPinta();return}
    const c=actual();if(!c)return;
    const ad=t.closest("[data-cdadd]");if(ad){const k=ad.dataset.cdadd;
      if(k==="m"){elegirMarcas({titulo:`Añadir a «${corto(c.t,40)}»`,multi:true,ya:new Set(c.it.filter(x=>x.k==="m").map(x=>x.m)),boton:n=>n?`Añadir ${n} al cuaderno`:"Elige uno o varios",
        alElegir:l=>{cdCambia(c.id,z=>{for(const m of l)if(!z.it.some(y=>y.k==="m"&&y.m===m.id))z.it.push(fragDe(m))});l.forEach(m=>CD.mm&&CD.mm.set(m.id,m));
          const ult=cdDe(c.id).it.slice(-1)[0];CD.foco=ult?`[data-iid="${CSS.escape(ult.id)}"] textarea`:null;cdPinta();toast(l.length===1?"Fragmento añadido":l.length+" fragmentos añadidos")}});return}
      const x={k,id:cdId("i"),a:Date.now(),x:""};cdCambia(c.id,z=>{z.it.push(x)});CD.foco=`#cdx-${CSS.escape(x.id)}`;cdPinta();return}
    const mv=t.closest("[data-cdmov]");if(mv){const iid=mv.dataset.iid,d=+mv.dataset.cdmov;cdCambia(c.id,z=>{const i=z.it.findIndex(y=>y.id===iid),j=i+d;if(i<0||j<0||j>=z.it.length)return false;[z.it[i],z.it[j]]=[z.it[j],z.it[i]]});
      CD.foco=`[data-iid="${CSS.escape(iid)}"] [data-cdmov="${d}"]`;await cdPinta();
      const li=est.querySelector(`[data-iid="${CSS.escape(iid)}"]`);if(li&&!li.contains(document.activeElement)){const b=li.querySelector("[data-cdmov]:not([disabled])");if(b)b.focus()}
      const an=document.getElementById("cd-an");if(an)an.textContent=d<0?"Subido":"Bajado";return}
    const qu=t.closest("[data-cdquita]");if(qu){quita(c,qu.dataset.cdquita);return}
    const ir=t.closest("[data-cdir]");if(ir){const x=c.it.find(y=>y.id===ir.dataset.cdir);if(x)cdIr(x);return}
    // 3.17: cuadernos que se rellenan solos
    const vi=t.closest("[data-cdvir]");if(vi){const m=CD.mm&&CD.mm.get(vi.dataset.cdvir);if(m)cdIr({m:m.id,x:m.texto,c:m.color,l:m.libro,cap:m.cap,ini:m.ini,fin:m.fin});return}
    const vf=t.closest("[data-cdvfija]");if(vf){const m=CD.mm&&CD.mm.get(vf.dataset.cdvfija);if(m){const fr=fragDe(m);cdCambia(c.id,z=>{if(!z.it.some(y=>y.k==="m"&&y.m===m.id))z.it.push(fr)});CD.foco=`[data-iid="${CSS.escape(fr.id)}"] textarea`;cdPinta();toast("Fragmento pasado al cuaderno: ya puedes comentarlo y moverlo")}return}
    if(t.closest("[data-cdvquita]")){const vv=c.vv;cdCambia(c.id,z=>{delete z.vv});cdPinta();toast("Ya no se rellena solo",{label:"Deshacer",fn:()=>{cdCambia(c.id,z=>{z.vv=vv});if(activo())cdPinta()}});return}
    const ex=t.closest("[data-cdexp]");if(ex){cdExporta(c,ex.dataset.cdexp,ex);return}
    if(t.closest("[data-cdborra]")){
      const h=abrirHoja("¿Borrar el cuaderno?",`<p>Se borrará «${esc(c.t)}» con su orden, sus apartados, tus comentarios y tus notas propias. <b>Los subrayados no se tocan</b>: siguen en sus libros y en Notas.</p>`,
        `<button class="btn block peligro" data-si>Borrar el cuaderno</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h.addEventListener("click",ev=>{if(!ev.target.closest("[data-si]"))return;const v=cdBorra(c.id);cerrarHoja(true);CD.abierto=null;store.set("bib.cd-ab","");cdPinta();
        if(v)toast(`Cuaderno «${corto(v.t,40)}» borrado`,{label:"Deshacer",fn:()=>{cdRecupera(v);if(activo())cdPinta()}})});return}
  },true);
  // lo que se escribe se guarda solo, sin repintar (para no perder el foco ni el cursor)
  const tq=new Map(),cdYa=()=>{for(const [k,p] of [...tq]){clearTimeout(p.t);tq.delete(k);p.fn()}};
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="visible")cdYa()});addEventListener("pagehide",cdYa);
  est.addEventListener("input",e=>{
    if(!activo())return;e.stopImmediatePropagation();const t=e.target,c=actual();if(t.tagName==="TEXTAREA")autosize(t);if(!c)return;
    const k=t.id==="cd-t"?"t":t.id==="cd-d"?"d":t.dataset.cdx?"x:"+t.dataset.cdx:t.dataset.cdp?"p:"+t.dataset.cdp:"";if(!k)return;
    const fn=()=>{const v=t.value,ah=Date.now();
      cdCambia(c.id,z=>{if(k==="t"){const n=v.replace(/\s+/g," ").trim().slice(0,120);if(!n||n===z.t)return false;z.t=n;z.tu=ah}else if(k==="d"){if(v===z.d)return false;z.d=v;z.du=ah}
        else{const [w,iid]=[k[0],k.slice(2)],x=z.it.find(y=>y.id===iid);if(!x)return false;if(w==="x"){if(x.x===v)return false;x.x=v}else{if((x.p||"")===v)return false;x.p=v}x.u=ah}});
      if(k==="t"){const m=est.querySelector(".migas .mig-a");if(m)m.textContent=corto(v.trim()||c.t,60)}
      const cu=est.querySelector("#cd-cuenta");if(cu){const z=cdDe(c.id);if(z)cu.textContent=cdCuenta(z)}};
    if(tq.has(k))clearTimeout(tq.get(k).t);tq.set(k,{fn,t:setTimeout(()=>{tq.delete(k);fn()},450)});
  },true);
  est.addEventListener("change",e=>{if(activo())e.stopImmediatePropagation()},true);
  est.addEventListener("keydown",e=>{if(!activo())return;e.stopImmediatePropagation();
    if(e.key==="Enter"&&e.target.id==="cd-nt"){e.preventDefault();est.querySelector("[data-cdnuevo]").click()}},true);
})();
