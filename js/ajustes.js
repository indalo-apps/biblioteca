/* Biblioteca · Ajustes en apartados plegables (2.27). © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* Recibe el cuerpo de Ajustes (una serie de «<h3>título</h3> contenido») y lo devuelve en apartados que se abren y se cierran,
   cada uno con su estado en una línea. Acerca de, Fuentes, Aviso y Versión van juntos en uno.
   3.12: el Registro de parones va aparte, en Mantenimiento. */
/* 3.28: el estado de cada apartado, uno a uno: [texto, ¿pendiente?]. Lo pendiente lleva un punto y letra más gruesa (no solo color) */
const AJ_ESTADOS={
  "Apariencia":()=>[({auto:"Automática",claro:"Clara",oscuro:"Oscura"}[PREF.tema]||"Automática")+({g:" · letra grande",xg:" · letra muy grande"}[PREF.fsApp]||"")],
  "Al abrir la app":()=>[PREF.alAbrir==="libro"?"Ir al último libro":"Ver la biblioteca"],
  "Al copiar una cita":()=>[(CITA_FORMAS.find(x=>x[0]===citaForma())||[])[2]||""],
  "Instalar la app":()=>[isStandalone()?"Ya instalada":"Cómo instalarla"],
  "Sincronizar":()=>{
    if(!nubeConectada())return ["Sin conectar"];
    const r=typeof nubeResumen==="function"&&nubeResumen();if(!r)return ["Conectado"];
    // en corto: el detalle está dentro del apartado
    if(r.k==="fallo")return ["Sin sincronizar",true];
    if(r.k==="pend")return [store.get("bib.nube-ultima",0)?(navigator.onLine?"Cambios por subir":"Sin conexión"):"Aún sin sincronizar",true];
    return [r.k==="al-dia"?"Al día":r.t];
  },
  "Carpeta de tus libros":()=>typeof CARP!=="undefined"&&CARP.h?(CARP.permiso==="granted"?["Conectada"]:["Falta el permiso",true]):["Sin conectar"],
  "Libros en tu nube":()=>{const t=typeof lnEstadoCorto==="function"?lnEstadoCorto():"";return [t,/^Falta/.test(t)]},
  "Importar de Libros de Apple":()=>{const n=Object.keys(store.get("bib.apple-hecho",{})).length;return [n?n+" importado"+(n===1?"":"s"):""]},
  "Limpiar la biblioteca":()=>{const t=typeof limpEstado==="function"?limpEstado():"";return [t,/por revisar/.test(t)]},
  "Papelera":()=>typeof PAPEL==="undefined"||PAPEL.n==null?[""]:[PAPEL.n?PAPEL.n.toLocaleString("es-ES")+(PAPEL.n===1?" borrado":" borrados"):"Vacía"],
  "Copia de seguridad":()=>{const u=Math.max(store.get("bib.ultima-copia",0)||0,store.get("bib.copia-carp",0)||0);
    return u?["Última: "+new Date(u).toLocaleDateString("es-ES",{day:"numeric",month:"short"})]:["Aún sin copia",true]},
  "Registro de parones":()=>{const n=(store.get("bib.diag",[])||[]).length;return [n?n+" apuntado"+(n===1?"":"s"):"Vacío"]},
  "Acerca de y versión":()=>["Versión "+VERSION]
};
const ajEstado=t=>{const f=AJ_ESTADOS[t];return f?f():[""]};
// pone al día, con Ajustes abierto, el estado de un apartado
function ajRefresca(t){
  for(const d of document.querySelectorAll("#sheet .aj-lista>.aj-d")){
    if(d.querySelector(".aj-t").textContent!==t)continue;
    const e=d.querySelector(".aj-e"),[x,p]=ajEstado(t);if(e.textContent!==x)e.textContent=x;e.classList.toggle("aj-pend",!!p);
  }
}
/* 3.12: los apartados van en cuatro bloques con título, en este orden (lo que no esté aquí va al final de Mantenimiento).
   «Importar de Libros de Apple», ya hecha la importación, pasa a Mantenimiento; antes, va con Tus libros.
   3.28: cada bloque es una tarjeta (.aj-lista) y cada apartado lleva su icono. */
const AJ_BLOQUES=[
  ["Lectura y aspecto",["Apariencia","Al abrir la app","Al copiar una cita"]],
  ["Tus libros y tus dispositivos",["Sincronizar","Libros en tu nube","Carpeta de tus libros","Copia de seguridad","Importar de Libros de Apple"]],
  ["Mantenimiento",["Limpiar la biblioteca","Papelera","Importar de Libros de Apple","Registro de parones"]],
  ["Acerca de",["Instalar la app","Acerca de y versión"]]
];
const AJ_ICONOS={"Apariencia":"aa","Al abrir la app":"inicio","Al copiar una cita":"comillas","Sincronizar":"sincro","Libros en tu nube":"nube","Carpeta de tus libros":"carpeta","Copia de seguridad":"escudo",
  "Importar de Libros de Apple":"importar","Limpiar la biblioteca":"escoba","Papelera":"papelera","Registro de parones":"pulso","Instalar la app":"movil","Acerca de y versión":"info"};
function ajustesPlegados(html){
  const trozos=html.split(/(?=<h3>)/),grupos=[];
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
    if(t==="Importar de Libros de Apple")return importado?[2,2]:[1,4];
    for(let b=0;b<AJ_BLOQUES.length;b++){const i=AJ_BLOQUES[b][1].indexOf(t);if(i>=0)return [b,i]}
    return [2,99];
  };
  const crudos=grupos.filter(g=>g.raw).map(g=>g.c).join("");
  const orden=grupos.filter(g=>!g.raw).map((g,n)=>({g,s:sitio(g.t),n})).sort((a,b)=>a.s[0]-b.s[0]||a.s[1]-b.s[1]||a.n-b.n);
  let out=crudos,bloque=-1;
  for(const {g,s} of orden){
    if(s[0]!==bloque){if(bloque>=0)out+="</div>";bloque=s[0];out+=`<h3 class="aj-bloque">${AJ_BLOQUES[bloque][0]}</h3><div class="aj-lista">`}
    const [t,p]=ajEstado(g.t);
    out+=`<details class="aj-d"><summary><span class="aj-i" data-i="${AJ_ICONOS[g.t]||"ajustes"}"></span><span class="aj-f"><span class="aj-t">${g.t}</span><span class="aj-e${p?" aj-pend":""}">${esc(t||"")}</span></span></summary><div class="aj-c">${g.c}</div></details>`;
  }
  if(bloque>=0)out+="</div>";
  return out;
}
