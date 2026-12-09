/* Biblioteca · lector de páginas y subrayado con el dedo. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* El texto del capítulo se pinta en columnas CSS dentro de la propia página (sin iframes), así que:
   - cada página es una columna; pasar de página es mover el bloque de columnas;
   - NO se usa la selección de texto del sistema (por eso no sale ningún menú): al subrayar, el dedo arrastra sobre las palabras,
     se busca la palabra más cercana al dedo con las cajas de cada palabra y se pinta con la API de resaltado de CSS (CSS.highlights);
   - cada subrayado se guarda como posición dentro del texto del capítulo (inicio y fin). */
const COLORES=[
  {id:"amarillo",nombre:"Importante",css:"#ffd54a",fondo:"rgba(255,213,74,.55)",fondoN:"rgba(255,213,74,.38)"},
  {id:"verde",nombre:"Idea",css:"#6cc07a",fondo:"rgba(108,192,122,.45)",fondoN:"rgba(108,192,122,.34)"},
  {id:"rosa",nombre:"Duda",css:"#ff8fb1",fondo:"rgba(255,143,177,.48)",fondoN:"rgba(255,143,177,.36)"},
  {id:"azul",nombre:"Dato",css:"#6fb1ff",fondo:"rgba(111,177,255,.45)",fondoN:"rgba(111,177,255,.34)"},
  {id:"linea",nombre:"Subrayado",css:"#d9534f",fondo:"",fondoN:""}
];
const norm=s=>String(s||"").replace(/\s+/g," ").trim();

class Lector{
  constructor(o){
    this.stage=o.stage;this.view=o.view;this.cols=o.cols;this.safe=o.safe;this.cb=o.cb||{};
    this.libro=null;this.cap=-1;this.raiz=null;this.T=null;this.tok=null;this.urls=[];
    this.pag=0;this.trans=0;this.npag=1;this.W=300;this.H=500;this.gap=40;this.stride=340;this.vl=0;
    this.modo="off";this.color="amarillo";this.marcas=[];this.pref={fs:20,fuente:"serif",lh:1,margen:1,justificar:false};
    this.cc=null;this.pt=null;this.g=null;this.at=null;this.cargando=false;this.off=0;this.idioma="es";
    const v=this.view;
    v.addEventListener("pointerdown",e=>this.abajo(e));
    v.addEventListener("pointermove",e=>this.mueve(e));
    v.addEventListener("pointerup",e=>this.arriba(e));
    v.addEventListener("pointercancel",e=>this.cancela(e));
    ["selectstart","contextmenu","dragstart","gesturestart"].forEach(n=>v.addEventListener(n,e=>e.preventDefault()));
    // Si el sistema llegara a seleccionar algo, se quita al instante (así no hay manijas ni menú)
    document.addEventListener("selectionchange",()=>{if(!this.activo())return;const s=getSelection();if(s&&!s.isCollapsed)s.removeAllRanges()});
  }
  activo(){return !document.getElementById("lector").hidden}

