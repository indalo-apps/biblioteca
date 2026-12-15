/* Biblioteca · otros formatos de libro (3.4): TXT, Markdown y cómics CBZ. © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Se guarda siempre el archivo original (su huella es el id del libro, así se une igual que un EPUB o un PDF desde iCloud,
   la carpeta conectada o la copia completa) y se convierte al abrirlo:
   · TXT y Markdown → un EPUB hecho en memoria (EPUB.abrir lo pide con zipDe). La conversión depende solo de los bytes del
     archivo, así que las posiciones de los subrayados valen siempre. Si se cambia cómo se convierte, cambian las posiciones:
     por eso hay una versión (FMT_V) que no se debe tocar sin migrar.
   · CBZ (un .zip de imágenes) → un PDF de una página por imagen, con pdf-lib, y se lee en el visor de PDF (docPDF lo pide con
     bytesPDF). Se guarda en memoria el último convertido, para no repetirlo al volver a abrirlo. */
"use strict";
const FMT_V=1;
const FMT_IMG=/\.(jpe?g|png|gif|webp|avif|bmp)$/i;
const esZip=u=>u.length>3&&u[0]===0x50&&u[1]===0x4b&&(u[2]===3||u[2]===5||u[2]===7);
// ¿Es texto? Sin bytes nulos (salvo UTF-16 con BOM) y casi sin caracteres de control. Rechaza MOBI/AZW (BOOKMOBI) y otros binarios.
function esTextoBytes(buf){
  const u=new Uint8Array(buf,0,Math.min(buf.byteLength,65536));if(!u.length)return false;
  if((u[0]===0xFF&&u[1]===0xFE)||(u[0]===0xFE&&u[1]===0xFF))return true;
  if(esZip(u))return false;
  if(u.length>68&&String.fromCharCode(...u.slice(60,68))==="BOOKMOBI")return false;
  let malos=0;for(let i=0;i<u.length;i++){const c=u[i];if(c===0)return false;if(c<32&&c!==9&&c!==10&&c!==13&&c!==12&&c!==27)malos++}
  return malos/u.length<.005;
}
function decodificaTexto(buf){
  const u=new Uint8Array(buf);
  if(u[0]===0xFF&&u[1]===0xFE)return new TextDecoder("utf-16le").decode(u.subarray(2));
  if(u[0]===0xFE&&u[1]===0xFF)return new TextDecoder("utf-16be").decode(u.subarray(2));
  const s=u[0]===0xEF&&u[1]===0xBB&&u[2]===0xBF?u.subarray(3):u;
  try{return new TextDecoder("utf-8",{fatal:true}).decode(s)}catch(e){return new TextDecoder("windows-1252").decode(s)}
}
// ¿Markdown? Títulos con #, bloques de código, enlaces o negritas repetidas. Si no, texto llano.
function pareceMarkdown(t){
  const m=t.slice(0,200000);
  if(/^\s{0,3}#{1,6}[ \t]+\S/m.test(m)||/^\s{0,3}```/m.test(m)||/^---\s*\n[\s\S]{0,2000}?\n---\s*(\n|$)/.test(m))return true;
  return ((m.match(/\[[^\]\n]+\]\([^)\s]+\)/g)||[]).length+(m.match(/\*\*[^*\n]+\*\*/g)||[]).length)>=3;
}
const xesc=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function idiomaDe(t){
  const m=(" "+t.slice(0,30000).toLowerCase()+" ").replace(/[^\p{L}]+/gu," "),n=w=>(m.match(new RegExp(" "+w+" ","g"))||[]).length;
  const es=["de","la","que","el","en","y","los","del","las","por","con","una","para"].reduce((a,w)=>a+n(w),0);
  const en=["the","of","and","to","in","is","that","it","was","with","for","as","his"].reduce((a,w)=>a+n(w),0);
  return en>es*1.3?"en":"es";
}
// Markdown → HTML (lo que hace falta para leer: títulos, párrafos, énfasis, código, citas, listas, reglas y enlaces)
function mdLinea(s){
  const cod=[];s=s.replace(/`([^`\n]+)`/g,(_,c)=>{cod.push(c);return "\uE000"+(cod.length-1)+"\uE001"});
  s=xesc(s)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g,(_,a)=>a?"["+a+"]":"")
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g,(_,t,u)=>/^(https?:|mailto:)/i.test(u.replace(/&amp;/g,"&"))?`<a href="${u}">${t}</a>`:t)
    .replace(/\*\*\*([^*]+)\*\*\*/g,"<strong><em>$1</em></strong>").replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/__([^_]+)__/g,"<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g,"$1<em>$2</em>").replace(/(^|[^_\w])_([^_\s][^_]*?)_(?![_\w])/g,"$1<em>$2</em>")
    .replace(/~~([^~]+)~~/g,"<del>$1</del>");
  return s.replace(/\uE000(\d+)\uE001/g,(_,i)=>"<code>"+xesc(cod[+i])+"</code>");
}
function mdBloques(t){
  const L=t.replace(/\r\n?/g,"\n").split("\n"),out=[];let i=0;
  const para=[];const cierra=()=>{if(para.length){out.push({t:"p",h:para.map(x=>mdLinea(x.trim())).join(" ")});para.length=0}};
  while(i<L.length){
    const l=L[i];
    let m;
    if(/^\s{0,3}```/.test(l)){cierra();const c=[];i++;while(i<L.length&&!/^\s{0,3}```/.test(L[i]))c.push(L[i++]);i++;out.push({t:"pre",h:xesc(c.join("\n"))});continue}
    if((m=/^\s{0,3}(#{1,6})[ \t]+(.*?)[ \t#]*$/.exec(l))){cierra();out.push({t:"h",n:m[1].length,txt:m[2],h:mdLinea(m[2])});i++;continue}
    if(i+1<L.length&&l.trim()&&!para.length&&/^\s{0,3}(=+|-+)\s*$/.test(L[i+1])&&!/^\s*[-*+]\s/.test(l)){out.push({t:"h",n:L[i+1].trim()[0]==="="?1:2,txt:l.trim(),h:mdLinea(l.trim())});i+=2;continue}
    if(/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l)){cierra();out.push({t:"hr"});i++;continue}
    if(/^\s{0,3}>/.test(l)){cierra();const c=[];while(i<L.length&&/^\s{0,3}>/.test(L[i]))c.push(L[i++].replace(/^\s{0,3}>\s?/,""));out.push({t:"bq",h:mdBloques(c.join("\n")).map(htmlBloque).join("")});continue}
    if((m=/^\s{0,3}([-*+]|\d{1,3}[.)])\s+/.exec(l))){cierra();const ord=/\d/.test(m[1]),it=[];
      while(i<L.length&&(m=/^\s{0,3}([-*+]|\d{1,3}[.)])\s+(.*)$/.exec(L[i]))&&/\d/.test(m[1])===ord){let x=m[2];i++;while(i<L.length&&/^\s{2,}\S/.test(L[i])&&!/^\s*([-*+]|\d{1,3}[.)])\s+/.test(L[i]))x+=" "+L[i++].trim();it.push(mdLinea(x))}
      out.push({t:ord?"ol":"ul",it});continue}
    if(!l.trim()){cierra();i++;continue}
    para.push(l);i++;
  }
  cierra();return out;
}
function htmlBloque(b){
  if(b.t==="p")return `<p>${b.h}</p>`;
  if(b.t==="h")return `<h${Math.min(6,b.n+1)}>${b.h}</h${Math.min(6,b.n+1)}>`;
  if(b.t==="pre")return `<pre>${b.h}</pre>`;
  if(b.t==="hr")return `<hr/>`;
  if(b.t==="bq")return `<blockquote>${b.h}</blockquote>`;
  if(b.t==="ul"||b.t==="ol")return `<${b.t}>${b.it.map(x=>`<li>${x}</li>`).join("")}</${b.t}>`;
  return "";
}
// Texto llano → bloques. Párrafos separados por líneas en blanco (las líneas cortadas se unen); si casi no hay líneas en
// blanco, cada línea es un párrafo. Los títulos de capítulo («Capítulo 3», «CHAPTER IV», «II.», «Prólogo»…) se reconocen.
const RE_CAP=/^(cap[ií]tulo|chapter|parte|part|libro|book|pr[oó]logo|ep[ií]logo|introducci[oó]n|prefacio|pref[aá]ce|prologue|epilogue|introduction|ap[eé]ndice|appendix)\b[^\n]{0,70}$/i;
const RE_NUM=/^([IVXLCDM]{1,7}|\d{1,3})\.?$/;
function txtBloques(t){
  const L=t.replace(/\r\n?/g,"\n").replace(/\f/g,"\n\n").split("\n"),blancos=L.filter(x=>!x.trim()).length;
  const porBlanco=blancos>=Math.max(3,L.length/25);
  const grupos=[];let g=[];
  for(const l of L){if(porBlanco){if(!l.trim()){if(g.length){grupos.push(g);g=[]}}else g.push(l)}else if(l.trim())grupos.push([l])}
  if(g.length)grupos.push(g);
  return grupos.map(gr=>{const s=gr.map(x=>x.trim()).join(" ").replace(/\s{2,}/g," "),corta=s.length<=80&&gr.length<=2;
    if(corta&&(RE_CAP.test(s)||RE_NUM.test(s)))return {t:"h",n:1,txt:s,h:xesc(s)};
    if(/^([-*_=~]\s*){3,}$/.test(s)||/^(\*\s*){3,}$/.test(s))return {t:"hr"};
    return {t:"p",h:xesc(s)}});
}
// Frontmatter YAML sencillo (title, author)
function mdFront(t){const m=/^---\s*\n([\s\S]{0,4000}?)\n---\s*(\n|$)/.exec(t);if(!m)return {t,meta:{}};
  const meta={};m[1].split("\n").forEach(l=>{const x=/^([\w-]+)\s*:\s*(.*)$/.exec(l);if(x)meta[x[1].toLowerCase()]=x[2].replace(/^["']|["']$/g,"").trim()});
  return {t:t.slice(m[0].length),meta}}
// bloques → capítulos: corta en los títulos del nivel más alto que se repite y, si un capítulo es muy largo, en trozos
function aCapitulos(bl){
  const hs=bl.filter(b=>b.t==="h");let corte=0;
  for(let n=1;n<=3;n++)if(hs.filter(h=>h.n===n).length>=2){corte=n;break}
  const caps=[];let c=null;
  const nuevo=tit=>{c={tit,bl:[],len:0};caps.push(c)};
  for(const b of bl){
    if(corte&&b.t==="h"&&b.n<=corte&&(!c||c.bl.length))nuevo(b.txt);
    if(!c)nuevo("");
    const l=(b.h||"").length+(b.it?b.it.join("").length:0);
    if(c.len>60000&&b.t==="p"){nuevo("");c.cont=true}
    c.bl.push(b);c.len+=l;
  }
  return caps.length?caps:[{tit:"",bl:[{t:"p",h:""}],len:0}];
}
// TXT o Markdown → JSZip de un EPUB 3 (sin generar: EPUB.abrir lo lee tal cual)
function epubDeTexto(buf){
  const bruto=decodificaTexto(buf).replace(/^﻿/,""),md=pareceMarkdown(bruto);
  let meta={},t=bruto;
  if(md){const f=mdFront(bruto);t=f.t;meta=f.meta}
  else{const cab=t.slice(0,4000),ti=/^\s*Title:\s*(.+)$/m.exec(cab),au=/^\s*Author:\s*(.+)$/m.exec(cab);if(ti)meta.title=ti[1].trim();if(au)meta.author=au[1].trim()}
  const bl=md?mdBloques(t):txtBloques(t);
  if(md&&!meta.title){const h1=bl.filter(b=>b.t==="h"&&b.n===1);if(h1.length===1)meta.title=h1[0].txt.replace(/[*_`]/g,"")}
  const caps=aCapitulos(bl),lang=idiomaDe(bruto);
  const Z=new JSZip(),D=new Date(Date.UTC(2020,0,1));
  const add=(p,s)=>Z.file(p,s,{date:D});
  add("mimetype","application/epub+zip");
  add("META-INF/container.xml",`<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  const nom=i=>"c"+String(i+1).padStart(3,"0")+".xhtml";
  caps.forEach((c,i)=>add("OEBPS/"+nom(i),`<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${lang}" lang="${lang}"><head><title>${xesc(c.tit||meta.title||"")}</title></head><body><section id="s${i+1}">${c.bl.map(htmlBloque).join("\n")}</section></body></html>`));
  const toc=caps.map((c,i)=>c.tit?`<li><a href="${nom(i)}">${xesc(c.tit.replace(/[*_`]/g,""))}</a></li>`:"").join("");
  add("OEBPS/nav.xhtml",`<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Índice</title></head><body><nav epub:type="toc"><ol>${toc}</ol></nav></body></html>`);
  add("OEBPS/content.opf",`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">biblioteca-${md?"md":"txt"}-${FMT_V}</dc:identifier><dc:title>${xesc(meta.title||"")}</dc:title>${meta.author||meta.autor?`<dc:creator>${xesc(meta.author||meta.autor)}</dc:creator>`:""}<dc:language>${lang}</dc:language></metadata>
    <manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${caps.map((c,i)=>`<item id="c${i+1}" href="${nom(i)}" media-type="application/xhtml+xml"/>`).join("")}</manifest>
    <spine>${caps.map((c,i)=>`<itemref idref="c${i+1}"/>`).join("")}</spine></package>`);
  Z.__fmt=md?"md":"txt";
  return Z;
}
// Lo que usa epub.js en vez de JSZip.loadAsync: un EPUB tal cual, o un TXT/Markdown convertido
async function zipDe(datos){
  const ab=datos instanceof ArrayBuffer?datos:null;
  if(ab&&ab.byteLength&&!esZip(new Uint8Array(ab,0,Math.min(8,ab.byteLength)))&&esTextoBytes(ab))return epubDeTexto(ab);
  return JSZip.loadAsync(datos);
}
// Qué es un archivo: "pdf", "epub", "cbz", "txt", "md" o "" (lo que no se puede leer)
async function tipoArchivo(buf){
  const u=new Uint8Array(buf,0,Math.min(buf.byteLength,16));
  if(typeof esPDF==="function"&&esPDF(buf))return "pdf";
  if(esZip(u)){let z;try{z=await JSZip.loadAsync(buf)}catch(e){return ""}
    if(z.file("META-INF/container.xml")||z.file("mimetype"))return "epub";
    return imagenesCBZ(z).length?"cbz":"epub"}
  if(esTextoBytes(buf))return pareceMarkdown(decodificaTexto(buf.slice(0,262144)))?"md":"txt";
  return "";
}
const ETQ_FMT={pdf:"PDF",cbz:"CBZ",txt:"TXT",md:"MD"};
const fmtDe=m=>m?(m.fmt||(m.tipo==="pdf"?"pdf":"")):"";
const nombreSinExt=n=>String(n||"").replace(/\.(epub|pdf|txt|text|md|markdown|cbz)$/i,"").replace(/[_]+/g," ").replace(/\s{2,}/g," ").trim();
const ACEPTA=".epub,.pdf,.txt,.md,.markdown,.cbz,application/epub+zip,application/pdf,text/plain,text/markdown,application/vnd.comicbook+zip,application/x-cbz";
const ES_LIBRO=/\.(epub|pdf|txt|md|markdown|cbz)$/i;

/* ---- CBZ → PDF ---- */
function imagenesCBZ(z){
  const l=[];z.forEach((p,f)=>{if(!f.dir&&FMT_IMG.test(p)&&!/(^|\/)(__MACOSX|\.)/.test(p))l.push(p)});
  return l.sort((a,b)=>a.localeCompare(b,"es",{numeric:true,sensitivity:"base"}));
}
let CBZ_ULT=null;   // {k, pdf}: el último convertido
async function pdfDeCBZ(buf,alPaso){
  const u8=new Uint8Array(buf),k=u8.length+":"+(typeof hashDe==="function"?await hashDe(buf):"");
  if(CBZ_ULT&&CBZ_ULT.k===k)return CBZ_ULT.pdf.slice(0);
  const z=await JSZip.loadAsync(buf),imgs=imagenesCBZ(z);
  if(!imgs.length)throw new Error("Este archivo CBZ no tiene imágenes.");
  const P=await cargaPdfLib(),doc=await P.PDFDocument.create();
  // datos del cómic (ComicInfo.xml, si lo trae)
  try{const ci=z.file(Object.keys(z.files).find(p=>/(^|\/)comicinfo\.xml$/i.test(p))||"\u0000");if(ci){const d=new DOMParser().parseFromString(await ci.async("string"),"application/xml"),g=n=>{const e=d.getElementsByTagName(n)[0];return e?e.textContent.trim():""};
    const ser=g("Series"),num=g("Number"),tit=g("Title"),t=ser?(ser+(num?" "+num:"")+(tit?": "+tit:"")):tit;if(t)doc.setTitle(t);const a=[g("Writer"),g("Penciller")].filter(Boolean).join(", ");if(a)doc.setAuthor(a)}}catch(e){}
  doc.setCreationDate(new Date(Date.UTC(2020,0,1)));doc.setModificationDate(new Date(Date.UTC(2020,0,1)));doc.setProducer("Biblioteca");doc.setCreator("Biblioteca");
  for(let i=0;i<imgs.length;i++){
    let b=await z.file(imgs[i]).async("uint8array"),img=null;
    if(b[0]===0xFF&&b[1]===0xD8){try{img=await doc.embedJpg(b)}catch(e){img=null}}
    if(!img){   // PNG, WebP, GIF, AVIF…: el navegador la descodifica y se pasa a JPEG (más rápido que hacerlo en JavaScript)
      try{const bm=await createImageBitmap(new Blob([b])),c=document.createElement("canvas");c.width=bm.width;c.height=bm.height;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0);bm.close&&bm.close();
        const j=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.92));img=await doc.embedJpg(new Uint8Array(await j.arrayBuffer()));c.width=c.height=0}catch(e){continue}}
    const pg=doc.addPage([img.width,img.height]);pg.drawImage(img,{x:0,y:0,width:img.width,height:img.height});
    if(alPaso)alPaso(i+1,imgs.length);
    if(i%6===5)await new Promise(r=>setTimeout(r,0));
  }
  if(!doc.getPageCount())throw new Error("No se ha podido leer ninguna imagen de este cómic.");
  const pdf=await doc.save({useObjectStreams:false});
  CBZ_ULT={k,pdf:pdf.buffer.slice(pdf.byteOffset,pdf.byteOffset+pdf.byteLength)};
  return CBZ_ULT.pdf.slice(0);
}
// los bytes de un PDF: el mismo PDF o el cómic convertido
async function bytesPDF(buf,alPaso){
  const u=new Uint8Array(buf,0,Math.min(buf.byteLength,8));
  return esZip(u)?pdfDeCBZ(buf,alPaso):buf;
}

/* ---- Abrir con Biblioteca (3.4): en el ordenador, con la app instalada en Chrome o Edge, los EPUB, PDF, TXT, Markdown y CBZ
   se abren con doble clic o con «Abrir con › Biblioteca» (file_handlers del manifest). Se añaden y, si es uno, se abre. ---- */
function abrirConArchivos(){
  if(!("launchQueue" in window)||!window.launchQueue||!launchQueue.setConsumer)return;
  launchQueue.setConsumer(async p=>{
    const hs=(p&&p.files)||[];if(!hs.length)return;
    if(location.hash)location.hash="";
    let ult=null,n=0;
    for(const h of hs){try{const f=await h.getFile();const id=await anadirLibro(f,{silencio:hs.length===1});if(id){ult=id;n++}}catch(e){}}
    await renderBiblio();
    if(hs.length===1&&ult)abrirLibro(ult);else if(n)toast(n===1?"1 libro en tu biblioteca":n+" libros en tu biblioteca");
  });
}
// Accesos directos del icono (manifest «shortcuts»: ?ver=seguir, notas, buscar)
function atajoInicial(){
  const v=new URLSearchParams(location.search).get("ver");if(!v)return null;
  try{history.replaceState(null,"",location.pathname+location.hash)}catch(e){}
  return /^(seguir|notas|buscar|inicio|todo)$/.test(v)?v:null;
}
async function atajoSeguir(){
  try{const l=(await DB.todos("libros")).filter(m=>!m.sinArchivo&&m.ultimo&&!m.terminado).sort((a,b)=>(b.ultimo||0)-(a.ultimo||0))[0];
    if(l&&(await DB.get("archivos",l.id)))history.replaceState(null,"","#"+(l.tipo==="pdf"?"pdf":"leer")+"/"+l.id)}catch(e){}
}
