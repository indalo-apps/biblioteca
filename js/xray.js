/* Biblioteca · X-Ray (3.14), como el de Kindle. © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Los personajes, lugares y términos que más salen en el libro, sacados del propio texto (EPUB, TXT y Markdown) en el
   dispositivo, sin servicios de fuera:
   · candidatos: palabras con mayúscula que no van al principio de una frase, solas o en grupos («Sancho Panza»,
     «Duque de Alba»), que salen tres veces o más y casi nunca en minúscula (así «Capítulo» o «Señor» no cuentan);
   · un nombre suelto que solo es parte de un grupo («Panza») se junta con él;
   · tipo a ojo: Personaje si va detrás de don, señor, Mr… o delante de «dijo», «said», una raya de diálogo…; Lugar si va
     sobre todo detrás de en, a, desde, in, at, to…; si no, Término. Se puede cambiar o quitar a mano: va en la ficha del
     libro (xr = {t: cuándo se cambió, c: {nombre: "p" | "l" | "t" | "x"}}) y viaja en la copia y la sincronización
     (gana el cambio más reciente).
   Por defecto solo cuenta hasta donde vas (sin destripes). El cálculo se hace al abrir la pestaña y se guarda en memoria
   mientras la app está abierta. Se carga después de app.js (usa store al cargar). */
"use strict";
const XR={id:null,ents:null,calc:null,filtro:"todo",hasta:store.get("bib.xr-hasta",true),abierto:null,verQuitados:false};
const XR_TIPOS={p:"Personaje",l:"Lugar",t:"Término"};
const XR_TIPOS_PL={p:"Personajes",l:"Lugares",t:"Términos"};
const XR_NO=new Set(("a al ante aquel aquella aquellas aquellos aquí así aun aunque bajo bien cada como con contra cual cuando cuanto de del desde donde dos durante e el ella ellas ellos en entonces entre era eran es esa esas ese eso esos esta estaba estas este esto estos fue ha había hacia hasta la las le les lo los luego mas me mi mientras mis muy nada ni no nos nosotros nunca o os otra otro para pero poco por porque pues que quien se sea según ser si sí sin sino sobre su sus también tan tanto te todo todos tras tu tú un una uno unos unas usted vosotros y ya yo ahora allí antes después hoy mañana ayer sí bueno oh ah eh ay hola adiós gracias señor señora señorita don doña capítulo parte libro primera primero segunda segundo tercera tercero lunes martes miércoles jueves viernes sábado domingo enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre dios "+
  "the a an and but or nor for so yet if then than when while where what which who whom whose why how this that these those he she it they we you i me him her them us my your his its our their mine yours there here not no yes all any some every each both either neither one two three first second third chapter part book mr mrs ms miss sir lady lord oh ah well now then still just only also too very much many more most such same other another after before again once never always perhaps maybe in on at to of by with as from into upon over under about through across behind beside towards toward without within during against among monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december god").split(" "));
const XR_ENLACE=new Set(["de","del","la","las","los","el","y","van","von","da","di","du","le","of","the","al","de la"]);
const XR_TIT=/^(don|doña|señor|señora|señorita|sr|sra|srta|fray|sor|padre|madre|tío|tía|capitán|general|coronel|doctor|doctora|dr|dra|rey|reina|príncipe|princesa|conde|condesa|duque|duquesa|marqués|marquesa|maese|mosén|lord|lady|sir|mr|mrs|ms|miss|captain|king|queen|prince|princess|uncle|aunt|father|mother|saint|san|santa|santo|professor|profesor|profesora|inspector|inspectora|detective|sargento|sergeant|colonel|madame|monsieur|mademoiselle)$/i;
const XR_HABLA=/^\s*(?:[,—–-]\s*)?(dijo|dice|preguntó|pregunta|respondió|contestó|exclamó|gritó|murmuró|susurró|pensó|said|says|asked|replied|answered|cried|shouted|whispered|thought|murmured)\b/i;
const XR_VERBO=/^\s+(?:\p{Ll}+(?:ed|ó|ió)|was|had|is|has|did|could|would|might|must|era|estaba|tenía|había|fue|dijo)\b/u;
const XR_LUGAR=/(?:^|\s)(en|a|desde|hacia|hasta|por|para|in|at|to|from|into|near|towards|toward|through)\s+$/i;
const xrClave=n=>n.toLocaleLowerCase("es");
function xrAjustes(m){const x=m&&m.xr;return x&&typeof x==="object"&&x.c&&typeof x.c==="object"?x:{t:0,c:{}}}
// fusión: gana el cambio más reciente (como las notas del libro)
function uneXr(m,l){const x=l&&l.xr;if(!x||!(+x.t>0)||!x.c||typeof x.c!=="object"||+x.t<=((m.xr&&m.xr.t)||0))return false;
  const c={};Object.entries(x.c).slice(0,3000).forEach(([k,v])=>{if(/^[pltx]$/.test(v))c[String(k).slice(0,80)]=v});m.xr={t:+x.t,c};return true}

