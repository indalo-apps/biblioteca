// genera en la página un PDF de prueba con pdf-lib: título grande, párrafos (con sangría y línea corta), palabra partida con guion y número de página
async()=>{const L=await cargaPdfLib();const d=await L.PDFDocument.create();const f=await d.embedFont(L.StandardFonts.TimesRoman);
 for(let n=1;n<=3;n++){const p=d.addPage([420,595]);let y=540;
  p.drawText("Capítulo "+n,{x:50,y,size:22,font:f});y-=40;
  const ls=[["Primer párrafo de la página "+n+": aquí empieza un texto",50],["corriente que sigue en esta línea y termina con una pala-",50],["bra partida al final. Fin del primer párrafo.",50],
            ["El segundo párrafo empieza con sangría y dice algo",66],["sobre los márgenes y la letra del lector de texto.",50]];
  for(const [t,x] of ls){p.drawText(t,{x,y,size:12,font:f});y-=16}
  p.drawText(String(n),{x:205,y:40,size:10,font:f})}
 return Array.from(await d.save())}
