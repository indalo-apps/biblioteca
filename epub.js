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
  async texto(p){const f=this.get(p);return f?f.async("string"):null}
  async datos(p){const f=this.get(p);return f?f.async("arraybuffer"):null}
}
const BORRAR=new Set(["script","style","link","meta","iframe","object","embed","form","input","button","select","textarea","audio","video","canvas","title","head","noscript","base","template","map","area","source","track","param"]);
const PERMITIDAS=new Set("p div span a em i strong b u sub sup br hr h1 h2 h3 h4 h5 h6 ul ol li dl dt dd blockquote pre code table thead tbody tfoot tr td th caption img figure figcaption small cite q abbr s del ins mark ruby rt rp kbd var samp tt big center".split(" "));
const BLOQUES=new Set("section article aside nav header footer main hgroup address details summary fieldset legend".split(" "));
const XLINK="http://www.w3.org/1999/xlink";

async function abrir(datos){
  const JS=await JSZip.loadAsync(datos);const Z=new Zip(JS);
  const cont=xml(await Z.texto("META-INF/container.xml"));
  if(!cont)throw new Error("Este archivo no es un libro EPUB.");
  const rf=hijos(cont,"rootfile")[0];const opfRuta=at(rf,"full-path");
  const opf=xml(await Z.texto(opfRuta));
  if(!opfRuta||!opf)throw new Error("El libro está dañado (no se encuentra su índice).");
  const man={};
  hijos(opf,"item").forEach(it=>{const id=at(it,"id");man[id]={id,href:unir(opfRuta,at(it,"href")),tipo:at(it,"media-type"),props:at(it,"properties")}});
  const spineEl=hijos(opf,"spine")[0];
  const spine=hijos(opf,"itemref").map(r=>man[at(r,"idref")]).filter(m=>m&&/html|xml/.test(m.tipo)&&!/ncx/.test(m.tipo));
  if(!spine.length)throw new Error("El libro no tiene capítulos que leer.");
  const meta={titulo:txt(hijos(opf,"title")[0])||"Sin título",autor:hijos(opf,"creator").map(txt).filter(Boolean).join(", "),idioma:(txt(hijos(opf,"language")[0])||"es").toLowerCase()};
  // Portada
  let cov=Object.values(man).find(m=>/cover-image/.test(m.props));
  if(!cov){const mm=hijos(opf,"meta").find(m=>at(m,"name")==="cover");if(mm)cov=man[at(mm,"content")]}
  if(!cov)cov=Object.values(man).find(m=>/^image\//.test(m.tipo)&&/cover|portada/i.test(m.id+" "+m.href));
  // Índice
  const idxRuta=new Map(spine.map((m,i)=>[m.href,i]));
  let toc=[];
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
  return {Z,meta,spine,toc,portadaRuta:cov&&cov.href,portadaTipo:cov&&cov.tipo};
}

async function portada(libro){
  if(!libro.portadaRuta)return null;
  const d=await libro.Z.datos(libro.portadaRuta);if(!d)return null;
  return new Blob([d],{type:libro.portadaTipo||"image/jpeg"});
}

/* Capítulo limpio. Devuelve {raiz, urls}. Con conImg=false no se cargan las imágenes (para contar texto al importar). */
async function capitulo(libro,i,conImg){
  const m=libro.spine[i];
  const t=await libro.Z.texto(m.href);
  let doc=xml(t,"application/xhtml+xml");
  if(!doc)doc=new DOMParser().parseFromString(t||"","text/html");
  const body=doc.getElementsByTagName("body")[0]||doc.documentElement;
  const raiz=document.createElement("div");raiz.className="cap";
  const tareas=[];
  const imagen=(dst,ruta,alt)=>{const im=document.createElement("img");im.alt=alt||"";if(ruta)tareas.push([im,ruta]);dst.appendChild(im)};
  const copia=(src,dst)=>{
    for(const n of src.childNodes){
      if(n.nodeType===3){dst.appendChild(document.createTextNode(n.data));continue}
      if(n.nodeType!==1)continue;
      const e=ln(n);
      if(BORRAR.has(e))continue;
      if(e==="svg"){ // una portada puede venir como svg con una imagen dentro
        [...n.getElementsByTagName("*")].filter(x=>ln(x)==="image").forEach(x=>{
          const h=x.getAttributeNS(XLINK,"href")||x.getAttribute("xlink:href")||x.getAttribute("href");if(h)imagen(dst,unir(m.href,h),"")});
        continue;
      }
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
      if(e==="td"||e==="th"){["colspan","rowspan"].forEach(a=>{if(/^\d+$/.test(at(n,a)))el.setAttribute(a,at(n,a))})}
      copia(n,el);dst.appendChild(el);
    }
  };
  copia(body,raiz);
  const urls=[];
  if(conImg){
    await Promise.all(tareas.map(async([im,ruta])=>{
      const d=await libro.Z.datos(ruta);if(!d)return;
      const ext=(ruta.split(".").pop()||"").toLowerCase();
      const u=URL.createObjectURL(new Blob([d],{type:MIME[ext]||"image/jpeg"}));urls.push(u);im.src=u;
    }));
  }
  return {raiz,urls};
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

/* Importar: recorre todos los capítulos una vez para saber cuánto texto tiene cada uno y dónde empieza cada apartado del índice. */
async function importar(datos,alProgreso){
  const libro=await abrir(datos);
  const n=libro.spine.length,longs=[];
  const porCap=new Map();libro.toc.forEach(t=>{if(!porCap.has(t.cap))porCap.set(t.cap,[]);porCap.get(t.cap).push(t)});
  for(let i=0;i<n;i++){
    const {raiz}=await capitulo(libro,i,false);
    const T=textoNodos(raiz);longs.push(T.total);
    (porCap.get(i)||[]).forEach(t=>{t.off=posicionDeId(T,raiz,t.frag)});
    if(alProgreso&&(i%4===0||i===n-1))alProgreso(i+1,n);
    if(i%8===7)await new Promise(r=>setTimeout(r,0));
  }
  libro.toc.forEach(t=>{delete t.frag});
  return {libro,meta:libro.meta,longs,toc:libro.toc.map(({label,cap,off,nivel})=>({label,cap,off:off||0,nivel})),limpieza:LIMPIEZA};
}

return {abrir,capitulo,portada,textoNodos,posicionDeId,importar,LIMPIEZA};
})();
