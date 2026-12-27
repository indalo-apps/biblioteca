/* Biblioteca · tus etiquetas (3.27). © 2026 Carlos Moreno Otto. Todos los derechos reservados.
   Notas › ··· › Etiquetas: cuántos subrayados lleva cada una; cambiarle el nombre, unirla a otra y borrarla, todo con «Deshacer».
   Las etiquetas van dentro de cada subrayado («etiq»). Al cambiar un nombre se cambia también en las vistas guardadas de Notas y en
   los cuadernos que se rellenan solos. Al borrar una, las vistas y los cuadernos que la usan no se tocan (se quedan sin nada que
   enseñar): si se les quitara el filtro, enseñarían todos los subrayados. */
"use strict";
function etqCuenta(){const v=new Map();for(const m of NGD)for(const k of new Set((m.etiq||[]).map(plano))){const t=(m.etiq||[]).find(x=>plano(x)===k),y=v.get(k)||{t,n:0};y.n++;v.set(k,y)}
  return [...v.values()].sort((a,b)=>a.t.localeCompare(b.t,"es"))}
const etqUsan=t=>{const k=plano(t),en=f=>f&&Array.isArray(f.etiqs)&&f.etiqs.some(x=>plano(x)===k);
  return {vs:ngVistas().filter(v=>en(v.f)),cs:typeof cdTodos==="function"?cdTodos().filter(c=>c.vv&&en(c.vv.f)):[]}};
