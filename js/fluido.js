/* Biblioteca · subrayar más fluido (3.7). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Piezas que usan el lector de EPUB (lector.js) y el de PDF (visorpdf.js, pdfmas.js) mientras se subraya con el dedo:
   · DEDO_Y: con el dedo, la palabra se coge un poco por encima del punto de contacto (la que se ve, no la que tapa la yema).
   · vibra(): un toque de vibración. En Android, navigator.vibrate; en el iPhone (Safari no lo tiene), el truco del interruptor
     de iOS 18: pulsar por código la etiqueta de un <input type="checkbox" switch> oculto da el toque del sistema.
   · ESPERA: mientras se mantiene el dedo antes de empezar a subrayar, la palabra se va coloreando (si el toque es corto, no se ve).
   · BORDE: al arrastrar hasta el borde, una barra se llena en ese lado mientras falta para pasar de página.
   Se carga después de lector.js; no hace nada hasta que se le llama. */
"use strict";
const DEDO_Y=9;
// las piezas van dentro del lector que está abierto, para que tengan sus colores (claro, oscuro, sepia…)
const capaFija=()=>document.querySelector("#lector:not([hidden])")||document.querySelector("#visor-pdf:not([hidden])")||document.body;
const enCapa=el=>{const c=capaFija();if(el.parentNode!==c)c.appendChild(el);return el};
/* 3.23.2: al arrastrar, el blanco que queda a la derecha del final de un renglón es de ese renglón. Antes ganaba la palabra más
   cercana: en el último renglón (corto) de un párrafo, con el dedo a la derecha del final, era una del párrafo siguiente.
   rs: cajas [{r,…}] en el orden del texto; der(r): hasta dónde llega el renglón de esa caja. Pone en cada una x1, su borde derecho. */
function finRenglon(rs,der){
  rs.forEach((c,k)=>{const r=c.r,s=rs[k+1]&&rs[k+1].r,sigue=s&&s.left>=r.left&&Math.abs((s.top+s.bottom)-(r.top+r.bottom))<(r.bottom-r.top);
    c.x1=sigue?r.right:Math.max(r.right,der(r))});
  return rs;
}
// la caja que corresponde a un punto: primero el renglón (con su blanco) y, a igualdad, la palabra más cercana
function cajaDe(rs,x,y){
  let mejor=null,md=1e12;
  for(const c of rs){const r=c.r,dy=Math.max(r.top-y,0,y-r.bottom),dx=Math.max(r.left-x,0,x-c.x1),real=Math.max(r.left-x,0,x-r.right),d=dx*dx+4*dy*dy+real*1e-3;
    if(d<md){md=d;mejor=c}}
  return mejor;
}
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
