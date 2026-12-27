/* Biblioteca · más cosas para los PDF (3.3). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   · Recortar los márgenes blancos: se mira el blanco de unas páginas y se quita el mismo en todas (VP.rec, fracciones de la
     página; se guarda por libro en «bib.pdf-recorte», solo en este dispositivo). visorpdf.js dibuja solo lo que queda.
   · Pellizcar para ampliar (y Ctrl + rueda o el pellizco del panel táctil en el ordenador): mientras dura se escala lo que se
     ve; al soltar se cambia el tamaño de verdad (en «Leer como texto», el tamaño de la letra).
   · «Leer como texto»: el texto de cada página (el mismo que usan el subrayado y la búsqueda, textoPaginaPDF) en párrafos, con
     la letra, el interlineado y el tema del lector de EPUB. Cada palabra lleva su posición (data-o), así los subrayados son
     los mismos que en la vista de página.
   · «PDF con tus subrayados»: una copia del PDF con cada subrayado como anotación de verdad (resaltado o subrayado, con la
     nota), hecha con pdf-lib (carpeta pdflib/, licencia MIT), que solo se carga al usarlo. Se carga después de visorpdf.js. */
"use strict";

/* ===================== RECORTAR LOS MÁRGENES ===================== */
function vpRecGuardado(id){const v=store.get("bib.pdf-recorte",{})[id];return v===0?false:v&&v.x1>v.x0?v:null}
async function vpRecCalcula(tok){
  const id=VP.id,doc=VP.doc;if(!doc||!id)return;
  if(id in store.get("bib.pdf-recorte",{}))return;
  await new Promise(r=>setTimeout(r,1200));if(tok!==VP.tok)return;
  const n=VP.n,pags=[];
  // la portada no cuenta (suele ir a sangre); de las demás, diez repartidas
  if(n<=2)for(let i=0;i<n;i++)pags.push(i);else{const k=Math.min(10,n-1);for(let j=0;j<k;j++)pags.push(1+Math.round(j*(n-2)/Math.max(1,k-1)))}
  let u=null;
  for(const i of [...new Set(pags)]){
    if(tok!==VP.tok)return;
    try{const b=await vpRecPagina(doc,i);if(b)u=u?{x0:Math.min(u.x0,b.x0),y0:Math.min(u.y0,b.y0),x1:Math.max(u.x1,b.x1),y1:Math.max(u.y1,b.y1)}:b}catch(e){}
    await new Promise(r=>setTimeout(r,30));
  }
  if(tok!==VP.tok)return;
  let rec=0;
  if(u){const m=.012,q={x0:Math.max(0,u.x0-m),y0:Math.max(0,u.y0-m),x1:Math.min(1,u.x1+m),y1:Math.min(1,u.y1+m)};
    const quita=Math.max(q.x0+1-q.x1,q.y0+1-q.y1);
    if(quita>=.04&&q.x1-q.x0>=.3&&q.y1-q.y0>=.3)rec=Object.fromEntries(Object.entries(q).map(([k,v])=>[k,Math.round(v*1e4)/1e4]))}
  const g=store.get("bib.pdf-recorte",{});g[id]=rec;store.set("bib.pdf-recorte",g);
  VP.rec=rec||false;
  if(rec&&vpPref().recorte!==false&&VP.doc){for(const k of [...VP.vistas.keys()])vpSuelta(k);vpRepinta()}
}
// caja de lo que no es blanco en una página, en fracciones (null si está en blanco)
async function vpRecPagina(doc,i){
  const pg=await doc.getPage(i+1),v0=pg.getViewport({scale:1}),k=180/v0.width,v=pg.getViewport({scale:k});
  const c=document.createElement("canvas");c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);
  const x=c.getContext("2d",{willReadFrequently:true});x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:x,canvas:c,viewport:v}).promise;
  const W=c.width,H=c.height,d=x.getImageData(0,0,W,H).data,fil=new Uint16Array(H),col=new Uint16Array(W);
  for(let y=0;y<H;y++)for(let xx=0;xx<W;xx++){const p=(y*W+xx)*4;if(Math.min(d[p],d[p+1],d[p+2])<215){fil[y]++;col[xx]++}}
  c.width=0;c.height=0;
  // una mota suelta no cuenta: hacen falta dos puntos en la fila o la columna
  const pri=a=>a.findIndex(v=>v>=2),ult=a=>{for(let j=a.length-1;j>=0;j--)if(a[j]>=2)return j;return -1};
  const y0=pri(fil),y1=ult(fil),x0=pri(col),x1=ult(col);
  if(y0<0||x0<0)return null;
  return {x0:x0/W,y0:y0/H,x1:(x1+1)/W,y1:(y1+1)/H};
}

