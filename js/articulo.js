/* Biblioteca · artículos de la web como libros (3.14), como «Enviar a Kindle». © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   «Ordenar y ver» › «Añadir un artículo de la web» (o abrir la app con «?articulo=<dirección>», útil como marcador en el
   ordenador): el servidor de sincronización trae la página (la app sola no puede leer otras webs), Readability de Mozilla
   (datos/readability.js, se carga al usarlo) saca el artículo sin menús ni anuncios y se guarda como un libro Markdown
   (título, autor o web, fecha, dirección de origen y el texto con títulos, listas, citas y enlaces; sin imágenes), en la
   colección «Artículos». Sin servidor o si la página no se deja, se puede pegar el texto.
   El archivo .md se queda en este dispositivo; con la carpeta de libros conectada (ordenador) se escribe también en
   «Artículos», y si no, se puede guardar con «Guardar el archivo» (por ejemplo en iCloud Drive › Biblioteca) para tenerlo
   en los demás dispositivos. Se carga después de app.js. */
"use strict";
const ART_COL="Artículos";
let ART_RD=null;
function artCargaReadability(){
  if(typeof Readability==="function")return Promise.resolve();
  if(!ART_RD)ART_RD=new Promise((ok,no)=>{const s=document.createElement("script");s.src="datos/readability.js";s.onload=()=>ok();s.onerror=()=>{ART_RD=null;s.remove();no(new Error("readability"))};document.head.appendChild(s)});
  return ART_RD;
}
// HTML (del artículo ya limpio) → Markdown sencillo
function artMarkdown(raiz,base){
  const abs=u=>{try{return new URL(u,base).href}catch(e){return ""}};
  const linea=t=>t.replace(/[ \t\u00a0]+/g," ").replace(/ *\n */g,"\n").trim();
  const esc1=t=>t.replace(/([*_`\[\]])/g,"\\$1");
  function inl(n){
    if(n.nodeType===3)return esc1(n.data.replace(/\s+/g," "));
    if(n.nodeType!==1)return "";
    const tg=n.tagName,h=[...n.childNodes].map(inl).join("");
    if(/^(SCRIPT|STYLE|NOSCRIPT|SVG|BUTTON|FORM|IFRAME|IMG|PICTURE|VIDEO|AUDIO|CANVAS)$/.test(tg))return "";
    if(tg==="BR")return "\n";
    if((tg==="EM"||tg==="I"||tg==="CITE")&&h.trim())return `*${h.trim()}*`+(/\s$/.test(h)?" ":"");
    if((tg==="STRONG"||tg==="B")&&h.trim())return `**${h.trim()}**`+(/\s$/.test(h)?" ":"");
    if(tg==="CODE")return "`"+n.textContent.replace(/`/g,"'")+"`";
    if(tg==="A"){const u=abs(n.getAttribute("href")||"");return h.trim()&&/^https?:/.test(u)?`[${h.trim()}](${u})`:h}
    return h;
  }
  const out=[],BLQ=/^(P|DIV|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|FIGURE|BLOCKQUOTE|UL|OL|LI|H[1-6]|PRE|TABLE|HR|DL|DT|DD|FIGCAPTION|DETAILS|SUMMARY)$/;
  const tieneBloques=n=>[...n.children].some(c=>BLQ.test(c.tagName));
  function blq(n,pref){
    if(n.nodeType===3){const t=linea(n.data);if(t)out.push(pref+esc1(t));return}
    if(n.nodeType!==1)return;
    const tg=n.tagName;
    if(/^(SCRIPT|STYLE|NOSCRIPT|SVG|BUTTON|FORM|IFRAME|NAV|IMG|PICTURE|VIDEO|AUDIO|CANVAS)$/.test(tg))return;
    if(/^H[1-6]$/.test(tg)){const t=linea(inl(n));if(t)out.push("#".repeat(Math.min(6,+tg[1]+1))+" "+t.replace(/\n/g," "));return}   // el título del artículo va con «#»
    if(tg==="HR"){out.push("---");return}
    if(tg==="PRE"){out.push("```\n"+n.textContent.replace(/```/g,"'''").replace(/\s+$/,"")+"\n```");return}
    if(tg==="BLOCKQUOTE"){const a=out.length;[...n.childNodes].forEach(c=>blq(c,""));for(let i=a;i<out.length;i++)out[i]=out[i].split("\n").map(l=>"> "+l).join("\n");return}
    if(tg==="UL"||tg==="OL"){let k=1;[...n.children].forEach(li=>{if(li.tagName!=="LI")return;const t=linea(inl(li));if(t)out.push((tg==="OL"?(k++)+". ":"- ")+t.replace(/\n/g," "))});return}
    if(tg==="TABLE"){[...n.querySelectorAll("tr")].forEach(tr=>{const t=[...tr.children].map(td=>linea(inl(td)).replace(/\n/g," ")).filter(Boolean).join(" · ");if(t)out.push(t)});return}
    if(tg==="FIGCAPTION"){const t=linea(inl(n));if(t)out.push("*"+t.replace(/\n/g," ")+"*");return}
    if(tieneBloques(n)){[...n.childNodes].forEach(c=>blq(c,pref));return}
    const t=linea(inl(n));if(t)out.push(pref+t);
  }
  [...raiz.childNodes].forEach(c=>blq(c,""));
  return out.join("\n\n").replace(/\n{3,}/g,"\n\n");
}
const artFecha=s=>{const d=s?new Date(s):null;return d&&!isNaN(d)?d.toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"}):""};
const artLimpio=t=>String(t||"").replace(/[\r\n]+/g," ").replace(/"/g,"'").trim();
function artArchivo(titulo,autor,cuerpo,u,fecha){
  const hoy=new Date().toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});
  let host="";try{host=u?new URL(u).hostname.replace(/^www\./,""):""}catch(e){}
  const cab=["---",`title: "${artLimpio(titulo)||"Artículo"}"`,`author: "${artLimpio(autor||host)||"Artículo de la web"}"`,"---","",
    "# "+(artLimpio(titulo)||"Artículo"),"",
    "*"+[artLimpio(autor)&&artLimpio(autor)!==host?artLimpio(autor):"",fecha?"Publicado el "+fecha:"",u?`De [${host||u}](${u})`:"","Guardado en Biblioteca el "+hoy].filter(Boolean).join(" · ")+"*","",""].join("\n");
  const md=cab+cuerpo.trim()+"\n";
  const nom=(artLimpio(titulo).replace(/[\\/:*?"<>|#&'%]+/g," ").replace(/\s+/g," ").trim().slice(0,90)||"Artículo")+".md";
  return new File([md],nom,{type:"text/markdown"});
}
async function artTrae(u){
  if(typeof nubeConectada!=="function"||!nubeConectada())throw Object.assign(new Error("Para traer artículos hace falta tener conectada la sincronización (Ajustes › Sincronizar entre dispositivos): es tu servidor el que abre la página. Mientras tanto, puedes pegar el texto."),{sinNube:true});
  let r;try{r=await nubePide("/articulo?u="+encodeURIComponent(u),{espera:35000})}catch(e){throw new Error("No se ha podido hablar con tu servidor. ¿Hay conexión?")}
  if(r.status===404)throw new Error("Tu servidor todavía no sabe traer artículos. Se pone al día solo en unos minutos; vuelve a probar más tarde.");
  if(!r.ok)throw await nubeError(r);
  const buf=await r.arrayBuffer(),tipo=r.headers.get("X-Tipo")||"text/html",fin=r.headers.get("X-Url")||u;
  // juego de caracteres: el de la cabecera o el de la página; si no, UTF-8
  let cs=(/charset=([\w-]+)/i.exec(tipo)||[])[1];
  if(!cs){const ini=new TextDecoder("latin1").decode(new Uint8Array(buf,0,Math.min(buf.byteLength,4096)));cs=(/<meta[^>]+charset=["']?([\w-]+)/i.exec(ini)||[])[1]}
  let html;try{html=new TextDecoder(cs||"utf-8").decode(buf)}catch(e){html=new TextDecoder("utf-8").decode(buf)}
  if(/text\/plain/.test(tipo))return {titulo:"",autor:"",cuerpo:html.replace(/\r\n?/g,"\n"),u:fin,fecha:""};
  await artCargaReadability();
  const doc=new DOMParser().parseFromString(html,"text/html");
  const b=doc.createElement("base");b.href=fin;doc.head.prepend(b);
  const a=new Readability(doc,{charThreshold:300}).parse();
  if(!a||!a.content||(a.textContent||"").trim().length<200)throw new Error("En esa página no se ha encontrado el texto de un artículo (quizá hay que entrar con usuario, o es una portada con muchas noticias). Puedes copiar el texto y pegarlo.");
  const cont=new DOMParser().parseFromString(a.content,"text/html").body;
  let cuerpo=artMarkdown(cont,fin);
  // si el artículo empieza repitiendo su título, fuera
  const t1=(a.title||"").trim();if(t1)cuerpo=cuerpo.replace(new RegExp("^#{1,6} "+t1.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\s*\\n+"),"");
  return {titulo:t1||doc.title||"",autor:(a.byline||"").replace(/^(por|by)\s+/i,"").trim()||a.siteName||"",cuerpo,u:fin,fecha:artFecha(a.publishedTime)};
}
async function artGuarda(art){
  const f=artArchivo(art.titulo,art.autor,art.cuerpo,art.u,art.fecha);
  const id=await anadirLibro(f,{silencio:true});
  if(!id)return null;
  const m=await DB.get("libros",id);
  if(m){
    const cols=store.get("bib.colecciones",[]);if(!cols.includes(ART_COL)){cols.push(ART_COL);store.set("bib.colecciones",cols)}
    colAlta(ART_COL);
    m.colecciones=[...new Set([...(m.colecciones||[]),ART_COL])];
    // con la carpeta de libros conectada (ordenador), el archivo se escribe también allí, en «Artículos»
    if(typeof CARP!=="undefined"&&CARP.h&&typeof carpPermiso==="function"){
      try{if(await carpPermiso(false)){const dir=await CARP.h.getDirectoryHandle(ART_COL,{create:true});const fh=await dir.getFileHandle(f.name,{create:true}),w=await fh.createWritable();await w.write(f);await w.close();
        m.ubic=[CARP.nombre,ART_COL].filter(Boolean).join(" › ");m.ubicA=true;m.ubicT=Date.now();m.archivo=f.name;m._enCarp=true}}catch(e){}
    }
    const enCarp=!!m._enCarp;delete m._enCarp;
    await DB.put("libros",m);avisaCambio();
    if(typeof renderBiblio==="function")await renderBiblio();
    toast(enCarp?`«${m.titulo}» guardado en «${ART_COL}» (y en tu carpeta de libros)`:`«${m.titulo}» guardado en «${ART_COL}»`,{label:"Leer",fn:()=>{location.hash="#leer/"+id}},
      enCarp?null:(()=>{const b=document.createElement("button");b.className="toast-act";b.textContent="Guardar el archivo";b.addEventListener("click",()=>entregar(f,f.name));return b})());
  }
  return id;
}
function abrirArticulo(uIni){
  const h=abrirHoja("Añadir un artículo de la web",`
    <p class="hint">Pega la dirección de un artículo o de una entrada de blog. La app guarda su texto (sin menús, anuncios ni imágenes) como un libro más, en la colección «${ART_COL}», para leerlo, subrayarlo y tenerlo sin conexión.</p>
    <label class="lab" for="art-u">Dirección del artículo</label>
    <div class="fila art-fila"><input type="url" id="art-u" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…" value="${esc(uIni||"")}">${navigator.clipboard&&navigator.clipboard.readText?`<button class="btn" data-art="pegar">Pegar</button>`:""}</div>
    <button class="btn primario block" data-art="traer"><span data-i="web"></span>Traer el artículo</button>
    <p class="hint" id="art-est" role="status" aria-live="polite">${typeof nubeConectada==="function"&&nubeConectada()?"Lo trae tu servidor de sincronización: la página no ve nada tuyo.":"Para traerlo hace falta tener conectada la sincronización (Ajustes › Sincronizar entre dispositivos). Si no, pega el texto aquí abajo."}</p>
    <details class="aa-sec art-pega"${typeof nubeConectada==="function"&&nubeConectada()?"":" open"}><summary>O pega el texto<small>si la página no se deja</small></summary><div class="aa-sec-c">
      <label class="lab" for="art-t">Título</label><input type="text" id="art-t" maxlength="200" autocomplete="off">
      <label class="lab" for="art-x">Texto</label><textarea id="art-x" rows="8" placeholder="Copia el artículo en la web y pégalo aquí."></textarea>
      <button class="btn block" data-art="texto">Guardar el texto como artículo</button></div></details>
    <details class="aa-sec"><summary>Enviar desde otras apps<small>iPhone, iPad y ordenador</small></summary><div class="aa-sec-c">
      <p class="hint"><b>iPhone y iPad:</b> en Safari, toca Compartir › «Copiar», abre Biblioteca y aquí toca «Pegar».</p>
      <p class="hint"><b>Ordenador (Chrome o Edge):</b> guarda este marcador en la barra de marcadores y tócalo en cualquier artículo: se abre Biblioteca con la dirección puesta.</p>
      <div class="fila"><button class="btn" data-art="marcador">Copiar el marcador</button></div></div></details>`,
    `<button class="btn block" data-cerrar="1">Cancelar</button>`);
  iconos(h);
  const est=h.querySelector("#art-est"),inp=h.querySelector("#art-u");
  const ocupado=on=>h.querySelectorAll("[data-art]").forEach(b=>{b.disabled=on});
  h.addEventListener("click",async e=>{
    const b=e.target.closest("[data-art]");if(!b)return;
    if(b.dataset.art==="pegar"){try{const t=(await navigator.clipboard.readText()||"").trim();const m=/https?:\/\/\S+/.exec(t);inp.value=m?m[0]:t;inp.focus()}catch(err){est.textContent="No se ha podido leer el portapapeles: mantén el dedo en la casilla y elige «Pegar»."}return}
    if(b.dataset.art==="marcador"){const js=`javascript:location.href='${location.origin+location.pathname}?articulo='+encodeURIComponent(location.href)`;toast(await copiarTexto(js)?"Marcador copiado: créalo en la barra de marcadores y pégalo como dirección":"No se ha podido copiar");return}
    if(b.dataset.art==="texto"){
      const x=h.querySelector("#art-x").value.trim();if(x.length<40){est.textContent="Pega el texto del artículo en «Texto».";h.querySelector("#art-x").focus();return}
      const t=h.querySelector("#art-t").value.trim()||x.split("\n")[0].slice(0,80);
      ocupado(true);cerrarHoja(true);await artGuarda({titulo:t,autor:"",cuerpo:x.replace(/\r\n?/g,"\n"),u:inp.value.trim()&&/^https?:/.test(inp.value.trim())?inp.value.trim():"",fecha:""});return}
    if(b.dataset.art==="traer"){
      let u=inp.value.trim();if(u&&!/^https?:\/\//i.test(u))u="https://"+u;
      try{new URL(u)}catch(err){est.textContent="Escribe o pega la dirección del artículo (empieza por https://).";inp.focus();return}
      ocupado(true);est.textContent="Trayendo el artículo…";
      try{const art=await artTrae(u);est.textContent="Guardando…";cerrarHoja(true);await artGuarda(art)}
      catch(err){ocupado(false);est.textContent=err.message||"No se ha podido traer el artículo.";if(err.sinNube||/texto de un artículo/.test(err.message||""))h.querySelector(".art-pega").open=true}
    }
  });
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();h.querySelector("[data-art=traer]").click()}});
  if(!uIni)setTimeout(()=>inp.focus({preventScroll:true}),80);
}
// «?articulo=<dirección>» al abrir la app (el marcador del ordenador)
function articuloInicial(){
  const p=new URLSearchParams(location.search),u=p.get("articulo");if(!u)return;
  p.delete("articulo");history.replaceState(null,"",location.pathname+(p.toString()?"?"+p:"")+location.hash);
  setTimeout(()=>abrirArticulo(u),300);
}
