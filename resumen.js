/* Biblioteca · resumen de subrayados (modelo, Word, Markdown, texto y vista para imprimir). © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
const RESUMEN=(()=>{
const etiquetaDe=id=>(COLORES.find(c=>c.id===id)||COLORES[0]).nombre;
const fechaLarga=d=>new Date(d||Date.now()).toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});

/* Modelo: lo que lleva el documento, ya ordenado en el orden del libro y agrupado por apartados del índice. */
function modelo(libro,marcas,o){
  o=Object.assign({agrupar:"capitulos",notas:true,etiquetas:null,intro:"",titulo:"",ubicacion:false,excluir:[],caps:{},indice:false,saltos:false},o||{});
  const porCap=o.agrupar!=="colores";
  const exc=new Set(o.excluir||[]),vale=m=>m.incluir!==false&&!exc.has(m.color);
  const cum=[];let tot=0;(libro.longs||[]).forEach(n=>{cum.push(tot);tot+=n});
  const pct=m=>tot?Math.min(100,Math.round(100*((cum[m.cap]||0)+m.ini)/tot)):null;
  const toc=(libro.toc||[]).map((t,k)=>({...t,k})).sort((a,b)=>a.cap-b.cap||a.off-b.off||a.k-b.k);
  const ms=marcas.filter(m=>(o.todos||vale(m))&&m.texto).sort((a,b)=>a.cap-b.cap||a.ini-b.ini);
  const usados=new Set(ms.map(m=>m.color));
  const etiquetas=o.etiquetas==null?usados.size>1:o.etiquetas;
  const entrada=m=>{let r=null;for(const t of toc){if(t.cap<m.cap||(t.cap===m.cap&&t.off<=m.ini))r=t;else break}return r};
  const cadena=t=>{ // «Parte I › Capítulo 2» según los niveles del índice
    if(!t)return [];const i=toc.findIndex(x=>x.k===t.k);const c=[t];let nivel=t.nivel;
    for(let j=i-1;j>=0&&nivel>0;j--){if(toc[j].nivel<nivel){c.unshift(toc[j]);nivel=toc[j].nivel}}
    return c;
  };
  // ubic: dónde está la cita. Agrupando por tipo, el apartado (la cabecera no lo dice); con «ubicación», además el % del libro
  const item=(m,t)=>{const p=pct(m);let ubic=o.agrupar==="colores"&&t?t.label:"";if(o.ubicacion&&libro.tipo==="pdf")ubic=(ubic?ubic+" · ":"")+"pág. "+((+m.cap||0)+1);else if(o.ubicacion&&p!=null)ubic=(ubic?ubic+" · ":"")+p+" %";
    return {id:m.id,incl:vale(m),marcado:m.incluir!==false,tipoFuera:exc.has(m.color),texto:m.textoRes||m.texto,retocado:!!m.textoRes,nota:o.notas?(m.nota||""):"",color:m.color,etiqueta:etiquetas?etiquetaDe(m.color):"",donde:t?t.label:"",ubic}};
  const secciones=[];
  if(o.agrupar==="colores"){
    COLORES.forEach(c=>{const l=ms.filter(m=>m.color===c.id);if(l.length)secciones.push({cabeceras:[{texto:c.nombre,nivel:0}],items:l.map(m=>item(m,entrada(m)))})});
  }else{
    let ult="";
    ms.forEach(m=>{
      const t=entrada(m),clave=t?String(t.k):"-";
      if(!secciones.length||clave!==ult){
        const ch=cadena(t),prev=secciones.length?secciones[secciones.length-1].cadena:[];
        const heads=[];ch.forEach((x,j)=>{if(!prev[j]||prev[j].k!==x.k)heads.push({texto:x.label,nivel:Math.min(j,2)})});
        const k=t?t.cap+":"+t.off:"-";   // 2.14: el resumen propio de cada apartado se guarda con su sitio en el libro
        secciones.push({cabeceras:heads,cadena:ch,items:[],clave:k,apartado:t?t.label:"Principio",resCap:String((o.caps||{})[k]||"").trim()});ult=clave;
      }
      secciones[secciones.length-1].items.push(item(m,t));
    });
  }
  // índice al principio: las cabeceras de las secciones con cuántas citas entran en cada una
  const indice=o.indice&&porCap?secciones.flatMap(s=>{const n=s.items.filter(it=>it.incl||o.todos).length;return s.cabeceras.map((h,j)=>({texto:h.texto,nivel:h.nivel,n:j===s.cabeceras.length-1?n:null}))}):null;
  secciones.forEach((s,i)=>{s.salto=!!(o.saltos&&porCap&&i>0&&s.cabeceras.length&&s.cabeceras[0].nivel===0)});
  // 3.9: glosario (los artículos de Wikipedia consultados desde este libro)
  const glosario=o.glosario===false||typeof glosarioDe!=="function"?[]:glosarioDe(libro.id);
  return {titulo:o.titulo||libro.titulo,autor:libro.autor||"",fecha:fechaLarga(),intro:(o.intro||"").trim(),ficha:o.ficha||null,secciones,total:ms.length,etiquetas,agrupar:o.agrupar,notas:o.notas,indice,glosario};
}

