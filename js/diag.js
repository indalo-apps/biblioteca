/* Biblioteca · registro de parones (2.30.1). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Para saber por qué la app se queda parada unos segundos en un dispositivo (Safari del iPad no da herramientas para verlo).
   · Cada 200 ms mira si el reloj ha avanzado lo que debía: si se ha retrasado más de medio segundo con la app a la vista,
     es que la pantalla estaba parada, y se apunta cuánto y qué estaba haciendo la app en ese rato.
   · Apunta también lo que tarda más de 0,8 s en terminar sin parar la pantalla (por ejemplo, guardar en la base de datos).
   · Solo en este dispositivo (localStorage «bib.diag», los 40 últimos). No se sincroniza ni sale de aquí salvo que se copie.
   Ajustes › Mantenimiento › «Registro de fallos» (3.32; antes, «Registro de parones»): copiar y borrar.
   Se carga el último: envuelve funciones de los demás archivos para saber cuál estaba en marcha. */
"use strict";
const DIAG={act:new Map(),rec:[],k:0};
// lo que no debería tardar casi nada (la red de la sincronización sí puede tardar: eso no se apunta como lento)
const DIAG_LENTOS=new Set(["aplicarMarca","fijarMarcas","DB.cambiarMarcas","DB.put","DB.get","DB.todos","DB.marcasDe","lector.irACap"]);
function diagMarca(n,s,d){DIAG.rec.push({n,s,d});if(DIAG.rec.length>80)DIAG.rec.splice(0,DIAG.rec.length-80)}
function diagGuarda(x){
  try{const l=store.get("bib.diag",[]);l.push(x);store.set("bib.diag",l.slice(-40))}catch(_){}
}
const diagPantalla=()=>{const v=id=>{const e=document.getElementById(id);return e&&!e.hidden};return v("lector")?"lector":v("resumen")?"resumen":"biblioteca"};
// envuelve una función: se sabe cuándo empieza y cuándo acaba (también si devuelve una promesa)
function diagEnvuelve(dueño,nombre,etq){
  const f=dueño&&dueño[nombre];if(typeof f!=="function"||f.__diag)return;
  const g=function(...a){
    const id=++DIAG.k,s=performance.now();DIAG.act.set(id,{n:etq,s});
    const fin=()=>{DIAG.act.delete(id);const d=performance.now()-s;if(d>=40)diagMarca(etq,s,d);
      if(d>=800&&DIAG_LENTOS.has(etq))diagGuarda({t:Date.now(),tipo:"lento",ms:Math.round(d),que:etq,en:diagPantalla()})};
    let r;try{r=f.apply(this,a)}catch(e){fin();throw e}
    if(r&&typeof r.then==="function")return r.finally(fin);
    fin();return r;
  };
  g.__diag=true;dueño[nombre]=g;
}
(()=>{
  const glob=["aplicarMarca","fijarMarcas","fusionar","alPagina","midePaginas","pintaMapa","pintaCapNav","renderBiblio","datosCopia","fusionarDatos",
    "nubeSincronizar","nubeVuelta","npPartir","npSube","nubeComprime","segCopia","carpEscribeArchivo","guardaPref","pintaNotas","abrirCuaderno","editarMarca"];
  for(const n of glob)if(typeof window[n]==="function")diagEnvuelve(window,n,n);
  if(typeof DB!=="undefined")for(const n of ["cambiarMarcas","put","get","todos","marcasDe"])diagEnvuelve(DB,n,"DB."+n);
  if(typeof Lector!=="undefined")for(const n of ["pintar","setMarcas","maqueta","tokenizar","cercano","actualizaSel","irACap","emitir"])diagEnvuelve(Lector.prototype,n,"lector."+n);
  // vigilante: cada 200 ms; un retraso de más de 500 ms con la app a la vista es un parón
  let ult=performance.now(),vis=document.visibilityState==="visible";
  setInterval(()=>{
    const ahora=performance.now(),v=document.visibilityState==="visible",retraso=ahora-ult-200;
    if(v&&vis&&retraso>500){
      const a=ult,b=ahora,que=new Map();
      for(const r of DIAG.rec)if(r.s<b&&r.s+r.d>a){const p=que.get(r.n)||0;que.set(r.n,Math.max(p,r.d))}
      for(const x of DIAG.act.values())if(!que.has(x.n))que.set(x.n,ahora-x.s);
      const lista=[...que.entries()].sort((x,y)=>y[1]-x[1]).slice(0,6).map(([n,d])=>n+" "+(d/1000).toFixed(1).replace(".",",")+" s");
      diagGuarda({t:Date.now(),tipo:"paron",ms:Math.round(retraso),que:lista.join(" · ")||"(nada medido)",en:diagPantalla()});
    }
    ult=ahora;vis=v;
  },200);
  document.addEventListener("visibilitychange",()=>{ult=performance.now();vis=document.visibilityState==="visible"});
})();
/* ---------- Ajustes › Mantenimiento ---------- */
function diagTexto(){
  const l=store.get("bib.diag",[]),f=t=>new Date(t).toLocaleString("es-ES",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",second:"2-digit"});
  const cab=`Biblioteca ${typeof VERSION!=="undefined"?VERSION:""} · ${navigator.userAgent}`;
  // 3.32: primero los errores (errores.js), después los parones
  const er=errLista().map(x=>`${f(x.t)} · error${x.n>1?` (${x.n} veces)`:""} · ${x.v} · ${x.en} · ${x.m}${x.s?" · "+x.s:""}${x.p?" · "+x.p:""}`).join("\n");
  if(!l.length)return cab+"\n"+(er||"Sin errores ni parones apuntados.");
  return cab+"\n"+(er?er+"\n":"")+l.map(x=>`${f(x.t)} · ${x.tipo==="paron"?"parón":x.tipo==="dedo"?"deslizar sin respuesta":x.tipo==="dedo-ok"?"deslizar con respuesta":"lento"} de ${(x.ms/1000).toFixed(1).replace(".",",")} s · ${x.en} · ${x.que}`).join("\n");
}
const diagCuenta=()=>store.get("bib.diag",[]).length+errLista().length;
function diagResumen(){const e=errLista().length,p=store.get("bib.diag",[]).length;return [e?`${e} error${e===1?"":"es"}`:"",p?`${p} ${p===1?"parón":"parones"}`:""].filter(Boolean).join(" y ")}
function diagAjustesHTML(){
  const n=diagCuenta();
  return `<h3>Registro de fallos</h3><p class="hint" id="a-diag">${n?`${diagResumen()}. Si algo ha fallado o la app se ha quedado parada, cópialo y pégalo en la conversación con Claude para encontrar la causa.`:"Si algo falla por dentro o la app se queda parada unos segundos, aquí se apunta qué estaba haciendo. Solo en este dispositivo."}</p>
    <div class="fila"><button class="btn" data-diag="copiar"><span data-i="copiar"></span>Copiar registro</button>${n?`<button class="btn" data-diag="borrar">Borrar registro</button>`:""}</div>`;
}
function diagEnlaza(h){
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-diag]");if(!b)return;
    if(b.dataset.diag==="copiar")toast(await copiarTexto(diagTexto())?"Registro copiado":"No se ha podido copiar");
    else{store.set("bib.diag",[]);store.set("bib.err",[]);const p=h.querySelector("#a-diag");if(p)p.textContent="Registro borrado.";b.remove();ajRefresca("Registro de fallos");toast("Registro borrado")}
  });
}
