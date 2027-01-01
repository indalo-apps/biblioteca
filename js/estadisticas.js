/* Biblioteca · estadísticas y «Tu año leyendo» (3.8). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Todo sale de lo que ya guarda la app en este dispositivo (y viaja con la copia y la sincronización): los minutos de cada día
   (bib.lectura), la fecha en que se terminó cada libro y la fecha de cada subrayado. No se envía nada a ningún sitio.
   Nada depende solo del color: los días leídos son puntos que crecen con los minutos, y cada barra lleva su número. */
"use strict";
const MESES_C=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const MESES_L=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const ES={anio:new Date().getFullYear(),marcas:null};
const estMin=s=>Math.round((s||0)/60);
function estHoras(s){const m=estMin(s);if(m<60)return m+" min";const h=Math.floor(m/60),r=m%60;return h+" h"+(r?" "+r+" min":"")}
const estN=(n,uno,varios)=>`${n.toLocaleString("es-ES")} ${n===1?uno:varios}`;
/* los números de un año */
function estDatos(anio,marcas){
  const dias=LECT.dias(),pre=anio+"-";
  const ks=Object.keys(dias).filter(k=>k.startsWith(pre)&&dias[k]>0).sort();
  const porMes=Array(12).fill(0);let total=0,mejorDia=null;
  for(const k of ks){const s=dias[k];porMes[+k.slice(5,7)-1]+=s;total+=s;if(!mejorDia||s>dias[mejorDia])mejorDia=k}
  // la racha más larga del año: días seguidos con al menos un minuto
  let racha=0,act=0,prev=null;
  for(const k of ks){if(dias[k]<60){act=0;prev=null;continue}const d=new Date(k+"T12:00:00");act=prev&&(d-prev)/864e5<1.5?act+1:1;prev=d;racha=Math.max(racha,act)}
  const term=LIBROS.filter(m=>m.terminado&&new Date(m.terminado).getFullYear()===anio).sort((a,b)=>a.terminado-b.terminado);
  const termMes=Array(12).fill(0);term.forEach(m=>termMes[new Date(m.terminado).getMonth()]++);
  const ids=new Set(LIBROS.map(l=>l.id)),ms=(marcas||[]).filter(m=>ids.has(m.libro)&&m.fecha&&new Date(m.fecha).getFullYear()===anio);
  const subMes=Array(12).fill(0),porLibro=new Map();let notas=0;
  for(const m of ms){subMes[new Date(m.fecha).getMonth()]++;porLibro.set(m.libro,(porLibro.get(m.libro)||0)+1);if(String(m.nota||"").trim())notas++}
  const libSub=[...porLibro.entries()].sort((a,b)=>b[1]-a[1]).map(([id,n])=>({m:LIBROS.find(l=>l.id===id),n})).filter(x=>x.m);
  const porAutor=new Map();
  for(const {m,n} of libSub){const a=String(m.autor||"").trim();if(!a)continue;const x=porAutor.get(a)||{a,n:0,libros:new Set()};x.n+=n;x.libros.add(m.id);porAutor.set(a,x)}
  for(const m of term){const a=String(m.autor||"").trim();if(!a)continue;const x=porAutor.get(a)||{a,n:0,libros:new Set()};x.libros.add(m.id);porAutor.set(a,x)}
  const autores=[...porAutor.values()].sort((a,b)=>b.libros.size-a.libros.size||b.n-a.n).slice(0,5);
  return {anio,dias,ks,porMes,total,mejorDia,racha,term,termMes,subs:ms.length,subMes,notas,libSub:libSub.slice(0,5),autores,diasLeidos:ks.filter(k=>dias[k]>=60).length};
}
function estAnios(marcas){
  const a=new Set([new Date().getFullYear()]);
  Object.keys(LECT.dias()).forEach(k=>a.add(+k.slice(0,4)));
  LIBROS.forEach(m=>{if(m.terminado)a.add(new Date(m.terminado).getFullYear())});
  (marcas||[]).forEach(m=>{if(m.fecha)a.add(new Date(m.fecha).getFullYear())});
  return [...a].filter(x=>x>1990&&x<3000).sort();
}
/* barras de los doce meses, con su número encima (en minutos u horas, libros o subrayados) */
function estBarras(vals,fmt,nombre){
  const mx=Math.max(1,...vals),W=360,H=150,bw=W/12;
  return `<svg class="est-bar" viewBox="0 0 ${W} ${H+34}" role="img" aria-label="${esc(nombre)}: ${vals.map((v,i)=>MESES_L[i]+" "+fmt(v)).join(", ")}">
    ${vals.map((v,i)=>{const h=v?Math.max(3,Math.round(H*v/mx)):0,x=i*bw+bw*.18,w=bw*.64;
      return `${h?`<rect x="${x.toFixed(1)}" y="${H-h+14}" width="${w.toFixed(1)}" height="${h}" rx="3"/>`:`<rect class="cero" x="${x.toFixed(1)}" y="${H+12}" width="${w.toFixed(1)}" height="2"/>`}
      ${v?`<text class="v" x="${(i*bw+bw/2).toFixed(1)}" y="${H-h+10}">${esc(fmt(v,true))}</text>`:""}<text class="m" x="${(i*bw+bw/2).toFixed(1)}" y="${H+30}">${MESES_C[i]}</text>`}).join("")}</svg>`;
}
/* el calendario del año: un punto por día que crece con los minutos leídos (sin color que distinguir) */
function estCalendario(d){
  const ini=new Date(d.anio,0,1),fin=new Date(d.anio,11,31),desp=(ini.getDay()+6)%7,cs=16,pad=22;
  const nd=Math.round((fin-ini)/864e5)+1,sem=Math.ceil((nd+desp)/7);
  const nivel=s=>{const m=s/60;return !m?0:m<10?1:m<30?2:m<60?3:4};
  const r=[0,2.6,4,5.4,7];let cel="",mesT="";
  for(let i=0;i<nd;i++){const f=new Date(d.anio,0,1+i),k=hoyK(f),s=d.dias[k]||0,n=nivel(s),c=Math.floor((i+desp)/7),f7=(i+desp)%7;
    const x=pad+c*cs+cs/2,y=14+f7*cs+cs/2;
    cel+=n?`<circle cx="${x}" cy="${y}" r="${r[n]}"><title>${f.getDate()} de ${MESES_L[f.getMonth()]}: ${estMin(s)} min</title></circle>`:`<circle class="nada" cx="${x}" cy="${y}" r="1.4"/>`;
    if(f.getDate()===1)mesT+=`<text x="${pad+c*cs+2}" y="10">${MESES_C[f.getMonth()]}</text>`}
  const dn=["L","","X","","V","",""].map((t,i)=>t?`<text class="dn" x="2" y="${14+i*cs+cs/2+4}">${t}</text>`:"").join("");
  return `<div class="est-cal" tabindex="0" role="region" aria-label="Calendario de días leídos (se desplaza de lado)"><svg viewBox="0 0 ${pad+sem*cs+4} ${14+7*cs+2}" role="img" aria-label="Días leídos en ${d.anio}: ${d.ks.length} días con lectura">${mesT}${dn}${cel}</svg></div>
    <p class="est-ley" aria-hidden="true"><span>Menos</span>${[1,2,3,4].map(n=>`<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="${r[n]}"/></svg>`).join("")}<span>Más</span><span class="est-ley-t">(menos de 10 min, 10–29, 30–59, una hora o más)</span></p>`;
}
function estPortadaMini(m){const u=typeof pdfDeTexto==="function"&&pdfDeTexto(m)?"":urlPortada(m);return u?`<img src="${u}" alt="">`:`<i class="falsa-m" style="background:${colorDe(m.id)}"></i>`}
function estHTML(d,anios){
  const i=anios.indexOf(d.anio),hayAnt=i>0,haySig=i>=0&&i<anios.length-1;
  const nada=!d.total&&!d.term.length&&!d.subs;
  const cifra=(n,t,s)=>`<div class="est-k"><b>${n}</b><span>${t}</span>${s?`<small>${s}</small>`:""}</div>`;
  const md=d.mejorDia?new Date(d.mejorDia+"T12:00:00"):null;
  return `<div class="est-anio fila"><button class="btn icono redondo" data-est-a="-1" aria-label="Año anterior"${hayAnt?"":" disabled"}><span data-i="atras"></span></button><h3 aria-live="polite">${d.anio}</h3><button class="btn icono redondo" data-est-a="1" aria-label="Año siguiente"${haySig?"":" disabled"}><span data-i="adelante"></span></button></div>
  ${nada?`<p class="hint">En ${d.anio} todavía no hay lectura apuntada en este dispositivo. El tiempo cuenta mientras tienes un libro abierto y vas pasando páginas.</p>`:`
  <div class="est-ks">${cifra(estMin(d.total)>=600?Math.round(estMin(d.total)/60)+" h":estHoras(d.total),"leyendo")}${cifra(d.term.length,d.term.length===1?"libro terminado":"libros terminados")}${cifra(d.diasLeidos,d.diasLeidos===1?"día leído":"días leídos",d.racha>1?`la racha más larga, ${d.racha} días`:"")}${cifra(d.subs.toLocaleString("es-ES"),d.subs===1?"subrayado":"subrayados",d.notas?estN(d.notas,"con nota","con nota"):"")}</div>
  ${d.diasLeidos?`<p class="hint">De media, ${estHoras(d.total/Math.max(1,d.diasLeidos))} cada día que lees.${md?` El día que más: el ${md.getDate()} de ${MESES_L[md.getMonth()]}, ${estHoras(d.dias[d.mejorDia])}.`:""}</p>`:""}
  <h3 class="est-h">Días leídos</h3>${estCalendario(d)}
  <h3 class="est-h">Tiempo de lectura por mes</h3>${estBarras(d.porMes,(s,c)=>{const m=estMin(s);return c?(m>=60?Math.round(m/60)+"h":m+"′"):estHoras(s)},"Tiempo de lectura por mes")}
  ${d.term.length?`<h3 class="est-h">Libros terminados</h3>${estBarras(d.termMes,v=>String(v),"Libros terminados por mes")}
    <ul class="est-libros">${d.term.map(m=>`<li><button class="fila-m" data-est-abrir="${esc(m.id)}" aria-label="Abrir «${esc(m.titulo)}»">${estPortadaMini(m)}<span><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}${m.autor?" · ":""}${new Date(m.terminado).getDate()} de ${MESES_L[new Date(m.terminado).getMonth()]}</small></span></button></li>`).join("")}</ul>`:""}
  ${d.subs?`<h3 class="est-h">Subrayados por mes</h3>${estBarras(d.subMes,v=>String(v),"Subrayados por mes")}`:""}
  ${d.libSub.length?`<h3 class="est-h">Libros más subrayados</h3><ol class="est-top">${d.libSub.map(x=>`<li><span>${esc(x.m.titulo)}</span><b>${x.n}</b></li>`).join("")}</ol>`:""}
  ${d.autores.length?`<h3 class="est-h">Autores del año</h3><ol class="est-top">${d.autores.map(x=>`<li><span>${esc(x.a)}</span><b>${estN(x.libros.size,"libro","libros")}${x.n?" · "+estN(x.n,"subrayado","subrayados"):""}</b></li>`).join("")}</ol>`:""}`}
  <p class="hint">Los minutos son los de este dispositivo y los que llegan de los demás con la sincronización o la copia.</p>`;
}
/* 3.32: el año que se enseña al abrir: el actual, o el último con algo apuntado si el actual está vacío (los primeros días de enero) */
function estAnioInicial(marcas){
  const hoy=new Date().getFullYear(),hay=a=>{const d=estDatos(a,marcas);return d.total||d.term.length||d.subs};
  return hay(hoy)?hoy:estAnios(marcas).filter(a=>a<hoy).reverse().find(hay)||hoy;
}
/* 3.32: en enero, Inicio ofrece el resumen del año que acaba de terminar, hasta que se cierra con el aspa */
function estAnioAviso(){
  const h=new Date(),a=h.getFullYear()-1,d=LECT.dias();if(h.getMonth()!==0||store.get("bib.anio-visto",0)>=a)return "";
  const de=t=>!!t&&new Date(t).getFullYear()===a;
  if(!Object.keys(d).some(k=>k.startsWith(a+"-")&&d[k]>=60)&&!LIBROS.some(m=>de(m.terminado)||(de(m.ultimo)&&NMARC.get(m.id))))return "";
  return `<section class="ini-sec ini-anio" aria-labelledby="h-anio"><span class="ini-anio-i" data-i="grafica"></span><div><h2 id="h-anio">Tu año leyendo ${a}</h2><p>Lo que leíste, terminaste y subrayaste, en cifras y en una imagen para compartir.</p><button class="btn primario" data-ini="anio">Ver ${a}</button></div><button class="btn icono x" data-ini="anio-x" aria-label="Quitar «Tu año leyendo ${a}» de Inicio">✕</button></section>`;
}
async function abrirEstadisticas(anio){
  if(!ES.marcas){try{ES.marcas=await DB.todos("marcas")}catch(e){ES.marcas=[]}}
  ES.anio=anio||estAnioInicial(ES.marcas);
  const pinta=()=>{const c=h.querySelector("#est");const d=estDatos(ES.anio,ES.marcas);c.innerHTML=estHTML(d,estAnios(ES.marcas));iconos(c);
    const cal=c.querySelector(".est-cal"),ult=cal&&[...cal.querySelectorAll("circle:not(.nada)")].pop();if(ult)cal.scrollLeft=+ult.getAttribute("cx")-cal.clientWidth*.7;   // 3.23: el calendario se abre por lo último leído

    h.querySelector("[data-est=tarjeta]").textContent=`Tu año leyendo ${ES.anio}`};
  const h=abrirHoja("Estadísticas",`<div id="est"></div>`,`<div class="fila"><button class="btn primario" data-est="tarjeta">Tu año leyendo</button><button class="btn" data-est="cifras">Tus subrayados en cifras</button></div>`,()=>{ES.marcas=null},{clase:"hoja-est"});
  pinta();
  h.addEventListener("click",async e=>{
    const a=e.target.closest("[data-est-a]");if(a&&!a.disabled){const l=estAnios(ES.marcas),i=l.indexOf(ES.anio)+ +a.dataset.estA;if(l[i]){ES.anio=l[i];pinta();h.querySelector(`[data-est-a="${a.dataset.estA}"]`)?.focus()}return}
    const ab=e.target.closest("[data-est-abrir]");if(ab){cerrarHoja();abrirLibro(ab.dataset.estAbrir);return}
    if(e.target.closest("[data-est=tarjeta]"))return abrirAnioLeyendo(ES.anio);
    if(e.target.closest("[data-est=cifras]")&&typeof abrirCifras==="function")return abrirCifras();   // 3.17
  });
}
/* ---------- «Tu año leyendo»: una imagen para guardar o compartir ---------- */
function estCargaImg(u){return new Promise(ok=>{if(!u)return ok(null);const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=u})}
async function estDibujaAnio(cv,d,tema){
  const T=TJ_TEMAS[tema]||TJ_TEMAS.papel,W=1080,H=1350;cv.width=W;cv.height=H;const g=cv.getContext("2d");
  g.fillStyle=T.bg;g.fillRect(0,0,W,H);g.fillStyle=T.fg;g.textBaseline="alphabetic";
  const M=90;
  g.font=`600 34px ${TJ_SANS}`;g.fillStyle=T.mut;g.fillText("MI AÑO LEYENDO",M,150);
  g.font=`700 150px ${T.f}`;g.fillStyle=T.fg;g.fillText(String(d.anio),M,290);
  g.strokeStyle=T.mut;g.globalAlpha=.35;g.lineWidth=2;g.beginPath();g.moveTo(M,340);g.lineTo(W-M,340);g.stroke();g.globalAlpha=1;
  const ks=[[estMin(d.total)>=600?Math.round(estMin(d.total)/60)+" h":estHoras(d.total).replace(" min","′").replace(" h","h"),"leyendo"],[String(d.term.length),d.term.length===1?"libro terminado":"libros terminados"],[String(d.diasLeidos),d.diasLeidos===1?"día leído":"días leídos"],[d.subs.toLocaleString("es-ES"),d.subs===1?"subrayado":"subrayados"]];
  ks.forEach(([n,t],i)=>{const x=M+(i%2)*((W-2*M)/2),y=450+Math.floor(i/2)*190;
    g.fillStyle=T.fg;g.font=`700 92px ${T.f}`;g.fillText(n,x,y);g.fillStyle=T.mut;g.font=`500 34px ${TJ_SANS}`;g.fillText(t,x,y+50)});
  // portadas de lo terminado (hasta ocho)
  const lib=d.term.slice(-8);let y0=880;
  if(lib.length){g.fillStyle=T.mut;g.font=`600 30px ${TJ_SANS}`;g.fillText("TERMINADOS",M,y0);
    const pw=Math.min(180,((W-2*M)-(Math.min(lib.length,4)-1)*24)/Math.min(lib.length,4)),ph=pw*1.5,fila=lib.length>4?2:1,esc2=fila===2?.62:1;
    const w2=pw*esc2,h2=ph*esc2,porF=fila===2?Math.ceil(lib.length/2):lib.length;
    for(let i=0;i<lib.length;i++){const m=lib[i],c=i%porF,f=Math.floor(i/porF),x=M+c*(w2+20),y=y0+30+f*(h2+20);
      const im=await estCargaImg(typeof pdfDeTexto==="function"&&pdfDeTexto(m)?"":urlPortada(m));
      g.save();g.shadowColor="rgba(0,0,0,.25)";g.shadowBlur=14;g.shadowOffsetY=6;
      if(im){const k=Math.max(w2/im.width,h2/im.height),iw=im.width*k,ih=im.height*k;g.beginPath();g.rect(x,y,w2,h2);g.fillStyle=T.bg;g.fill();g.shadowColor="transparent";g.clip();g.drawImage(im,x+(w2-iw)/2,y+(h2-ih)/2,iw,ih)}
      else{g.fillStyle=colorDe(m.id);g.fillRect(x,y,w2,h2);g.shadowColor="transparent";g.fillStyle="#fff";g.font=`600 ${Math.round(w2/8)}px ${T.f}`;tjRecorta(g,tjEnvuelve(g,m.titulo,w2-20),4,w2-20).forEach((l,j)=>g.fillText(l,x+10,y+16+Math.round(w2/8)*(j+1)))}
      g.restore()}}
  else if(d.libSub.length){g.fillStyle=T.mut;g.font=`600 30px ${TJ_SANS}`;g.fillText("EL MÁS SUBRAYADO",M,y0);g.fillStyle=T.fg;g.font=`600 54px ${T.f}`;
    tjRecorta(g,tjEnvuelve(g,d.libSub[0].m.titulo,W-2*M),3,W-2*M).forEach((l,j)=>g.fillText(l,M,y0+80+j*66))}
  g.fillStyle=T.mut;g.font=`500 28px ${TJ_SANS}`;g.fillText("Biblioteca",M,H-70);
  if(d.racha>1){const t=`Racha más larga: ${d.racha} días`;g.fillText(t,W-M-g.measureText(t).width,H-70)}
}
function abrirAnioLeyendo(anio){
  const d=estDatos(anio,ES.marcas||[]);let tema="papel";
  const h=abrirHoja(`Tu año leyendo ${anio}`,`<div class="tj-prev"><canvas id="est-cv" aria-label="Imagen de tu año leyendo ${anio}" role="img"></canvas></div>
    <div class="seg" role="group" aria-label="Estilo">${["papel","claro","noche"].map(k=>`<button data-est-t="${k}" aria-pressed="${k===tema}">${TJ_TEMAS[k].n}</button>`).join("")}</div>`,
    `<div class="fila"><button class="btn primario" data-est="guardar">Guardar o compartir</button></div>`);
  const cv=h.querySelector("#est-cv"),pinta=()=>estDibujaAnio(cv,d,tema);pinta();
  h.addEventListener("click",e=>{
    const t=e.target.closest("[data-est-t]");if(t){tema=t.dataset.estT;h.querySelectorAll("[data-est-t]").forEach(b=>b.setAttribute("aria-pressed",String(b===t)));pinta();return}
    if(e.target.closest("[data-est=guardar]"))cv.toBlob(b=>{if(b)entregar(b,`Mi año leyendo ${anio}.png`)},"image/png");
  });
}