/* 2.28: valoración y fecha de fin de la ficha del libro (las notas del libro van aparte, con su título) */
const fichaLineas=f=>{const l=[];if(f.v)l.push(["Valoración:","★".repeat(f.v)+"☆".repeat(5-f.v)+" ("+f.v+" de 5)"]);if(f.fin)l.push(["Terminado el",f.fin]);return l};
/* ---------- Markdown y texto ---------- */
function aMd(M){
  const L=[];L.push("# "+M.titulo);if(M.autor)L.push("*"+M.autor+"*");L.push("*Resumen de subrayados · "+M.fecha+"*","");
  if(M.intro)L.push(M.intro,"");
  if(M.ficha){const f=fichaLineas(M.ficha);if(f.length)L.push(f.map(x=>"**"+x[0]+"** "+x[1]).join("  \n"),"");if(M.ficha.n)L.push("## Notas del libro","",M.ficha.n.replace(/\n/g,"  \n"),"")}
  if(M.indice&&M.indice.length){L.push("## Índice","");M.indice.forEach(x=>L.push("  ".repeat(x.nivel)+"- "+x.texto+(x.n?" ("+x.n+")":"")));L.push("")}
  M.secciones.forEach(s=>{
    if(s.salto)L.push("---","");
    s.cabeceras.forEach(h=>L.push("#".repeat(Math.min(h.nivel+2,4))+" "+h.texto));if(s.cabeceras.length)L.push("");
    if(s.resCap)L.push("**Resumen del apartado:** "+s.resCap.replace(/\n/g,"  \n"),"");
    s.items.forEach(it=>{
      L.push("> «"+it.texto+"»"+(it.etiqueta?"  — *"+it.etiqueta+"*":"")+(it.ubic?" ("+it.ubic+")":""));
      if(it.nota)L.push("","**Nota:** "+it.nota.replace(/\n/g,"  \n"));
      L.push("");
    });
  });
  if(M.glosario&&M.glosario.length){L.push("## Glosario","");M.glosario.forEach(g=>L.push("**["+g.t+"]("+g.u+")** — "+g.x.replace(/\n+/g," "),""))}
  return L.join("\n").replace(/\n{3,}/g,"\n\n").trim()+"\n";
}
function aTexto(M){
  const L=[M.titulo.toUpperCase()];if(M.autor)L.push(M.autor);L.push("Resumen de subrayados · "+M.fecha,"");
  if(M.intro)L.push(M.intro,"");
  if(M.ficha){fichaLineas(M.ficha).forEach(x=>L.push(x[0]+" "+x[1]));if(M.ficha.n)L.push("","NOTAS DEL LIBRO",M.ficha.n);L.push("")}
  if(M.indice&&M.indice.length){L.push("ÍNDICE");M.indice.forEach(x=>L.push("  ".repeat(x.nivel)+x.texto+(x.n?" ("+x.n+")":"")));L.push("")}
  M.secciones.forEach(s=>{
    s.cabeceras.forEach(h=>L.push((h.nivel===0?h.texto.toUpperCase():h.texto)));if(s.cabeceras.length)L.push("");
    if(s.resCap)L.push("Resumen del apartado: "+s.resCap,"");
    s.items.forEach(it=>{L.push("«"+it.texto+"»"+(it.etiqueta?" ["+it.etiqueta+"]":"")+(it.ubic?" ("+it.ubic+")":""));if(it.nota)L.push("   Nota: "+it.nota);L.push("")});
  });
  if(M.glosario&&M.glosario.length){L.push("","GLOSARIO","");M.glosario.forEach(g=>L.push(g.t+": "+g.x.replace(/\n+/g," ")+" ("+g.u+")",""))}
  return L.join("\n").replace(/\n{3,}/g,"\n\n").trim()+"\n";
}

