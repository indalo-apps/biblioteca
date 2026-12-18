/* Biblioteca · Ajustes en apartados plegables (2.27). © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* Recibe el cuerpo de Ajustes (una serie de «<h3>título</h3> contenido») y lo devuelve en apartados que se abren y se cierran,
   cada uno con su estado en una línea. Acerca de, Fuentes, Aviso y Versión van juntos en uno.
   3.12: el Registro de parones va aparte, en Mantenimiento. */
function ajustesEstados(){
  const tema={auto:"Automática",claro:"Clara",oscuro:"Oscura"}[PREF.tema]||"Automática",fs={m:"letra normal",g:"letra grande",xg:"letra muy grande"}[PREF.fsApp]||"letra normal";
  const u=Math.max(store.get("bib.ultima-copia",0)||0,store.get("bib.copia-carp",0)||0);
  const carp=typeof CARP!=="undefined"&&CARP.h?(CARP.permiso==="granted"?"Conectada":"Conectada, falta el permiso"):"Sin conectar";
  return {
    "Apariencia":`${tema} · ${fs}`,
    "Al abrir la app":PREF.alAbrir==="libro"?"Ir al último libro":"Ver la biblioteca",
    "Al copiar una cita":(CITA_FORMAS.find(x=>x[0]===citaForma())||[])[2]||"",
    "Instalar la app":isStandalone()?"Ya instalada":"Cómo instalarla",
    "Sincronizar entre dispositivos":nubeConectada()?((typeof nubeResumen==="function"&&nubeResumen())||{t:"Conectado"}).t:"Sin conectar",
    "Carpeta de tus libros":carp,
    "Libros en tu nube":typeof lnEstadoCorto==="function"?lnEstadoCorto():"",
    "Importar de Libros de Apple":(()=>{const n=Object.keys(store.get("bib.apple-hecho",{})).length;return n?n+" importado"+(n===1?"":"s"):""})(),
    "Limpiar la biblioteca":typeof limpEstado==="function"?limpEstado():"",
    "Copia de seguridad":u?"Última: "+new Date(u).toLocaleDateString("es-ES",{day:"numeric",month:"short"}):"Aún sin copia",
    "Registro de parones":(()=>{const n=(store.get("bib.diag",[])||[]).length;return n?n+" apuntado"+(n===1?"":"s"):"Vacío"})(),
    "Acerca de y versión":"Versión "+VERSION
  };
}
/* 3.12: los apartados van en cuatro bloques con título, en este orden (lo que no esté aquí va al final de Mantenimiento).
   «Importar de Libros de Apple», ya hecha la importación, pasa a Mantenimiento; antes, va con Tus libros. */
const AJ_BLOQUES=[
  ["Lectura y aspecto",["Apariencia","Al abrir la app","Al copiar una cita"]],
  ["Tus libros y tus dispositivos",["Carpeta de tus libros","Sincronizar entre dispositivos","Libros en tu nube","Copia de seguridad","Importar de Libros de Apple"]],
  ["Mantenimiento",["Limpiar la biblioteca","Papelera","Importar de Libros de Apple","Registro de parones"]],
  ["Acerca de",["Instalar la app","Acerca de y versión"]]
];
function ajustesPlegados(html){
  const est=ajustesEstados(),trozos=html.split(/(?=<h3>)/),grupos=[];
  const fin=["Acerca de","Fuentes","Aviso","Versión"];
  for(const t of trozos){
    const m=t.match(/^<h3>(.*?)<\/h3>/);
    if(!m){if(grupos.length)grupos[grupos.length-1].c+=t;else grupos.push({t:"",c:t,raw:true});continue}
    const nom=m[1];
    if(fin.includes(nom)&&grupos.length&&grupos[grupos.length-1].t==="Acerca de y versión"){grupos[grupos.length-1].c+=t;continue}
    grupos.push({t:fin.includes(nom)?"Acerca de y versión":nom,c:fin.includes(nom)?t:t.slice(m[0].length)});
  }
  // dentro de un apartado, los títulos bajan un nivel (el bloque es el h3)
  grupos.forEach(g=>{if(!g.raw)g.c=g.c.replace(/<(\/?)h3([ >])/g,"<$1h4$2")});
  const importado=Object.keys(store.get("bib.apple-hecho",{})).length>0;
  const sitio=t=>{
    if(t==="Importar de Libros de Apple")return importado?[2,2]:[1,3];
    for(let b=0;b<AJ_BLOQUES.length;b++){const i=AJ_BLOQUES[b][1].indexOf(t);if(i>=0)return [b,i]}
    return [2,99];
  };
  const crudos=grupos.filter(g=>g.raw).map(g=>g.c).join("");
  const orden=grupos.filter(g=>!g.raw).map((g,n)=>({g,s:sitio(g.t),n})).sort((a,b)=>a.s[0]-b.s[0]||a.s[1]-b.s[1]||a.n-b.n);
  let out=crudos,bloque=-1;
  for(const {g,s} of orden){
    if(s[0]!==bloque){bloque=s[0];out+=`<h3 class="aj-bloque">${AJ_BLOQUES[bloque][0]}</h3>`}
    out+=`<details class="aj-d"><summary><span class="aj-t">${g.t}</span><span class="aj-e">${esc(est[g.t]||"")}</span></summary><div class="aj-c">${g.c}</div></details>`;
  }
  return out;
}