  /* ---------- ajustes y medidas ---------- */
  aplicarPref(p,mantener=true){
    const off=mantener&&this.tok?this.offActual():0;
    Object.assign(this.pref,p||{});
    const c=this.cols.style,q=this.pref;
    c.setProperty("--fs",q.fs+"px");
    c.setProperty("--lh",[1.4,1.6,1.85][q.lh]||1.6);
    c.setProperty("--lf",q.fuente==="sans"?'system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif':'ui-serif,"New York","Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif');
    c.setProperty("--al",q.justificar?"justify":"left");
    if(this.raiz){this.maqueta();this.pag=this.paginaDe(off);this.mover(false);this.pintar();this.emitir()}
  }
  medidas(){
    const r=this.stage.getBoundingClientRect(),s=this.safe();
    const mx=[16,28,44][this.pref.margen]||28;
    const top=Math.max(s.t,10)+34,bot=Math.max(s.b,6)+112; // deja sitio a la barra de colores: nunca tapa texto que se pueda subrayar
    let W=Math.floor(r.width-2*mx-s.l-s.r);const maxW=Math.max(420,this.pref.fs*36);
    let izq=mx+s.l;if(W>maxW){izq+=Math.floor((W-maxW)/2);W=maxW}
    const H=Math.floor(r.height-top-bot);
    this.W=Math.max(120,W);this.H=Math.max(160,H);this.gap=Math.max(2*mx,40);this.stride=this.W+this.gap;
    const v=this.view.style;v.left=izq+"px";v.top=top+"px";v.width=this.W+"px";v.height=this.H+"px";
  }
  maqueta(){
    this.medidas();
    const c=this.cols.style;
    c.transition="none";c.width=this.W+"px";c.height=this.H+"px";c.columnWidth=this.W+"px";c.columnGap=this.gap+"px";
    c.setProperty("--vh",Math.floor(this.H*0.92)+"px");c.setProperty("--vw",this.W+"px");
    this.cols.style.transform="translateX(0)";this.trans=0;
    this.vl=this.view.getBoundingClientRect().left;
    const sw=this.cols.scrollWidth;
    this.npag=Math.max(1,Math.round((sw+this.gap)/this.stride));
    this.cc=new Int32Array(this.tok?this.tok.len:0).fill(-2);this.pt=null;
    this.vista=null;
  }