// saca los nombres de los capítulos: [{n, tipo, k: [[cap, ini, fin], …], cnt}]
function xrCalcula(caps){
  const ents=new Map(),bajas=new Map();
  const re=/[\p{L}][\p{L}\p{M}'’-]*/gu;
  caps.forEach((t,cap)=>{
    t=t||"";const toks=[];let m;re.lastIndex=0;
    while((m=re.exec(t))){const w=m[0];toks.push([m.index,m.index+w.length,w]);if(w===w.toLocaleLowerCase("es")&&w.length>2){const k=w;bajas.set(k,(bajas.get(k)||0)+1)}}
    const may=w=>/^\p{Lu}/u.test(w)&&!(w.length>1&&w===w.toLocaleUpperCase("es"));   // con mayúscula y no TODO EN MAYÚSCULAS
    const pegado=(a,b)=>/^[ \u00a0]$/.test(t.slice(a[1],b[0]));   // dos palabras separadas solo por un espacio
    for(let i=0;i<toks.length;i++){
      if(!may(toks[i][2]))continue;
      // grupo de palabras con mayúscula, con «de», «del», «of»… en medio
      let j=i,ult=i;
      while(j+1<toks.length&&ult-i<6){
        const s=toks[j+1];
        if(pegado(toks[j],s)&&may(s[2])){j++;ult=j;continue}
        if(pegado(toks[j],s)&&XR_ENLACE.has(s[2])&&j+2<toks.length&&pegado(s,toks[j+2])&&(may(toks[j+2][2])||(XR_ENLACE.has(toks[j+2][2])&&j+3<toks.length&&pegado(toks[j+2],toks[j+3])&&may(toks[j+3][2])))){j++;continue}
        break}
      let a=i;
      while(a<=ult&&XR_NO.has(xrClave(toks[a][2])))a++;   // «Pero Sancho» → «Sancho»
      let b=ult;while(b>=a&&(XR_NO.has(xrClave(toks[b][2]))&&!XR_TIT.test(toks[b][2])))b--;
      if(a<=b){
        const ini=toks[a][0],fin=toks[b][1],n=t.slice(ini,fin).replace(/\s+/g," ");
        const antes=t.slice(Math.max(0,ini-12),ini),inicio=a===0||/[.!?…:"“”«»—¿¡]\s*$/.test(antes)||/\n\s*$/.test(antes)||!antes.trim();
        let e=ents.get(n);if(!e){e={n,k:[],mid:0,tit:0,hab:0,lug:0,ver:0};ents.set(n,e)}
        e.k.push([cap,ini,fin]);
        if(!inicio)e.mid++;
        const prevW=a>0?toks[a-1][2]:"";if(a>0&&pegado(toks[a-1],toks[a])&&XR_TIT.test(prevW))e.tit++;
        if(XR_TIT.test(toks[a][2])&&b>a)e.tit++;
        if(XR_HABLA.test(t.slice(fin,fin+16)))e.hab++;else if(XR_VERBO.test(t.slice(fin,fin+18)))e.ver++;
        if(!inicio&&XR_LUGAR.test(antes))e.lug++;
      }
      i=ult;
    }
  });
  // filtro: tres veces o más, casi siempre con mayúscula a media frase
  let l=[...ents.values()].filter(e=>{
    if(e.k.length<3||e.n.length<2)return false;
    const pal=e.n.split(" ");
    // varias palabras con mayúscula juntas: casi seguro un nombre, aunque vaya siempre al principio de la frase («Margaret Hale walked…»)
    if(pal.length>1)return pal.filter(w=>/^\p{Lu}/u.test(w)).length>=2;
    if(XR_NO.has(xrClave(e.n))||XR_TIT.test(e.n))return false;
    // una sola palabra: con mayúscula a media frase dos veces o más (o detrás de «don», delante de «dijo»…) y casi nunca en minúscula
    if(e.mid<2&&e.tit+e.hab<2)return false;
    return (bajas.get(e.n.toLocaleLowerCase("es"))||0)<Math.max(1,e.mid)});
  // un nombre suelto que es parte de un solo grupo se junta con él («Panza» → «Sancho Panza»)
  const grupos=l.filter(e=>e.n.includes(" "));
  const fuera=new Set();
  for(const e of l){if(e.n.includes(" "))continue;
    const g=grupos.filter(x=>x.n.split(" ").includes(e.n));
    if(g.length===1&&e.k.length<=g[0].k.length*1.5+3){g[0].k.push(...e.k);g[0].mid+=e.mid;g[0].tit+=e.tit;g[0].hab+=e.hab;g[0].lug+=e.lug;g[0].ver+=e.ver;(g[0].al||(g[0].al=[])).push(e.n);fuera.add(e)}}
  l=l.filter(e=>!fuera.has(e));
  l.forEach(e=>{e.k.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);e.tipo=(e.tit||e.hab>=2||e.hab/e.k.length>.08)?"p":(e.lug/e.k.length>.3&&e.lug>=2)?"l":(e.ver/e.k.length>.2&&e.ver>=2)?"p":"t"});
  l.sort((x,y)=>y.k.length-x.k.length||x.n.localeCompare(y.n,"es"));
  return l.slice(0,400);
}
async function xrDatos(c){
  if(XR.id===L.id&&XR.ents)return XR.ents;
  if(XR.id===L.id&&XR.calc)return XR.calc;
  XR.id=L.id;XR.ents=null;
  XR.calc=(async()=>{
    const caps=await textoLibro(L,(i,n)=>{const p=c&&c.querySelector("#xr-prog");if(p&&n)p.textContent=`Leyendo el libro… ${i} de ${n}`});
    if(!caps)throw new Error("sin texto");
    await new Promise(r=>setTimeout(r,0));
    const ents=xrCalcula(caps);if(XR.id===L.id)XR.ents=ents;return ents})();
  try{return await XR.calc}finally{XR.calc=null}
}
const xrGlobal=(cap,off)=>(L.cum&&L.cum[cap]||0)+(off||0);
// hasta el final de la página (o las dos páginas) que se ve ahora
function xrPosAhora(){if(typeof lector==="undefined"||!lector||lector.cap<0)return Infinity;return xrGlobal(lector.cap,lector.offActual())+Math.round(cpp()*(lector.dos?2:1))}
// franja de todo el libro: 48 trozos, más oscuro donde más sale
function xrFranja(k,tope){
  const N=48,tot=Math.max(1,L.total||1),c=new Array(N).fill(0);
  k.forEach(([cap,ini])=>{const g=xrGlobal(cap,ini);if(g<=tope)c[Math.min(N-1,Math.floor(N*g/tot))]++});
  const mx=Math.max(1,...c),hasta=tope===Infinity?N:Math.min(N,Math.ceil(N*tope/tot));
  return `<span class="xr-fr" aria-hidden="true">${c.map((v,i)=>`<i class="${i>=hasta?"xr-fut":""}" style="--a:${v?(.25+.75*v/mx).toFixed(2):0}"></i>`).join("")}</span>`;
}
function xrTipo(e,aj){return aj.c[e.n]||e.tipo}
async function pintaXray(c){
  if(!L||L.tipo==="pdf"){c.innerHTML=`<p class="hint">El X-Ray está en los libros EPUB, de texto y Markdown. En los PDF todavía no.</p>`;return}
  if(!XR.ents||XR.id!==L.id)c.innerHTML=`<p class="hint" id="xr-prog" role="status">Leyendo el libro…</p>`;
  let ents;try{ents=await xrDatos(c)}catch(e){c.innerHTML=`<p class="hint">No se ha podido leer el texto del libro para el X-Ray.</p>`;return}
  if(!c.isConnected)return;
  if(XR.abierto!=null){const e=ents.find(x=>x.n===XR.abierto);if(e)return pintaXrFicha(c,e);XR.abierto=null}
  const aj=xrAjustes(L),tope=XR.hasta?xrPosAhora():Infinity;
  const vivos=ents.filter(e=>xrTipo(e,aj)!=="x"),quitados=ents.filter(e=>xrTipo(e,aj)==="x");
  const vis=vivos.map(e=>({e,n:tope===Infinity?e.k.length:e.k.filter(([cap,ini])=>xrGlobal(cap,ini)<=tope).length})).filter(x=>x.n>0);
  const ocultos=vivos.length-vis.length;
  const cnt={p:0,l:0,t:0};vis.forEach(x=>cnt[xrTipo(x.e,aj)]++);
  const lista=vis.filter(x=>XR.filtro==="todo"||xrTipo(x.e,aj)===XR.filtro).sort((a,b)=>b.n-a.n);
  c.innerHTML=`<p class="hint xr-int">Personajes, lugares y términos que más salen en el libro. Los saca la app del texto, así que puede equivocarse: toca uno para corregirlo.</p>
    <div class="seg xr-f" role="group" aria-label="Qué mostrar"><button data-xrf="todo" aria-pressed="${XR.filtro==="todo"}">Todo <small>${vis.length}</small></button>${Object.keys(XR_TIPOS).map(k=>`<button data-xrf="${k}" aria-pressed="${XR.filtro===k}">${XR_TIPOS_PL[k]} <small>${cnt[k]}</small></button>`).join("")}</div>
    <label class="cita-f xr-h"><input type="checkbox" id="xr-hasta" ${XR.hasta?"checked":""}> Solo hasta donde vas (sin destripes)</label>
    ${lista.length?`<ul class="lista-m xr-l">${lista.map(({e,n})=>`<li><button class="fila-m" data-xr="${esc(e.n)}"><span class="xr-n"><b>${esc(e.n)}</b><small>${XR_TIPOS[xrTipo(e,aj)]} · ${n} ${n===1?"vez":"veces"}</small>${xrFranja(e.k,tope)}</span></button></li>`).join("")}</ul>`:
      `<p class="hint">${ents.length?"No hay nada de este tipo"+(XR.hasta?" hasta donde vas":"")+".":"No se han encontrado nombres que se repitan en este libro."}</p>`}
    ${XR.hasta&&ocultos?`<p class="hint">${ocultos} ${ocultos===1?"nombre sale":"nombres salen"} más adelante: quita «Solo hasta donde vas» para ${ocultos===1?"verlo":"verlos"}.</p>`:""}
    ${quitados.length?`<button class="btn xr-q" data-xrq="1" aria-expanded="${XR.verQuitados}">Quitados de la lista (${quitados.length})</button>${XR.verQuitados?`<ul class="lista-m xr-l">${quitados.map(e=>`<li class="xr-qi"><span>${esc(e.n)}</span><button class="btn" data-xrvuelve="${esc(e.n)}">Volver a ponerlo</button></li>`).join("")}</ul>`:""}`:""}`;
}
function pintaXrFicha(c,e){
  const aj=xrAjustes(L),tope=XR.hasta?xrPosAhora():Infinity,tipo=xrTipo(e,aj);
  const k=e.k.filter(([cap,ini])=>xrGlobal(cap,ini)<=tope),MAX=200;
  c.innerHTML=`<button class="btn xr-atras" data-xratras="1"><span data-i="atras"></span>X-Ray</button>
    <h3 class="xr-titulo">${esc(e.n)}</h3>${e.al&&e.al.length?`<p class="hint">También como ${e.al.map(x=>"«"+esc(x)+"»").join(", ")}.</p>`:""}
    <div class="hint" id="xr-t">Es un…</div><div class="seg" role="group" aria-labelledby="xr-t">${Object.keys(XR_TIPOS).map(t=>`<button data-xrtipo="${t}" aria-pressed="${tipo===t}">${XR_TIPOS[t]}</button>`).join("")}</div>
    <p class="hint">${k.length} ${k.length===1?"vez":"veces"}${XR.hasta?" hasta donde vas":" en todo el libro"}${XR.hasta&&e.k.length>k.length?` (${e.k.length} en todo el libro)`:""}.</p>
    <div class="xr-fr-g">${xrFranja(e.k,tope)}</div>
    <ul class="lista-m xr-ap" id="xr-ap">${k.slice(0,MAX).map(([cap,ini,fin],i)=>`<li><button class="fila-m" data-xrir="${i}"><span><small>${esc(etiquetaPos(cap,ini))} · pág. ${pagDe(cap,ini)}</small><span class="xr-tr" data-xrtr="${cap}:${ini}:${fin}">…</span></span></button></li>`).join("")}</ul>
    ${k.length>MAX?`<p class="hint">Y ${k.length-MAX} más.</p>`:""}
    <button class="btn peligro xr-quita" data-xrtipo="x">Quitar de la lista</button>`;
  iconos(c);
  c._xrK=k;
  // los trozos de texto, del texto guardado del libro
  textoLibro(L).then(cs=>{if(!cs||!c.isConnected)return;c.querySelectorAll("[data-xrtr]").forEach(s=>{const [cap,ini,fin]=s.dataset.xrtr.split(":").map(Number);const t=cs[cap]||"";
    s.innerHTML=trozo(t,ini,fin,70,90)})}).catch(()=>{});
}
function xrGuarda(nombre,tipo){
  const x=xrAjustes(L);x.c=Object.assign({},x.c);
  const e=(XR.ents||[]).find(y=>y.n===nombre);
  if(e&&tipo===e.tipo)delete x.c[nombre];else x.c[nombre]=tipo;
  x.t=Date.now();L.xr={t:x.t,c:x.c};
  DB.get("libros",L.id).then(m=>{if(m){m.xr=L.xr;return DB.put("libros",m)}}).then(()=>avisaCambio()).catch(()=>{});
}
async function clicXray(e,c){
  const f=e.target.closest("[data-xrf]");if(f){XR.filtro=f.dataset.xrf;await pintaXray(c);return true}
  const q=e.target.closest("[data-xrq]");if(q){XR.verQuitados=!XR.verQuitados;await pintaXray(c);return true}
  const v=e.target.closest("[data-xrvuelve]");if(v){xrGuarda(v.dataset.xrvuelve,((XR.ents||[]).find(y=>y.n===v.dataset.xrvuelve)||{tipo:"t"}).tipo);await pintaXray(c);return true}
  const a=e.target.closest("[data-xr]");if(a){XR.abierto=a.dataset.xr;await pintaXray(c);c.scrollTop=0;const s=c.closest(".sheet");if(s)s.scrollTop=0;return true}
  const at=e.target.closest("[data-xratras]");if(at){XR.abierto=null;await pintaXray(c);return true}
  const t=e.target.closest("[data-xrtipo]");if(t&&XR.abierto){const n=XR.abierto;xrGuarda(n,t.dataset.xrtipo);
    if(t.dataset.xrtipo==="x"){XR.abierto=null;toast(`«${n}» quitado del X-Ray`)}await pintaXray(c);return true}
  const ir=e.target.closest("[data-xrir]");if(ir&&c._xrK){const [cap,ini,fin]=c._xrK[+ir.dataset.xrir];await saltaA(cap,ini,[ini,fin]);return true}
  return false;
}
function changeXray(e,c){if(e.target.id==="xr-hasta"){XR.hasta=e.target.checked;store.set("bib.xr-hasta",XR.hasta);pintaXray(c);return true}return false}