/* ---------- HTML (vista previa y papel) ---------- */
const he=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function aHtml(M){
  let h=`<h1 class="rd-t">${he(M.titulo)}</h1>`;if(M.autor)h+=`<p class="rd-a">${he(M.autor)}</p>`;
  h+=`<p class="rd-f">${he(M.sub||"Resumen de subrayados")} · ${he(M.fecha)}</p>`;
  if(M.intro)h+=`<div class="rd-i">${he(M.intro).replace(/\n/g,"<br>")}</div>`;
  if(M.ficha){const f=fichaLineas(M.ficha);if(f.length)h+=`<p class="rd-fi">${f.map(x=>`<b>${he(x[0])}</b> ${he(x[1])}`).join("<br>")}</p>`;if(M.ficha.n)h+=`<h2 class="rd-h">Notas del libro</h2><div class="rd-i">${he(M.ficha.n).replace(/\n/g,"<br>")}</div>`}
  if(!M.secciones.length)h+=`<p class="rd-vacio">Todavía no hay subrayados que mostrar.</p>`;
  if(M.indice&&M.indice.length)h+=`<h2 class="rd-h">Índice</h2><ul class="rd-idx">${M.indice.map(x=>`<li class="n${x.nivel}">${he(x.texto)}${x.n?`<span>${x.n}</span>`:""}</li>`).join("")}</ul>`;
  M.secciones.forEach(s=>{
    s.cabeceras.forEach((x,j)=>{const n=Math.min(x.nivel+2,4);h+=`<h${n} class="rd-h${s.salto&&!j?" rd-salto":""}">${he(x.texto)}</h${n}>`});
    if(s.resCap)h+=`<p class="rd-c"><b>Resumen del apartado.</b> ${he(s.resCap).replace(/\n/g,"<br>")}</p>`;
    s.items.forEach(it=>{
      if(it.propia){h+=`<div class="rd-i">${he(it.texto).replace(/\n/g,"<br>")}</div>`;return}   // 3.11: nota propia de un cuaderno
      h+=`<blockquote class="rd-q">«${he(it.texto)}»${it.etiqueta?` <span class="rd-e">${he(it.etiqueta)}</span>`:""}${it.ubic?` <span class="rd-d">(${he(it.ubic)})</span>`:""}</blockquote>`;
      if(it.nota)h+=`<p class="rd-n"><b>${he((it.notaEt||"Nota:").trim())}</b> ${he(it.nota).replace(/\n/g,"<br>")}</p>`;
    });
  });
  if(M.glosario&&M.glosario.length)h+=`<h2 class="rd-h">Glosario</h2><dl class="rd-glo">${M.glosario.map(g=>`<dt><a href="${he(g.u)}" target="_blank" rel="noopener">${he(g.t)}</a></dt><dd>${he(g.x)}</dd>`).join("")}</dl>`;
  return h;
}