  /* ---------- carga de capítulos ---------- */
  async abrir(libro,idioma){this.libro=libro;this.idioma=idioma||"es";this.cols.lang=this.idioma;this.cap=-1}
  liberar(){this.urls.forEach(u=>URL.revokeObjectURL(u));this.urls=[]}
  async irACap(i,dest){
    if(!this.libro||i<0||i>=this.libro.spine.length||this.cargando)return false;
    this.cargando=true;
    try{
      const {raiz,urls}=await EPUB.capitulo(this.libro,i,true);
      this.liberar();this.urls=urls;
      this.cols.replaceChildren(raiz);this.raiz=raiz;this.cap=i;
      this.T=EPUB.textoNodos(raiz);this.Tt=null;this.tokenizar();
      const imgs=[...raiz.getElementsByTagName("img")];
      await Promise.all(imgs.map(im=>im.decode?im.decode().catch(()=>{}):Promise.resolve()));
      raiz.classList.toggle("solo-img",this.T.total<30&&imgs.length>0);
      this.maqueta();
      let p=0;
      if(dest==="fin")p=this.npag-1;
      else if(dest&&dest.frag!=null)p=this.paginaDe(EPUB.posicionDeId(this.T,raiz,dest.frag));
      else if(dest&&dest.off!=null)p=this.paginaDe(dest.off);
      this.pag=Math.max(0,Math.min(this.npag-1,p));
      this.mover(false);
      this.setMarcas(this.cb.marcasDe?this.cb.marcasDe(i):[]);
      this.emitir();
    }finally{this.cargando=false}
    return true;
  }
  tokenizar(){
    const s=[],e=[],n=[],re=/\S+/g;
    this.T.nodos.forEach((nd,k)=>{const base=this.T.ini[k],d=nd.data;let m;re.lastIndex=0;while((m=re.exec(d))){s.push(base+m.index);e.push(base+m.index+m[0].length);n.push(k)}});
    this.tok={s,e,n,len:s.length};
    // «bloque» de cada nodo de texto: al unir texto de dos bloques (párrafo, título…) se pone un espacio
    const bk=new Int32Array(this.T.nodos.length),BLQ="P,DIV,LI,H1,H2,H3,H4,H5,H6,BLOCKQUOTE,TD,TH,DT,DD,PRE,FIGCAPTION,CAPTION,TR,UL,OL,TABLE,SECTION";
    const w=document.createTreeWalker(this.raiz,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    let k=0,x,b=0,ult=null;
    while((x=w.nextNode())){
      if(x.nodeType===1){if(x.tagName==="BR"||x.tagName==="HR"||x.tagName==="IMG")b++;continue}
      const bl=x.parentElement&&x.parentElement.closest(BLQ);if(bl!==ult){b++;ult=bl}
      bk[k++]=b;
    }
    this.bk=bk;
  }
  texto(){return this.Tt||(this.Tt=this.T.texto())}
  sacar(a,b){
    const T=this.T;let lo=0,hi=T.ini.length-1;
    while(lo<hi){const m=(lo+hi+1)>>1;if(T.ini[m]<=a)lo=m;else hi=m-1}
    let t="",prev=-1;
    for(let k=lo;k<T.nodos.length&&T.ini[k]<b;k++){
      const d=T.nodos[k].data,piece=d.slice(Math.max(0,a-T.ini[k]),Math.max(0,b-T.ini[k]));
      if(!piece)continue;
      if(prev>=0&&this.bk[k]!==prev)t+=" ";
      t+=piece;prev=this.bk[k];
    }
    return norm(t);
  }
  recortar(a,b){const t=this.texto();while(a<b&&/\s/.test(t[a]))a++;while(b>a&&/\s/.test(t[b-1]))b--;return [a,b]}

  /* ---------- posiciones ---------- */
  rangoOff(a,b){
    const T=this.T,f=x=>{let lo=0,hi=T.ini.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(T.ini[m]<=x)lo=m;else hi=m-1}return lo};
    const r=document.createRange(),k=f(a),k2=f(Math.max(a,b-1));
    r.setStart(T.nodos[k],Math.max(0,Math.min(T.nodos[k].data.length,a-T.ini[k])));
    r.setEnd(T.nodos[k2],Math.max(0,Math.min(T.nodos[k2].data.length,b-T.ini[k2])));
    return r;
  }
  rangoTok(i){const k=this.tok.n[i],base=this.T.ini[k],r=document.createRange();r.setStart(this.T.nodos[k],this.tok.s[i]-base);r.setEnd(this.T.nodos[k],this.tok.e[i]-base);return r}
  col(i){
    if(this.cc[i]!==-2)return this.cc[i];
    const rs=this.rangoTok(i).getClientRects();
    if(!rs.length){this.cc[i]=-1;return -1}
    return (this.cc[i]=Math.max(0,Math.floor((rs[0].left-this.vl+this.trans*this.stride+1)/this.stride)));
  }
  colFw(i){for(let k=i;k<Math.min(this.tok.len,i+60);k++){const c=this.col(k);if(c>=0)return c}return 1e9}
  primeroEn(p){
    let lo=0,hi=this.tok.len;
    while(lo<hi){const m=(lo+hi)>>1;if(this.colFw(m)>=p)hi=m;else lo=m+1}
    return lo;
  }
  offActual(){
    if(!this.tok)return 0;
    const i=this.primeroEn(this.pag);
    return i<this.tok.len&&this.colFw(i)===this.pag?this.tok.s[i]:(this.off||0);
  }
  paginaDe(off){
    if(!this.tok||!this.tok.len)return 0;
    let lo=0,hi=this.tok.len-1;while(lo<hi){const m=(lo+hi+1)>>1;if(this.tok.s[m]<=off)lo=m;else hi=m-1}
    const c=this.colFw(lo);return Math.max(0,Math.min(this.npag-1,c>=1e9?0:c));
  }
  porcentajeCap(){return this.npag>1?this.pag/(this.npag-1):1}

