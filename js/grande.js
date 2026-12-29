/* Biblioteca · datos grandes en la base de datos (3.27). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   El vocabulario, las consultas de Wikipedia y los cuadernos crecen sin parar y estaban en el almacén pequeño del navegador
   (localStorage, unos 5 MB para todo). Ahora van en la base «biblioteca-datos» y se leen a memoria una vez, al arrancar:
   store.get y store.set siguen igual (dan una copia y contestan al momento), y cada cambio se escribe en seguida en la base.
   · Al pasar de una versión anterior: se copia, se comprueba que está bien copiado y solo entonces se borra lo antiguo.
   · Si la base no se puede abrir o falla al escribir, se vuelve al almacén pequeño, como antes.
   · Si en el almacén pequeño aparece algo (lo escribió una ventana con la versión vieja, o un fallo), se fusiona, no se pisa.
   Se carga justo después de app.js. */
"use strict";
const GRANDE=(()=>{
  const CLAVES=new Set(["bib.vocab","bib.wiki","bib.cuad","bib.rep"]),mem=new Map();let on=false,p=null,cola=Promise.resolve();
  const abre=()=>idbAbre("biblioteca-datos",1,d=>{d.createObjectStore("k")});
  const hecho=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||new Error("abort"))});
  const lee=idbReintenta("biblioteca-datos",async k=>{const d=await abre();return new Promise((ok,no)=>{const r=d.transaction("k").objectStore("k").get(k);r.onsuccess=()=>ok(typeof r.result==="string"?r.result:null);r.onerror=()=>no(r.error)})});
  const escribe=idbReintenta("biblioteca-datos",async(k,j)=>{const d=await abre(),t=d.transaction("k","readwrite");t.objectStore("k").put(j,k);await hecho(t)});
  const FUS={"bib.vocab":l=>typeof vocFusiona==="function"&&vocFusiona(l,null),"bib.wiki":l=>typeof wkFusiona==="function"&&wkFusiona(l,null),"bib.cuad":l=>typeof cdFusiona==="function"&&cdFusiona(l,null),
    "bib.rep":l=>typeof repFusiona==="function"&&repFusiona(l)};   // 3.30: la memoria del repaso, un objeto y no una lista
  function guarda(k,j){   // en orden, uno detrás de otro
    return cola=cola.then(()=>escribe(k,j)).then(()=>{canalDice({t:"grande",k});return true}).catch(()=>{
      try{localStorage.setItem(k,j);return true}catch(e){avisoNoGuarda("Lo último no se ha guardado.");return false}});
  }
  async function carga(){
    const antes=[];
    try{for(const k of CLAVES){
      let v=await lee(k),ls=null;try{ls=localStorage.getItem(k)}catch(e){}
      if(v==null&&ls!=null){await escribe(k,ls);if(await lee(k)!==ls)throw new Error("copia");v=ls;localStorage.removeItem(k)}
      else if(ls!=null)antes.push([k,ls]);
      if(v!=null)mem.set(k,v)}
    }catch(e){mem.clear();return false}   // sigue todo en el almacén pequeño (lo que ya se pasó se vuelve a leer la próxima vez)
    on=true;
    for(const [k,ls] of antes){try{const l=JSON.parse(ls);if(l&&(k==="bib.rep"?!Array.isArray(l):Array.isArray(l)))FUS[k](l);if(await cola&&localStorage.getItem(k)===ls)localStorage.removeItem(k)}catch(e){}}
    return true;
  }
  return {CLAVES,
    lleva:k=>on&&CLAVES.has(k),
    get:k=>mem.has(k)?mem.get(k):null,
    set(k,j){if(mem.get(k)===j)return true;mem.set(k,j);guarda(k,j);return true},
    listo:()=>p||(p=carga()),
    alDia:()=>cola,   // cuando está todo escrito
    async relee(k){if(!on||!CLAVES.has(k))return;try{const v=await lee(k);if(v!=null)mem.set(k,v)}catch(e){}}};
})();