/* ---------- Word (.docx) hecho a mano con JSZip ---------- */
const xe=s=>String(s==null?"":s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const tr=s=>`<w:t xml:space="preserve">${xe(s)}</w:t>`;
function run(s,o){o=o||{};
  const pr=(o.b?"<w:b/><w:bCs/>":"")+(o.i?"<w:i/><w:iCs/>":"")+(o.caps?"<w:smallCaps/>":"")+(o.color?`<w:color w:val="${o.color}"/>`:"")+(o.sz?`<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>`:"");
  const partes=String(s).split("\n");
  return `<w:r>${pr?`<w:rPr>${pr}</w:rPr>`:""}${partes.map((p,k)=>(k?"<w:br/>":"")+tr(p)).join("")}</w:r>`;
}
const par=(estilo,runs,extra)=>`<w:p><w:pPr><w:pStyle w:val="${estilo}"/>${extra||""}</w:pPr>${runs}</w:p>`;
function docxDocumento(M){
  const P=[];
  P.push(par("Title",run(M.titulo)));
  if(M.autor)P.push(par("Subtitle",run(M.autor)));
  P.push(par("Fecha",run((M.sub||"Resumen de subrayados")+" · "+M.fecha)));
  if(M.intro)M.intro.split(/\n{2,}/).forEach(b=>P.push(par("Normal",run(b.trim()))));
  if(M.ficha){fichaLineas(M.ficha).forEach(x=>P.push(par("Normal",run(x[0]+" ",{b:1})+run(x[1]))));if(M.ficha.n){P.push(par("Heading1",run("Notas del libro")));M.ficha.n.split(/\n{2,}/).forEach(b=>P.push(par("Normal",run(b.trim()))))}}
  if(M.indice&&M.indice.length){P.push(par("Heading1",run("Índice")));M.indice.forEach(x=>P.push(par("Indice",run(x.texto)+(x.n?run("\t"+x.n,{color:"666666"}):""),`<w:ind w:left="${x.nivel*360}"/>`)))}
  M.secciones.forEach(s=>{
    s.cabeceras.forEach((h,j)=>P.push(par("Heading"+(Math.min(h.nivel,2)+1),run(h.texto),s.salto&&!j?"<w:pageBreakBefore/>":"")));
    if(s.resCap)s.resCap.split(/\n{2,}/).forEach((b,k)=>P.push(par("ResCap",(k?"":run("Resumen del apartado. ",{b:1}))+run(b.trim()))));
    s.items.forEach(it=>{
      if(it.propia){it.texto.split(/\n{2,}/).forEach(b=>P.push(par("Normal",run(b.trim()))));return}   // 3.11: nota propia de un cuaderno
      let r=run("«"+it.texto+"»");
      if(it.etiqueta)r+=run("  "+it.etiqueta,{b:1,sz:18,color:"666666",caps:1});
      if(it.ubic)r+=run("  ("+it.ubic+")",{sz:20,color:"666666"});
      P.push(par("Cita",r));
      if(it.nota)P.push(par("Nota",run(it.notaEt||"Nota: ",{b:1})+run(it.nota)));
    });
  });
  if(M.glosario&&M.glosario.length){P.push(par("Heading1",run("Glosario")));M.glosario.forEach(g=>{P.push(par("Normal",run(g.t+". ",{b:1})+run(g.x.replace(/\n+/g," "))));P.push(par("Nota",run(g.u,{sz:18,color:"666666"})))})}
  const sect=`<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${P.join("")}${sect}</w:body></w:document>`;
}
const FUENTE="Times New Roman";
const estilo=(id,nombre,{base="Normal",next,ppr="",rpr="",q=1}={})=>`<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nombre}"/>${id!=="Normal"?`<w:basedOn w:val="${base}"/>`:""}${next?`<w:next w:val="${next}"/>`:""}${q?"<w:qFormat/>":""}<w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
const STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FUENTE}" w:hAnsi="${FUENTE}" w:cs="${FUENTE}" w:eastAsia="${FUENTE}"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="es-ES"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
${estilo("Normal","Normal",{ppr:'<w:jc w:val="both"/>'})}
${estilo("Title","Title",{next:"Normal",ppr:'<w:keepNext/><w:spacing w:before="0" w:after="60"/><w:jc w:val="left"/>',rpr:'<w:b/><w:bCs/><w:sz w:val="44"/><w:szCs w:val="44"/>'})}
${estilo("Subtitle","Subtitle",{next:"Normal",ppr:'<w:spacing w:after="60"/><w:jc w:val="left"/>',rpr:'<w:i/><w:iCs/><w:sz w:val="28"/><w:szCs w:val="28"/>'})}
${estilo("Fecha","Fecha",{ppr:'<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="6" w:color="999999"/></w:pBdr><w:spacing w:after="360"/><w:jc w:val="left"/>',rpr:'<w:color w:val="666666"/><w:sz w:val="20"/><w:szCs w:val="20"/>'})}
${estilo("Heading1","heading 1",{next:"Normal",ppr:'<w:keepNext/><w:keepLines/><w:spacing w:before="400" w:after="140"/><w:jc w:val="left"/><w:outlineLvl w:val="0"/>',rpr:'<w:b/><w:bCs/><w:sz w:val="32"/><w:szCs w:val="32"/>'})}
${estilo("Heading2","heading 2",{next:"Normal",ppr:'<w:keepNext/><w:keepLines/><w:spacing w:before="300" w:after="120"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/>',rpr:'<w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/>'})}
${estilo("Heading3","heading 3",{next:"Normal",ppr:'<w:keepNext/><w:keepLines/><w:spacing w:before="240" w:after="100"/><w:jc w:val="left"/><w:outlineLvl w:val="2"/>',rpr:'<w:b/><w:bCs/><w:i/><w:iCs/><w:sz w:val="26"/><w:szCs w:val="26"/>'})}
${estilo("Cita","Cita",{ppr:'<w:keepLines/><w:pBdr><w:left w:val="single" w:sz="18" w:space="10" w:color="B8B8B8"/></w:pBdr><w:spacing w:before="100" w:after="60"/><w:ind w:left="567" w:right="284"/>',rpr:'<w:i/><w:iCs/>'})}
${estilo("Nota","Nota",{ppr:'<w:spacing w:after="140"/><w:ind w:left="567" w:right="284"/><w:jc w:val="left"/>',rpr:'<w:sz w:val="22"/><w:szCs w:val="22"/><w:color w:val="333333"/>'})}
${estilo("ResCap","Resumen del apartado",{ppr:'<w:spacing w:before="60" w:after="160"/><w:pBdr><w:bottom w:val="dotted" w:sz="4" w:space="4" w:color="BBBBBB"/></w:pBdr>'})}
${estilo("Indice","Índice",{ppr:'<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs><w:spacing w:after="40"/><w:jc w:val="left"/>'})}
${estilo("Footer","footer",{q:0,ppr:'<w:jc w:val="center"/>',rpr:'<w:sz w:val="18"/><w:szCs w:val="18"/><w:color w:val="777777"/>'})}
</w:styles>`;
const PIE=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
async function aDocx(M){
  const z=new JSZip();
  z.file("[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
  z.file("_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  z.file("word/_rels/document.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`);
  z.file("word/document.xml",docxDocumento(M));
  z.file("word/styles.xml",STYLES);
  z.file("word/footer1.xml",PIE);
  z.file("docProps/core.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(M.titulo)}</dc:title><dc:creator>${xe(M.autor||"Biblioteca")}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:created></cp:coreProperties>`);
  return z.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",compression:"DEFLATE"});
}
const nombreArchivo=(t,ext,pre)=>{const n=String(t||"Resumen").replace(/[^\p{L}\p{N} ._-]/gu," ").replace(/\s+/g," ").trim().slice(0,70)||"Resumen";return (pre||"Resumen")+" - "+n+"."+ext};
return {modelo,aMd,aTexto,aHtml,aDocx,nombreArchivo,etiquetaDe};
})();
