/* Biblioteca · saltar de capítulo con las flechas de abajo (2.29). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   A los lados del número de página, siempre a la vista mientras se lee (las barras escondidas):
     «  capítulo anterior: si no estás al principio del capítulo en el que estás, va a su principio; si ya estás, al anterior
     »  capítulo siguiente
   Los capítulos salen del índice del libro: las entradas del nivel de arriba y las que empiezan un archivo del libro.
   Sin índice, los archivos del libro. Cada salto deja «Volver a donde estaba». Se quitan en Aa › Pantalla.
   Se carga antes de app.js: aquí solo hay definiciones; lo que usa de app.js se pide al llamar. */
"use strict";
const CAPS_CACHE=new WeakMap();
// lista ordenada de {cap, off, label} con los capítulos del libro abierto
function capitulosNav(){
  if(!L)return [];
  const ya=CAPS_CACHE.get(L);if(ya&&ya.toc===L.toc&&ya.n===L.nCap)return ya.l;
  const toc=(L.toc||[]).filter(t=>t&&+t.cap>=0&&+t.cap<(L.nCap||0));
  let l=[];
  if(toc.length>=2){
    // un capítulo es una entrada del nivel de arriba o la primera entrada de un archivo del libro (los capítulos suelen
    // empezar archivo; las secciones van dentro del de su capítulo). Así sirve con «Parte I › Capítulo 1» y con capítulos sueltos
    const n0=Math.min(...toc.map(t=>+t.nivel||0)),vistos=new Set(),caps=new Set();
    l=toc.map((t,k)=>({cap:+t.cap,off:+t.off||0,label:String(t.label||"").trim(),nivel:+t.nivel||0,k}))
      .sort((a,b)=>a.cap-b.cap||a.off-b.off||a.k-b.k)
      .filter(t=>{const nuevoArch=!caps.has(t.cap);caps.add(t.cap);if(t.nivel!==n0&&!nuevoArch)return false;
        const c=t.cap+":"+t.off;if(vistos.has(c))return false;vistos.add(c);return true});
  }
  if(l.length<2){   // sin índice útil: cada archivo con texto es un capítulo
    l=[];for(let i=0;i<(L.nCap||0);i++)if((L.longs||[])[i]>0||i===0)l.push({cap:i,off:0,label:""});
  }
  CAPS_CACHE.set(L,{toc:L.toc,n:L.nCap,l});
  return l;
}
const antesDe=(a,cap,off)=>a.cap<cap||(a.cap===cap&&a.off<=off);
// dónde llevan las dos flechas desde la página de ahora
function destinosCap(){
  if(!L||!lector||lector.cap<0||!lector.tok)return {ant:null,sig:null};
  const l=capitulosNav(),cap=lector.cap,off=lector.offActual();
  let i=-1;for(let k=0;k<l.length;k++){if(antesDe(l[k],cap,off))i=k;else break}
  const cur=i>=0?l[i]:null;
  // «al principio»: la página que se ve es la del principio del capítulo
  const alPrincipio=!cur||(cur.cap===cap&&lector.paginaDe(cur.off)===lector.pag);
  let ant=null;
  if(cur&&!alPrincipio)ant={...cur,mismo:true};
  else if(i>0)ant=l[i-1];
  const sig=i+1<l.length?l[i+1]:null;
  return {ant,sig};
}
const nomCap=c=>c&&c.label?`«${c.label}»`:"";
function pintaCapNav(){
  const a=$("#lt-capant"),s=$("#lt-capsig");if(!a||!s)return;
  const on=PREF.lector.flechasCap!==false&&!!L;
  const d=on?destinosCap():{ant:null,sig:null};
  CAPNAV.d=d;
  a.hidden=!d.ant;s.hidden=!d.sig;
  $("#lector").classList.toggle("con-capnav",on);
  if(d.ant)a.setAttribute("aria-label",d.ant.mismo?`Al principio de este capítulo${d.ant.label?": "+nomCap(d.ant):""}`:`Capítulo anterior${d.ant.label?": "+nomCap(d.ant):""}`);
  if(d.sig)s.setAttribute("aria-label",`Capítulo siguiente${d.sig.label?": "+nomCap(d.sig):""}`);
  a.title=a.getAttribute("aria-label")||"";s.title=s.getAttribute("aria-label")||"";
}
const CAPNAV={d:{ant:null,sig:null},ocupado:false};
async function saltaCap(cual){
  if(CAPNAV.ocupado||!L||!lector)return;
  const d=destinosCap(),t=d[cual];if(!t)return;
  CAPNAV.ocupado=true;
  // con varios saltos seguidos, «Volver» lleva a donde estabas antes del primero
  try{await irA(t.cap,t.off,!!VOLVER)}finally{CAPNAV.ocupado=false}
  if(typeof anuncia==="function")anuncia(cual==="sig"?`Capítulo siguiente${t.label?": "+t.label:""}`:t.mismo?`Principio del capítulo${t.label?": "+t.label:""}`:`Capítulo anterior${t.label?": "+t.label:""}`);
}
// los botones van fuera de la página: un toque en ellos no pasa página ni abre las barras
(()=>{
  const a=document.getElementById("lt-capant"),s=document.getElementById("lt-capsig");if(!a||!s)return;
  for(const b of [a,s]){
    b.addEventListener("pointerdown",e=>e.stopPropagation());
    b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();saltaCap(b===a?"ant":"sig")});
  }
})();
