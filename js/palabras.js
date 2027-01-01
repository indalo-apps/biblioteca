/* Biblioteca · palabras sueltas al Vocabulario (3.32). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Busca los subrayados de una sola palabra y los propone para Notas › Vocabulario, en una lista para revisar.
   - El idioma sale de los demás subrayados del mismo libro (muchos EPUB lo traen mal o no lo traen); se puede cambiar en cada palabra.
   - Las que empiezan por mayúscula (nombres, títulos) van aparte y sin marcar; las corrientes, también sin marcar.
   - La frase se saca del texto del libro, si el libro está en este dispositivo.
   - Para repasar entran diez al día por lista, no todas a la vez.
   - Las que no interesan se apuntan como borradas del vocabulario («bib.vocab-borr»): no se vuelven a proponer en ningún dispositivo.
   Se carga después de vocab.js, explorar.js y subrayados.js. */
"use strict";
const PAL={n:null,t:0,ocupado:false,DIA:10};
const PAL_ES=/(?<![\p{L}])(de|la|que|el|los|las|una|por|con|para|del|se|es|lo|como|más|su)(?![\p{L}])/giu,PAL_EN=/(?<![\p{L}])(the|of|and|to|is|that|for|with|you|it|are|this|be|was|your|from)(?![\p{L}])/giu;
// la palabra sin comillas ni signos a los lados; "" si no es una sola palabra
function palLimpia(t){const w=String(t||"").replace(/\u00ad/g,"").trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"");return w.length>=3&&w.length<=40&&/^\p{L}+(?:['’-]\p{L}+)*$/u.test(w)?w:""}
function palIdioma(ms,m){const t=ms.map(x=>x.texto||"").join(" ").slice(0,20000),es=(t.match(PAL_ES)||[]).length,en=(t.match(PAL_EN)||[]).length;
  return Math.max(es,en)>=4&&es!==en?(en>es?"en":"es"):vocListaDe(m&&m.idioma)}
async function palCandidatas(){
  const todas=await repTodas(),porLibro=new Map(),ya=new Set(vocTodas().map(v=>v.id)),no=store.get("bib.vocab-borr",{}),sal=new Map(),idi=new Map();
  for(const m of todas){const l=porLibro.get(m.libro);l?l.push(m):porLibro.set(m.libro,[m])}
  for(const m of todas){if((m.texto||"").length>60)continue;const w=palLimpia(m.texto);if(!w)continue;
    const id=vocId(w);if(ya.has(id)||no[id])continue;
    const x=sal.get(id);if(x){x.ms.push(m);if(x.may&&!/^\p{Lu}/u.test(w)){x.may=false;x.w=w;x.m=m}continue}
    if(!idi.has(m.libro))idi.set(m.libro,palIdioma(porLibro.get(m.libro),LIBROS.find(b=>b.id===m.libro)));
    sal.set(id,{id,w,m,ms:[m],lista:/(?:ness|ous|ful|less|tion|ly)$/.test(w)?"en":idi.get(m.libro),may:/^\p{Lu}/u.test(w)})}
  return [...sal.values()].sort((a,b)=>a.w.localeCompare(b.w,"es"));
}
// las corrientes (tiempo, éxito, friend): salen tres veces o más en el resto de tus subrayados, así que se proponen sin marcar
async function palCorrientes(l){
  const k=new Map(l.map(x=>[x.w.toLowerCase(),0]));let i=0;
  for(const m of await repTodas()){if((m.texto||"").length<=60&&palLimpia(m.texto))continue;
    for(const w of (m.texto||"").toLowerCase().match(/[\p{L}'’-]+/gu)||[]){const n=k.get(w);if(n!==undefined)k.set(w,n+1)}
    if(++i%4000===0)await new Promise(r=>setTimeout(r,0))}
  return new Set(l.filter(x=>k.get(x.w.toLowerCase())>=3).map(x=>x.id));
}
/* ---- el aviso en Vocabulario ---- */
const palAvisoHTML=()=>PAL.n?`<div class="aviso pal-av"><div><b>${PAL.n.toLocaleString("es-ES")} palabra${PAL.n===1?" suelta":"s sueltas"} entre tus subrayados.</b> Puedes pasar${PAL.n===1?"la":"las"} al vocabulario.</div><button class="btn" data-vocpal="1">Revisar</button></div>`:"";
async function palCuenta(){
  if(PAL.ocupado||Date.now()-PAL.t<30000)return;PAL.t=Date.now();
  const n=(await palCandidatas()).length;if(n===PAL.n)return;PAL.n=n;
  const c=document.getElementById("voc-pal");if(c)c.innerHTML=palAvisoHTML();
}
/* ---- la frase, del texto del capítulo ---- */
// bl: los bloques del capítulo (párrafos, títulos…), para no juntar el final de uno con el principio del siguiente
function palFrase(t,m,bl){
  let ini=+m.ini||0,fin=+m.fin||0;const w=String(m.texto||"");if(typeof t!=="string"||!w)return null;
  if(t.slice(ini,fin)!==w){const k=t.indexOf(w,Math.max(0,ini-300));if(k<0)return null;ini=k;fin=k+w.length}
  const q=bl&&bl.length&&bl[bl.length-1][1]<=t.length+1?bl.find(b=>b[0]<=ini&&b[1]>=fin):null,A=q?q[0]:0,Z=q?q[1]:t.length;
  const M=260;let x=Math.max(A,ini-M),y=Math.min(Z,fin+M),corteA=x>A,corteZ=y<Z;
  for(let i=ini-1;i>=x;i--)if(/[.!?…\n]/.test(t[i])&&(t[i]==="\n"||/[\s»”"]/.test(t[i+1]||" "))){x=i+1;corteA=false;break}
  for(let i=fin;i<y;i++)if(t[i]==="\n"||(/[.!?…]/.test(t[i])&&(i+1>=Z||/[\s»”"’)]/.test(t[i+1])))){y=t[i]==="\n"?i:i+1;while(y<Z&&/[»”"’)]/.test(t[y]))y++;corteZ=false;break}
  if(corteA)while(x<ini&&/\S/.test(t[x-1]||""))x++;
  if(corteZ)while(y>fin&&/\S/.test(t[y]||""))y--;
  while(x<ini&&/[\s»”"’)]/.test(t[x]))x++;
  const f=sinBlandos(t.slice(x,y)).replace(/\s+/g," ").trim();
  return f?{frase:(corteA?"… ":"")+f+(corteZ?" …":""),fi:x,ff:y}:null;
}
/* ---- la lista para revisar ---- */
async function abrirPalabras(){
  if(PAL.ocupado){toast("Todavía se están guardando las de antes");return}
  const l=await palCandidatas();PAL.n=l.length;PAL.t=Date.now();
  if(!l.length){toast("No quedan palabras sueltas por revisar");vocPinta();return}
  const corr=await palCorrientes(l);l.forEach(x=>{x.si=!x.may&&!corr.has(x.id)});
  const G=[["en","Inglés",l.filter(x=>!x.may&&x.lista==="en")],["es","Castellano",l.filter(x=>!x.may&&x.lista!=="en")],["may","Con mayúscula",l.filter(x=>x.may)]].filter(g=>g[2].length);
  let g=G[0],cerrada=false,saltar=false;const porId=new Map(l.map(x=>[x.id,x])),tit=x=>(LIBROS.find(b=>b.id===x.m.libro)||{}).titulo||"";
  const h=abrirHoja("Palabras sueltas",`<div id="pal"><p class="hint">Subrayados de una sola palabra. Las marcadas pasan a tu vocabulario con la frase del libro; para repasar entran ${PAL.DIA} al día. Las más corrientes salen sin marcar.</p>
      <label class="casilla"><input type="checkbox" id="pal-no"> <span>No volver a proponer las que deje sin marcar</span></label>
      <label class="casilla"><input type="checkbox" id="pal-q"> <span>Quitar su subrayado del libro <small>(queda ${PAPEL.DIAS} días en la Papelera; los que tienen nota, etiqueta o son esenciales no se quitan)</small></span></label>
      <div class="seg" role="group" aria-label="Qué palabras" id="pal-g">${G.map(x=>`<button data-palg="${x[0]}" aria-pressed="${x===g}">${x[1]} <small>${x[2].length}</small></button>`).join("")}</div>
      <p class="hint" id="pal-may" hidden>Suelen ser nombres y títulos: marca solo las que quieras.</p>
      <div class="fila pal-t"><button class="btn" data-palt="1">Marcar todas</button><button class="btn" data-palt="0">No marcar ninguna</button></div>
      <ul class="pal-l" id="pal-l"></ul></div>`,
    `<p class="hint" id="pal-n" role="status"></p><button class="btn primario block" data-pal="ok"></button>`,()=>{cerrada=true;saltar=true},{clase:"h-pal"});
  const $l=h.querySelector("#pal-l"),no=h.querySelector("#pal-no");
  const pie=()=>{const n=l.filter(x=>x.si).length,b=h.querySelector("[data-pal=ok]");h.querySelector("#pal-n").textContent=`${n} de ${l.length} marcada${n===1?"":"s"}`;
    b.textContent=n?`Guardar ${n} palabra${n===1?"":"s"}`:"No proponer ninguna más";b.disabled=!n&&!no.checked};
  const bt=x=>`<button class="btn" data-pall="${esc(x.id)}" aria-label="${vocNombre(x.lista)}: lista de «${esc(x.w)}». Cambiar a ${vocNombre(x.lista==="en"?"es":"en")}"><span>${vocNombre(x.lista)}</span><span aria-hidden="true"> ⇄</span></button>`;
  const pinta=()=>{h.querySelector("#pal-may").hidden=g[0]!=="may";
    $l.innerHTML=g[2].map(x=>`<li><label><input type="checkbox" data-pali="${esc(x.id)}"${x.si?" checked":""}> <span><b lang="${x.lista}">${esc(x.w)}</b><small>${esc(corto(tit(x),60))}</small></span></label>${bt(x)}</li>`).join("")};
  pinta();pie();
  h.addEventListener("change",e=>{const i=e.target.dataset.pali;if(i!=null)porId.get(i).si=e.target.checked;pie()});
  h.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;const d=b.dataset;
    if(d.palg){g=G.find(x=>x[0]===d.palg);h.querySelectorAll("[data-palg]").forEach(x=>x.setAttribute("aria-pressed",x===b));pinta()}
    else if(d.palt){g[2].forEach(x=>{x.si=d.palt==="1"});pinta();pie()}
    else if(d.pall){const x=porId.get(d.pall);x.lista=x.lista==="en"?"es":"en";b.insertAdjacentHTML("afterend",bt(x));b.nextElementSibling.focus({preventScroll:true});b.remove();$l.querySelector(`[data-pali="${CSS.escape(x.id)}"]`).closest("li").querySelector("b").lang=x.lista}
    else if(d.pal==="saltar"){saltar=true;b.disabled=true}
    else if(d.pal==="ok")guarda()});
  async function guarda(){
    const si=l.filter(x=>x.si),fuera=no.checked?l.filter(x=>!x.si):[],quitar=h.querySelector("#pal-q").checked,frases=new Map();
    PAL.ocupado=true;
    try{
      if(si.length){
        h.querySelector("#pal").innerHTML=`<p id="pal-p" role="status">Buscando la frase de cada palabra…</p><div class="barra-p" style="height:8px"><i id="pal-b" style="width:2%"></i></div><p class="hint">Si lo saltas o cierras, se guardan igual; las que falten, sin su frase.</p>`;
        h.querySelector(".sheet-pie").innerHTML=`<button class="btn block" data-pal="saltar">Saltar y guardar ya</button>`;
        const libros=[...new Set(si.map(x=>x.m.libro))];
        for(let i=0;i<libros.length&&!saltar;i++){const b=LIBROS.find(x=>x.id===libros[i]);
          if(!cerrada)h.querySelector("#pal-b").style.width=Math.max(2,Math.round(100*i/libros.length))+"%";
          let caps=null;try{caps=b?await textoLibro(b):null}catch(e){}
          if(caps)for(const x of si){if(x.m.libro!==libros[i])continue;if(saltar)break;const f=palFrase(caps[x.m.cap],x.m,await bloquesDe(b,x.m.cap));if(f)frases.set(x.id,f)}
          await new Promise(r=>setTimeout(r,0))}
      }
      const ahora=Date.now(),v=vocTodas(),ya=new Set(v.map(x=>x.id)),k={es:0,en:0},puestas=[];
      for(const x of si.slice().sort((a,b)=>(b.m.fecha||0)-(a.m.fecha||0))){if(ya.has(x.id))continue;
        const m=x.m,f=frases.get(x.id)||{frase:x.w,fi:m.ini,ff:m.fin},nota=String(m.nota||"").trim().slice(0,2000),en=x.lista==="en";
        v.push({id:x.id,w:x.w,lista:x.lista,frase:f.frase,libro:m.libro,titulo:tit(x),cap:m.cap,ini:m.ini,fin:m.fin,fi:f.fi,ff:f.ff,fecha:m.fecha||ahora,mod:ahora,def:en?"":nota,tra:en?nota:"",auto:"",caja:0,prox:ahora+Math.floor(k[x.lista]++/PAL.DIA)*864e5});puestas.push(x.id)}
      if(puestas.length&&!vocGuarda(v))return;   // sin sitio: ya sale el aviso, y no se quita ningún subrayado
      if(fuera.length){const b=store.get("bib.vocab-borr",{});fuera.forEach(x=>{b[x.id]=ahora});store.set("bib.vocab-borr",b);avisaCambio()}
      const fs=new Set(puestas),qt=quitar?si.filter(x=>fs.has(x.id)).flatMap(x=>x.ms).filter(m=>!String(m.nota||"").trim()&&!(m.etiq||[]).length&&!m.fija):[];
      if(qt.length)await DB.cambiarMarcas([],qt.map(m=>m.id));
      if(!cerrada)cerrarHoja();
      const repinta=async()=>{PAL.t=0;PAL.n=(await palCandidatas()).length;PAL.t=Date.now();if(qt.length)await renderBiblio();else if(FILTRO.vista==="notas"&&NG.pest==="voc")vocPinta()};
      await repinta();
      const deshaz=async()=>{vocGuarda(vocTodas().filter(x=>!fs.has(x.id)));
        if(fuera.length){const b=store.get("bib.vocab-borr",{});fuera.forEach(x=>{if(b[x.id]===ahora)delete b[x.id]});store.set("bib.vocab-borr",b)}
        if(qt.length)await DB.cambiarMarcas(qt.map(m=>({...m})),[]);await repinta();toast("Deshecho")};
      toast(puestas.length?`${puestas.length} palabra${puestas.length===1?" guardada":"s guardadas"} en Vocabulario`:"No se volverán a proponer",{label:"Deshacer",fn:deshaz});toast.dura(8000);
    }catch(e){toast("No se ha podido guardar todo");errApunta(e&&e.name?e.name+": "+e.message:e,"palabras.js",(e&&e.stack)||"")}
    finally{PAL.ocupado=false}
  }
}