  /* ---------- páginas ---------- */
  mover(anima){
    const c=this.cols.style;
    c.transition=anima&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"transform .2s ease":"none";
    c.transform="translateX("+(-this.pag*this.stride)+"px)";this.trans=this.pag;
    this.pt=null;this.vl=this.view.getBoundingClientRect().left;
  }
  async sig(){
    if(this.pag<this.npag-1){this.pag++;this.mover(true);this.emitir();return true}
    if(this.cap+1>=this.libro.spine.length){if(this.cb.fin)this.cb.fin();return false}
    return this.irACap(this.cap+1,"ini");
  }
  async ant(){
    if(this.pag>0){this.pag--;this.mover(true);this.emitir();return true}
    return this.irACap(this.cap-1,"fin");
  }
  irAOff(off){this.pag=this.paginaDe(off);this.mover(false);this.emitir()}
  async irRuta(ruta,frag){
    const i=this.libro.spine.findIndex(m=>m.href===ruta);if(i<0)return false;
    if(i===this.cap){this.irAOff(EPUB.posicionDeId(this.T,this.raiz,frag));return true}
    return this.irACap(i,{frag});
  }
  emitir(){
    const off=this.offActual();this.off=off;this.pintar();
    if(this.cb.pagina)this.cb.pagina({cap:this.cap,pag:this.pag,npag:this.npag,off});
  }

  /* ---------- subrayados ---------- */
  setMarcas(lista){
    const tx=this.texto();
    this.marcas=lista.map(m=>{
      const x=Object.assign({},m);
      if(this.sacar(m.ini,m.fin)===m.texto){x._i=m.ini;x._f=m.fin}
      else{ // el texto ya no está donde se guardó: se busca en el capítulo
        const pal=m.texto.split(" ").filter(Boolean).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
        let best=null;
        if(pal.length){const re=new RegExp(pal.join("\\s+"),"g");let r;while((r=re.exec(tx))){if(!best||Math.abs(r.index-m.ini)<Math.abs(best.index-m.ini))best=r;if(r.index>m.ini+5e5)break}}
        if(best){x._i=best.index;x._f=best.index+best[0].length}else{x._i=null;x._f=null}
      }
      return x;
    });
    this.pintar();
  }
  pintar(borrador){
    if(!(window.CSS&&CSS.highlights&&window.Highlight))return;
    const por={};COLORES.forEach(c=>{por[c.id]=[]});por.borrar=[];
    this.marcas.forEach(m=>{if(m._i!=null&&m._f>m._i)(por[m.color]||por.amarillo).push(this.rangoOff(m._i,m._f))});
    if(borrador&&borrador.fin>borrador.ini)(borrador.borrar?por.borrar:(por[borrador.color]||por.amarillo)).push(this.rangoOff(borrador.ini,borrador.fin));
    Object.keys(por).forEach(k=>{if(por[k].length)CSS.highlights.set("m-"+k,new Highlight(...por[k]));else CSS.highlights.delete("m-"+k)});
  }
  limpiarPintura(){if(window.CSS&&CSS.highlights)["borrar",...COLORES.map(c=>c.id)].forEach(k=>CSS.highlights.delete("m-"+k))}
  marcaEn(off){return this.marcas.find(m=>m._i!=null&&off>=m._i&&off<m._f)||null}

  /* ---------- palabra más cercana al dedo ---------- */
  fichas(){
    if(this.pt&&this.pt.k===this.cap+":"+this.pag)return this.pt.l;
    const l=[];let i=this.primeroEn(this.pag);
    while(i<this.tok.len){const c=this.colFw(i);if(c!==this.pag)break;
      const rs=[...this.rangoTok(i).getClientRects()];if(rs.length)l.push({i,r:rs});i++}
    this.pt={k:this.cap+":"+this.pag,l};return l;
  }
  cercano(x,y){
    let mejor=null,md=1e12;
    for(const f of this.fichas()){for(const r of f.r){
      const dx=Math.max(r.left-x,0,x-r.right),dy=Math.max(r.top-y,0,y-r.bottom),d=dx*dx+4*dy*dy;
      if(d<md){md=d;mejor=f.i}}}
    return mejor==null?null:{i:mejor,d:Math.sqrt(md)};
  }
  dentro(x,y){ // ¿hay una palabra justo bajo el dedo (a menos de 14 px)?
    const h=this.cercano(x,y);return h&&h.d<=14?h:null;
  }

