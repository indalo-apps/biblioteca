/* Biblioteca · subrayar más fluido (3.7). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Piezas que usan el lector de EPUB (lector.js) y el de PDF (visorpdf.js, pdfmas.js) mientras se subraya con el dedo:
   · DEDO_Y: con el dedo, la palabra se coge un poco por encima del punto de contacto (la que se ve, no la que tapa la yema).
   · vibra(): un toque de vibración. En Android, navigator.vibrate; en el iPhone (Safari no lo tiene), el truco del interruptor
     de iOS 18: pulsar por código la etiqueta de un <input type="checkbox" switch> oculto da el toque del sistema.
   · ESPERA: mientras se mantiene el dedo antes de empezar a subrayar, la palabra se va coloreando (si el toque es corto, no se ve).
   · LUPA: encima del dedo, la palabra y las de alrededor en grande, con lo subrayado en su color.
   · BORDE: al arrastrar hasta el borde, una barra se llena en ese lado mientras falta para pasar de página.
   Se carga después de lector.js; no hace nada hasta que se le llama. */
"use strict";
const DEDO_Y=9;
// las piezas van dentro del lector que está abierto, para que tengan sus colores (claro, oscuro, sepia…)
const capaFija=()=>document.querySelector("#lector:not([hidden])")||document.querySelector("#visor-pdf:not([hidden])")||document.body;
const enCapa=el=>{const c=capaFija();if(el.parentNode!==c)c.appendChild(el);return el};
const dedoY=e=>e.clientY-(e.pointerType==="touch"?DEDO_Y:0);
function vibra(){
  try{if(navigator.vibrate&&navigator.vibrate(8))return}catch(_){}
  if(!/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent||"")||!("ontouchend" in document))return;
  try{
    let l=vibra.l;
    if(!l){l=document.createElement("label");l.setAttribute("aria-hidden","true");l.className="vibra";
      const i=document.createElement("input");i.type="checkbox";i.setAttribute("switch","");i.tabIndex=-1;l.appendChild(i);document.body.appendChild(l);vibra.l=l}
    l.click();
  }catch(_){}
}
/* aviso al mantener el dedo: cajas (en coordenadas de la pantalla) que se colorean en «ms» milisegundos */
const ESPERA={
  el:null,
  muestra(rects,color,ms){
    this.quita();if(!rects||!rects.length)return;
    const c=document.createElement("div");c.className="espera-sub";c.setAttribute("aria-hidden","true");
    let fondo="rgba(255,213,74,.6)";try{const k=colorInfo(color);fondo=k.css||fondo}catch(_){}
    c.style.setProperty("--d",Math.max(120,ms-120)+"ms");c.style.setProperty("--c",fondo);
    for(const r of rects){if(r.width<1||r.height<1)continue;const i=document.createElement("i");
      i.style.cssText=`left:${(r.left-3).toFixed(1)}px;top:${(r.top-2).toFixed(1)}px;width:${(r.width+6).toFixed(1)}px;height:${(r.height+4).toFixed(1)}px`;c.appendChild(i)}
    enCapa(c);this.el=c;
  },
  quita(){if(this.el){this.el.remove();this.el=null}}
};
/* lupa: texto alrededor del dedo; sel = [ini, fin] dentro de «texto» */
const LUPA={
  el:null,
  muestra(x,y,texto,sel,o={}){
    let el=this.el;
    if(!el){el=document.createElement("div");el.className="lupa-sub";el.setAttribute("aria-hidden","true");this.el=el}
    enCapa(el);
    const [a,b]=sel||[0,0],t=String(texto||"");
    let fondo="";try{const k=colorInfo(o.color);fondo=o.borrar?"rgba(220,60,60,.35)":o.color==="linea"?"":k.css}catch(_){}
    const marca=o.color==="linea"&&!o.borrar?`text-decoration:underline;text-decoration-thickness:3px;text-decoration-color:${colorInfo("linea").css}`:`background:${fondo}`;
    el.innerHTML=`…${esc(t.slice(0,a))}<b style="${marca}${o.borrar?";text-decoration:line-through":""}">${esc(t.slice(a,b))}</b>${esc(t.slice(b))}…`;
    if(o.fuente)el.style.fontFamily=o.fuente;
    el.hidden=false;
    const w=el.offsetWidth,h=el.offsetHeight,m=8;
    let L=x-w/2;L=Math.max(m,Math.min(innerWidth-w-m,L));
    let T=y-h-58;if(T<m)T=y+52;   // arriba del dedo; si no cabe, debajo
    el.style.transform=`translate(${L.toFixed(0)}px,${T.toFixed(0)}px)`;
  },
  quita(){if(this.el)this.el.hidden=true}
};
/* aviso de borde: lado = 1 (derecha) o -1 (izquierda) del rectángulo «r»; ms = lo que falta para pasar */
const BORDE={
  el:null,
  muestra(lado,r,ms){
    let el=this.el;
    if(!el){el=document.createElement("div");el.className="borde-sub";el.setAttribute("aria-hidden","true");el.innerHTML="<i></i><b>›</b>";this.el=el}
    enCapa(el);
    el.classList.toggle("izq",lado<0);el.style.left=(lado>0?r.right-14:r.left)+"px";el.style.top=(r.top+r.height*.2)+"px";el.style.height=(r.height*.6)+"px";
    el.style.setProperty("--d",ms+"ms");el.hidden=false;el.classList.remove("va");void el.offsetWidth;el.classList.add("va");
  },
  quita(){if(this.el){this.el.hidden=true;this.el.classList.remove("va")}}
};
// trozo de texto alrededor de la palabra del dedo («cur») para la lupa: unas 22 letras a cada lado, cortado en palabras enteras;
// sel = lo subrayado [ini, fin) dentro de ese trozo
function trozoLupa(t,ini,fin,cur){
  const N=18;let a=Math.max(0,cur-N),b=Math.min(t.length,cur+N);
  while(a>0&&a<cur&&!/\s/.test(t[a-1]))a++;
  while(b<t.length&&b>cur+1&&!/\s/.test(t[b]))b--;
  const s=t.slice(a,b).replace(/\s/g," ");
  return {texto:s,sel:[Math.max(0,Math.min(s.length,ini-a)),Math.max(0,Math.min(s.length,fin-a))]};
}