/* ===================== PELLIZCAR ===================== */
function vpMasEnlaza(s){
  const z=s.querySelector("#vp-z"),hoja=s.querySelector("#vp-hoja");let P=null,d0=0,wt=0;
  const tx=()=>VP.vista==="texto";
  const limites=()=>{if(tx()){const f=vtFs();return [12/f,48/f]}const zz=vpPref().zoom||1;return [.5/zz,4/zz]};
  const empieza=(mx,my)=>{if(!VP.doc)return false;VP.pinza=true;VP.supr=true;if(VP.cancelaGesto)VP.cancelaGesto();
    const hr=hoja.getBoundingClientRect();hoja.style.transformOrigin=`${mx-hr.left}px ${my-hr.top}px`;P={mx,my,f:1};return true};
  const mueve=f=>{if(!P)return;const [lo,hi]=limites();P.f=Math.max(lo,Math.min(hi,f));hoja.style.transform=`scale(${P.f})`};
  const acaba=()=>{if(!P)return;const {f,mx,my}=P;P=null;hoja.style.transform="";hoja.style.transformOrigin="";setTimeout(()=>{VP.pinza=false},60);
    if(Math.abs(f-1)<.03||!VP.doc)return;
    if(tx()){vtCambiaFs(Math.round(vtFs()*f)-vtFs());return}
    const p=vpPref(),a=p.zoom||1,b=Math.max(.5,Math.min(4,Math.round(a*f*100)/100)),k=b/a;if(b===a)return;
    p.zoom=b;vpGuardaPref(p);
    const zr=z.getBoundingClientRect(),ax=mx-zr.left,ay=my-zr.top;
    vpRepinta({scroll:[Math.max(0,(z.scrollLeft+ax)*k-ax),Math.max(0,(z.scrollTop+ay)*k-ay)]});
    $("#vp-anuncio").textContent="Tamaño: "+Math.round(b*100)+" %"};
  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const medio=t=>[(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2];
  z.addEventListener("touchstart",e=>{if(e.touches.length!==2||P)return;const [mx,my]=medio(e.touches);d0=dist(e.touches)||1;if(empieza(mx,my)&&e.cancelable)e.preventDefault()},{passive:false});
  z.addEventListener("touchmove",e=>{if(!P||e.touches.length<2)return;if(e.cancelable)e.preventDefault();mueve(dist(e.touches)/d0)},{passive:false});
  const suelta=e=>{if(P&&e.touches.length<2)acaba()};
  z.addEventListener("touchend",suelta);z.addEventListener("touchcancel",suelta);
  // Safari: que el sistema no amplíe la página entera; en el Mac (sin pantalla táctil) su pellizco sirve para ampliar
  const tactil="ontouchstart" in window;
  z.addEventListener("gesturestart",e=>{e.preventDefault();if(!tactil&&!P)empieza(e.clientX,e.clientY)});
  z.addEventListener("gesturechange",e=>{e.preventDefault();if(!tactil&&P)mueve(e.scale)});
  z.addEventListener("gestureend",e=>{e.preventDefault();if(!tactil)acaba()});
  // en el ordenador: Ctrl + rueda (y el pellizco del panel táctil, que llega así)
  z.addEventListener("wheel",e=>{if(!e.ctrlKey||!VP.doc)return;e.preventDefault();if(!P&&!empieza(e.clientX,e.clientY))return;
    mueve(P.f*Math.exp(-e.deltaY/(e.deltaMode?3:120)));clearTimeout(wt);wt=setTimeout(acaba,260)},{passive:false});
  // «Pág. N» en «Leer como texto»: ver esa página como está en el PDF
  s.addEventListener("click",e=>{const b=e.target.closest("[data-vtver]");if(!b)return;const i=+b.dataset.vtver,p=vpPref();p.texto=false;vpGuardaPref(p);
    VP.pag=i;vpRepinta();toast("Vista de página. Para volver al texto: Aa › «Leer como texto».")});
}

/* ===================== LEER COMO TEXTO ===================== */
VP.txH=new Map();
const vtFs=()=>{const f=+vpPref().fs;return f>=12&&f<=48?Math.round(f):Math.round(PREF.lector.fs||20)};
function vtAplica(){
  const s=$("#visor-pdf"),h=$("#vp-hoja");if(!s||!h)return;
  const q=typeof prefEfectiva==="function"?prefEfectiva():{fuente:"newyork",lh:1,justificar:true,negrita:false};
  s.dataset.lt=temaDe(PREF.lector.tema).id;s.dataset.ld=lectorOscuro()?"oscuro":"claro";
  const st=h.style;st.setProperty("--fs",vtFs()+"px");st.setProperty("--lh",[1.4,1.6,1.85,1.2][q.lh]||1.6);
  st.setProperty("--lf",(FUENTES[q.fuente]||FUENTES.newyork).css);st.setProperty("--lw",q.negrita?"600":"400");st.setProperty("--al",q.justificar?"justify":"left");
  st.setProperty("--le",["0",".04em",".08em"][q.le]||"0");st.setProperty("--pe",["0",".16em",".32em"][q.pe]||"0");   // 3.14
}
// cambia el tamaño de la letra sin moverse del sitio (la misma parte de la misma página)
function vtCambiaFs(d){
  const p=vpPref(),a=vtFs(),b=Math.max(12,Math.min(48,a+d));if(a===b)return;p.fs=b;vpGuardaPref(p);
  if(VP.vista!=="texto"){vtAplica();return}
  const z=$("#vp-z"),sec=VP.els.get(VP.pag),fr=sec&&sec.offsetHeight?(z.scrollTop-sec.offsetTop)/sec.offsetHeight:0;
  VP.txH=new Map();vtAplica();
  for(const el of VP.els.values())if(!el.dataset.ok)el.style.minHeight=vtEstima()+"px";
  if(sec){VP.ignoraScroll=Date.now();z.scrollTop=sec.offsetTop+fr*sec.offsetHeight}
  $("#vp-anuncio").textContent="Letra de "+b+" puntos";
}
function vtEstima(){const z=$("#vp-z");let s=0,n=0;for(const h of VP.txH.values()){s+=h;n++}return n?Math.round(s/n):Math.round((z?z.clientHeight:700)*.9*vtFs()/20)}
function vtMonta(hoja){
  vtAplica();const f=document.createDocumentFragment();for(let i=0;i<VP.n;i++)f.appendChild(vtEl(i));hoja.appendChild(f);
  VP.io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)vtPon(+e.target.dataset.p).catch(()=>{})},{root:$("#vp-z"),rootMargin:"150% 0px"});
  const io=VP.io,tok=VP.tok;
  // 3.6: antes de poner el texto se buscan las cabeceras y pies que se repiten en las páginas, para no enseñarlos
  VP.cabsP=vtCabeceras(tok).catch(()=>{}).finally(()=>{VP.cabsP=null;if(tok===VP.tok&&VP.io===io)VP.els.forEach(el=>io.observe(el))});
}
/* 3.6: cabeceras y pies repetidos. Se miran hasta 14 páginas repartidas: las dos primeras y las dos últimas líneas de cada
   una, sin números (el número de página cambia). Las que salen en al menos 3 páginas y en el 30 % de las miradas son
   cabeceras o pies («Capítulo 2 · Título del libro», «Editorial · 2019») y en «Leer como texto» se ocultan como el número. */
