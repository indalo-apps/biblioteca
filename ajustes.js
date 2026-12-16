/* Biblioteca · Ajustes en apartados plegables (2.27). © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* Recibe el cuerpo de Ajustes (una serie de «<h3>título</h3> contenido») y lo devuelve en apartados que se abren y se cierran,
   cada uno con su estado en una línea. Acerca de, Fuentes, Aviso y Versión van juntos en uno. */
function ajustesEstados(){
  const tema={auto:"Automático",claro:"Claro",oscuro:"Oscuro"}[PREF.tema]||"Automático",fs={m:"letra normal",g:"letra grande",xg:"letra muy grande"}[PREF.fsApp]||"letra normal";
  const u=Math.max(store.get("bib.ultima-copia",0)||0,store.get("bib.copia-carp",0)||0);
  const carp=typeof CARP!=="undefined"&&CARP.h?(CARP.permiso==="granted"?"Conectada":"Conectada, falta el permiso"):"Sin conectar";
  return {
    "Apariencia":`${tema} · ${fs}`,
    "Al abrir la app":PREF.alAbrir==="libro"?"Ir al último libro":"Ver la biblioteca",
    "Al copiar una cita":(CITA_FORMAS.find(x=>x[0]===citaForma())||[])[2]||"",
    "Instalar en el móvil":isStandalone()?"Ya instalada":"Cómo instalarla",
    "Sincronizar entre dispositivos":nubeConectada()?((typeof nubeResumen==="function"&&nubeResumen())||{t:"Conectado"}).t:"Sin conectar",
    "Carpeta de tus libros":carp,
    "Importar de Libros de Apple":(()=>{const n=Object.keys(store.get("bib.apple-hecho",{})).length;return n?n+" importado"+(n===1?"":"s"):""})(),
    "Limpiar la biblioteca":typeof limpEstado==="function"?limpEstado():"",
    "Copia de seguridad":u?"Última: "+new Date(u).toLocaleDateString("es-ES",{day:"numeric",month:"short"}):"Aún sin copia",
    "Acerca de y versión":"Versión "+VERSION
  };
}
function ajustesPlegados(html){
  const est=ajustesEstados(),trozos=html.split(/(?=<h3>)/),grupos=[];
  const fin=["Acerca de","Fuentes","Aviso","Versión","Registro de parones"];
  for(const t of trozos){
    const m=t.match(/^<h3>(.*?)<\/h3>/);
    if(!m){if(grupos.length)grupos[grupos.length-1].c+=t;else grupos.push({t:"",c:t,raw:true});continue}
    const nom=m[1];
    if(fin.includes(nom)&&grupos.length&&grupos[grupos.length-1].t==="Acerca de y versión"){grupos[grupos.length-1].c+=t;continue}
    grupos.push({t:fin.includes(nom)?"Acerca de y versión":nom,c:fin.includes(nom)?t:t.slice(m[0].length)});
  }
  return grupos.map((g,i)=>g.raw?g.c:`<details class="aj-d"><summary><span class="aj-t">${g.t}</span><span class="aj-e">${esc(est[g.t]||"")}</span></summary><div class="aj-c">${g.c}</div></details>`).join("");
}
