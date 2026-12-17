/* Biblioteca · tarjeta de cita: una imagen (PNG) con la frase subrayada, el libro, el autor y la página, para compartir.
   © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   La imagen se dibuja en un <canvas> dentro del dispositivo; no se sube a ningún sitio. */
"use strict";
const TJ_FORMATOS={cuad:{w:1080,h:1080,n:"Cuadrada"},vert:{w:1080,h:1350,n:"Vertical"},hist:{w:1080,h:1920,n:"Historia"}};
const TJ_SERIF='ui-serif,"New York","Iowan Old Style",Georgia,serif',TJ_SANS='system-ui,-apple-system,"Helvetica Neue","Segoe UI",Arial,sans-serif';
const TJ_TEMAS={
  papel:{n:"Papel",bg:"#f4efe4",fg:"#2b2620",mut:"#6f6451",f:'Charter,"Bitstream Charter","Charis SIL",Georgia,serif'},
  claro:{n:"Claro",bg:"#ffffff",fg:"#1d1d1f",mut:"#5f5f66",f:TJ_SERIF},
  calma:{n:"Calma",bg:"#efe2c6",fg:"#3b2f1e",mut:"#6f5d41",f:'Palatino,"Palatino Linotype","Book Antiqua",Georgia,serif'},
  noche:{n:"Noche",bg:"#17171a",fg:"#f1efe9",mut:"#b0ada6",f:TJ_SERIF},
  color:{n:"Color",bg:null,fg:"#1b1b1d",mut:"#33333a",f:TJ_SERIF}
};
const tjEnvuelve=(g,texto,ancho)=>{
  const out=[];
  for(const par of String(texto).split(/\n/)){
    let l="";
    for(const w of par.split(/\s+/).filter(Boolean)){const t=l?l+" "+w:w;if(!l||g.measureText(t).width<=ancho)l=t;else{out.push(l);l=w}}
    out.push(l);
  }
  return out;
};
// recorta a «n» líneas poniendo puntos suspensivos si sobra texto
const tjRecorta=(g,lineas,n,ancho)=>{
  if(lineas.length<=n)return lineas;
  const r=lineas.slice(0,n);let u=r[n-1];
  while(u&&g.measureText(u+"…").width>ancho)u=u.replace(/\s*\S+$/,"");
  r[n-1]=(u||"")+"…";return r;
};
function tjDibuja(cv,d,o,img){
  const F=TJ_FORMATOS[o.fmt]||TJ_FORMATOS.cuad,W=F.w,H=F.h,g=cv.getContext("2d");
  cv.width=W;cv.height=H;
  const col=colorInfo(d.color),T=Object.assign({},TJ_TEMAS[o.tema]||TJ_TEMAS.papel);
  if(!T.bg)T.bg=col.css;
  g.fillStyle=T.bg;g.fillRect(0,0,W,H);
  const pad=Math.round(W*.09),ancho=W-2*pad-Math.round(W*.03);
  let aviso="";
  /* pie: portada, título, autor y página */
  const sPie=Math.round(W*.034),sAut=Math.round(W*.029);
  g.textBaseline="alphabetic";g.font=`700 ${sPie}px ${TJ_SANS}`;
  const hPor=img&&o.portada?Math.round(W*.15):0,anchoPie=W-2*pad-(hPor?Math.round(hPor*.68)+Math.round(W*.03):0);
  const tit=tjRecorta(g,tjEnvuelve(g,d.titulo,anchoPie),2,anchoPie);
  g.font=`400 ${sAut}px ${TJ_SANS}`;
  const sub=[d.autor,"pág. "+d.pag].filter(Boolean).join(" · "),subL=tjRecorta(g,tjEnvuelve(g,sub,anchoPie),2,anchoPie);
  const hTxt=tit.length*sPie*1.25+subL.length*sAut*1.3+Math.round(W*.01),hPie=Math.max(hTxt,hPor),yPie=H-pad-hPie;
  g.fillStyle=T.mut;g.globalAlpha=.45;g.fillRect(pad,yPie-Math.round(W*.04),W-2*pad,2);g.globalAlpha=1;
  let x0=pad;
  if(hPor){const w=Math.round(hPor*.68);g.save();g.shadowColor="rgba(0,0,0,.25)";g.shadowBlur=14;g.shadowOffsetY=4;g.drawImage(img,pad,yPie,w,hPor);g.restore();x0=pad+w+Math.round(W*.03)}
  let y=yPie+sPie;g.fillStyle=T.fg;g.font=`700 ${sPie}px ${TJ_SANS}`;
  tit.forEach(l=>{g.fillText(l,x0,y);y+=sPie*1.25});
  g.fillStyle=T.mut;g.font=`400 ${sAut}px ${TJ_SANS}`;y+=sAut*.1;
  subL.forEach(l=>{g.fillText(l,x0,y);y+=sAut*1.3});
  /* cita (y nota, si se pide): la letra más grande a la que todo cabe */
  const tope=pad+Math.round(W*.02),fondo=yPie-Math.round(W*.07),disp=fondo-tope,nota=o.nota&&d.nota?d.nota:"";
  const medir=s=>{
    g.font=`400 ${s}px ${T.f}`;const q=tjEnvuelve(g,"«"+d.texto+"»",ancho),lq=s*1.38;
    let n=[],ln=0;if(nota){const sn=Math.round(s*.56);g.font=`italic 400 ${sn}px ${T.f}`;n=tjEnvuelve(g,nota,ancho);ln=sn*1.4}
    return {s,q,lq,n,ln,h:q.length*lq+(n.length?Math.round(s*.7)+n.length*ln:0)};
  };
  let s=Math.round(W*.068),M=medir(s);
  while(M.h>disp&&s>Math.round(W*.034)){s-=2;M=medir(s)}
  if(M.h>disp){ // ni con la letra más pequeña cabe: se recorta
    const sn=Math.round(s*.56),nN=nota?Math.min(M.n.length,3):0,hN=nN?Math.round(s*.7)+nN*M.ln:0,nq=Math.max(1,Math.floor((disp-hN)/M.lq));
    g.font=`400 ${s}px ${T.f}`;M.q=tjRecorta(g,M.q,nq,ancho);if(nN){g.font=`italic 400 ${sn}px ${T.f}`;M.n=tjRecorta(g,M.n,nN,ancho)}
    M.h=M.q.length*M.lq+hN;aviso="La cita es larga y se ha recortado para que quepa.";
  }
  // cuando sobra sitio, el bloque se centra entre la parte de arriba y el pie
  let yb=tope+Math.max(0,(disp-M.h)/2);
  const xq=pad+Math.round(W*.03);
  // barra del color del subrayado
  g.fillStyle=o.tema==="color"?"rgba(0,0,0,.55)":col.css;
  g.fillRect(xq-Math.round(W*.03),yb,Math.round(W*.012),M.h);
  g.fillStyle=T.fg;g.font=`400 ${M.s}px ${T.f}`;
  let yy=yb+M.s*1.02;
  M.q.forEach(l=>{g.fillText(l,xq,yy);yy+=M.lq});
  if(M.n.length){
    yy+=Math.round(M.s*.7)-M.ln*.3;const sn=Math.round(M.s*.56);g.font=`italic 400 ${sn}px ${T.f}`;g.fillStyle=T.mut;
    M.n.forEach(l=>{g.fillText(l,xq,yy);yy+=M.ln});
  }
  return aviso;
}
async function tjImagen(blob){
  if(!blob)return null;
  return new Promise(ok=>{const u=URL.createObjectURL(blob),im=new Image();im.onload=()=>{ok({im,u})};im.onerror=()=>{URL.revokeObjectURL(u);ok(null)};im.src=u});
}
async function abrirTarjeta(d){
  const O=Object.assign({fmt:"cuad",tema:"papel",nota:true,portada:true},store.get("bib.tarjeta",{}));
  if(!TJ_FORMATOS[O.fmt])O.fmt="cuad";if(!TJ_TEMAS[O.tema])O.tema="papel";
  let por=null;
  const h=abrirHoja("Tarjeta de cita",`<canvas id="tj-cv" role="img" aria-label="Vista previa de la tarjeta con la cita"></canvas>
    <p class="hint" id="tj-av" role="status"></p>
    <div class="hint" id="tj-f">Formato</div>
    <div class="seg" role="group" aria-labelledby="tj-f">${Object.entries(TJ_FORMATOS).map(([k,f])=>`<button data-tjf="${k}" aria-pressed="${O.fmt===k}">${f.n}</button>`).join("")}</div>
    <div class="hint" id="tj-t" style="margin-top:.7rem">Estilo</div>
    <div class="colores mini tj-t" role="radiogroup" aria-labelledby="tj-t">${Object.entries(TJ_TEMAS).map(([k,t])=>`<button class="col" role="radio" aria-checked="${O.tema===k}" data-tjt="${k}"><i style="background:${t.bg||colorInfo(d.color).css};border:1px solid var(--line)"></i>${t.n}</button>`).join("")}</div>
    ${d.nota?`<label class="cita-f aa-neg"><input type="checkbox" id="tj-nota" ${O.nota?"checked":""}> Incluir mi nota</label>`:""}
    ${d.portada?`<label class="cita-f aa-neg"><input type="checkbox" id="tj-por" ${O.portada?"checked":""}> Incluir la portada del libro</label>`:""}`,
    `<div class="fila tj-b"><button class="btn primario" data-tj="compartir">Compartir imagen</button><button class="btn" data-tj="guardar">Guardar imagen</button></div>`,
    ()=>{if(por)URL.revokeObjectURL(por.u)});
  const cv=h.querySelector("#tj-cv");
  const pinta=()=>{
    const av=tjDibuja(cv,d,O,por&&por.im);
    h.querySelector("#tj-av").textContent=av;
    cv.setAttribute("aria-label",`Vista previa de la tarjeta: «${corto(d.texto,160)}», de ${d.titulo}${d.autor?", "+d.autor:""}, página ${d.pag}`);
  };
  pinta();
  if(d.portada)tjImagen(d.portada).then(r=>{if(!r)return;if(!h.isConnected){URL.revokeObjectURL(r.u);return}por=r;pinta()});
  const guarda=()=>store.set("bib.tarjeta",O);
  h.addEventListener("click",async e=>{
    const f=e.target.closest("[data-tjf]");if(f){O.fmt=f.dataset.tjf;h.querySelectorAll("[data-tjf]").forEach(b=>b.setAttribute("aria-pressed",b===f));guarda();pinta();return}
    const t=e.target.closest("[data-tjt]");if(t){O.tema=t.dataset.tjt;h.querySelectorAll("[data-tjt]").forEach(b=>b.setAttribute("aria-checked",b===t));guarda();pinta();return}
    const a=e.target.closest("[data-tj]");if(!a)return;
    pinta();
    const blob=await new Promise(ok=>cv.toBlob(ok,"image/png"));
    if(!blob){toast("No se ha podido hacer la imagen");return}
    const nombre=nombreCita(d.titulo,"png");
    if(a.dataset.tj==="compartir")await entregar(blob,nombre);
    else{const u=URL.createObjectURL(blob),l=document.createElement("a");l.href=u;l.download=nombre;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);toast("Imagen guardada: "+nombre)}
  });
  h.addEventListener("change",e=>{
    if(e.target.id==="tj-nota"){O.nota=e.target.checked;guarda();pinta()}
    else if(e.target.id==="tj-por"){O.portada=e.target.checked;guarda();pinta()}
  });
}
