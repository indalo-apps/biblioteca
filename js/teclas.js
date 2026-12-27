/* Biblioteca · atajos de teclado al leer (3.27). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Los mismos en los EPUB y en los PDF. Las flechas, el espacio, Inicio, Fin y Escape siguen en leer.js y visorpdf.js.
   No hacen nada con una hoja abierta ni escribiendo, y dejan pasar cualquier combinación con Cmd, Ctrl o Alt salvo Cmd/Ctrl+F. */
"use strict";
const TECLAS=[["→ ← · espacio","Pasar de página"],["F · / · ⌘F · Ctrl+F","Buscar en el libro"],["M","Poner o quitar el marcador"],["C","Contenido (índice)"],["N","Subrayados y notas"],["A","Aa: letra, tema y vista"],
  ["S","Entrar en Subrayar y salir"],["1 a 5","Color del subrayado: 1 Importante, 2 Idea, 3 Duda, 4 Dato, 5 Línea. Si acabas de subrayar, cambia ese; si no, entra en Subrayar con ese color"],["?","Ver estos atajos"],["Esc","Salir de Subrayar o del libro"]];
const enEPUB=()=>!$("#lector").hidden&&!!L&&!!lector,enPDF=()=>{const s=document.getElementById("visor-pdf");return !!s&&!s.hidden&&!!VP.doc};
function abrirTeclas(){abrirHoja("Atajos de teclado",`<dl class="teclas">${TECLAS.map(([k,t])=>`<div><dt>${k.split(" · ").map(x=>`<kbd>${esc(x)}</kbd>`).join(" ")}</dt><dd>${esc(t)}</dd></div>`).join("")}</dl>`,null)}
// solo donde puede haber teclado y ratón
const hayTeclado=()=>matchMedia("(hover:hover) and (pointer:fine)").matches;
const teclasAaHTML=()=>hayTeclado()?`<button class="btn block aa-tec" data-tec="1" type="button">Atajos de teclado</button>`:"";
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("[data-tec]"))abrirTeclas()});
function teclaColor(i){
  const c=COLORES[i];if(!c)return;const av=$("#toast.on.sub-av [data-tc=\""+c.id+"\"]");
  if(av){av.click();return}
  if(enPDF()){if(VP.asas&&VP.asas._id){vpColorDe(VP.asas._id,c.id);return}VP.color=c.id;PREF.lector.color=c.id;guardaPref();vpModo("sub");return}
  lector.color=c.id;PREF.lector.color=c.id;guardaPref();if(!$("#lector").classList.contains("marcando"))modoSubrayar(true);lector.modo="sub";refrescaColores();
}
addEventListener("keydown",e=>{
  const ep=enEPUB(),pd=!ep&&enPDF();if(!ep&&!pd)return;
  const k=e.key.toLowerCase(),pdf=v=>{const b=$(`#visor-pdf [data-v=${v}]`);if(b)b.click()};
  if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&k==="f"){e.preventDefault();e.stopPropagation();
    const q=$("#sheet #bq, #sheet #vp-q");if(q){q.focus();q.select();return}if(!$("#sheet").hidden)cerrarHoja(true);ep?abrirBuscar():pdf("buscar");return}
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!$("#sheet").hidden)return;
  const t=e.target;if(t&&t.closest&&t.closest("textarea,select,input:not([type=range]),[contenteditable=true]"))return;
  const zoom=$("#zoom");if(zoom&&!zoom.hidden)return;
  if(ep&&k==="escape"&&$("#lector").classList.contains("marcando")){e.preventDefault();e.stopPropagation();modoSubrayar(false);return}   // como en los PDF
  const f={f:()=>ep?abrirBuscar():pdf("buscar"),"/":()=>ep?abrirBuscar():pdf("buscar"),m:()=>ep?alternarMarcador():pdf("marcador"),c:()=>ep?abrirPanel("indice"):pdf("indice"),n:()=>ep?abrirPanel("marcas"):pdf("marcadores"),
    a:()=>ep?abrirTexto():pdf("ver"),s:()=>ep?modoSubrayar(!$("#lector").classList.contains("marcando")):pdf("subrayar"),"?":abrirTeclas,
    1:()=>teclaColor(0),2:()=>teclaColor(1),3:()=>teclaColor(2),4:()=>teclaColor(3),5:()=>teclaColor(4)}[k];
  if(f){e.preventDefault();e.stopPropagation();f()}
},true);