  /* ---------- el dedo ---------- */
  abajo(e){
    if(e.button>0||this.cargando||!this.tok)return;
    try{this.view.setPointerCapture(e.pointerId)}catch(_){}
    this.vl=this.view.getBoundingClientRect().left;
    this.giros=0;
    this.g={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,mov:false,a:null,sel:null,id:e.pointerId};
    if(this.modo!=="off"){const h=this.cercano(e.clientX,e.clientY);if(h&&h.d<110)this.g.a=h.i}
    if(e.pointerType!=="mouse")e.preventDefault();
  }
  mueve(e){
    const g=this.g;if(!g||e.pointerId!==g.id)return;
    g.x=e.clientX;g.y=e.clientY;
    if(!g.mov&&Math.hypot(g.x-g.x0,g.y-g.y0)>9)g.mov=true;
    if(this.modo!=="off"&&g.mov&&g.a!=null){this.actualizaSel();this.vigilaBorde()}
  }
  actualizaSel(){
    const g=this.g,h=this.cercano(g.x,g.y);if(!h||!this.tok)return;
    const i0=Math.min(g.a,h.i),i1=Math.max(g.a,h.i);g.sel=[i0,i1];
    this.pintar({ini:this.tok.s[i0],fin:this.tok.e[i1],color:this.color,borrar:this.modo==="borrar"});
  }
  vigilaBorde(){
    const g=this.g;if(!g)return;const r=this.view.getBoundingClientRect();
    const d=g.x>r.right-26?1:(g.x<r.left+26?-1:0);
    if(!d){clearTimeout(this.at);this.at=null;return}
    if(this.at)return;
    const espera=this.giros?950:520;
    this.at=setTimeout(async()=>{
      this.at=null;const g2=this.g;if(!g2||g2.a==null)return;
      const r2=this.view.getBoundingClientRect();const d2=g2.x>r2.right-26?1:(g2.x<r2.left+26?-1:0);
      if(d2!==d)return;
      if(d>0&&this.pag<this.npag-1){this.pag++;this.mover(true)}else if(d<0&&this.pag>0){this.pag--;this.mover(true)}else return;
      this.giros=(this.giros||0)+1;
      await new Promise(r=>setTimeout(r,230));
      this.emitir();if(this.g){this.actualizaSel();this.vigilaBorde()}
    },espera);
  }
  cancela(){clearTimeout(this.at);this.at=null;this.g=null;this.pintar()}
  async arriba(e){
    const g=this.g;if(!g||e.pointerId!==g.id)return;
    clearTimeout(this.at);this.at=null;this.g=null;
    try{this.view.releasePointerCapture(e.pointerId)}catch(_){}
    const x=e.clientX,y=e.clientY,dx=x-g.x0,dy=y-g.y0;
    // Subrayar o borrar con el dedo
    if(this.modo!=="off"&&g.mov&&g.sel){
      const ini=this.tok.s[g.sel[0]],fin=this.tok.e[g.sel[1]];
      if(this.cb.aplicar)this.cb.aplicar(this.cap,ini,fin,this.modo==="borrar"?null:this.color);
      this.pintar();return;
    }
    if(this.modo!=="off"&&g.mov){this.pintar();return}
    // Un toque o un deslizamiento en modo lectura
    if(g.mov&&this.modo==="off"){
      if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.4){if(dx<0)this.sig();else this.ant()}
      return;
    }
    if(g.mov)return;
    // toque
    const el=document.elementFromPoint(x,y),a=el&&el.closest&&el.closest("a");
    if(a&&this.cb.enlace){this.cb.enlace(a);return}
    const h=this.dentro(x,y);
    if(h){const m=this.marcaEn(this.tok.s[h.i]);if(m){if(this.cb.toqueMarca)this.cb.toqueMarca(m);return}}
    if(this.modo!=="off")return;
    const st=this.stage.getBoundingClientRect(),f=(x-st.left)/st.width;
    if(f<0.28)this.ant();else if(f>0.72)this.sig();else if(this.cb.centro)this.cb.centro();
  }
}
