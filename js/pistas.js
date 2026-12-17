/* Biblioteca · pistas de palabras (3.14), como Word Wise de Kindle. © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   En los libros en inglés (EPUB, TXT y Markdown), encima de las palabras poco corrientes sale en pequeño lo que significan:
   en español o en un inglés más sencillo (Aa › Pistas de palabras). Los datos (datos/pistas-en-1.json, unos 21.000 lemas,
   ver datos/LEEME.md) se bajan la primera vez que hacen falta y se guardan en la caché «biblioteca-datos».
   Las pistas van en una capa aparte (.capa-ww) dentro del bloque de columnas, como los subrayados: no tocan el texto del
   libro, así que las posiciones de los subrayados no cambian. Con pistas, el interlineado crece un 30 % (lector.js).
   Se carga después de app.js. */
"use strict";
const PISTAS={d:null,carga:null,error:false};
// nivel: 0 sin pistas; 1 pocas; 2 normal; 3 muchas. Frecuencia máxima (Zipf × 10) de las palabras con pista en cada nivel
const PISTAS_TOPE=[0,27,32,39];
const pistasIngles=()=>!!(typeof L!=="undefined"&&L&&L.tipo!=="pdf"&&/^en\b/i.test(String((typeof lector!=="undefined"&&lector&&lector.idioma)||L.idioma||"")));
function pistasNivel(){const n=+((PREF.lector||{}).pistas)||0;return n>0&&pistasIngles()?Math.min(3,n):0}
function pistasDatos(){
  if(PISTAS.d)return Promise.resolve(PISTAS.d);
  if(!PISTAS.carga)PISTAS.carga=fetch("datos/pistas-en-1.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})
    .then(j=>{PISTAS.d=j;PISTAS.error=false;return j}).catch(e=>{PISTAS.carga=null;PISTAS.error=true;throw e});
  return PISTAS.carga;
}
// formas de una palabra inglesa → posibles lemas, con el tipo de palabra que exige la terminación
// («morning» no es «morn» + -ing: -ing y -ed piden verbo; -er y -est, adjetivo; -s, sustantivo o verbo)
function pistasLemas(w){
  const c=[[w,""]],add=(x,p)=>{if(x&&x.length>=3&&!c.some(y=>y[0]===x))c.push([x,p])},dobl=x=>/([bcdfgklmnprstvz])\1$/.test(x)?x.slice(0,-1):null;
  if(/ies$/.test(w))add(w.slice(0,-3)+"y","nv");
  if(/(s|x|z|ch|sh)es$/.test(w))add(w.slice(0,-2),"nv");
  if(/s$/.test(w)&&!/ss$/.test(w))add(w.slice(0,-1),"nv");
  if(/ied$/.test(w))add(w.slice(0,-3)+"y","v");
  if(/ed$/.test(w)){const b=w.slice(0,-2);add(b,"v");add(b+"e","v");add(dobl(b),"v");add(w.slice(0,-1),"v")}
  if(/ing$/.test(w)){const b=w.slice(0,-3);add(b,"v");add(b+"e","v");add(dobl(b),"v")}
  if(/ier$/.test(w))add(w.slice(0,-3)+"y","a");
  if(/iest$/.test(w))add(w.slice(0,-4)+"y","a");
  if(/er$/.test(w)){const b=w.slice(0,-2);add(b,"a");add(b+"e","a");add(dobl(b),"a")}
  if(/est$/.test(w)){const b=w.slice(0,-3);add(b,"a");add(b+"e","a");add(dobl(b),"a")}
  return c;
}
const PISTAS_DET=/^(a|an|the|this|that|these|those|his|her|its|their|my|your|our|some|any|no|every|each|of|one)$/;
// la pista de una palabra (en minúsculas), con la anterior para adivinar si es verbo o sustantivo; null si no lleva
function pistaDe(w,prev,d,tope,enIngles){
  for(const [lema,exige] of pistasLemas(w)){
    const e=d[lema];if(!e)continue;
    const s=e[2];
    if(exige&&!Object.keys(s).some(p=>exige.includes(p)))continue;   // la terminación no encaja con ningún sentido
    if(e[0]>tope)return null;   // palabra corriente: sin pista
    let p=e[1];
    if(exige==="v"&&s.v)p="v";else if(exige==="a"&&s.a)p="a";
    else if(prev==="to"&&s.v)p="v";
    else if(PISTAS_DET.test(prev||"")&&s.n)p="n";
    else if(exige&&!exige.includes(p))p=Object.keys(s).find(x=>exige.includes(x));
    const g=s[p]||s[e[1]]||s[Object.keys(s)[0]];if(!g)return null;
    const es=g[0],en=g[1];
    if(enIngles)return en?{t:en,en:true}:es?{t:es}:null;
    return es?{t:es}:en?{t:en,en:true}:null;
  }
  return null;
}
// pinta las pistas del capítulo abierto (la llama Lector.maqueta)
let pistasTurno=0;
async function pintaPistas(lec){
  const turno=++pistasTurno,nivel=lec&&lec.pref?+lec.pref.pistas||0:0;
  const quita=()=>{const c=lec&&lec.cols&&lec.cols.querySelector(".capa-ww");if(c)c.remove()};
  if(!lec||!lec.T||!lec.tok||!nivel){quita();return}
  let d;try{d=await pistasDatos()}catch(e){quita();return}
  await new Promise(r=>requestAnimationFrame(()=>r()));
  if(turno!==pistasTurno||!lec.T||!lec.tok)return;
  const t=lec.texto(),tk=lec.tok,tope=PISTAS_TOPE[nivel]||32,enIngles=!!PREF.lector.pistasEn;
  const b=lec.cols.getBoundingClientRect(),fs=parseFloat(getComputedStyle(lec.cols).fontSize)||20;
  let capa=lec.cols.querySelector(".capa-ww");
  if(!capa){capa=document.createElement("div");capa.className="capa-ww";capa.setAttribute("aria-hidden","true");lec.cols.appendChild(capa)}
  const out=[];let prev="";
  for(let i=0;i<tk.len;i++){
    const s=tk.s[i],e=tk.e[i],w=t.slice(s,e);
    const m=/^[^A-Za-z]*([A-Za-z]+(?:['’][a-z]+)?)/.exec(w);
    if(!m||/\d/.test(w)){prev="";continue}
    const pal=m[1],ini=s+m.index+(m[0].length-pal.length),lw=pal.toLowerCase();
    // nombres propios fuera (una mayúscula que no va al principio de una frase)
    const antes=t.slice(Math.max(0,s-4),s).replace(/\s+$/,""),inicio=i===0||!antes||/[.!?…:"“”«»—]$/.test(antes);
    const may=/^[A-Z]/.test(pal);
    if(pal.length<4||(may&&!inicio)||/^[A-Z]{2,}$/.test(pal)||/['’]/.test(pal)){prev=lw;continue}
    const p=pistaDe(lw,prev,d,tope,enIngles);prev=lw;
    if(!p)continue;
    let r;try{r=[...lec.rangoOff(ini,ini+pal.length).getClientRects()].find(q=>q.width>=1)}catch(_){r=null}
    if(!r)continue;
    const x=r.left-b.left+r.width/2,y=r.top-b.top,ancho=Math.max(r.width*1.9,fs*3.2);
    out.push(`<i class="${p.en?"en":""}" style="transform:translate(${(x-ancho/2).toFixed(1)}px,${(y-fs*.52).toFixed(1)}px);width:${ancho.toFixed(1)}px">${esc(p.t)}</i>`);
  }
  capa.innerHTML=out.join("");
}