// cambia t por «a» (o la quita, si a es null) en todos los subrayados; devuelve cómo deshacerlo
async function etqCambia(t,a){
  const k=plano(t),olds=await ngCambia(NGD.filter(m=>tieneEtq(m,t)).map(m=>m.id),m=>{const l=(m.etiq||[]).filter(x=>plano(x)!==k&&(a==null||plano(x)!==plano(a)));if(a!=null)l.push(a);return {...m,etiq:l}});
  const cam=f=>({...f,etiqs:etqUnicas(f.etiqs.map(x=>plano(x)===k?a:x))}),u=a==null?{vs:[],cs:[]}:etqUsan(t),ids=new Set(u.vs.map(v=>v.id));
  const vis0=u.vs.map(v=>[v.id,v.f]),cu0=u.cs.map(c=>[c.id,c.vv]);
  if(ids.size)ngVistasGuarda(ngVistasTodas().map(v=>ids.has(v.id)?{...v,f:cam(v.f),t:Date.now()}:v));
  for(const c of u.cs)cdCambia(c.id,z=>{z.vv={...z.vv,f:cam(z.vv.f)};z.vv.d=filtroTexto(z.vv.f)});
  NG.etiqs=a==null?NG.etiqs.filter(x=>plano(x)!==k):etqUnicas(NG.etiqs.map(x=>plano(x)===k?a:x));
  return {n:olds.length,des:{label:"Deshacer",fn:async()=>{await DB.cambiarMarcas(olds,[]);const m=new Map(vis0);
    if(m.size)ngVistasGuarda(ngVistasTodas().map(v=>m.has(v.id)?{...v,f:m.get(v.id),t:Date.now()}:v));
    for(const [id,vv] of cu0)cdCambia(id,z=>{z.vv=vv});await renderBiblio()}}};
}
const etqN=n=>`${n.toLocaleString("es-ES")} subrayado${n===1?"":"s"}`;
function abrirEtiquetas(){
  const l=etqCuenta();if(!l.length){toast("Todavía no has puesto ninguna etiqueta");return}
  const h=abrirHoja("Tus etiquetas",`<p class="hint">Toca una para cambiarle el nombre, unirla a otra o borrarla.</p>${l.length>8?`<input type="search" id="etg-q" placeholder="Buscar" aria-label="Buscar una etiqueta" autocomplete="off">`:""}<ul class="lista-m etg-l" id="etg-l"></ul>`,null,null,{clase:"h-edl"});
  const ul=h.querySelector("#etg-l"),pinta=q=>{const v=l.filter(x=>plano(x.t).includes(plano(q)));
    ul.innerHTML=v.map(x=>`<li><button class="fila-m edl-i" data-etg="${esc(x.t)}"><span class="nt-t"><b>#${esc(x.t)}</b><small>${etqN(x.n)}</small></span><span aria-hidden="true">${icono("adelante")}</span></button></li>`).join("")||`<li class="hint">Nada con «${esc(q)}».</li>`};
  pinta("");h.addEventListener("input",e=>{if(e.target.id==="etg-q")pinta(e.target.value.trim().replace(/^#/,""))});
  h.addEventListener("click",e=>{const b=e.target.closest("[data-etg]");if(b)hojaEtiqueta(b.dataset.etg)});
}
function hojaEtiqueta(t){
  const todas=etqCuenta(),yo=todas.find(x=>plano(x.t)===plano(t));if(!yo)return abrirEtiquetas();
  const u=etqUsan(t),usan=[u.vs.length?`${u.vs.length} vista${u.vs.length===1?"":"s"} guardada${u.vs.length===1?"":"s"}`:"",u.cs.length?`${u.cs.length} cuaderno${u.cs.length===1?"":"s"} que se rellena${u.cs.length===1?"":"n"} solo${u.cs.length===1?"":"s"}`:""].filter(Boolean).join(" y ");
  const h=abrirHoja(`#${esc(yo.t)}`,`<p class="hint">En ${etqN(yo.n)}${usan?`; la usan también ${usan}`:""}.</p>
    <label class="lab" for="etg-n">Nombre</label><div class="busca-f"><input type="text" id="etg-n" maxlength="24" value="${esc(yo.t)}" autocomplete="off" enterkeyhint="done"><button class="btn primario" data-etga="nombre">Cambiar</button></div>
    <div class="lista-b" style="margin-top:1rem">${todas.length>1?`<button class="btn" data-etga="unir">Unirla a otra etiqueta…</button>`:""}<button class="btn" data-etga="ver">Ver sus subrayados</button><button class="btn peligro" data-etga="borrar">Borrar la etiqueta</button></div>
    <p class="hint">Borrar la etiqueta no borra ningún subrayado.${usan?` Las vistas y los cuadernos que la usan se quedarían sin nada que enseñar.`:""}</p>`,`<button class="btn block" data-etga="todas">Todas las etiquetas</button>`);
  const acaba=(r,msg)=>{cerrarHoja(true);ngPinta();toast(msg(r.n),r.des)};
  const nombre=async()=>{const v=etqNorm(h.querySelector("#etg-n").value);if(!v){h.querySelector("#etg-n").focus();return}if(v===yo.t){cerrarHoja();return}
    const otra=todas.find(x=>plano(x.t)===plano(v)&&x!==yo);if(otra)return une(otra.t);
    acaba(await etqCambia(yo.t,v),n=>`«${yo.t}» ahora se llama «${v}»`)};
  const une=async a=>{const o=todas.find(x=>plano(x.t)===plano(a));
    const c=abrirHoja(`¿Unir #${esc(yo.t)} a #${esc(o.t)}?`,`<p>${yo.n===1?"El subrayado":`Los ${yo.n.toLocaleString("es-ES")} subrayados`} de <b>#${esc(yo.t)}</b> ${yo.n===1?"pasa":"pasan"} a llevar <b>#${esc(o.t)}</b>, que ya tiene ${etqN(o.n)}. «${esc(yo.t)}» desaparece.</p>`,`<button class="btn primario block" data-si>Unirlas</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
    c.querySelector("[data-si]").addEventListener("click",async()=>acaba(await etqCambia(yo.t,o.t),n=>`«${yo.t}» unida a «${o.t}» en ${etqN(n)}`))};
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-etga]");if(!b)return;const a=b.dataset.etga;
    if(a==="nombre")nombre();
    else if(a==="todas")abrirEtiquetas();
    else if(a==="ver"){cerrarHoja(true);ngPonFiltro({etiqs:[yo.t]});NG.max=150;ngPinta()}
    else if(a==="unir")elegirDeLista({titulo:`Unir #${yo.t} a…`,lista:todas.filter(x=>x!==yo).map(x=>({v:x.t,t:"#"+x.t,s:"",n:x.n})),actual:"",todos:"",alElegir:v=>une(v)});
    else if(a==="borrar")acaba(await etqCambia(yo.t,null),n=>`Etiqueta «${yo.t}» quitada de ${etqN(n)}`)});
  h.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="etg-n"){e.preventDefault();nombre()}});
}
