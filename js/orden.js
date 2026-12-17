/* Biblioteca · ordenar los libros (2.6). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Cada orden da un valor por libro («v») y un sentido por defecto. Los libros sin ese dato (sin año, sin serie…)
   van siempre al final, sea cual sea el sentido. Lo usa pintaEstante() de app.js. */
"use strict";
const ORDEN=(()=>{
const DIA=86400000;
const fold=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const nf=n=>Number(n).toLocaleString("es-ES");
const fecha=t=>new Date(t).toLocaleDateString("es-ES",{day:"numeric",month:"short",year:"numeric"});
const hace=t=>{const d=Math.floor((Date.now()-t)/DIA);return d<1?"hoy":d===1?"ayer":d<60?`hace ${d} días`:d<730?`hace ${Math.round(d/30)} meses`:`hace ${Math.round(d/365)} años`};

/* Título sin el artículo del principio, según el idioma del libro: «El nombre de la rosa» va en la N */
const ART={es:"el|la|los|las|lo|un|una|unos|unas",en:"the|a|an",fr:"le|la|les|l'|un|une|des",it:"il|lo|la|i|gli|le|l'|un|uno|una|un'",pt:"o|a|os|as|um|uma",de:"der|die|das|ein|eine",ca:"el|la|els|les|l'|un|una"};
function claveTitulo(m){
  let t=fold(m.titulo).replace(/^[\s¿¡"'«“‘(\[\-—–.…]+/,"");
  const l=(m.idioma||"es").slice(0,2),a=(ART[l]||ART.es).split("|"),pal=a.filter(x=>!x.endsWith("'")),apo=a.filter(x=>x.endsWith("'")).map(x=>x.slice(0,-1));
  const re=new RegExp("^(?:(?:"+pal.join("|")+")\\s+"+(apo.length?"|(?:"+apo.join("|")+")['’]\\s*":"")+")");
  return t.replace(re,"").replace(/^[\s"'«“‘]+/,"")||t;
}
/* Autor por apellido: el «file-as» del EPUB si lo trae («Garfield, Simon»); si no, se deduce:
   en español, con tres palabras o más, desde la segunda («García Márquez»); en los demás, la última («Garfield»). */
const PART=new Set(["de","del","la","las","los","y","van","von","der","den","da","di","du","le","dos","das","mc","mac"]);
function claveAutor(m){
  if(m.autorOrden&&m.autorOrden.trim())return fold(m.autorOrden);
  const a=String(m.autor||"").split(/,|;|\s+y\s+|\s+and\s+|\s+&\s+/)[0].trim();if(!a)return "";
  const p=a.split(/\s+/);if(p.length===1)return fold(a);
  let i;if(/^(es|ca|gl|eu)/.test(m.idioma||"es")&&p.length>=3)i=1;else{i=p.length-1;while(i>1&&PART.has(fold(p[i-1])))i--}
  return fold(p.slice(i).join(" ")+", "+p.slice(0,i).join(" "));
}
const empezado=m=>!m.terminado&&(m.prog>0||(m.pos&&(m.pos.cap>0||m.pos.off>0)));
const NOMBRE_IDIOMA=l=>{try{return new Intl.DisplayNames(["es"],{type:"language"}).of(l)}catch(e){return l}};

/* tipo: t = texto (A→Z), n = número, f = fecha. asc: sentido por defecto. v: valor (null = sin dato). d: el dato que se ve bajo el libro. */
const L=[
 {g:"General",k:"ultimo",t:"Recientes",tipo:"f",asc:false,v:m=>m.ultimo||m.anadido||0,d:null},
 {g:"General",k:"anadido",t:"Añadidos",tipo:"f",asc:false,v:m=>m.anadido||null,d:m=>m.anadido?"Añadido el "+fecha(m.anadido):""},
 {g:"General",k:"titulo",t:"Título",tipo:"t",asc:true,v:claveTitulo,d:null},
 {g:"General",k:"autor",t:"Autor",tipo:"t",asc:true,v:m=>claveAutor(m)||null,d:null},
 {g:"Lectura",k:"prog",t:"Lo leído",tipo:"n",asc:false,v:m=>m.terminado?100:(m.prog||0),d:m=>m.terminado?"":(m.prog||0)+" % leído"},
 {g:"Lectura",k:"queda",t:"Tiempo que queda",tipo:"n",asc:true,v:m=>m.terminado?null:restoLibro(m),d:m=>m.terminado?"":"Quedan "+duracion(restoLibro(m))},
 {g:"Lectura",k:"largo",t:"Longitud",tipo:"n",asc:true,v:m=>m.total||null,d:m=>m.total?"≈ "+nf(Math.max(1,Math.ceil(m.total/(m.cpp||1500))))+" páginas":""},
 {g:"Lectura",k:"fin",t:"Fecha en que lo terminaste",tipo:"f",asc:false,v:m=>m.terminado||null,d:m=>m.terminado?"Terminado el "+fecha(m.terminado):""},
 {g:"Lectura",k:"aband",t:"Abandonados",tipo:"f",asc:true,v:m=>empezado(m)?(m.ultimo||m.anadido||1):null,d:m=>empezado(m)&&m.ultimo?"Sin abrir "+hace(m.ultimo):""},
 {g:"Lo que has hecho",k:"valor",t:"Tu valoración",tipo:"n",asc:false,v:m=>(m.cua&&m.cua.v)||null,d:m=>m.cua&&m.cua.v?"★".repeat(m.cua.v)+"☆".repeat(5-m.cua.v)+" · "+m.cua.v+" de 5":""},
 {g:"Lo que has hecho",k:"marcas",t:"Subrayados y notas",tipo:"n",asc:false,v:m=>NMARC.get(m.id)||null,d:m=>{const n=NMARC.get(m.id)||0,o=NNOTA.get(m.id)||0;return n?`${n} subrayado${n===1?"":"s"}${o?` · ${o} nota${o===1?"":"s"}`:""}`:""}},
 {g:"Lo que has hecho",k:"ultnota",t:"Última nota o subrayado",tipo:"f",asc:false,v:m=>ULTMARC.get(m.id)||null,d:m=>ULTMARC.get(m.id)?"Último subrayado "+hace(ULTMARC.get(m.id)):""},
 {g:"Lo que has hecho",k:"tiempo",t:"Tiempo de lectura",tipo:"n",asc:false,v:m=>m.tiempo||null,d:m=>m.tiempo?"Leído "+duracionSeg(m.tiempo):""},
 {g:"Datos del libro",k:"anio",t:"Año de publicación",tipo:"n",asc:true,v:m=>m.anio||null,d:m=>m.anio?String(m.anio):"Sin año"},
 {g:"Datos del libro",k:"editorial",t:"Editorial",tipo:"t",asc:true,v:m=>m.editorial?fold(m.editorial):null,d:m=>m.editorial||"Sin editorial"},
 {g:"Datos del libro",k:"idioma",t:"Idioma",tipo:"t",asc:true,v:m=>m.idioma?fold(NOMBRE_IDIOMA(m.idioma.slice(0,2))):null,d:m=>m.idioma?NOMBRE_IDIOMA(m.idioma.slice(0,2)).replace(/^./,c=>c.toUpperCase()):""},
 {g:"Datos del libro",k:"serie",t:"Serie",tipo:"t",asc:true,v:m=>m.serie?fold(m.serie)+"\u0001"+String(Math.round((m.serieN||0)*100)).padStart(8,"0"):null,d:m=>m.serie?m.serie+(m.serieN?" · nº "+String(m.serieN).replace(".",","):""):"Sin serie"},
 {g:"Datos del libro",k:"col",t:"Colección",tipo:"t",asc:true,v:m=>(m.colecciones||[]).length?fold([...m.colecciones].sort((a,b)=>a.localeCompare(b,"es"))[0]):null,d:m=>(m.colecciones||[]).length?[...m.colecciones].sort((a,b)=>a.localeCompare(b,"es")).join(", "):"Sin colección"},
];
const POR=Object.fromEntries(L.map(o=>[o.k,o]));
const SENTIDO={t:["De la A a la Z","De la Z a la A"],n:["De menos a más","De más a menos"],f:["Antiguos primero","Recientes primero"]};
function duracionSeg(s){const m=Math.round(s/60);if(m<1)return "menos de 1 min";if(m<60)return m+" min";const h=Math.floor(m/60),r=m%60;return r?`${h} h ${r} min`:`${h} h`}
const de=k=>POR[k]||POR.ultimo;
// sentido: true = ascendente. Se recuerda para cada orden; si no se ha tocado, el de por defecto.
const asc=k=>{const d=store.get("bib.sentido",{});return typeof d[k]==="boolean"?d[k]:de(k).asc};
function ponAsc(k,v){const d=store.get("bib.sentido",{});if(v===de(k).asc)delete d[k];else d[k]=v;store.set("bib.sentido",d)}
const etiquetasSentido=k=>SENTIDO[de(k).tipo];   // [ascendente, descendente]
/* 2.18: segundo criterio. Si el primero empata (o falta en los dos), manda el segundo con su propio sentido; al final, el título */
function base(k){
  const o=de(k),up=asc(k)?1:-1,cache=new Map(),val=m=>{if(!cache.has(m))cache.set(m,o.v(m));return cache.get(m)};
  return (a,b)=>{const x=val(a),y=val(b),nx=x==null||x==="",ny=y==null||y==="";
    if(nx||ny)return nx&&ny?0:nx?1:-1;
    return (typeof x==="string"?x.localeCompare(y,"es",{numeric:true}):x-y)*up};
}
function comparador(k,k2){
  const c1=base(k),c2=k2&&k2!==de(k).k&&POR[k2]?base(k2):null;
  return (a,b)=>c1(a,b)||(c2?c2(a,b):0)||claveTitulo(a).localeCompare(claveTitulo(b),"es");
}
const dato=(k,m)=>{const o=de(k);return o.d?o.d(m):""};
return {L,POR,de,asc,ponAsc,etiquetasSentido,comparador,dato,claveTitulo,claveAutor};
})();
