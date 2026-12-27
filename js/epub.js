/* Biblioteca · lectura de libros EPUB. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* Abre un EPUB (un .zip) con JSZip y entrega:
   - los datos del libro (título, autor, idioma, portada) y su índice;
   - cada capítulo ya «limpio»: sin estilos ni scripts del editor, con la misma estructura siempre.
   Importante: los subrayados se guardan como posiciones de texto de ESTE árbol limpio. Si se cambia cómo se limpia
   (qué etiquetas se conservan), las posiciones guardadas dejan de valer. Por eso hay una versión (LIMPIEZA). */
const EPUB=(()=>{
const LIMPIEZA=1;
const MIME={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",webp:"image/webp",svg:"image/svg+xml",avif:"image/avif",bmp:"image/bmp"};
const ln=e=>(e.localName||"").toLowerCase();
const hijos=(e,n)=>[...e.getElementsByTagName("*")].filter(x=>ln(x)===n);
const at=(e,n)=>(e&&e.getAttribute(n))||"";
const txt=e=>e?e.textContent.replace(/\s+/g," ").trim():"";
function xml(t,m="application/xml"){if(t==null)return null;const d=new DOMParser().parseFromString(t,m);return d.getElementsByTagName("parsererror").length?null:d}
function dec(s){try{return decodeURIComponent(s)}catch(_){return s}}
function unir(base,rel){
  rel=dec(String(rel||"").split("#")[0].split("?")[0]);
  if(rel.startsWith("/"))return rel.slice(1);
  const out=[];base.split("/").slice(0,-1).concat(rel.split("/")).forEach(p=>{if(!p||p===".")return;if(p==="..")out.pop();else out.push(p)});
  return out.join("/");
}
class Zip{
  constructor(z){this.z=z;this.mapa=new Map();z.forEach((p,f)=>{if(!f.dir)this.mapa.set(p.toLowerCase(),p)})}
  get(p){return this.z.file(p)||this.z.file(this.mapa.get(String(p).toLowerCase())||"\u0000")}
  // 3.24: el texto, en el juego de letras que dice el archivo (UTF-16, Latin-1…); antes se leía siempre como UTF-8
  async texto(p){const f=this.get(p);if(!f)return null;
    const u=await f.async("uint8array"),b16=u[0]===0xFF&&u[1]===0xFE?"utf-16le":u[0]===0xFE&&u[1]===0xFF?"utf-16be":u[0]===0x3C&&u[1]===0?"utf-16le":u[0]===0&&u[1]===0x3C?"utf-16be":"";
    if(b16){this.otraCod=true;return new TextDecoder(b16).decode(u)}
    try{new TextDecoder("utf-8",{fatal:true}).decode(u);return f.async("string")}catch(e){}
    const cab=String.fromCharCode(...u.slice(0,1024)),dec=(/encoding\s*=\s*["']([\w-]+)/i.exec(cab)||/charset\s*=\s*["']?([\w-]+)/i.exec(cab)||[])[1]||"";
    // dice que es UTF-8 (o no dice nada) y solo tiene algún byte malo: como siempre, para que no se muevan los subrayados
    if(/^utf-?8$/i.test(dec)||(!dec&&/[\u00C2-\u00F4][\u0080-\u00BF]/.test(String.fromCharCode(...u.slice(0,20000)))))return f.async("string");
    let t;try{t=new TextDecoder(dec||"windows-1252").decode(u)}catch(e){t=new TextDecoder("windows-1252").decode(u)}
    this.otraCod=true;return t}
  async datos(p){const f=this.get(p);return f?f.async("arraybuffer"):null}
}
const BORRAR=new Set(["script","style","link","meta","iframe","object","embed","form","input","button","select","textarea","audio","video","canvas","title","head","noscript","base","template","map","area","source","track","param"]);
const PERMITIDAS=new Set("p div span a em i strong b u sub sup br hr h1 h2 h3 h4 h5 h6 ul ol li dl dt dd blockquote pre code table thead tbody tfoot tr td th caption img figure figcaption small cite q abbr s del ins mark ruby rt rp kbd var samp tt big center".split(" "));
const BLOQUES=new Set("section article aside nav header footer main hgroup address details summary fieldset legend".split(" "));
const XLINK="http://www.w3.org/1999/xlink",MATHNS="http://www.w3.org/1998/Math/MathML";
const MATH_EL=new Set("math semantics annotation annotation-xml maction menclose merror mfenced mfrac mglyph mi mlabeledtr mmultiscripts mn mo mover mpadded mphantom mprescripts mroot mrow ms mspace msqrt mstyle msub msubsup msup mtable mtd mtext mtr munder munderover none".split(" "));
const MATH_AT=["display","mathvariant","open","close","separators","stretchy","fence","form","linethickness","columnalign","columnspan","rowspan","accent","accentunder","lspace","rspace","width","height","depth","movablelimits","displaystyle","scriptlevel"];


/* ---------- Estilo del libro (2.3) ----------
   Libros del Mac respeta cómo maqueta el editor los títulos centrados, las sangrías, las versalitas… Aquí se hace igual pero con una
   lista cerrada: se leen las hojas de estilo del capítulo, se quedan solo unas pocas propiedades de forma (nunca colores, tipos de letra,
   tamaños en píxeles, posiciones ni nada que oculte texto) y cada regla se limita al capítulo y a clases con prefijo «x-».
   El texto no cambia, así que las posiciones de los subrayados siguen valiendo (LIMPIEZA no cambia). */
const KW_TAM={"xx-small":.6,"x-small":.7,small:.85,smaller:.85,medium:1,large:1.2,larger:1.2,"x-large":1.5,"xx-large":2};
// Convierte una medida a em (px y pt se pasan a em; porcentajes se dejan) y la limita; devuelve null si no vale
function medida(v,min,max,pcMax){
  const m=/^(-?\d*\.?\d+)(em|rem|px|pt|%)?$/.exec(String(v).trim().toLowerCase());if(!m)return null;
  let n=parseFloat(m[1]);const u=m[2]||"";
  if(u==="%"){if(pcMax==null||n>pcMax||n<-pcMax)return null;return +n.toFixed(2)+"%"}
  if(u==="px")n/=16;else if(u==="pt")n/=12;else if(u===""&&n!==0)return null;
  if(n<min)n=min;if(n>max)n=max;return +n.toFixed(3)+"em";
}
const PROPS={
  "text-align":v=>({left:"left",start:"left",right:"right",end:"right",center:"center",justify:"var(--al,justify)"})[v.trim().toLowerCase()]||null,
  "text-indent":v=>medida(v,-3,6,null),
  "margin-top":v=>medida(v,-1,14,30),"margin-bottom":v=>medida(v,-1,14,30),
  "margin-left":v=>/^auto$/i.test(v.trim())?"auto":medida(v,-1,8,25),"margin-right":v=>/^auto$/i.test(v.trim())?"auto":medida(v,-1,8,25),
  "padding-top":v=>medida(v,0,14,30),"padding-bottom":v=>medida(v,0,14,30),"padding-left":v=>medida(v,0,8,25),"padding-right":v=>medida(v,0,8,25),
  "font-style":v=>({normal:"normal",italic:"italic",oblique:"italic"})[v.trim().toLowerCase()]||null,
  "font-weight":v=>{v=v.trim().toLowerCase();return /^(normal|bold|bolder|lighter|[1-9]00)$/.test(v)?v:null},
  "font-variant-caps":v=>{v=v.trim().toLowerCase();return /^(normal|small-caps|all-small-caps)$/.test(v)?v:null},
  "text-transform":v=>{v=v.trim().toLowerCase();return /^(none|uppercase|lowercase|capitalize)$/.test(v)?v:null},
  "letter-spacing":v=>{const m=/^(-?\d*\.?\d+)(em|px)?$/.exec(v.trim().toLowerCase());if(!m)return null;let n=parseFloat(m[1]);if(m[2]==="px")n/=16;else if(!m[2]&&n!==0)return null;return Math.max(-.1,Math.min(.5,+n.toFixed(3)))+"em"},
  "font-size":v=>{v=v.trim().toLowerCase();if(KW_TAM[v])return KW_TAM[v]+"em";const m=/^(\d*\.?\d+)(em|rem|%)$/.exec(v);if(!m)return null;let n=parseFloat(m[1]);if(m[2]==="%")n/=100;return Math.max(.4,Math.min(3.5,+n.toFixed(3)))+"em"},
  "line-height":v=>{v=v.trim().toLowerCase();const m=/^(\d*\.?\d+)(em|rem|%)?$/.exec(v);if(!m)return null;let n=parseFloat(m[1]);if(m[2]==="%")n/=100;return Math.max(1,Math.min(2.2,+n.toFixed(3)))+""},
  "vertical-align":v=>/^(super|sub|baseline)$/i.test(v.trim())?v.trim().toLowerCase():null,
  "text-decoration-line":v=>/^(none|underline|line-through)$/i.test(v.trim())?v.trim().toLowerCase():null
};
function declaraciones(st){
  const out=[];
  for(let i=0;i<st.length;i++){const k=st[i],f=PROPS[k];if(!f)continue;const v=f(st.getPropertyValue(k));if(v!=null&&v!=="")out.push(k+":"+v)}
  return out.join(";");
}
function selectorLimpio(s){
  s=String(s).trim();
  if(!s||/[@{}\[\]]|::|:(before|after|first-letter|first-line|selection)(?![\w-])/i.test(s)||/^[>+~]/.test(s)||s.length>160)return null;
  s=s.replace(/\.(-?[_a-zA-Z][\w-]*)/g,".x-$1");
  s=s.replace(/(^|[\s>+~(,])(?:html|body|:root)(?![\w-])/gi,"$1.cap");
  s=s.replace(/^(?:\.cap\s*>?\s*)+(?=\S)/,".cap ");
  if(!/^\.cap(?![\w-])/.test(s))s=".cap "+s;
  return "#lt-cols "+s;
}
function partirComas(s){const o=[];let d=0,a="";for(const c of s){if(c==="(")d++;else if(c===")")d--;if(c===","&&d===0){o.push(a);a=""}else a+=c}o.push(a);return o}
/* Texto CSS del editor → CSS seguro y acotado. Nunca lanza: si algo falla devuelve lo que llevaba. */
function filtraCSS(texto){
  let out="";
  try{
    texto=String(texto||"").replace(/@import[^;]*;?/gi,"").slice(0,400000);
    const d=document.implementation.createHTMLDocument(""),st=d.createElement("style");st.textContent=texto;d.head.appendChild(st);
    const rec=rs=>{for(const r of rs){
      if(r.type===1){const dec=declaraciones(r.style);if(!dec)continue;
        const sels=partirComas(r.selectorText).map(selectorLimpio).filter(Boolean);
        if(sels.length)out+=sels.join(",")+"{"+dec+"}\n"}
      else if(r.type===4&&r.cssRules&&/^(all|screen|\s*)$/i.test(r.media.mediaText||""))rec(r.cssRules)}};
    if(st.sheet)rec(st.sheet.cssRules);
  }catch(_){}
  return out;
}

/* 2.36: autores con el año pegado («Pankaj Garg 2019», «Ana Pérez (2019)», «Garg, 2019»): se quita el año del final de cada autor
   y se descartan los «autores» que solo son un año. Lo que se escribe a mano en «Datos del libro» no se toca. */
function limpiaAutor(a){
  const s=String(a||"");if(!/\d{4}/.test(s))return s;
  const re=/[\s,(\[–—-]*\b(?:1[4-9]\d\d|20\d\d)\b(?:\s*[-–]\s*(?:1[4-9]\d\d|20\d\d))?[)\]]?\s*$/;
  return s.split(/(\s*;\s*|\s*&\s*|\s+y\s+|\s+and\s+)/).map((x,i)=>i%2?x:x.split(/(\s*,\s*)/).map((y,j)=>j%2?y:y.replace(re,"")).join(""))
    .join("").replace(/\s*,\s*(?=,|;|$)/g,"").replace(/^[\s,;]+|[\s,;]+$/g,"").replace(/\s{2,}/g," ").trim();
}
/* Datos del libro sacados del índice (OPF): título, autor, idioma y, desde la 2.6, lo que sirve para ordenar:
   autor «para ordenar» (file-as), editorial, año, serie y número dentro de la serie. */
function leerMeta(opf){
  const metas=hijos(opf,"meta"),porRef=(id,prop)=>txt(metas.find(m=>at(m,"refines")==="#"+id&&at(m,"property")===prop));
  const nom=n=>{const m=metas.find(x=>at(x,"name")===n);return m?at(m,"content").trim():""};
  const cr=hijos(opf,"creator"),c0=cr.find(c=>/^aut$/i.test(at(c,"opf:role")||at(c,"role")||porRef(at(c,"id"),"role")))||cr[0];
  const fileAs=c0?(at(c0,"opf:file-as")||at(c0,"file-as")||(at(c0,"id")?porRef(at(c0,"id"),"file-as"):"")):"";
  const fechas=hijos(opf,"date").map(txt).map(f=>(f.match(/\b(1[4-9]|20)\d\d\b/)||[""])[0]).filter(Boolean);
  let serie=nom("calibre:series"),serieN=parseFloat(nom("calibre:series_index"))||0;
  if(!serie){const c=metas.find(m=>at(m,"property")==="belongs-to-collection");if(c){serie=txt(c);serieN=parseFloat(porRef(at(c,"id"),"group-position"))||0}}
  return {titulo:txt(hijos(opf,"title")[0])||"Sin título",autor:limpiaAutor(cr.map(txt).map(limpiaAutor).filter(Boolean).join(", ")),idioma:(txt(hijos(opf,"language")[0])||"es").toLowerCase(),
    autorOrden:fileAs,isbn:(hijos(opf,"identifier").map(x=>txt(x).toUpperCase().replace(/^URN:ISBN:/,"").replace(/[^0-9X]/g,"")).find(x=>/^97[89]\d{10}$/.test(x)||/^\d{9}[\dX]$/.test(x))||""),editorial:txt(hijos(opf,"publisher")[0]),anio:fechas.length?Math.min(...fechas.map(Number)):0,serie,serieN};
}
// Solo los datos del libro, sin leer los capítulos (para completar libros añadidos antes de la 2.6)
async function soloMeta(datos){
  const Z=new Zip(await (typeof zipDe==="function"?zipDe(datos):JSZip.loadAsync(datos)));
  const cont=xml(await Z.texto("META-INF/container.xml"));if(!cont)return null;
  const opf=xml(await Z.texto(at(hijos(cont,"rootfile")[0],"full-path")));return opf?leerMeta(opf):null;
}
/* 3.25: los ISBN que salen en el texto (página de créditos: al principio o al final), cuando la ficha del EPUB no lo trae.
   Solo los que cumplen su cifra de control; primero los de la edición digital. Como mucho, tres. */
function isbnVale(x){
  if(/^97[89]\d{10}$/.test(x))return [...x].reduce((s,c,i)=>s+ +c*(i%2?3:1),0)%10===0;
  if(/^\d{9}[\dX]$/.test(x))return [...x].reduce((s,c,i)=>s+(c==="X"?10:+c)*(10-i),0)%11===0;
  return false;
}
function isbnsDe(texto){
  const res=new Map(),sep="[ \\u00a0.\\-\\u2010-\\u2015]?";
  const mira=(re,pide)=>{let m;while((m=re.exec(texto))){
    const x=m[2].toUpperCase().replace(/[^0-9X]/g,"");if(!isbnVale(x))continue;
    const i=m.index+m[1].length,li=texto.lastIndexOf("\n",i)+1,antes=texto.slice(Math.max(li,i-45),i),fin=texto.indexOf("\n",i),tras=texto.slice(i+m[2].length,Math.min(fin<0?texto.length:fin,i+m[2].length+25));
    if(pide&&!/ISBN/i.test(antes))continue;
    const p=(/ISBN/i.test(antes)?1:0)+(/digital|e-?pub|e-?book|electr[oó]n/i.test(antes+" "+tras)?2:0)-(/original|obra completa|o\.\s?c\./i.test(antes+" "+tras)?2:0);
    if(!res.has(x)||res.get(x)<p)res.set(x,p)}};
  mira(new RegExp("(^|[^\\d])(97[89](?:"+sep+"\\d){10})(?!\\d)","g"),false);
  mira(new RegExp("(^|[^\\d])(\\d(?:"+sep+"\\d){8}"+sep+"[\\dXx])(?![\\dXx])","g"),true);
  return [...res].sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,3);
}
async function isbnTexto(datos){
  const Z=new Zip(await (typeof zipDe==="function"?zipDe(datos):JSZip.loadAsync(datos))),cont=xml(await Z.texto("META-INF/container.xml"));if(!cont)return [];
  const ruta=at(hijos(cont,"rootfile")[0],"full-path"),opf=xml(await Z.texto(ruta));if(!opf)return [];
  const man=new Map(hijos(opf,"item").map(i=>[at(i,"id"),unir(ruta,at(i,"href"))])),sp=hijos(opf,"itemref").map(r=>man.get(at(r,"idref"))).filter(Boolean);
  let t="";for(const h of new Set([...sp.slice(0,8),...sp.slice(-5)])){
    const x=await Z.texto(h);if(!x)continue;const y=x.length>240000?x.slice(0,120000)+"\n"+x.slice(-120000):x;
    t+="\n"+y.replace(/[\r\n]+/g," ").replace(/<br\b[^>]*>|<\/?(?:p|div|li|h[1-6]|td|tr|section|blockquote)\b[^>]*>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&nbsp;|&#160;|&#xa0;/gi," ").replace(/&#(?:8209|8208|8211|173);|&(?:ndash|shy);|\u00ad/gi,"-")}
  return isbnsDe(t);
}
/* 3.24: libro con protección (DRM). «encryption.xml» también lo usan libros normales para sus tipos de letra: eso no cuenta */
async function conDRM(Z){
  const d=xml(await Z.texto("META-INF/encryption.xml"));if(!d)return false;
  return hijos(d,"encrypteddata").some(e=>{const a=at(hijos(e,"encryptionmethod")[0],"Algorithm");if(/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/i.test(a))return false;
    return /\.(x?html?|xml|opf|ncx|css|jpe?g|png|gif|svg)$/i.test(dec(at(hijos(e,"cipherreference")[0],"URI")))})
}
async function abrir(datos){
  const JS=await (typeof zipDe==="function"?zipDe(datos):JSZip.loadAsync(datos));const Z=new Zip(JS);
  const cont=xml(await Z.texto("META-INF/container.xml"));
  if(!cont)throw new Error("Este archivo no es un libro EPUB.");
  if(await conDRM(Z))throw Object.assign(new Error("Este libro tiene protección (DRM) de la tienda donde se compró y no se puede abrir aquí."),{drm:true});
  const rf=hijos(cont,"rootfile")[0];const opfRuta=at(rf,"full-path");
  const opf=xml(await Z.texto(opfRuta));
  if(!opfRuta||!opf)throw new Error("El libro está dañado (no se encuentra su índice).");
  const man={};
  hijos(opf,"item").forEach(it=>{const id=at(it,"id");man[id]={id,href:unir(opfRuta,at(it,"href")),tipo:at(it,"media-type"),props:at(it,"properties")}});
  const spineEl=hijos(opf,"spine")[0];
  const spine=hijos(opf,"itemref").map(r=>man[at(r,"idref")]).filter(m=>m&&/html|xml/.test(m.tipo)&&!/ncx/.test(m.tipo));
  if(!spine.length)throw new Error("El libro no tiene capítulos que leer.");
  const meta=leerMeta(opf);
  // Portada
  let cov=Object.values(man).find(m=>/cover-image/.test(m.props));
  if(!cov){const mm=hijos(opf,"meta").find(m=>at(m,"name")==="cover");if(mm)cov=man[at(mm,"content")]}
  if(!cov)cov=Object.values(man).find(m=>/^image\//.test(m.tipo)&&/cover|portada/i.test(m.id+" "+m.href));
  // Índice
  const idxRuta=new Map(spine.map((m,i)=>[m.href,i]));
  let toc=[],pl=[];
  const navItem=Object.values(man).find(m=>/\bnav\b/.test(m.props));
  if(navItem){
    const d=xml(await Z.texto(navItem.href),"application/xhtml+xml")||(()=>{return null})();
    if(d){
      const navs=hijos(d,"nav");const n=navs.find(x=>/toc/.test(at(x,"epub:type")+" "+at(x,"type")))||navs[0];
      const rec=(ol,nivel)=>{[...ol.children].filter(c=>ln(c)==="li").forEach(li=>{
        const a=[...li.children].find(c=>ln(c)==="a"||ln(c)==="span");
        if(a){const href=at(a,"href");toc.push({label:txt(a),href:href?unir(navItem.href,href):"",frag:dec((href.split("#")[1])||""),nivel});}
        [...li.children].filter(c=>ln(c)==="ol").forEach(o=>rec(o,nivel+1));
      })};
      const ol=n&&[...n.children].find(c=>ln(c)==="ol");if(ol)rec(ol,0);
      // lista de páginas de la edición impresa (EPUB 3: <nav epub:type="page-list">)
      const npl=navs.find(x=>/page-list/.test(at(x,"epub:type")+" "+at(x,"type")));
      if(npl)hijos(npl,"a").forEach(a=>{const href=at(a,"href");if(href&&txt(a))pl.push({label:txt(a),href:unir(navItem.href,href),frag:dec(href.split("#")[1]||"")})});
    }
  }
  if(!toc.length){
    const ncx=Object.values(man).find(m=>/ncx/.test(m.tipo))||man[at(spineEl,"toc")];
    const d=ncx&&xml(await Z.texto(ncx.href));
    if(d){const rec=(pe,nivel)=>{[...pe.children].filter(c=>ln(c)==="navpoint").forEach(np=>{
        const lab=txt(hijos(np,"text")[0]);const src=at(hijos(np,"content")[0],"src");
        toc.push({label:lab,href:src?unir(ncx.href,src):"",frag:dec(src.split("#")[1]||""),nivel});rec(np,nivel+1)})};
      const nm=hijos(d,"navmap")[0];if(nm)rec(nm,0)}
  }
  toc=toc.map(t=>({label:t.label||"—",cap:idxRuta.has(t.href)?idxRuta.get(t.href):-1,frag:t.frag,nivel:t.nivel})).filter(t=>t.cap>=0);
  pl=pl.map(t=>({label:t.label,cap:idxRuta.has(t.href)?idxRuta.get(t.href):-1,frag:t.frag})).filter(t=>t.cap>=0);
  return {get otraCod(){return !!Z.otraCod},Z,meta,spine,toc,pl,portadaRuta:cov&&cov.href,portadaTipo:cov&&cov.tipo};
}

async function portada(libro){
  if(!libro.portadaRuta)return null;
  const d=await libro.Z.datos(libro.portadaRuta);if(!d)return null;
  return new Blob([d],{type:libro.portadaTipo||"image/jpeg"});
}

/* Capítulo limpio. Devuelve {raiz, urls}. Con conImg=false no se cargan las imágenes (para contar texto al importar). */
async function capitulo(libro,i,conImg,conEstilo){
  const m=libro.spine[i];
  const t=await libro.Z.texto(m.href);
  let doc=xml(t,"application/xhtml+xml");
  if(!doc)doc=new DOMParser().parseFromString(t||"","text/html");
  const body=doc.getElementsByTagName("body")[0]||doc.documentElement;
  const raiz=document.createElement("div");raiz.className="cap";
  const tareas=[],dibujos=[];
  // 3.24: fórmulas MathML: se conserva su forma, con los mismos textos y en el mismo orden (las posiciones de los subrayados no cambian)
  const formula=(src,dst)=>{const el=document.createElementNS(MATHNS,ln(src));for(const a of MATH_AT)if(src.getAttribute(a)!=null)el.setAttribute(a,src.getAttribute(a));
    for(const n of src.childNodes){if(n.nodeType===3)el.appendChild(document.createTextNode(n.data));else if(n.nodeType===1&&!BORRAR.has(ln(n))){if(MATH_EL.has(ln(n)))formula(n,el);else{const s=document.createElement("span");copia(n,s);while(s.firstChild)el.appendChild(s.firstChild)}}}
    dst.appendChild(el)};
  // y dibujos SVG sin foto dentro: como imagen (así no pueden traer código)
  const dibujo=(n,dst)=>{const c=n.cloneNode(true);[...c.getElementsByTagName("*")].forEach(x=>{if(/^(script|foreignobject)$/.test(ln(x)))x.remove()});
    if(!c.getElementsByTagName("*").length)return;const vb=(c.getAttribute("viewBox")||"").trim().split(/[\s,]+/).map(Number);
    for(const [a,k] of [["width",2],["height",3]])if(!/^\s*[\d.]+\s*(px|pt|em|ex|mm|cm|in)?\s*$/.test(c.getAttribute(a)||"")&&vb[k]>0)c.setAttribute(a,vb[k]);
    c.setAttribute("xmlns","http://www.w3.org/2000/svg");const im=document.createElement("img");im.alt=txt(c).slice(0,300);im.className="svg";dst.appendChild(im);dibujos.push([im,c])};
  // estilo del editor (solo si se pide): hojas enlazadas + <style> + atributos style, ya filtrados
  let cssBruto="",cssLinea="",nLinea=0;
  if(conEstilo){
    for(const e of hijos(doc,"link")){
      if(!/stylesheet/i.test(at(e,"rel")))continue;const h=at(e,"href");if(!h||/^[a-z][a-z0-9+.-]*:/i.test(h))continue;
      const ruta=unir(m.href,h);libro.hojas=libro.hojas||new Map();
      if(!libro.hojas.has(ruta))libro.hojas.set(ruta,(await libro.Z.texto(ruta))||"");
      cssBruto+=libro.hojas.get(ruta)+"\n";
    }
    for(const e of hijos(doc,"style"))cssBruto+=(e.textContent||"")+"\n";
  }
  const imagen=(dst,ruta,alt)=>{const im=document.createElement("img");im.alt=alt||"";if(ruta)tareas.push([im,ruta]);dst.appendChild(im)};
  const copia=(src,dst)=>{
    for(const n of src.childNodes){
      if(n.nodeType===3){dst.appendChild(document.createTextNode(n.data));continue}
      if(n.nodeType!==1)continue;
      const e=ln(n);
      if(BORRAR.has(e))continue;
      if(e==="svg"){ // una portada puede venir como svg con una imagen dentro
        const fotos=[...n.getElementsByTagName("*")].filter(x=>ln(x)==="image");
        fotos.forEach(x=>{
          const h=x.getAttributeNS(XLINK,"href")||x.getAttribute("xlink:href")||x.getAttribute("href");if(h)imagen(dst,unir(m.href,h),"")});
        if(!fotos.length)dibujo(n,dst);
        continue;
      }
      if(e==="math"){formula(n,dst);continue}
      if(e==="img"){const s=at(n,"src");if(s)imagen(dst,unir(m.href,s),at(n,"alt"));continue}
      if(!PERMITIDAS.has(e)){ // se quita la etiqueta pero se conserva lo de dentro; los bloques separan
        if(BLOQUES.has(e)||e==="body"){const d=document.createElement("div");if(n.getAttribute("id"))d.id=n.getAttribute("id");copia(n,d);dst.appendChild(d)}
        else copia(n,dst);
        continue;
      }
      const el=document.createElement(e==="center"?"div":e);
      const id=at(n,"id")||(e==="a"?at(n,"name"):"");if(id)el.id=id;
      if(e==="a"){
        // llamada a nota al pie (EPUB 3: epub:type="noteref"; ARIA: role="doc-noteref"). Es un atributo: no cambia el texto (LIMPIEZA sigue igual)
        const ty=(at(n,"epub:type")+" "+(n.getAttributeNS&&n.getAttributeNS("http://www.idpf.org/2007/ops","type")||"")+" "+at(n,"role")).toLowerCase();
        if(/noteref/.test(ty))el.dataset.nota="1";
        const h=at(n,"href");
        if(h){if(/^[a-z][a-z0-9+.-]*:/i.test(h))el.dataset.ext=h;else{const [r,f]=h.split("#");el.dataset.ruta=r?unir(m.href,r):m.href;el.dataset.frag=dec(f||"")}}
      }
      { // las clases se conservan siempre (con prefijo «x-»); solo se aplican si hay estilo
        const cl=at(n,"class");if(cl)el.className=cl.split(/\s+/).filter(Boolean).map(c=>"x-"+c.replace(/[^\w-]/g,"")).join(" ");
        if(conEstilo&&n.getAttribute("style")){
          const t=document.createElement("div").style;t.cssText=n.getAttribute("style");const dec=declaraciones(t);
          if(dec){const c="xi"+(++nLinea);el.classList.add(c);cssLinea+="#lt-cols .cap ."+c+"{"+dec+"}\n"}
        }
      }
      if(e==="td"||e==="th"){["colspan","rowspan"].forEach(a=>{if(/^\d+$/.test(at(n,a)))el.setAttribute(a,at(n,a))})}
      copia(n,el);dst.appendChild(el);
    }
  };
  copia(body,raiz);
  const urls=[];
  if(conImg){
    const est=cssBruto&&cssBruto.length<60000?cssBruto:"";
    for(const [im,c] of dibujos){if(est){const s=c.ownerDocument.createElementNS("http://www.w3.org/2000/svg","style");s.textContent=est;c.prepend(s)}
      const u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)],{type:"image/svg+xml"}));urls.push(u);im.src=u}
    await Promise.all(tareas.map(async([im,ruta])=>{
      const d=await libro.Z.datos(ruta);if(!d)return;
      const ext=(ruta.split(".").pop()||"").toLowerCase();
      const u=URL.createObjectURL(new Blob([d],{type:MIME[ext]||"image/jpeg"}));urls.push(u);im.src=u;
    }));
  }
  return {raiz,urls,css:conEstilo?filtraCSS(cssBruto)+cssLinea:""};
}

/* Texto del capítulo: nodos de texto en orden y sus posiciones (la base de los subrayados). */
function textoNodos(raiz){
  const w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT);const nodos=[],ini=[];let off=0,n;
  while((n=w.nextNode())){nodos.push(n);ini.push(off);off+=n.data.length}
  return {nodos,ini,total:off,texto(){return nodos.map(x=>x.data).join("")}};
}
function posicionDeId(T,raiz,id){
  if(!id)return 0;
  let el=null;try{el=raiz.querySelector('[id="'+String(id).replace(/(["\\])/g,"\\$1")+'"]')}catch(_){}
  if(!el)return 0;
  for(let k=0;k<T.nodos.length;k++){const n=T.nodos[k];if(el.contains(n)||(el.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING))return T.ini[k]}
  return T.total;
}

/* Páginas de la edición impresa de un libro ya importado (si el EPUB trae «page-list»): [{cap,off,label}] o [] */
async function paginasImpresas(libro){
  const raw=libro.pl||[];if(raw.length<5)return [];
  const por=new Map();raw.forEach(t=>{if(!por.has(t.cap))por.set(t.cap,[]);por.get(t.cap).push(t)});
  const out=[];
  for(const [cap,l] of [...por].sort((a,b)=>a[0]-b[0])){
    const {raiz}=await capitulo(libro,cap,false);const T=textoNodos(raiz);
    l.forEach(t=>out.push({cap,off:posicionDeId(T,raiz,t.frag),label:t.label}));
    await new Promise(r=>setTimeout(r,0));
  }
  return out.sort((a,b)=>a.cap-b.cap||a.off-b.off);
}

/* Importar: recorre todos los capítulos una vez para saber cuánto texto tiene cada uno y dónde empieza cada apartado del índice. */
async function importar(datos,alProgreso){
  const libro=await abrir(datos);
  const n=libro.spine.length,longs=[];let algo=false;
  const porCap=new Map();libro.toc.forEach(t=>{if(!porCap.has(t.cap))porCap.set(t.cap,[]);porCap.get(t.cap).push(t)});
  const plCap=new Map(),pl=[];(libro.pl||[]).forEach(t=>{if(!plCap.has(t.cap))plCap.set(t.cap,[]);plCap.get(t.cap).push(t)});
  for(let i=0;i<n;i++){
    const {raiz}=await capitulo(libro,i,false);
    const T=textoNodos(raiz);longs.push(T.total);if(!algo)algo=!!raiz.querySelector("img")||T.nodos.some(x=>/\S/.test(x.data));
    (porCap.get(i)||[]).forEach(t=>{t.off=posicionDeId(T,raiz,t.frag)});
    (plCap.get(i)||[]).forEach(t=>pl.push({cap:i,off:posicionDeId(T,raiz,t.frag),label:t.label}));
    if(alProgreso&&(i%4===0||i===n-1))alProgreso(i+1,n);
    if(i%8===7)await new Promise(r=>setTimeout(r,0));
  }
  libro.toc.forEach(t=>{delete t.frag});
  return {libro,meta:libro.meta,longs,pl:pl.length>=5?pl:[],toc:libro.toc.map(({label,cap,off,nivel})=>({label,cap,off:off||0,nivel})),limpieza:LIMPIEZA,vacio:!algo};
}

return {abrir,soloMeta,isbnTexto,isbnsDe,capitulo,portada,textoNodos,posicionDeId,importar,paginasImpresas,LIMPIEZA,limpiaAutor};
})();
const limpiaAutor=EPUB.limpiaAutor;   // 2.36: también para las fichas que llegan de otros dispositivos