const vtClave=s=>plano(s).replace(/\d+/g,"#").replace(/[\s·|.\-–—]+/g," ").trim();
async function vtCabeceras(tok){
  if(VP.cabsId===VP.id&&VP.cabs)return;
  VP.cabs=new Set();VP.cabsId=VP.id;
  const n=VP.n;if(n<4)return;
  const pags=[];const m=Math.min(14,n-1);for(let k=0;k<m;k++)pags.push(1+Math.floor(k*(n-1)/m));
  const cuenta=new Map(),medio=new Set();let vistas=0;
  for(const i of [...new Set(pags)]){let r;try{r=await vpTexto(i)}catch(e){continue}if(tok!==VP.tok)return;
    const lin=vtLineas(r);if(lin.length<3)continue;vistas++;
    const ks=new Set();[lin[0],lin[1],lin[lin.length-2],lin[lin.length-1]].forEach(l=>{const k=vtClave(r.t.slice(l.ini,l.fin));if(k.replace(/[# ]/g,"").length>=3&&k.length<=90)ks.add(k)});
    // una clave que también sale entre las líneas de en medio es texto corriente, no cabecera
    for(let j=2;j<lin.length-2;j++)medio.add(vtClave(r.t.slice(lin[j].ini,lin[j].fin)));
    ks.forEach(k=>cuenta.set(k,(cuenta.get(k)||0)+1))}
  cuenta.forEach((c,k)=>{if(c>=3&&c>=vistas*.3&&!medio.has(k))VP.cabs.add(k)});
  if(VP.cabs.size)VP.txt.forEach(r=>{if(r)delete r.vt});
}
function vtEl(i){
  let el=VP.els.get(i);if(el)return el;
  el=document.createElement("section");el.className="vp-tx";el.dataset.p=i;el.setAttribute("aria-label",`Página ${i+1}`);
  el.style.minHeight=(VP.txH.get(i)||vtEstima())+"px";
  el.innerHTML=`<div class="vt-pag"><button class="vt-ver" data-vtver="${i}" aria-label="Pág. ${i+1}: ver la página como está en el PDF">Pág. ${i+1}</button></div><div class="vt-c"></div>`;
  VP.els.set(i,el);return el;
}
async function vtPon(i){
  const sec=vtEl(i);if(sec.dataset.ok)return true;if(sec._p)return sec._p;
  const tok=VP.tok;
  sec._p=(async()=>{if(VP.cabsP)await VP.cabsP;const r=await vpTexto(i);if(tok!==VP.tok)return false;if(!r.vt)r.vt=vtPrepara(r);
    const z=$("#vp-z"),arriba=sec.isConnected&&sec.offsetTop+sec.offsetHeight<=z.scrollTop+1,antes=sec.offsetHeight;
    sec.querySelector(".vt-c").innerHTML=vtHTML(i,r);sec.style.minHeight="";sec.dataset.ok="1";
    const h=sec.offsetHeight;VP.txH.set(i,h);
    if(arriba&&antes&&h!==antes)z.scrollTop+=h-antes   // lo de arriba crece: lo que se ve no se mueve
    return true})();
  try{return await sec._p}finally{sec._p=null}
}
// líneas y párrafos de una página: los trozos de PDF.js se juntan en líneas (por su altura en la página) y las líneas en
// párrafos (por el hueco entre líneas, la sangría, las líneas cortas que acaban en punto y los títulos, que van en letra
// mayor). Se ocultan el número de página (primera o última línea, si solo es un número) y el guion de fin de línea.
function vtLineas(r){
  const lin=[];let cur=null,eol=true;
  for(const [ini,it] of r.items){
    const s=it.str||"",tr=it.transform||[1,0,0,1,0,0],h=Math.hypot(tr[2],tr[3])||Math.abs(tr[3])||10,X=tr[4],Y=tr[5],w=it.width||0;
    if(!s.trim()){if(cur&&!eol)cur.fin=ini+s.length;eol=it.hasEOL?true:eol;continue}
    if(!cur||eol||Math.abs(Y-cur.y)>h*.6){cur={ini,fin:ini+s.length,x0:X,x1:X+w,y:Y,h};lin.push(cur)}
    else{cur.fin=ini+s.length;cur.x0=Math.min(cur.x0,X);cur.x1=Math.max(cur.x1,X+w);cur.h=Math.max(cur.h,h)}
    eol=!!it.hasEOL;
  }
  return lin;
}
function vtPrepara(r){
  const t=r.t,lin=vtLineas(r);
  if(!lin.length)return {par:[],hid:[]};
  const med=a=>{if(!a.length)return 0;const b=a.slice().sort((x,y)=>x-y);return b[b.length>>1]};
  const H=med(lin.map(l=>l.h))||10,gaps=[];
  for(let j=1;j<lin.length;j++){const g=lin[j-1].y-lin[j].y;if(g>H*.3&&g<H*4)gaps.push(g)}
  const G=med(gaps)||H*1.3,x1s=lin.map(l=>l.x1).sort((a,b)=>a-b),maxX1=x1s[Math.floor(x1s.length*.9)]||x1s[x1s.length-1];
  const txt=l=>t.slice(l.ini,l.fin),hid=[];
  const soloNum=l=>/^\s*[-–—]?\s*\d{1,4}\s*[-–—]?\s*$/.test(txt(l));
  if(lin.length>1){if(soloNum(lin[0]))lin[0].oc=true;if(soloNum(lin[lin.length-1]))lin[lin.length-1].oc=true}
  // 3.6: cabeceras y pies repetidos (vtCabeceras), solo entre las dos primeras y las dos últimas líneas
  if(VP.cabs&&VP.cabs.size&&lin.length>2)[0,1,lin.length-2,lin.length-1].forEach(j=>{const l=lin[j];if(l&&l.h<=H*1.18&&VP.cabs.has(vtClave(txt(l))))l.oc=true});
  const vis=lin.filter(l=>!l.oc);lin.filter(l=>l.oc).forEach(l=>hid.push([l.ini,l.fin]));
  const grande=l=>l.h>H*1.18;
  const corta=(A,B)=>{const gap=A.y-B.y,fin=/[.!?:;…»"”)\]]$/.test(txt(A).trimEnd());
    if(gap<=H*.3||gap>G*1.45)return true;
    if((grande(A)||grande(B))&&Math.abs(A.h-B.h)>H*.1)return true;
    if(fin&&A.x1<maxX1-H*2)return true;
    if(fin&&B.x0>A.x0+H*.7)return true;
    return false};
  const par=[];let p=null;
  vis.forEach((l,j)=>{
    if(!p||corta(vis[j-1],l)){p={ini:l.ini,lin:[l]};par.push(p)}
    else{const A=vis[j-1];p.lin.push(l);
      // palabra partida con guion al final de la línea: «pala-» + «bra»
      if(/\p{L}[-‐­]$/u.test(txt(A))&&/^\s*\p{Ll}/u.test(txt(l)))hid.push([A.fin-1,l.ini])}
  });
  par.forEach((q,k)=>{q.ini=k?q.ini:0;q.fin=k+1<par.length?par[k+1].ini:t.length;q.tit=q.lin.every(grande)&&q.lin.length<=4;delete q.lin});
  return {par,hid};
}
// 3.27: el fondo y la letra del tema, si es oscuro (también «Silencio», que lo es siempre); si no, null
function vtOscuro(){const s=$("#visor-pdf"),cs=getComputedStyle(s),nu=v=>(v.match(/[\d.]+/g)||[]).slice(0,3).map(Number),bg=nu(cs.backgroundColor),fg=nu(cs.color);
  return bg.length===3&&fg.length===3&&lumR(bg)<lumR(fg)?{bg,fg}:null}
function vtHTML(i,r,prev){
  const t=r.t,{par,hid}=r.vt;
  if(!par.length)return `<p class="vt-vacio">Esta página no tiene texto (es una imagen o un escaneo). Toca «Pág. ${i+1}» para verla.</p>`;
  const marcas=(VP.marcas.get(i)||[]).filter(m=>!VP.oculta||m.id!==VP.oculta),osc=vtOscuro(),sn=VP.senal&&VP.senal.i===i?VP.senal:null;
  const oculto=(a,b)=>hid.some(([x,y])=>a>=x&&b<=y);
  // 3.6: lo buscado, señalado también en «Leer como texto»
  // (r.p junta los espacios seguidos: pmap pasa de su posición a la del texto de la página)
  const bus=[];if(VP.busca&&r.p){
    vpMapaP(r);
    const L=VP.busca.length;let k=r.p.indexOf(VP.busca);
    while(k>=0&&bus.length<200){const a=r.pmap[k],b=r.pmap[k+L-1];if(a!=null&&b!=null)bus.push([a,b+1]);k=r.p.indexOf(VP.busca,k+L)}}
  const cortes=new Set();hid.forEach(([x,y])=>{cortes.add(x);cortes.add(y)});
  const estilo=(o,e,sp)=>{
    const dentro=m=>sp?m.ini<=o&&m.fin>=e:m.ini<e&&m.fin>o;
    let cls="",st="",mid="";
    if(prev&&dentro(prev)){if(prev.borrar)cls+=" vt-bor";else{const c=colorInfo(prev.color);st=prev.color==="linea"?`text-decoration-line:underline;-webkit-text-decoration-line:underline;text-decoration-color:${c.css};-webkit-text-decoration-color:${c.css};text-decoration-thickness:2px;text-underline-offset:3px`:osc?vpFilo(prev.color,osc.bg,osc.fg):`background:${c.fondo}`}}
    else{const m=marcas.find(dentro);if(m){const c=colorInfo(m.color);mid=m.id;
      st=m.color==="linea"?`text-decoration-line:underline;-webkit-text-decoration-line:underline;text-decoration-color:${c.css};-webkit-text-decoration-color:${c.css};text-decoration-thickness:2px;text-underline-offset:3px`:osc?vpFilo(m.color,osc.bg,osc.fg):`background:${c.fondo}`;if(VP.flash===m.id)cls+=" vt-fl"}}
    if(sn&&dentro(sn))cls+=" vt-sn";
    if(!sp&&bus.some(([a,b])=>a<e&&b>o))cls+=" vt-bu";
    return (cls?` class="${cls.trim()}${sp?" vt-s":""}"`:sp?` class="vt-s"`:"")+(st?` style="${st}"`:"")+(mid?` data-mid="${esc(mid)}"`:"");
  };
  let h="";
  for(const p of par){
    let s="";const re=/\s+|\S+/g,sub=t.slice(p.ini,p.fin);let m;
    while((m=re.exec(sub))){
      const o0=p.ini+m.index,e0=o0+m[0].length,sp=/^\s/.test(m[0]);
      // se parte el trozo donde empieza o acaba algo oculto
      const pts=[o0];for(let k=o0+1;k<e0;k++)if(cortes.has(k))pts.push(k);pts.push(e0);
      for(let j=0;j+1<pts.length;j++){const a=pts[j],b=pts[j+1];if(oculto(a,b))continue;
        s+=sp?`<span data-o="${a}"${estilo(a,b,true)}> </span>`:`<span data-o="${a}"${estilo(a,b,false)}>${esc(t.slice(a,b))}</span>`}
    }
    if(s.trim())h+=`<p${p.tit?' class="vt-tit"':""}>${s}</p>`;
  }
  return h;
}
function vtPinta(i,prev){const sec=VP.els.get(i);if(!sec||!sec.dataset.ok)return;const r=VP.txt.get(i);if(!r||!r.vt)return;
  sec.querySelector(".vt-c").innerHTML=vtHTML(i,r,prev)}
function vtPagDe(e){let el=e.target&&e.target.closest?e.target.closest(".vp-tx"):null;
  if(!el){const x=document.elementFromPoint(e.clientX,e.clientY);el=x&&x.closest?x.closest(".vp-tx"):null}
  return el&&VP.els.get(+el.dataset.p)===el&&el.dataset.ok?{i:+el.dataset.p,el}:null}
// la letra (en el texto de la página) bajo el dedo: la mitad de la palabra, para que vpAjusta la coja entera
function vtLetra(e,i,arr){
  const sec=VP.els.get(i);if(!sec)return -1;
  const x=document.elementFromPoint(e.clientX,e.clientY),sp=x&&x.closest?x.closest("[data-o]"):null;
  const de=s=>+s.dataset.o+Math.ceil(s.textContent.length/2);
  if(sp&&sec.contains(sp)&&!sp.classList.contains("vt-s"))return de(sp);
  // 3.23.3: al arrastrar, el blanco de la derecha es de su renglón
  if(arr){const R=sec.getBoundingClientRect(),rs=[];
    for(const s of sec.querySelectorAll(".vt-c [data-o]:not(.vt-s)"))for(const r of s.getClientRects())rs.push({s,r});
    const c=cajaDe(finRenglon(rs,()=>R.right),e.clientX,e.clientY);return c&&Math.max(c.r.top-e.clientY,0,e.clientY-c.r.bottom)<60?de(c.s):-1}
  let mejor=null,dm=1e9;
  // una palabra partida al final de la línea (guiones) tiene dos cajas: se mira cada una
  for(const s of sec.querySelectorAll(".vt-c [data-o]:not(.vt-s)"))for(const c of s.getClientRects()){
    const dy=e.clientY<c.top?c.top-e.clientY:e.clientY>c.bottom?e.clientY-c.bottom:0,dx=e.clientX<c.left?c.left-e.clientX:e.clientX>c.right?e.clientX-c.right:0,d=dy*4+dx;
    if(d<dm){dm=d;mejor=s}}
  return mejor&&dm<240?de(mejor):-1;
}
function vtMarcaDe(e){const x=e.target&&e.target.closest&&e.target.closest("[data-mid]")||(()=>{const y=document.elementFromPoint(e.clientX,e.clientY);return y&&y.closest?y.closest("[data-mid]"):null})();
  return x?vpTodas().find(m=>m.id===x.dataset.mid)||null:null}
function vtCentra(i,ini){const sec=VP.els.get(i);if(!sec)return;let el=null;
  for(const s of sec.querySelectorAll(".vt-c [data-o]")){if(+s.dataset.o>=ini){el=s;break}}
  if(el){VP.ignoraScroll=0;el.scrollIntoView({block:"center"})}}

/* ===================== PDF CON TUS SUBRAYADOS ===================== */
let PDFLIB_P=null;
function cargaPdfLib(){
  if(window.PDFLib)return Promise.resolve(window.PDFLib);
  if(!PDFLIB_P)PDFLIB_P=new Promise((ok,no)=>{const s=document.createElement("script");s.src="pdflib/pdf-lib.min.js";
    s.onload=()=>window.PDFLib?ok(window.PDFLib):no(new Error("No se ha podido cargar la herramienta de PDF."));
    s.onerror=()=>{PDFLIB_P=null;s.remove();no(new Error("No se ha podido cargar la herramienta de PDF. Comprueba la conexión y vuelve a probar."))};document.head.appendChild(s)});
  return PDFLIB_P;
}
// las cajas de un subrayado en las unidades del PDF (las de las anotaciones), trozo a trozo del texto
function vpCajasPDF(r,a,b){const out=[];
  for(const [ini,it] of r.items){const s=it.str||"",fin=ini+s.length;if(!s.length||fin<=a||ini>=b)continue;
    const tr=it.transform,h=Math.hypot(tr[2],tr[3])||Math.abs(tr[3])||10,w=it.width||0,f=k=>(k-ini)/Math.max(1,s.length);
    const x0=tr[4]+w*f(Math.max(a,ini)),x1=tr[4]+w*f(Math.min(b,fin));if(x1-x0<.3)continue;
    out.push({x0,x1,yb:tr[5]-h*.22,yt:tr[5]+h*.9})}
  return out}
const rgbDe=hex=>{const m=/^#?([0-9a-f]{6})$/i.exec(hex||"");if(!m)return [1,.84,.29];const n=parseInt(m[1],16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
async function pdfConSubrayados(L,bytes,porPag,textoDe){
  const pd=await L.PDFDocument.load(bytes,{ignoreEncryption:true,updateMetadata:false});
  if(pd.isEncrypted)throw new Error("Este PDF está protegido (cifrado): no se le pueden añadir los subrayados. Puedes sacar el resumen con tus subrayados desde «Resumen».");
  const ctx=pd.context,pages=pd.getPages(),N=x=>Math.round(x*100)/100;let n=0;
  for(const [i,l] of porPag){if(!l.length||i>=pages.length)continue;const r=await textoDe(i);
    for(const m of l){const q=vpCajasPDF(r,m.ini,m.fin);if(!q.length)continue;
      const lin=m.color==="linea",[cr,cg,cb]=rgbDe(colorInfo(m.color).css).map(N);
      const R=[N(Math.min(...q.map(b=>b.x0))-1),N(Math.min(...q.map(b=>b.yb))-1),N(Math.max(...q.map(b=>b.x1))+1),N(Math.max(...q.map(b=>b.yt))+1)];
      const quads=q.flatMap(b=>[b.x0,b.yt,b.x1,b.yt,b.x0,b.yb,b.x1,b.yb].map(N));
      const dib=q.map(b=>{const g=lin?Math.max(.8,(b.yt-b.yb)*.07):b.yt-b.yb;return `${N(b.x0)} ${N(b.yb)} ${N(b.x1-b.x0)} ${N(g)} re`}).join(" ");
      const ap=ctx.register(ctx.stream(`q /GS0 gs ${cr} ${cg} ${cb} rg ${dib} f Q`,{Type:"XObject",Subtype:"Form",BBox:R,
        Resources:{ExtGState:{GS0:{Type:"ExtGState",BM:lin?"Normal":"Multiply",CA:1,ca:1}}}}));
      const d={Type:"Annot",Subtype:lin?"Underline":"Highlight",Rect:R,QuadPoints:quads,C:[cr,cg,cb],CA:1,F:4,Border:[0,0,0],AP:{N:ap},
        T:L.PDFHexString.fromText("Biblioteca"),NM:L.PDFString.of("bib-"+String(m.id).replace(/[^\w-]/g,"")),M:L.PDFString.fromDate(new Date(m.fecha||Date.now()))};
      if((m.nota||"").trim())d.Contents=L.PDFHexString.fromText(m.nota.trim());
      pages[i].node.addAnnot(ctx.register(ctx.obj(d)));n++}}
  return {bytes:await pd.save({useObjectStreams:false}),n};
}
async function vpExportaPDF(btn){
  if(!VP.doc||!VP.id)return;const id=VP.id,m=VP.m;
  if(btn)btn.disabled=true;toast("Preparando el PDF con tus subrayados…");
  try{
    const L=await cargaPdfLib(),blob=await DB.get("archivos",id);if(!blob)throw new Error("No está el archivo de este PDF.");
    const {bytes,n}=await pdfConSubrayados(L,new Uint8Array(await blob.arrayBuffer()),VP.marcas,vpTexto);
    if(!n)throw new Error("No se ha podido situar ningún subrayado en las páginas.");
    const nom=String(m.titulo||"PDF").replace(/[\\/:*?"<>|#&'()]+/g," ").replace(/\s+/g," ").trim().slice(0,120)+" - con subrayados.pdf";
    await entregar(new Blob([bytes],{type:"application/pdf"}),nom);
  }catch(e){abrirHoja("No se ha podido preparar el PDF",`<p>${esc(e&&e.message||"Error desconocido")}</p>`,null)}
  finally{if(btn&&btn.isConnected)btn.disabled=false}
}
