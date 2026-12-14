/* Biblioteca · lógica de la app. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
const VERSION=document.querySelector('meta[name="app-version"]').content;
const NOVEDADES=[
  ["2.38",["⚡ Más rápida con muchos libros: la biblioteca pone las portadas a medida que bajas, en vez de todas a la vez, y Notas abre y busca varias veces más deprisa aunque tengas miles de subrayados.","🧹 Limpiar la biblioteca (en Ajustes y en «Ordenar y ver»): libros repetidos, libros sin portada (busca las portadas en Open Library y Apple Books y pones solo las que marques), autores escritos de varias maneras para unirlos en una, y libros sin archivo en este dispositivo agrupados por carpeta."]],
  ["2.37",["📱 Con el iPhone en horizontal, el texto ocupa todo el ancho de la pantalla: ya no quedan grandes huecos a los lados y caben más palabras en cada página."]],
  ["2.36.2",["🛟 Si al publicar una versión nueva algún archivo llega vacío, la app no se instala a medias: sigue con la versión anterior y vuelve a intentarlo."]],
  ["2.36.1",["🛟 Arreglo: un libro que habías quitado de la biblioteca y luego traías con «Importar de Libros de Apple» se volvía a quitar solo al sincronizar. Ya no pasa. Si te falta alguno, vuelve a añadir su archivo: recupera sus subrayados y sus colecciones."]],
  ["2.36",["🗑 Papelera: lo que borras (subrayados y notas) se guarda 30 días. Está en Notas, al final de la lista, y en Ajustes: puedes recuperar uno, varios o todos, y vuelven a su sitio en el libro y en tus otros dispositivos.","💬 Citas para hoy, en Inicio: cada día, tres de tus subrayados antiguos para releerlos. Toca una para ir a su página, o «Otras tres» para cambiarlas.","📏 Líneas más cómodas en el iPad y el Mac: la columna se queda en unas 65 letras por línea, lo más cómodo para leer. En Aa › Personalizar texto › «Ancho de la línea» puedes elegir Cómoda, Media (como antes) o Ancha.","✍️ Los autores que venían con el año pegado («Pankaj Garg 2019») salen ahora sin él. Lo que cambiaste a mano en «Datos del libro» no se toca."]],
  ["2.35",["🖍 En cada libro, la cifra de subrayados lleva ahora un icono de subrayador (antes era un lápiz) y, en el ordenador, al pasar el ratón por encima dice «998 subrayados»."]],
  ["2.34.1",["🗂️ Importar de Libros de Apple trae también tus colecciones de Libros, con el mismo nombre, y marca como «Para leer» los que tenías allí. Si ya has importado, «Repasar también los ya importados» las añade sin duplicar nada."]],
  ["2.34",["🍎 Importar de Libros de Apple (en Ajustes): trae los libros que tenías en Libros del Mac con sus subrayados en su sitio y en su color, los marcadores y la página por la que ibas. Usa el archivo «libros-de-apple.json» y los EPUB de tu carpeta Biblioteca (la carpeta conectada, la carpeta entera o los libros que elijas).","📅 Cada libro importado lleva como fecha de adición la de tu primer subrayado, y entra en la colección de su año («Leídos en 2022»…): así puedes ordenarlos por cuándo los leíste.","🔎 Si un subrayado no está donde decía Libros (otra edición), se busca su texto en el libro; lo que no aparece se guarda en «Notas del libro». Se puede parar y seguir otro día, y volver a importar no duplica nada."]],
  ["2.33",["🖼 Más portadas: «Datos del libro» (en el botón ··· de cada libro) busca ahora también en Apple Books. Si a Open Library le falta la portada de tu libro, toca una de las de Apple Books: trae solo la portada y deja los demás datos como están. La revisas antes de guardar."]],
  ["2.32",["🎨 Al subrayar, junto a «Subrayado guardado · Deshacer» salen los cuadraditos de tus colores: toca uno y el subrayado que acabas de hacer cambia de color al momento, sin abrir nada. Cada cuadradito lleva su forma (★ ◆ ? #) y el elegido queda marcado con ✓ y un aro."]],
  ["2.31",["🖍 Dos subrayados seguidos ya no se funden en una sola franja: entre uno y otro queda un hueco, y cada uno empieza y acaba con su esquina. Así se ve dónde acaba una frase subrayada y empieza la siguiente, aunque sean del mismo color."]],
  ["2.30.1",["🖍 El subrayado sale al momento al soltar el dedo, sin esperar a que se guarde.","🔎 Registro de parones: si la app se queda parada unos segundos, se apunta cuánto y qué estaba haciendo. Está en Ajustes › Acerca de y versión, con un botón para copiarlo. Solo se guarda en este dispositivo."]],
  ["2.30",["🖍 El subrayado ya no se queda con la coma, el punto y coma ni los dos puntos del final: si arrastras hasta «…de la tarde,», se subraya «…de la tarde». El punto, la interrogación y la exclamación se quedan, porque cierran la frase. Los subrayados que ya tenías no cambian."]],
  ["2.29",["⏩ Saltar de capítulo: mientras lees, a los lados del número de página hay dos flechas. » va al capítulo siguiente; « vuelve al principio del capítulo en el que estás y, si ya estás al principio, al anterior. Después de saltar sale «Volver a donde estaba».","Si prefieres la página sin nada, quítalas en Aa › Pantalla › «Flechas para saltar de capítulo»."]],
  ["2.28",["📓 Notas del libro y valoración: en la hoja de cada libro (y en el lector, en Resaltados y notas › «···») puedes apuntar lo que quieras del libro entero, sin atarlo a un subrayado, y ponerle de 1 a 5 estrellas. Van en el resumen, en la copia y en tus otros dispositivos.","🏁 Ficha de cierre: al terminar un libro, el aviso trae un botón para valorarlo, escribir la idea general, cambiar la fecha en que lo terminaste y dejar tus notas. En «Ordenar y ver» hay un orden nuevo: «Mi valoración».","❝ Copiar cita con su referencia: en Ajustes › «Al copiar una cita» eliges entre referencia corta (título, autor y página), completa (autor por apellido, título, editorial, año, capítulo y página) o solo el texto. El botón de cada subrayado ahora es «Copiar cita»."]],
  ["2.27",["⚙️ Ajustes en apartados que se abren y se cierran, cada uno con su estado en una línea («Sincronizar · Conectado», «Copia de seguridad · Última: 11 dic.»). Y el botón de Ajustes ahora es una rueda dentada.","📚 La cabecera de Biblioteca cabe en una sola fila en el iPhone («Elegir varios libros» pasa a «Ordenar y ver»). En Buscar, Filtrar y Ordenar solo salen cuando buscas algo. La pestaña se llama Biblioteca también arriba.","🖼️ En «Ordenar y ver»: tamaño de las portadas (pequeñas, medianas o grandes). En el iPad vertical caben más portadas por fila, y la barra de Elegir ya no se sale por la derecha.","📝 Notas: libro y orden quedan detrás de «···», la fecha es corta y la página va junto a ella. Los filtros llevan la forma ★ ◆ ? # más grande.","📖 La hoja de cada libro pone Resumen, Para leer, Terminado y Colecciones en una fila, y un solo «Quitar…» al final.","🏠 Inicio más compacto, con «Últimos subrayados» y «Repasar palabras de hoy».","🎨 Iconos de línea en vez de emojis, «NUEVO» y los enlaces en burdeos (nada de azul suelto), portadas algo más suaves en oscuro, y una política de seguridad de contenido como segunda barrera para los libros."]],
  ["2.26",["💾 Si tienes la carpeta de tus libros conectada en el ordenador, lo que se guarda en «_subrayados» ya cuenta como copia de seguridad: el aviso de «Hacer copia» deja de salir, también en el iPhone y el iPad si sincronizas.","✏️ El aviso ya no dice «Ahora solo están en este móvil» cuando tus subrayados están también en tu servidor de sincronización."]],
  ["2.25",["🅰️ Literata ya viene dentro de la app: elígela en Aa › Personalizar texto, en todos tus dispositivos (también en Windows), con su cursiva y su negrita de verdad. Es la letra que hizo Google para leer libros en pantalla.","Si la habías añadido tú como letra propia, ya no te hace falta: puedes quitarla en «Tus letras»."]],
  ["2.24",["🔄 Sincronizar ya no tiene tope: tus subrayados y notas viajan en paquetes, y solo se sube y se baja el de lo que ha cambiado (por ejemplo, el del libro que estás leyendo). Antes se subía todo en cada cambio y, con muchísimos subrayados, podía dejar de caber.","📱 Para que todo siga sincronizando, actualiza Biblioteca en todos tus dispositivos (basta con cerrarla del todo y volver a abrirla). Uno sin actualizar avisa de que tiene que hacerlo y no pierde nada: lo suyo se sube en cuanto se actualiza."]],
  ["2.23",["⚡ Más ligera con muchos libros: las portadas se guardan aparte y en pequeño, así que volver a la biblioteca, pasar página, sincronizar y hacer la copia automática ya no cargan con todas las portadas. Los libros que ya tenías se pasan solos la primera vez.","🔍 «Dentro de los libros» busca mucho más deprisa: cada libro se prepara una sola vez y la búsqueda solo compara.","🔑 Tu servidor de sincronización ya no deja probar claves sin freno: tras diez claves equivocadas seguidas desde un mismo sitio, espera 15 minutos. La clave de una biblioteca nueva tiene que tener 12 caracteres o más, y en Ajustes › Sincronizar puedes cambiar la tuya."]],
  ["2.22",["🅰️ Tus letras con cursiva y negrita de verdad: en Aa › Personalizar texto › «Añadir letra…» puedes elegir a la vez varios archivos de la misma letra (por ejemplo Literata-Regular, Italic, Bold y BoldItalic, o sus dos «VariableFont»). Se juntan en una sola letra y el libro usa su cursiva y su negrita en vez de imitarlas.","Si ya habías añadido una letra, sigue ahí con su nombre corto (Literata en vez de Literata-Regular): solo tienes que añadirle sus otros archivos."]],
  ["2.21.1",["🔄 Arreglado: si la sincronización fallaba justo al subir (sin cobertura, o al cerrar la app), lo último que habías subrayado o leído no llegaba a tus otros dispositivos hasta que hacías otro cambio. Ahora se queda pendiente y se sube en cuanto se puede.","🖍 Arreglado: en el iPhone, la barra de colores de Subrayar tapaba la última línea de la página.","⚠ Si la sincronización lleva más de un día fallando, o este dispositivo se ha desconectado, sale un aviso en la biblioteca (antes solo se veía en Ajustes)."]],
  ["2.21",["🔤 Vocabulario: cada palabra que buscas en el diccionario desde un libro se guarda en Notas › Vocabulario, en dos listas, Castellano e Inglés, con la frase del libro donde salió. Escribe tu definición o tu traducción (en inglés trae sola la definición), repasa con tarjetas y exporta a Word, Markdown o Anki.","🔆 Al leer, en Aa › Pantalla: la pantalla ya no se apaga sola mientras lees, puedes poner la página más oscura que el brillo mínimo (con tono cálido) y ver la hora en una esquina.","🔍 Toca una imagen del libro (un mapa, un gráfico) para verla en grande: amplía con dos dedos y cierra con ✕ o deslizando hacia abajo.","📱 Si en otro dispositivo ibas por otra página, al abrir el libro te lo dice («Ibas por la p. 120 en el iPad») y eliges si ir o quedarte.","🅰️ Tu propia letra: en Aa › Personalizar texto › «Añadir letra…» elige un archivo .ttf u .otf. La letra elegida pasa a tus otros dispositivos.","📖 En Ajustes › Al abrir la app puedes elegir ir directamente al último libro, por donde ibas."]],
  ["2.20",["✏️ Datos del libro: en el botón ··· de cada libro, «Datos del libro» deja cambiar el título, el autor, la serie y su número, el año, la editorial, el idioma y la portada (con una imagen tuya o sin portada). Se ve igual en todos tus dispositivos.","📚 «Buscar en Open Library»: con el ISBN (si el libro lo trae, ya sale puesto) o con el título y el autor, trae los datos y la portada; los revisas antes de guardar. «Volver a los datos del archivo» deshace todo."]],
  ["2.19",["🔎 «Buscar» busca en todo: además del título y el autor, en tus subrayados y notas de todos los libros y en el texto de dentro de tus libros. Toca un resultado para ir a esa página, o «Ver todas en el libro». La primera vez que busca dentro de un libro tarda un poco más.","👤 Autores y Series se hacen solos con los datos de cada libro: en la barra lateral (o arriba, en el iPhone) ves todos tus autores y tus series, y dentro de una serie los libros van en su orden.","✓ Arreglado: «Para leer» y «Terminado» ya no vuelven solos desde otro dispositivo. Gana el último cambio que hiciste."]],
  ["2.18",["🗂️ Colecciones dentro de colecciones: crea «Civil» dentro de «Derecho» (o mueve una colección dentro de otra con «Cambiar el nombre o el lugar»). Un libro de «Civil» sale también en «Derecho».","📁 Tu carpeta Libros de iCloud Drive, con sus subcarpetas, sale sola como colecciones en «Carpeta de libros». Se rellena con lo que apunta el ordenador con la carpeta conectada.","☑️ «Elegir»: marca varios libros a la vez y mételos en una colección, en «Para leer», márcalos como terminados o quítalos.","🔎 «Filtrar»: combina estado, colección, carpeta, idioma y si tiene subrayados, y guarda la combinación como una vista con nombre.","🔀 Segundo orden en «Ordenar y ver»: por ejemplo, por autor y, dentro de cada autor, por año."]],
  ["2.17",["🖍 La barra de subrayar es más bonita: colores redondos con su forma siempre visible, el elegido se marca con un aro, y en el iPad y el ordenador todo va en una sola franja centrada."]],
  ["2.16",["📍 Cada libro guarda dónde está su archivo. El ordenador con la carpeta conectada lo apunta solo (por ejemplo, «Biblioteca › Libros › Historia») y se ve en el iPad y el iPhone al tocar un libro en gris, junto con el nombre del archivo. También puedes escribirlo tú en las opciones del libro (···)."]],
  ["2.15",["🔔 El aviso «Subrayado guardado · Deshacer» sale abajo, más pequeño, dura menos y ya no se queda encima al cambiar de pantalla.","★ Cada tipo de subrayado lleva además una forma (★ Importante, ◆ Idea, ? Duda, # Dato) y los nombres de la barra de colores son más grandes y caben enteros.","🗂️ Resaltados y notas: arriba solo el buscador y los filtros; ordenar, mapa, elegir y exportar salen con el botón «···». La página va junto a la fecha.","🅰️ Aa más corta: tamaño, temas y apariencia a la vista; «Personalizar texto» y «Subrayado» se abren aparte (recuerda cuáles dejas abiertos). En el ordenador solo salen los tipos de letra que tiene.","✕ Las hojas se cierran con el aspa de arriba, sin botón repetido abajo. La hoja de Contenido, Marcadores y Notas lleva el título del libro.","🎨 «Añadir libro» solo donde se ven los libros; el Resumen exporta con botones iguales y con icono; en el iPad la barra lateral usa los colores de la app.","🔎 Detalles: letra algo mayor en la barra del lector, botones de arriba de 44 pt, «Recientes primero / Antiguos primero», «Volver» con texto en el Resumen y nada de «última página del capítulo» en la portada."]],
  ["2.14.1",["⬅️ Arreglado: en algunos libros, Aa › Alineación › «Izquierda» no hacía nada porque el propio libro pedía el texto justificado. Ahora manda lo que eliges en Aa; lo que el libro centra sigue centrado."]],
  ["2.14",["🗺️ Mapa del libro: en Resaltados y notas, botón «Mapa». Ves en una franja dónde has subrayado a lo largo del libro y, por apartados del índice, cuántos subrayados y notas tiene cada uno. Toca un apartado para ir a su primer subrayado. En la barra de abajo del libro también salen unas rayitas donde hay subrayados.","📑 Resumen por capítulos: en el resumen puedes escribir tu propio resumen de cada capítulo, que sale bajo su título en Word, Markdown y PDF. Además, si quieres, un índice de capítulos al principio y cada capítulo en una página nueva.","✏️ Apple Pencil en el iPad: al pasar el Pencil por el texto se subraya al momento con el último color, sin mantener ni entrar en Subrayar. Con el dedo todo sigue igual. En Aa › Subrayado puedes elegir que el Pencil subraye, borre o funcione como el dedo."]],
  ["2.13",["➖ En Aa › Guiones puedes elegir «Sin guiones»: las palabras ya no se parten al final de la línea. Con el texto justificado, los espacios entre palabras pueden salir algo más anchos; con «Izquierda» no."]],
  ["2.12",["🔠 Cada libro puede tener su propio tamaño de letra: en Aa, marca «Solo en este libro» y cambia el tamaño. Los demás libros siguen con el tamaño general. Quitando la marca, el libro vuelve al general."]],
  ["2.11",["🧹 En Ajustes › Sincronizar, «Libros que aún guarda tu servidor»: ves qué libros quedaron subidos y los borras para liberar sitio. Solo deja borrar los que ya tienes en este dispositivo, comprobados uno a uno, y puedes guardar antes una copia del archivo."]],
  ["2.10",["📁 En el ordenador, con Chrome o Edge: en Ajustes, «Conectar la carpeta» de tus libros (por ejemplo, iCloud Drive › Biblioteca). La app une sola los libros que te faltan y te deja añadir libros desde la carpeta.","📝 Tus subrayados, también en tu carpeta: la app guarda en «_subrayados» un resumen de cada libro (.md, se abre con cualquier programa) y una copia completa (.json), y los pone al día sola."]],
  ["2.9",["☁︎ Los libros ya no se suben a tu servidor: cada dispositivo usa el archivo que tú le das, por ejemplo de tu carpeta de libros de iCloud Drive. Solo viajan los subrayados, las notas, los marcadores y la página.","📚 Un libro que tienes en otro dispositivo sale aquí en gris, con todo lo suyo. Tócalo y elige su archivo: se une solo y sigues donde lo dejaste. Puedes elegir varios a la vez.","🧹 En el botón ··· de cada libro, «Quitar solo de este dispositivo» libera sitio sin perder nada, y el libro sigue en tus otros dispositivos."]],
  ["2.8.1",["📖 Más texto en cada página: al leer, el texto llega hasta justo encima del número de página. Solo en el modo Subrayar la página se acorta un poco, para que la barra de colores no tape nada."]],
  ["2.8",["🛟 Red de seguridad para tus subrayados: la app guarda sola una copia al día, otra cada vez que se actualiza y otra antes de recuperar o fusionar. Tu servidor de sincronización guarda además las versiones anteriores.","↩️ En Ajustes › Copia de seguridad, «Recuperar lo perdido»: eliges una copia de antes, ves qué falta (subrayados, notas, marcadores, la página por la que ibas) y recuperas solo eso, sin tocar lo que tienes ahora."]],
  ["2.7",["🖍️ Ajustes del subrayado en Aa › Subrayado: intensidad del color, forma (franja entera, media franja como un rotulador o solo una línea), esquinas redondeadas o rectas, grosor de la línea, velocidad al subrayar y tus propios colores. Se ve una muestra al momento y se sincroniza con tus otros dispositivos."]],
  ["2.6",["🔀 Muchas más formas de ordenar tus libros en «Ordenar y ver»: por fecha en que los añadiste, lo leído, el tiempo que queda, la longitud, la fecha en que los terminaste o los que tienes abandonados.","✍️ También por lo que has hecho en cada libro (subrayados y notas, el último subrayado o el tiempo que llevas leyéndolo) y por sus datos: año, editorial, idioma, serie o colección.","🔤 El título se ordena sin el artículo («El nombre de la rosa» va en la N) y el autor por el apellido. Cada orden se puede poner al revés, y bajo cada libro se ve el dato por el que está ordenado."]],
  ["2.5.3",["✨ En el iPhone, el iPad y Safari del Mac el subrayado es más suave: una sola franja por renglón con las esquinas redondeadas, sin cortes ni zonas más oscuras, y crece con suavidad mientras arrastras el dedo. En oscuro, colores más apagados."]],
  ["2.5.2",["🖍️ Arreglado: en el iPhone, el iPad y Safari del Mac el subrayado se guardaba pero no se veía en la página. Ahora se pinta al momento, mientras arrastras el dedo."]],
  ["2.5.1",["☁️ Los libros de más de 25 MB ya se sincronizan: el servidor los guarda en partes. Ahora el límite es de 95 MB por libro."]],
  ["2.5",["📜 Desplazamiento continuo, como en Libros: en Aa › «Al leer» elige «Desplazamiento continuo» y el capítulo se lee bajando con el dedo, sin pasar páginas. Al final de cada capítulo, un botón te lleva al siguiente. Se subraya igual: mantén el dedo sobre una palabra y arrastra, o con «Subrayar»."]],
  ["2.4.1",["🖼️ Arreglado: en el iPhone, alguna portada salía rota (con un «?») después de sincronizar. Ahora las portadas se guardan de otra forma y las que estaban rotas se rehacen solas desde el libro."]],
  ["2.4",["☁️ Sincronizar entre dispositivos: en Ajustes conecta tu iPhone, tu iPad y tu Mac con la misma clave y tendrás en todos los mismos libros, subrayados, notas y la página por la que vas. Se guarda solo, en tu propio servidor.","🤝 No se pisa nada: si cambias algo en dos dispositivos a la vez, se juntan los cambios, gana la nota más reciente y lo que borras se borra en todos. Si quitas un libro, se quita también en los demás."]],
  ["2.3.3",["🛟 «Recuperar o fusionar una copia» ya no da «no es una copia» si al elegirla escoges la carpeta descomprimida, o si el iPhone o el Mac le han cambiado el nombre. Si eliges un libro EPUB por error, lo añade a tu biblioteca."]],
  ["2.3.2",["🔄 Al recuperar una copia en un móvil nuevo y añadir después el libro, vuelven también la página por la que ibas, los marcadores, las colecciones y la introducción del resumen.","🔖 Un marcador quitado ya no vuelve a aparecer al fusionar una copia de otro dispositivo, y los ajustes del resumen se quedan con el cambio más reciente."]],
  ["2.3.1",["🐈‍⬛ Icono nuevo: un gato dormido sobre una pila de libros, en negro sobre fondo ocre. El icono instalado no cambia solo. Si quieres el nuevo, antes guarda una copia completa en Ajustes, porque al quitar la app se borran sus libros. Después quítala de la pantalla de inicio o del Dock, vuelve a añadirla y recupera la copia."]],
  ["2.3",["📖 El texto se parece más al de Libros: justificado, con los títulos centrados, las sangrías, las versalitas y los tamaños que puso el editor (se puede quitar en Aa › «Respetar el estilo del libro»).","🖥️ En el ordenador las barras se esconden y salen al mover el ratón; mientras lees solo se ve el título del libro arriba y el número de página abajo. La barra de abajo ya no corta el texto.","📌 Las llamadas a notas al pie salen pequeñas, elevadas y de color. En Aa: interlineado «Muy junto» y columna «Ancha».","🔢 Si el EPUB trae la numeración de la edición impresa, abajo sale ese número de página."]],
  ["2.2",["🔄 Varios dispositivos: «Recuperar o fusionar una copia» ya no pisa nada. Suma los libros y subrayados nuevos, se queda con la versión más reciente de cada nota y respeta lo que borraste. Así puedes llevar la copia completa por iCloud Drive entre tu iPhone, iPad y Mac.","📍 También se queda con la posición de lectura más reciente de cada libro, y al terminar te dice qué ha fusionado."]],
  ["2.1",["📝 Nueva sección «Notas» con los subrayados y las notas de todos tus libros: busca, filtra por color, etiqueta o libro, y toca una nota para abrirla en su página.","🏷️ Notas con más funciones: etiquetas, fijar las importantes arriba, enlazar una nota con otra y ordenarlas a tu manera con Subir y Bajar.","🖼️ Tarjeta de cita: convierte un subrayado en una imagen con el libro, el autor y la página, para compartirla (cuadrada, vertical o de historia).","⏱️ Tiempo que queda: abajo del libro y en «Seguir leyendo» se ve cuánto falta para acabar el capítulo y el libro, según tu ritmo de lectura."]],
  ["2.0",["📚 Nueva biblioteca como la de Libros: Inicio con «Seguir leyendo» y objetivos de lectura, y en el ordenador o el iPad una barra lateral con Todo, Para leer, Terminados y tus colecciones. Portadas en cuadrícula o en lista.","🎨 Temas de lectura Original, Silencio, Papel, Negrita, Calma y Enfocado, en claro u oscuro, con los tipos de letra del iPhone (Charter, Georgia, Iowan, Palatino, New York…). En pantallas anchas, dos páginas.","🗂️ Contenido, Marcadores y Resaltados y notas como en Libros, con número de página.","📝 Resaltados y notas con más funciones: buscar, filtrar por color o por las que tienen nota, ordenar por página o por fecha, editar la nota y el color sin salir, y elegir varios para copiarlos, cambiarles el color o borrarlos."]],
  ["1.1",["✍️ Subraya sin entrar en el modo: mantén el dedo sobre una palabra y arrastra. Y ahora se puede subrayar de un capítulo al siguiente.","📌 Notas al pie en una ventanita, botón «Volver a donde estaba», marcapáginas, búsqueda en el libro y una barra para moverte por todo el libro. La página sigue al dedo al pasarla.","📝 Resumen: retocar el texto de una cita, indicar dónde está cada una y elegir qué tipos de subrayado entran.","📚 Biblioteca: buscar, ordenar y colecciones; al quitar un libro puedes guardar sus subrayados; copia completa con los libros y recordatorio de copia.","📖 Botón de diccionario al tocar una palabra subrayada; y los subrayados se ven también en móviles con iOS antiguo."]],
  ["1.0.1",["🖥️ En pantallas anchas, el aviso de biblioteca vacía ocupa todo el ancho.","📱 En móviles pequeños, la barra de colores ya no tapa las últimas líneas de la página."]],
  ["1.0",["📚 Primera versión: biblioteca de tus libros EPUB, con portadas y «seguir leyendo».","✍️ Subrayar con el dedo, sin menús: pasa el dedo sobre el texto y queda marcado. Cinco estilos y una goma.","📝 Notas en cada subrayado y resumen del libro, ordenado por capítulos, para Word, Markdown, copiar o imprimir."]]
];
/* ===================== UTILIDADES ===================== */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{const j=JSON.stringify(v);if(localStorage.getItem(k)===j)return true;localStorage.setItem(k,j);return true}catch(e){return false}}};
function verCmp(a,b){const x=String(a).split(".").map(Number),y=String(b).split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}
const nuevoId=()=>"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const IC={
  mas:'<path d="M12 5v14M5 12h14"/>',ajustes:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  atras:'<path d="M15 5l-7 7 7 7"/>',adelante:'<path d="M9 5l7 7-7 7"/>',lista:'<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  lapiz:'<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',aa:'<path d="M3 18L8 6l5 12M5 14h6M15 18l3-7 3 7M16 16h4"/>',
  resumen:'<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
  mapa:'<path d="M4 20V12M9 20V6M14 20v-9M19 20V9"/>',
  persona:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',serie:'<rect x="3.5" y="4" width="4" height="16" rx="1"/><rect x="9.5" y="4" width="4" height="16" rx="1"/><path d="M15.5 5.5l3.5-1 2.5 15-3.5 1z"/>',
  lupa:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',marcador:'<path d="M7 3h10v18l-5-4-5 4z"/>',
  inicio:'<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  libros:'<path d="M4 5h4v15H4zM10 5h4v15h-4z"/><path d="M15.6 6.3l3.6-1 3.3 14.1-3.6 1z"/>',
  paraleer:'<circle cx="12" cy="12" r="8.5"/><path d="M10.5 8.5L14 12l-3.5 3.5"/>',terminado:'<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.5 4.9-5.3"/>',
  coleccion:'<path d="M5 7h14M5 12h14M5 17h14"/>',filtro:'<path d="M4 6h16M7 12h10M10 18h4"/>',carpeta:'<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',cerrar:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  panelmarc:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M13.5 5v8.5l2-1.6 2 1.6V5"/>',
  notas:'<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  compartir:'<path d="M12 3v12M8 7l4-4 4 4"/><path d="M7.5 10H6a1 1 0 0 0-1 1v9h14v-9a1 1 0 0 0-1-1h-1.5"/>',
  rejilla:'<rect x="4" y="4" width="7" height="7" rx="1.3"/><rect x="13" y="4" width="7" height="7" rx="1.3"/><rect x="4" y="13" width="7" height="7" rx="1.3"/><rect x="13" y="13" width="7" height="7" rx="1.3"/>',
  copiar:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  imprimir:'<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  md:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6.5 15V9l2.5 3 2.5-3v6M16.5 9v6M14.5 13l2 2 2-2"/>',
  vlista:'<rect x="4" y="5" width="4" height="5" rx="1"/><rect x="4" y="14" width="4" height="5" rx="1"/><path d="M11 7.5h9M11 16.5h9"/>',
  engranaje:'<path d="M10.3 3.5h3.4l.5 2.3 1.6.7 2-1.3 2.4 2.4-1.3 2 .7 1.6 2.3.5v3.4l-2.3.5-.7 1.6 1.3 2-2.4 2.4-2-1.3-1.6.7-.5 2.3h-3.4l-.5-2.3-1.6-.7-2 1.3-2.4-2.4 1.3-2-.7-1.6-2.3-.5v-3.4l2.3-.5.7-1.6-1.3-2 2.4-2.4 2 1.3 1.6-.7z"/><circle cx="12" cy="12" r="3"/>',
  movil:'<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  salvavidas:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M6 6l3.5 3.5M18 6l-3.5 3.5M6 18l3.5-3.5M18 18l-3.5-3.5"/>',
  sobre:'<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
  candado:'<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  actualizar:'<path d="M19 8a7.5 7.5 0 0 0-13.2-1.5M5 3.5v3.2h3.2M5 16a7.5 7.5 0 0 0 13.2 1.5M19 20.5v-3.2h-3.2"/>',
  escoba:'<path d="M14.5 3.5l-4 8M7 12.5l7.5 3.5-2 4.5H4.5zM9.5 13.5l-1.5 7M12 14.7l-1 5.8"/>',
  papelera:'<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  subrayador:'<path d="M14 4l6 6-7.5 7.5H9L7 15.5V12z"/><path d="M7 15.5L4 19h4.5L10 17.5"/><path d="M11 6.5l6.5 6.5"/>',
  sincro:'<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4"/>'
};
// texto sin tildes ni mayúsculas y con la MISMA longitud (para buscar y luego señalar lo encontrado en el texto original)
/* Texto sin tildes y en minúsculas, con la misma longitud (cada letra se cambia por una sola: así las posiciones valen para el
   texto original). Desde la 2.23, con una tabla de las 65.536 letras hecha la primera vez: da lo mismo que antes, letra por
   letra, y es unas diez veces más rápido en textos largos (buscar dentro de los libros). */
let PLANO_T=null;
function plano(s){s=String(s||"");
  if(!PLANO_T){PLANO_T=new Uint16Array(65536);for(let i=0;i<65536;i++){const c=String.fromCharCode(i),d=(c.normalize("NFD")[0]||c).toLowerCase();PLANO_T[i]=d.length===1?d.charCodeAt(0):i}}
  const n=s.length,u=new Uint16Array(n);for(let i=0;i<n;i++)u[i]=PLANO_T[s.charCodeAt(i)];
  let o="";for(let i=0;i<n;i+=8192)o+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return o}
function iconos(raiz){(raiz||document).querySelectorAll("[data-i]").forEach(e=>{if(!e.firstChild)e.innerHTML=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[e.dataset.i]||""}</svg>`})}
const icono=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
// extra (2.32): una pieza más dentro del aviso, antes del botón (los cuadraditos de color al subrayar)
function toast(msg,act,extra){const t=$("#toast");t.textContent=msg;t.classList.remove("act","con-col");
  if(extra){t.append(extra);t.classList.add("con-col")}
  if(act){const b=document.createElement("button");b.className="toast-act";b.textContent=act.label;b.addEventListener("click",()=>{t.classList.remove("on");act.fn()});t.append(b);t.classList.add("act")}
  t.classList.add("on");toast._h=location.hash;toast.dura(act?(extra?6500:4500):2600)}
toast.dura=ms=>{clearTimeout(toast._t);toast._t=setTimeout(()=>$("#toast").classList.remove("on"),ms)};
// 2.15: el aviso no sigue encima al cambiar de pantalla (lector, resumen, biblioteca)
addEventListener("hashchange",()=>{if(toast._h!==location.hash)$("#toast").classList.remove("on")});
const anuncia=m=>{const a=$("#anuncio");if(a)a.textContent=m};

/* ===================== PREFERENCIAS Y TEMA ===================== */
const PREF=Object.assign({tema:"auto",fsApp:"m",lector:{}},store.get("bib.pref",{}));
PREF.lector=Object.assign({fs:20,fsLibro:{},guiones:true,fuente:"tema",lh:1,margen:1,tema:"original",apariencia:"auto",justificar:true,negrita:false,dos:true,continuo:false,color:"amarillo",estilo:"libro",ancho:0,v:3},PREF.lector);
if(!PREF.lector.v||PREF.lector.v<3){PREF.lector.v=3;PREF.lector.justificar=true;PREF.lector.estilo="libro"}   // 2.3: texto justificado y estilo del libro, como Libros (se pueden volver a cambiar en Aa)
if(!PREF.lector.fsLibro||typeof PREF.lector.fsLibro!=="object")PREF.lector.fsLibro={};   // 2.12: tamaño de letra propio de cada libro (en este dispositivo)
PREF.lector.sub=normSub(PREF.lector.sub);subColores(PREF.lector.sub);   // 2.7: ajustes del subrayado (Aa › Subrayado)
(()=>{ // de los fondos de la 1.x a los temas de la 2.0
  const MIG={auto:["original","auto"],blanco:["original","claro"],sepia:["calma","claro"],gris:["silencio","auto"],noche:["original","oscuro"]},P=PREF.lector;
  if(MIG[P.tema]){[P.tema,P.apariencia]=MIG[P.tema]}
  if(P.fuente==="serif")P.fuente="tema";else if(P.fuente==="sans")P.fuente="sf";
})();
// Temas como los de Libros: cada uno con su fondo, su letra y su versión oscura (colores en app.css)
const TEMAS=[
  {id:"original",nombre:"Original",fuente:"newyork"},
  {id:"silencio",nombre:"Silencio",fuente:"newyork"},
  {id:"papel",nombre:"Papel",fuente:"charter"},
  {id:"negrita",nombre:"Negrita",fuente:"sf",negrita:true},
  {id:"calma",nombre:"Calma",fuente:"palatino"},
  {id:"enfocado",nombre:"Enfocado",fuente:"sf"}
];
const temaDe=id=>TEMAS.find(t=>t.id===id)||TEMAS[0];
const guardaPref=()=>store.set("bib.pref",PREF);
const mqOscuro=matchMedia("(prefers-color-scheme: dark)");
const esOscuro=()=>PREF.tema==="oscuro"||(PREF.tema==="auto"&&mqOscuro.matches);
const lectorOscuro=()=>PREF.lector.apariencia==="oscuro"||(PREF.lector.apariencia!=="claro"&&esOscuro());
function aplicaTema(){
  document.documentElement.dataset.t=esOscuro()?"oscuro":"claro";
  document.documentElement.dataset.fs=PREF.fsApp;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.removeAttribute("media"));
  const tcs=[...document.querySelectorAll('meta[name="theme-color"]')];tcs.forEach((m,i)=>{if(i>0)m.remove()});
  if(tcs[0])tcs[0].content=esOscuro()?"#121214":"#f6f4ef";
  const lt=$("#lector");lt.dataset.lt=temaDe(PREF.lector.tema).id;lt.dataset.ld=lectorOscuro()?"oscuro":"claro";
}
mqOscuro.addEventListener("change",aplicaTema);

/* ===================== BASE DE DATOS (en este dispositivo) ===================== */
// Cada cambio guardado se avisa a la sincronización (nube.js), que lo sube al rato si está conectada
function avisaCambio(){if(typeof APIMP!=="undefined"&&APIMP.ocupado){APIMP.pend=true;return}if(typeof nubeCambio==="function")nubeCambio();if(typeof carpCambio==="function")carpCambio()}
/* ---------- Miniaturas de portada (2.23) ----------
   Hasta la 2.21 la portada iba entera dentro de la ficha de cada libro, y la ficha se lee y se guarda a cada momento (cada
   página, cada sincronización, cada copia automática). Ahora va aparte, en la base «biblioteca-portadas», y reducida a una
   miniatura (como mucho 420 × 630, JPEG): unos 40 KB. Se guarda como bytes, no como Blob (en el iPhone, un Blob leído de
   IndexedDB y vuelto a guardar puede quedar roto). Al abrir la app se leen todas una vez y quedan en memoria (PORT.mapa).
   Si la miniatura no se puede hacer (imagen que el navegador no sabe dibujar), se guarda la imagen tal cual. */
const PORT=(()=>{
  let db=null,carga=null;const mapa=new Map(),minis=new WeakSet();   // minis: toda miniatura que ha salido de aquí (la de ahora o una anterior)
  const abre=()=>db?Promise.resolve(db):new Promise((ok,no)=>{
    const r=indexedDB.open("biblioteca-portadas",1);r.onupgradeneeded=()=>r.result.createObjectStore("p",{keyPath:"id"});
    r.onsuccess=()=>{db=r.result;ok(db)};r.onerror=()=>no(r.error)});
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const hecho=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});
  async function miniatura(blob){
    const url=URL.createObjectURL(blob);
    try{
      const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error("imagen"));i.src=url});
      if(!img.naturalWidth||!img.naturalHeight)throw new Error("imagen");
      const k=Math.min(1,630/img.naturalHeight,420/img.naturalWidth);
      // ya es pequeña y es JPEG: se deja como está
      if(k===1&&/jpe?g/i.test(blob.type)&&blob.size<120000)return {b:await blob.arrayBuffer(),t:blob.type};
      const w=Math.max(1,Math.round(img.naturalWidth*k)),h=Math.max(1,Math.round(img.naturalHeight*k));
      const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
      const j=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.8));if(!j||!j.size)throw new Error("jpeg");
      return {b:await j.arrayBuffer(),t:"image/jpeg"};
    }catch(e){return {b:await blob.arrayBuffer(),t:blob.type||"image/jpeg"}}
    finally{URL.revokeObjectURL(url)}
  }
  const olvida=id=>{mapa.delete(id);if(typeof portadas!=="undefined"){const u=portadas.get(id);if(u){URL.revokeObjectURL(u);portadas.delete(id)}}};
  return {mapa,miniatura,esMini:b=>minis.has(b),
    // lee todas las miniaturas una vez (la primera vez que se piden las fichas)
    listo(){if(!carga)carga=(async()=>{try{const d=await abre();for(const r of await req(d.transaction("p").objectStore("p").getAll()))if(r&&r.b&&r.b.byteLength){const b=new Blob([r.b],{type:r.t||"image/jpeg"});minis.add(b);mapa.set(r.id,b)}}catch(e){}})();return carga},
    // guarda la miniatura de una portada (Blob original); devuelve el Blob de la miniatura
    async poner(id,blob){
      if(!(blob instanceof Blob)||!blob.size)return null;
      const m=await miniatura(blob);if(!m.b||!m.b.byteLength)return null;
      const d=await abre(),t=d.transaction("p","readwrite");t.objectStore("p").put({id,b:m.b,t:m.t});await hecho(t);
      olvida(id);const nb=new Blob([m.b],{type:m.t});minis.add(nb);mapa.set(id,nb);return nb;
    },
    async quitar(id){olvida(id);try{const d=await abre(),t=d.transaction("p","readwrite");t.objectStore("p").delete(id);await hecho(t)}catch(e){}},
    async ids(){try{const d=await abre();return await req(d.transaction("p").objectStore("p").getAllKeys())}catch(e){return []}}
  };
})();

const DB=(()=>{
  let db=null,ko=null;
  const abre=()=>db?Promise.resolve(db):new Promise((ok,no)=>{
    if(!window.indexedDB){no(new Error("sin indexedDB"));return}
    const r=indexedDB.open("biblioteca",1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("libros",{keyPath:"id"});d.createObjectStore("archivos");const m=d.createObjectStore("marcas",{keyPath:"id"});m.createIndex("libro","libro")};
    r.onsuccess=()=>{db=r.result;ok(db)};r.onerror=()=>no(r.error);
  });
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  /* Portadas (2.23): la ficha ya no las lleva. Al leer, «portada» es la miniatura de PORT (en memoria); si la ficha aún trae
     la portada de antes («portadaB», hasta la 2.21) y no hay miniatura, se usa esa. Al guardar, una portada que no sea la
     miniatura que ya hay (portada nueva del EPUB, rehecha, o la de antes) se pasa a miniatura, y la ficha se guarda sin ella. */
  const conPortada=r=>{if(!r)return r;const p=PORT.mapa.get(r.id);
    if(p)r.portada=p;else if(r.portadaB&&!(r.portada instanceof Blob))r.portada=new Blob([r.portadaB],{type:r.portadaT||"image/jpeg"});return r};
  const sinPortadaBlob=async v=>{if(!v)return v;const c=Object.assign({},v);
    // una miniatura (aunque sea una anterior, de una ficha que se quedó en memoria) no se vuelve a guardar: pisaría la nueva
    if(c.portada instanceof Blob&&!PORT.esMini(c.portada)){try{await PORT.poner(c.id,c.portada)}catch(e){}}
    delete c.portada;delete c.portadaB;delete c.portadaT;return c};
  const hecho=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});
  return {
    async todos(n){if(n==="libros")await PORT.listo();const d=await abre();const r=await req(d.transaction(n).objectStore(n).getAll());return n==="libros"?r.map(conPortada):r},
    async get(n,k){if(n==="libros")await PORT.listo();const d=await abre();const r=await req(d.transaction(n).objectStore(n).get(k));return n==="libros"?conPortada(r):r},
    async crudo(n){const d=await abre();return req(d.transaction(n).objectStore(n).getAll())},
    async crudo1(k){const d=await abre();return req(d.transaction("libros").objectStore("libros").get(k))},
    async put(n,v,k){if(n==="libros")v=await sinPortadaBlob(v);const d=await abre();const t=d.transaction(n,"readwrite");k===undefined?t.objectStore(n).put(v):t.objectStore(n).put(v,k);await hecho(t);if(n==="libros")avisaCambio()},
    // guardar una ficha sin avisar a la sincronización (cambios que no viajan, como sacar la portada de la ficha)
    async putCallado(v){v=await sinPortadaBlob(v);const d=await abre();const t=d.transaction("libros","readwrite");t.objectStore("libros").put(v);await hecho(t)},
    async del(n,k){const d=await abre();const t=d.transaction(n,"readwrite");t.objectStore(n).delete(k);return hecho(t)},
    async marcasDe(libro){const d=await abre();return req(d.transaction("marcas").objectStore("marcas").index("libro").getAll(libro))},
    /* Cada cambio sella la marca con «mod» (cuándo se tocó por última vez) y cada borrado se apunta en «bib.borradas»:
       así, al fusionar copias de dos dispositivos se sabe qué versión es más reciente y qué se borró a propósito.
       «fusion» (la usa importarCopia) guarda las marcas tal cual vienen, sin sellar de nuevo. */
    /* 2.36: lo borrado a propósito pasa a la Papelera (30 días). «papel»: qué ids de «dels» van a la papelera (de serie, todos);
       no van los trozos que solo se rehacen al juntar o recortar subrayados. */
    async cambiarMarcas(puts,dels,fusion,papel){const d=await abre();const t=d.transaction("marcas","readwrite");const s=t.objectStore("marcas");
      const ahora=Date.now(),viejas=[];
      if(!fusion&&dels.length&&typeof PAPEL!=="undefined"){const q=new Set(papel||dels);dels.forEach(k=>{if(!q.has(k))return;const r=s.get(k);r.onsuccess=()=>{if(r.result)viejas.push(r.result)}})}
      if(!fusion){puts.forEach(m=>{m.mod=ahora});
        if(dels.length||puts.length){const b=store.get("bib.borradas",{});let c=false;
          dels.forEach(k=>{b[k]=ahora;c=true});puts.forEach(m=>{if(b[m.id]){delete b[m.id];c=true}});
          if(c){for(const k of Object.keys(b))if(ahora-b[k]>730*864e5)delete b[k];store.set("bib.borradas",b)}}}
      puts.forEach(m=>s.put(m));dels.forEach(k=>s.delete(k));await hecho(t);if(!fusion)avisaCambio();
      if(viejas.length)try{await PAPEL.guarda(viejas)}catch(e){}},
    async borrarLibro(id,conMarcas=true){avisaCambio();const d=await abre();const t=d.transaction(["libros","archivos","marcas"],"readwrite");t.objectStore("libros").delete(id);t.objectStore("archivos").delete(id);
      if(!conMarcas)return hecho(t);
      const ix=t.objectStore("marcas").index("libro"),c=ix.openKeyCursor(IDBKeyRange.only(id));
      c.onsuccess=()=>{const cur=c.result;if(cur){t.objectStore("marcas").delete(cur.primaryKey);cur.continue()}};return hecho(t)},
    async prueba(){try{await abre();return true}catch(e){return false}}
  };
})();
async function hashDe(buf){
  try{const h=await crypto.subtle.digest("SHA-256",buf);return [...new Uint8Array(h)].slice(0,12).map(b=>b.toString(16).padStart(2,"0")).join("")}
  catch(e){let h=2166136261;const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=7){h^=u[i];h=Math.imul(h,16777619)}return "f"+(h>>>0).toString(16)+u.length.toString(16)}
}

/* ===================== HOJAS (VENTANAS) ===================== */
let ultimoFoco=null,alCerrarHoja=null,hojaT0=0;
// o.ancla: en pantallas anchas la hoja sale como ventanita junto a ese botón (como en Libros del Mac y del iPad)
function abrirHoja(titulo,cuerpo,pie,alCerrar,o){
  o=o||{};
  if(!$("#sheet").hidden)cerrarHoja(true);
  ultimoFoco=document.activeElement;alCerrarHoja=alCerrar||null;
  const s=$("#sheet"),pop=!!(o.ancla&&document.contains(o.ancla)&&innerWidth>=760&&o.ancla.getBoundingClientRect().width);
  s.innerHTML=`<div class="sheet-bg${pop?" pop-bg":""}" data-cerrar="1">${pop?'<i class="pop-f" aria-hidden="true"></i>':""}<div class="sheet${pop?" pop":""}${o.clase?" "+o.clase:""}" role="dialog" aria-modal="true" aria-labelledby="sh-t">${pop?"":'<div class="grab" aria-hidden="true"></div>'}
    <button class="xbtn" data-cerrar="1" aria-label="Cerrar">✕</button><h2 id="sh-t">${titulo}</h2>${cuerpo}${pie===null?"":`<div class="sheet-pie">${pie||`<button class="btn primario block" data-cerrar="1">Entendido</button>`}</div>`}</div></div>`;
  // 2.15: un solo cierre por hoja, el aspa de arriba (como en Libros): fuera los botones de abajo que solo cierran
  s.querySelectorAll(".sheet-pie [data-cerrar]").forEach(b=>{if(/^(Cerrar|Listo|Entendido)$/.test(b.textContent.trim()))b.remove()});
  s.querySelectorAll(".sheet-pie").forEach(p=>{if(!p.querySelector("button,a,input,label,select")&&!p.textContent.trim())p.remove();else p.querySelectorAll(".fila").forEach(f=>{if(!f.children.length)f.remove()})});
  $("#toast").classList.remove("on");   // 2.15: el aviso de antes no se queda encima de la hoja
  s.hidden=false;iconos(s);hojaT0=Date.now();
  const sh=s.querySelector(".sheet");
  if(pop){
    const r=o.ancla.getBoundingClientRect(),w=sh.offsetWidth,cx=r.left+r.width/2;
    const left=Math.max(8,Math.min(innerWidth-w-8,cx-w/2)),top=r.bottom+12;
    sh.style.left=left+"px";sh.style.top=top+"px";sh.style.maxHeight=Math.max(240,innerHeight-top-14)+"px";
    const f=s.querySelector(".pop-f");f.style.left=(cx-8)+"px";f.style.top=(top-7)+"px";
  }
  setTimeout(()=>{const b=s.querySelector(".xbtn");b&&b.focus({preventScroll:true})},30);
  return sh;
}
function cerrarHoja(sinFoco){
  const s=$("#sheet");if(s.hidden)return;
  const cb=alCerrarHoja;alCerrarHoja=null;
  s.hidden=true;s.innerHTML="";
  if(cb)try{cb()}catch(e){}
  if(!sinFoco&&ultimoFoco&&document.contains(ultimoFoco))try{ultimoFoco.focus({preventScroll:true})}catch(e){}
}
$("#sheet").addEventListener("click",e=>{
  if(Date.now()-hojaT0<450)return; // el «clic fantasma» del dedo que acaba de abrir la hoja no la cierra
  if(e.target.dataset&&e.target.dataset.cerrar)return cerrarHoja();
  if(e.target.closest("button[data-cerrar]"))return cerrarHoja();
});

/* ===================== BIBLIOTECA ===================== */
const portadas=new Map();
function urlPortada(m){const pp=portadaPropia(m);if(pp!==null)return pp;if(!m.portada)return "";if(!portadas.has(m.id))portadas.set(m.id,URL.createObjectURL(m.portada));return portadas.get(m.id)}
const COLS_PORTADA=["#7b2d26","#2d5a4a","#2f4a7a","#6b4a2a","#4a3a6b","#8a5a1e","#1f5f6b","#5a2d4a"];
function colorDe(id){let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return COLS_PORTADA[h%COLS_PORTADA.length]}
const esNuevo=m=>!m.abierto&&!(m.prog>0)&&!(m.pos&&(m.pos.cap>0||m.pos.off>0));
function textoProgreso(m){return m.terminado?"Terminado":esNuevo(m)?"Sin empezar":(m.prog||0)+" %"}
let LIBROS=[],NMARC=new Map(),NNOTA=new Map(),ULTMARC=new Map(),HUERF=0;
// datos para ordenar que se sacan del EPUB (2.6); metaV marca que el libro ya los tiene
const metaOrden=x=>({autorOrden:x.autorOrden||"",editorial:x.editorial||"",anio:x.anio||0,serie:x.serie||"",serieN:x.serieN||0,metaV:1});
const FILTRO={q:"",orden:ORDEN.de(store.get("bib.orden","ultimo")).k,orden2:store.get("bib.orden2",""),col:store.get("bib.col",""),vista:store.get("bib.vista","inicio"),como:store.get("bib.como","rejilla"),f:normF(store.get("bib.filtro",null))};
if(!ORDEN.POR[FILTRO.orden2]||FILTRO.orden2===FILTRO.orden)FILTRO.orden2="";
if(FILTRO.col&&!CON_CLAVE.includes(FILTRO.vista))FILTRO.vista="col";
if(FILTRO.vista==="vg"){const g=vistaDe(FILTRO.col);FILTRO.f=normF(g&&g.f)}
const VISTAS={inicio:"Inicio",notas:"Notas",todo:"Biblioteca","para-leer":"Para leer",terminados:"Terminados",buscar:"Buscar",autores:"Autores",series:"Series"};
const coleccionesDe=()=>COL.arbol([...new Set([...store.get("bib.colecciones",[]),...LIBROS.flatMap(m=>m.colecciones||[])])].filter(colViva));
async function renderBiblio(){
  LIBROS=await DB.todos("libros");
  const ms=await DB.todos("marcas"),ids=new Set(LIBROS.map(l=>l.id));let ant=Infinity,n=0;
  NMARC=new Map();NNOTA=new Map();ULTMARC=new Map();HUERF=0;
  ms.forEach(m=>{if(ids.has(m.libro)){n++;NMARC.set(m.libro,(NMARC.get(m.libro)||0)+1);if(m.nota)NNOTA.set(m.libro,(NNOTA.get(m.libro)||0)+1);
    const t=m.mod||m.fecha||0;if(t>(ULTMARC.get(m.libro)||0))ULTMARC.set(m.libro,t);if(m.fecha)ant=Math.min(ant,m.fecha)}else HUERF++});
  avisoCopia(n,ant);avisoSinArchivo();if(typeof nubeAvisoBiblio==="function")nubeAvisoBiblio();
  pintaEstante();
}
function irVista(v,col){
  if(SEL.on){SEL.on=false;SEL.ids.clear();document.body.classList.remove("eligiendo");$("#barra-sel").hidden=true}
  const deVg=FILTRO.vista==="vg";
  FILTRO.vista=v;FILTRO.col=CON_CLAVE.includes(v)?(col||""):"";
  // el filtro se queda al cambiar de colección; una vista guardada trae el suyo y, al salir de ella, se quita
  if(v==="vg"){const g=vistaDe(FILTRO.col);FILTRO.f=normF(g&&g.f)}else if(deVg)FILTRO.f=F0();
  store.set("bib.filtro",v==="vg"?F0():FILTRO.f);
  if(v!=="buscar"){FILTRO.q="";$("#b-buscar").value=""}
  store.set("bib.vista",v);store.set("bib.col",FILTRO.col);
  pintaEstante();scrollTo(0,0);
  if(v==="buscar")setTimeout(()=>$("#b-buscar").focus({preventScroll:true}),60);
}
function pintaNav(){
  const v=FILTRO.vista,cols=coleccionesDe(),carps=carpetas(),vgs=vistas();
  if((v==="aut"||v==="ser")&&!grupoDe(v,FILTRO.col)){FILTRO.vista=v==="aut"?"autores":"series";FILTRO.col="";store.set("bib.vista",FILTRO.vista);store.set("bib.col","")}
  if((v==="col"&&!cols.includes(FILTRO.col))||(v==="carp"&&!carps.includes(FILTRO.col))||(v==="vg"&&!vistaDe(FILTRO.col))){FILTRO.vista="todo";FILTRO.col="";store.set("bib.vista","todo");store.set("bib.col","")}
  const dentro=c=>COL.nivel(c)?`<span class="sr">, dentro de ${esc(COL.padre(c))}</span>`:"";
  const item=(nav,c,ic,txt,niv,extra)=>`<button class="lat-i" data-nav="${nav}" data-ncol="${esc(c)}" style="--niv:${niv||0}"><span data-i="${ic}"></span><span>${esc(txt)}${extra||""}</span></button>`;
  $("#lat-cols").innerHTML=cols.map(c=>item("col",c,"coleccion",COL.nombre(c),COL.nivel(c),dentro(c))).join("");
  $("#lat-extra").innerHTML=(carps.length?`<h2 class="lat-h">Carpeta de libros</h2>`+carps.map(c=>item("carp",c,"carpeta",COL.nombre(c),COL.nivel(c),dentro(c))).join(""):"")+
    (vgs.length?`<h2 class="lat-h">Mis vistas</h2>`+vgs.map(g=>item("vg",g.id,"filtro",g.n,0)).join(""):"");
  document.querySelectorAll("[data-nav]").forEach(b=>{
    const n=b.dataset.nav,enTab=!!b.closest("#pestanas");
    const on=["col","carp","vg"].includes(n)?(FILTRO.vista===n&&b.dataset.ncol===FILTRO.col):(n===FILTRO.vista||(n==="autores"&&v==="aut")||(n==="series"&&v==="ser")||(enTab&&n==="todo"&&["para-leer","terminados","col","carp","vg","autores","series","aut","ser"].includes(FILTRO.vista)));
    b.classList.toggle("on",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
  });
  const bc=$("#b-cols"),lib=["todo","para-leer","terminados","col","carp","vg","autores","series","aut","ser"].includes(FILTRO.vista),arriba=FILTRO.col.split(SEP)[0];
  bc.hidden=!lib||!LIBROS.length||SEL.on;
  bc.innerHTML=[`<button data-col="" aria-pressed="${FILTRO.vista==="todo"}">Todo</button>`,`<button data-v="para-leer" aria-pressed="${FILTRO.vista==="para-leer"}">Para leer</button>`,`<button data-v="terminados" aria-pressed="${FILTRO.vista==="terminados"}">Terminados</button>`,`<button data-v="autores" aria-pressed="${v==="autores"||v==="aut"}"><span data-i="persona"></span>Autores</button>`,...(LIBROS.some(m=>m.serie)?[`<button data-v="series" aria-pressed="${v==="series"||v==="ser"}"><span data-i="serie"></span>Series</button>`]:[]),
    ...cols.filter(c=>!COL.nivel(c)).map(c=>`<button data-col="${esc(c)}" aria-pressed="${FILTRO.vista==="col"&&arriba===c}">${esc(c)}</button>`),
    ...carps.filter(c=>!COL.nivel(c)).map(c=>`<button data-carp="${esc(c)}" aria-pressed="${FILTRO.vista==="carp"&&arriba===c}"><span data-i="carpeta"></span>Carpeta ${esc(c)}</button>`),
    ...vgs.map(g=>`<button data-vg="${esc(g.id)}" aria-pressed="${FILTRO.vista==="vg"&&FILTRO.col===g.id}"><span data-i="filtro"></span>${esc(g.n)}</button>`)].join("");
  iconos($("#lateral"));iconos(bc);
}
const VACIO=()=>`<div class="vacio"><div class="grande" aria-hidden="true"><span data-i="libros"></span></div><h2>Tu biblioteca está vacía</h2>
  <p>Añade un libro en formato <b>EPUB</b> desde la app Archivos de tu móvil (o arrástralo aquí en el ordenador). Se queda guardado solo en este dispositivo.</p>
  <ol><li>Toca <b>Añadir libro</b>.</li><li>Elige el archivo .epub.</li><li>Ábrelo y, para subrayar, <b>mantén el dedo sobre una palabra y arrastra</b>. Para elegir el color, toca el centro de la página y luego <b>Subrayar</b>.</li></ol></div>`;
// 2.38: el autor va como contenido de CSS: así lo que se lee en la portada coincide con el nombre del botón («Abrir «título», de autor»)
const portadaFalsa=m=>`<div class="falsa" aria-hidden="true" style="background:${colorDe(m.id)}"><b>${esc(m.titulo)}</b><span data-a="${esc(m.autor||"")}"></span></div>`;
/* 2.38: con cientos de libros, crear todas las portadas a la vez tardaba más de medio segundo en el iPhone. En la biblioteca,
   a partir de la ficha PORT_YA, la portada se pone cuando la ficha se acerca a la pantalla (PORT_OBS) y se pinta sin parar la app. */
const PORT_YA=24;let fichaN=-1e9;   // fichaN solo cuenta mientras se pinta la biblioteca (fuera, nunca se difiere)
const PORT_OBS=typeof IntersectionObserver==="function"?new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;const i=e.target;PORT_OBS.unobserve(i);
  const m=LIBROS.find(x=>x.id===i.dataset.dif);const u=m?urlPortada(m):"";i.removeAttribute("data-dif");if(u)i.src=u;else if(m)i.outerHTML=portadaFalsa(m)}},{rootMargin:"800px 0px"}):null;
function diferirPortadas(cont){if(!PORT_OBS){cont.querySelectorAll("img[data-dif]").forEach(i=>{const m=LIBROS.find(x=>x.id===i.dataset.dif);i.removeAttribute("data-dif");if(m)i.src=urlPortada(m)});return}
  cont.querySelectorAll("img[data-dif]").forEach(i=>PORT_OBS.observe(i))}
function portadaHtml(m,dif){if(dif&&!portadaPropia(m)&&m.portada&&!portadas.has(m.id))return `<img alt="" decoding="async" data-por="${esc(m.id)}" data-dif="${esc(m.id)}">`+(m.sinArchivo?`<span class="nube-b" aria-hidden="true">☁︎</span>`:"");
  const u=urlPortada(m);return (u?`<img src="${u}" alt="" decoding="async" data-por="${esc(m.id)}">`:portadaFalsa(m))+(m.sinArchivo?`<span class="nube-b" aria-hidden="true">☁︎</span>`:"")}
/* Si una portada no se puede pintar, se pone la portada de título y autor y se intenta rehacer desde el propio EPUB */
document.addEventListener("error",e=>{const i=e.target;if(!(i instanceof HTMLImageElement)||!i.dataset.por)return;
  const id=i.dataset.por,m=LIBROS.find(x=>x.id===id);if(m)i.outerHTML=portadaFalsa(m);rehacerPortada(id)},true);
const PORT_INTENTO=new Set();
async function rehacerPortada(id){
  if(PORT_INTENTO.has(id))return;PORT_INTENTO.add(id);
  try{const f=await DB.get("archivos",id);if(!f)return;const lib=await EPUB.abrir(await f.arrayBuffer()),p=await EPUB.portada(lib);if(!p)return;
    const r=await DB.get("libros",id);if(!r)return;delete r.portadaB;r.portada=new Blob([await p.arrayBuffer()],{type:p.type});await DB.put("libros",r);
    const u=portadas.get(id);if(u){URL.revokeObjectURL(u);portadas.delete(id)}await renderBiblio()}catch(e){}
}
// Libros añadidos antes de la 2.6: se leen del EPUB la editorial, el año, la serie y el autor para ordenar
async function migrarMeta(){
  let n=0;
  for(const r of await DB.crudo("libros")){if(r.metaV)continue;
    let x=null;try{const f=await DB.get("archivos",r.id);if(f)x=await EPUB.soloMeta(await f.arrayBuffer())}catch(e){}
    if(!x)continue;   // sin EPUB todavía (llega con la sincronización): se intenta en la próxima apertura
    const g=await DB.get("libros",r.id);if(!g)continue;
    Object.assign(g,metaOrden(x));aplicaEd(g);if(L&&L.id===g.id){Object.assign(L,metaOrden(x));aplicaEd(L)}   // el libro abierto también, o lo pisaría al guardar
    await DB.put("libros",g);n++}
  if(n)await renderBiblio();
}
/* 2.36: quita el año pegado al autor en los libros que ya estaban (salvo si el autor se cambió a mano en «Datos del libro») */
async function migrarAutores(){
  if(store.get("bib.autores-v",0)>=1)return;
  let n=0;
  for(const r of await DB.crudo("libros")){
    if(r.ed&&r.ed.f&&r.ed.f.autor!==undefined)continue;
    const c=limpiaAutor(r.autor||"");if(c===(r.autor||""))continue;
    const g=await DB.get("libros",r.id);if(!g)continue;g.autor=c;if(L&&L.id===g.id)L.autor=c;
    await DB.putCallado(g);n++}
  store.set("bib.autores-v",1);
  if(n){store.set("bib.nube-sucio",1);avisaCambio();await renderBiblio()}
}
/* Saca las portadas de las fichas y las pasa a miniaturas (2.23). También las guardadas como Blob (hasta la 2.4); si el
   Blob está roto, la rehace desde el EPUB. Se hace de una en una, sin avisar a la sincronización (las portadas no viajan).
   Si se corta a medias, la siguiente vez sigue: las fichas que ya no llevan portada se saltan. Después, cada vez que se abre
   la app, se quitan las miniaturas de libros que ya no están. */
async function migrarPortadas(){
  let n=0;
  const conPor=(await DB.crudo("libros")).filter(r=>r.portadaB||r.portada instanceof Blob).map(r=>r.id);
  for(const id of conPor){
    const r=(await DB.crudo1(id));if(!r)continue;
    let b=null,t=r.portadaT||"image/jpeg";
    try{if(r.portadaB&&r.portadaB.byteLength)b=r.portadaB;else if(r.portada instanceof Blob){b=await r.portada.arrayBuffer();t=r.portada.type||t}}catch(e){}
    const bien=b&&b.byteLength?await PORT.poner(id,new Blob([b],{type:t})).catch(()=>null):null;
    delete r.portada;delete r.portadaB;delete r.portadaT;await DB.putCallado(r);n++;
    if(!bien){PORT_INTENTO.delete(id);await rehacerPortada(id)}
    if(L&&L.id===id){delete L.portadaB;delete L.portadaT;L.portada=PORT.mapa.get(id)}
  }
  store.set("bib.portadas-v",2);
  const vivos=new Set((await DB.crudo("libros")).map(r=>r.id));
  for(const id of await PORT.ids())if(!vivos.has(id))await PORT.quitar(id);
  if(n)await renderBiblio();
}
function etiquetaLibro(m,dt){const n=NMARC.get(m.id)||0;return `${m.sinArchivo?"Elegir el archivo de":"Abrir"} «${m.titulo}»${m.autor?", de "+m.autor:""}. ${m.sinArchivo?"No está en este dispositivo. ":""}${textoProgreso(m)}${n?`. ${n} subrayado${n===1?"":"s"}`:""}${dt?". "+dt:""}`}
function estadoHtml(m){
  if(m.terminado)return `<span class="lib-e">✓ Terminado</span>`;
  if(esNuevo(m))return `<span class="nuevo">NUEVO</span>`;
  return `<span class="lib-e">${m.prog||0} %</span>`;
}
const TAM_P=()=>{const t=store.get("bib.tam","m");return t==="s"||t==="g"?t:"m"};   // tamaño de las portadas: pequeñas, medianas o grandes (2.27)
function pintaEstante(){
  pintaNav();
  const v=FILTRO.vista,cont=$("#estante"),ini=$("#inicio"),g=v==="vg"?vistaDe(FILTRO.col):null;
  const gr=v==="aut"||v==="ser"?grupoDe(v,FILTRO.col):null;
  $("#v-titulo").textContent=v==="col"||v==="carp"?COL.nombre(FILTRO.col):g?g.n:gr?gr.n:VISTAS[v]||"Todo";
  document.title=(v==="inicio"?"":$("#v-titulo").textContent+" · ")+"Biblioteca";
  const sinBuscar=v==="buscar"&&!FILTRO.q.trim();   // 2.27: en Buscar, Elegir, Filtrar y Ordenar solo salen con algo buscado
  const lib=VISTAS_LIB.includes(v)&&LIBROS.length>0&&!sinBuscar,nf=nFiltro(FILTRO.f);
  $("#herr").hidden=v!=="buscar";$("#b-vista").hidden=v==="inicio"||v==="notas"||INDICES.includes(v)||SEL.on||sinBuscar;
  $("#b-anadir").hidden=v==="notas"||v==="buscar"||INDICES.includes(v)||SEL.on;   // 2.15: «Añadir libro» solo donde se ven los libros
  $("#b-elegir").hidden=!lib||SEL.on;$("#b-filtro").hidden=!lib||SEL.on;
  $("#b-filtro").classList.toggle("act",nf>0&&v!=="vg");$("#b-filtro-n").textContent=nf&&v!=="vg"?nf:"";
  $("#b-filtro").setAttribute("aria-label",nf&&v!=="vg"?`Filtrar, ${nf} filtro${nf===1?"":"s"} puesto${nf===1?"":"s"}`:"Filtrar");
  $("#filtro-res").innerHTML="";pintaSub();
  ini.hidden=v!=="inicio";cont.hidden=v==="inicio";
  if(v==="inicio"){cont.innerHTML="";pintaInicio();return}
  ini.innerHTML="";
  cont.classList.toggle("notas",v==="notas");
  if(v==="notas"){cont.classList.remove("lista");pintaNotasGlobal(cont);return}
  cont.classList.toggle("buscar",v==="buscar");
  if(INDICES.includes(v)){cont.classList.remove("lista");if(!LIBROS.length){cont.innerHTML=VACIO();iconos(cont);return}pintaIndiceGrupos(cont,v);return}
  cont.classList.toggle("lista",FILTRO.como==="lista");cont.dataset.tam=TAM_P();
  if(!LIBROS.length){cont.innerHTML=VACIO();iconos(cont);return}
  const q=plano(FILTRO.q.trim()).replace(/\s+/g," ");
  const ord=v==="ser"?"serie":v==="terminados"&&FILTRO.orden==="ultimo"?"fin":FILTRO.orden;   // en una serie, los libros van en su orden
  const cmp=ORDEN.comparador(ord,FILTRO.orden2);
  const libros=LIBROS.filter(m=>pasaBase(m)&&pasaFiltro(m,FILTRO.f)&&(!q||plano(m.titulo+" "+(m.autor||"")).replace(/\s+/g," ").includes(q))).sort(cmp);
  pintaFiltroRes(libros.length);
  if(v==="buscar"){pintaBuscarTodo(cont,FILTRO.q,libros,libros.map(m=>fichaLibro(m,datoLibro(ord,m))).join(""));return}
  if(!libros.length){
    const vac={"para-leer":"Aún no hay libros en «Para leer». Añádelos desde el botón ··· de cada libro.",terminados:"Aún no has terminado ningún libro. Al llegar a la última página, el libro pasa aquí solo.",col:"Esta colección está vacía. Añade libros desde el botón ··· de cada libro o con «Elegir».",carp:"No hay libros en esta carpeta.",vg:"Ahora mismo ningún libro cumple el filtro de esta vista."}[v];
    cont.innerHTML=`<div class="vacio"><p>${q?`No hay ningún libro que coincida con «${esc(FILTRO.q)}».`:nf&&v!=="vg"&&LIBROS.some(pasaBase)?"Ningún libro cumple el filtro.":esc(vac||"No hay ningún libro.")}</p></div>`;return}
  fichaN=0;cont.innerHTML=libros.map(m=>fichaLibro(m,datoLibro(ord,m))).join("");fichaN=-1e9;diferirPortadas(cont);
  if(SEL.on)selPinta();
}
const datoLibro=(ord,m)=>[ORDEN.dato(ord,m),FILTRO.orden2?ORDEN.dato(FILTRO.orden2,m):""].filter(Boolean).join(" · ");
function fichaLibro(m,dt){const n=NMARC.get(m.id)||0,el=SEL.on&&SEL.ids.has(m.id);
    const boton=SEL.on?`<button class="lib-p${m.sinArchivo?" sin-arch":""}" data-abrir="${esc(m.id)}" aria-pressed="${el}" aria-label="${esc("Elegir «"+m.titulo+"»"+(m.autor?", de "+m.autor:""))}">${portadaHtml(m,fichaN++>=PORT_YA)}<span class="chk" aria-hidden="true">✓</span></button>`
      :`<button class="lib-p${m.sinArchivo?" sin-arch":""}" data-abrir="${esc(m.id)}" aria-label="${esc(etiquetaLibro(m,dt))}">${portadaHtml(m,fichaN++>=PORT_YA)}</button>`;
    return `<div class="lib${el?" elegido":""}" data-id="${esc(m.id)}">${boton}
      <div class="lib-t"><b>${esc(m.titulo)}</b><small>${esc(m.autor||"")}</small>${dt?`<small class="lib-o">${esc(dt)}</small>`:""}</div>
      <div class="lib-i">${estadoHtml(m)}${n?`<span class="sr">, ${n} subrayado${n===1?"":"s"}</span>`:""}<span class="n-sub" aria-hidden="true"${n?` title="${n} subrayado${n===1?"":"s"}"`:""}>${n?icono("subrayador")+n:""}</span><button class="btn mas" data-mas="${esc(m.id)}" aria-label="Más opciones de «${esc(m.titulo)}»"${SEL.on?" hidden":""}>···</button></div>${dt?`<div class="lib-od" aria-hidden="true">${esc(dt)}</div>`:""}</div>`;
}
/* ---- Inicio: seguir leyendo, objetivos de lectura, para leer y añadidos ---- */
const hoyK=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const LECT={dias:()=>store.get("bib.lectura",{}),obj:()=>Object.assign({min:5,libros:5},store.get("bib.objetivo",{}))};
function racha(){const l=LECT.dias(),o=LECT.obj(),d=new Date();let n=0;if((l[hoyK(d)]||0)<o.min*60)d.setDate(d.getDate()-1);while((l[hoyK(d)]||0)>=o.min*60){n++;d.setDate(d.getDate()-1)}return n}
let actLect=0;
setInterval(()=>{ // minutos de lectura: cuenta mientras el libro está abierto y se usa (pasar página o tocar en los últimos 3 minutos)
  if(!L||$("#lector").hidden||document.visibilityState!=="visible"||Date.now()-actLect>180000)return;
  const l=LECT.dias(),k=hoyK();l[k]=(l[k]||0)+15;const ks=Object.keys(l).sort();while(ks.length>400)delete l[ks.shift()];store.set("bib.lectura",l);
  L.tiempo=(L.tiempo||0)+15;guardarPos();   // tiempo de lectura de este libro (orden «Tiempo de lectura»)
},15000);
/* ---- ordenar, ver como, colecciones ---- */
function menuVista(btn){
  const enCol=FILTRO.vista==="col",g=FILTRO.vista==="vg"?vistaDe(FILTRO.col):null;
  const grupos=[...new Set(ORDEN.L.map(o=>o.g))];
  const sentido=(k,d)=>{const [a,z]=ORDEN.etiquetasSentido(k),up=ORDEN.asc(k);
    return `<button data-${d}="1" aria-pressed="${up}">${a}</button><button data-${d}="0" aria-pressed="${!up}">${z}</button>`};
  const ops2=()=>`<option value="">Nada más</option>`+grupos.map(gr=>`<optgroup label="${esc(gr)}">${ORDEN.L.filter(o=>o.g===gr&&o.k!==FILTRO.orden).map(o=>`<option value="${o.k}"${o.k===FILTRO.orden2?" selected":""}>${esc(o.t)}</option>`).join("")}</optgroup>`).join("");
  const hijas=enCol?COL.hijas(coleccionesDe(),FILTRO.col).length:0;
  const hayElegir=VISTAS_LIB.includes(FILTRO.vista)&&LIBROS.length>0;
  const h=abrirHoja("Ordenar y ver",`${hayElegir?`<button class="btn block mv-elegir" data-vx2="elegir"><span data-i="terminado"></span>Elegir varios libros</button>`:""}${hayElegir&&typeof abrirLimpieza==="function"?`<button class="btn block mv-elegir" data-vx2="limpiar"><span data-i="escoba"></span>Limpiar la biblioteca</button>`:""}<div class="hint" id="mv-c">Ver como</div><div class="seg" role="group" aria-labelledby="mv-c"><button data-como="rejilla" aria-pressed="${FILTRO.como!=="lista"}"><span data-i="rejilla"></span> Cuadrícula</button><button data-como="lista" aria-pressed="${FILTRO.como==="lista"}"><span data-i="vlista"></span> Lista</button></div>
    <div class="hint" id="mv-t" style="margin-top:.8rem">Tamaño de las portadas</div><div class="seg" role="group" aria-labelledby="mv-t"><button data-tam="s" aria-pressed="${TAM_P()==="s"}">Pequeñas</button><button data-tam="m" aria-pressed="${TAM_P()==="m"}">Medianas</button><button data-tam="g" aria-pressed="${TAM_P()==="g"}">Grandes</button></div>
    <div class="hint" id="mv-s" style="margin-top:.8rem">Sentido</div><div class="seg mini" role="group" aria-labelledby="mv-s" id="mv-sen">${sentido(FILTRO.orden,"asc")}</div>
    <h3 id="mv-o">Ordenar por</h3>
    ${grupos.map((gr,i)=>`<div class="ord-g" role="group" aria-labelledby="mv-g${i}"><div class="hint" id="mv-g${i}">${esc(gr)}</div>${ORDEN.L.filter(o=>o.g===gr).map(o=>`<button class="ord-b" data-ord="${o.k}" aria-pressed="${FILTRO.orden===o.k}"><span class="ord-v" aria-hidden="true">✓</span>${esc(o.t)}</button>`).join("")}</div>`).join("")}
    <h3><label for="mv-o2">Después, por</label></h3>
    <p class="hint" id="mv-o2h">Cuando dos libros empatan en el primer orden (por ejemplo, el mismo autor), se ordenan por este.</p>
    <select id="mv-o2" aria-describedby="mv-o2h">${ops2()}</select>
    <div class="seg mini" role="group" aria-label="Sentido del segundo orden" id="mv-sen2" style="margin-top:.5rem"${FILTRO.orden2?"":" hidden"}>${FILTRO.orden2?sentido(FILTRO.orden2,"asc2"):""}</div>
    ${enCol?`<h3>Colección «${esc(COL.nombre(FILTRO.col))}»</h3><div class="lista-b"><button class="btn" data-cx="sub"><span data-i="mas"></span>Nueva colección dentro de esta</button><button class="btn" data-cx="renombrar">Cambiar el nombre o el lugar</button><button class="btn peligro" data-cx="borrar">Borrar la colección</button></div><p class="hint">Al borrar la colección no se quita ningún libro${hijas?`; se borran también las ${hijas} colecciones de dentro`:""}.</p>`:""}
    ${g?`<h3>Vista «${esc(g.n)}»</h3><p class="hint">${esc(textoFiltro(g.f)||"Todos los libros")}</p><div class="lista-b"><button class="btn" data-vx="filtro"><span data-i="filtro"></span>Cambiar el filtro</button><button class="btn" data-vx="nombre">Cambiar el nombre</button><button class="btn peligro" data-vx="borrar">Borrar la vista</button></div><p class="hint">Al borrar la vista no se quita ningún libro.</p>`:""}`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`,null,{ancla:btn});
  const sen2=()=>{const d=h.querySelector("#mv-sen2");d.hidden=!FILTRO.orden2;d.innerHTML=FILTRO.orden2?sentido(FILTRO.orden2,"asc2"):""};
  h.addEventListener("change",e=>{if(e.target.id!=="mv-o2")return;FILTRO.orden2=e.target.value;store.set("bib.orden2",FILTRO.orden2);sen2();pintaEstante()});
  h.addEventListener("click",async e=>{
    const o=e.target.closest("[data-ord]");if(o){FILTRO.orden=o.dataset.ord;store.set("bib.orden",FILTRO.orden);if(FILTRO.orden2===FILTRO.orden){FILTRO.orden2="";store.set("bib.orden2","")}
      h.querySelectorAll("[data-ord]").forEach(x=>x.setAttribute("aria-pressed",x===o));h.querySelector("#mv-sen").innerHTML=sentido(FILTRO.orden,"asc");h.querySelector("#mv-o2").innerHTML=ops2();sen2();pintaEstante();return}
    const sb=e.target.closest("[data-asc]");if(sb){ORDEN.ponAsc(FILTRO.orden,sb.dataset.asc==="1");h.querySelector("#mv-sen").innerHTML=sentido(FILTRO.orden,"asc");pintaEstante();return}
    const s2=e.target.closest("[data-asc2]");if(s2){ORDEN.ponAsc(FILTRO.orden2,s2.dataset.asc2==="1");sen2();pintaEstante();return}
    const tp=e.target.closest("[data-tam]");if(tp){store.set("bib.tam",tp.dataset.tam);h.querySelectorAll("[data-tam]").forEach(x=>x.setAttribute("aria-pressed",x===tp));pintaEstante();return}
    const c=e.target.closest("[data-como]");if(c){FILTRO.como=c.dataset.como;store.set("bib.como",FILTRO.como);h.querySelectorAll("[data-como]").forEach(x=>x.setAttribute("aria-pressed",x===c));pintaEstante();return}
    if(e.target.closest("[data-vx2=elegir]")){cerrarHoja(true);selEmpieza();return}
    if(e.target.closest("[data-vx2=limpiar]")){cerrarHoja(true);abrirLimpieza();return}
    const vx=e.target.closest("[data-vx]");if(vx&&g){
      if(vx.dataset.vx==="filtro"){cerrarHoja(true);return menuFiltro($("#b-filtro"))}
      if(vx.dataset.vx==="borrar"){g.borr=true;guardaVista(g);cerrarHoja(true);irVista("todo");toast("Vista «"+g.n+"» borrada");return}
      const h2=abrirHoja("Cambiar el nombre",`<label class="lab" for="vg-r">Nombre de la vista</label><input type="text" id="vg-r" maxlength="40" value="${esc(g.n)}" autocomplete="off">`,`<button class="btn primario block" data-x="ok">Guardar</button>`);
      const ok=()=>{const n=h2.querySelector("#vg-r").value.trim().replace(/\s+/g," ");if(n&&n!==g.n){g.n=n;guardaVista(g)}cerrarHoja(true);pintaEstante()};
      h2.querySelector("[data-x=ok]").addEventListener("click",ok);h2.querySelector("#vg-r").addEventListener("keydown",e2=>{if(e2.key==="Enter"){e2.preventDefault();ok()}});return}
    const x=e.target.closest("[data-cx]");if(!x)return;
    if(x.dataset.cx==="borrar")return cambiaColeccion(FILTRO.col,null);
    if(x.dataset.cx==="sub")return nuevaColeccion(FILTRO.col);
    hojaMoverColeccion(FILTRO.col);
  });
}
// Cambiar el nombre de una colección o moverla dentro de otra (con todas las de dentro)
function hojaMoverColeccion(c){
  const sitios=coleccionesDe().filter(x=>!COL.dentro(x,c));
  const h=abrirHoja("Cambiar el nombre o el lugar",`<label class="lab" for="col-r">Nombre de la colección</label><input type="text" id="col-r" maxlength="40" value="${esc(COL.nombre(c))}" autocomplete="off">
    <label class="lab" for="col-p">Dentro de</label><select id="col-p">${opcionesArbol(sitios,COL.padre(c),"Ninguna (colección principal)")}</select>
    <p class="hint">Las colecciones que tenga dentro se mueven con ella.</p>`,`<button class="btn primario block" data-x="ok">Guardar</button>`);
  const ok=()=>{const n=COL.limpia(h.querySelector("#col-r").value);if(!n){h.querySelector("#col-r").focus();return}
    const nueva=COL.junta(h.querySelector("#col-p").value,n);if(nueva!==c)cambiaColeccion(c,nueva);else cerrarHoja()};
  h.querySelector("[data-x=ok]").addEventListener("click",ok);h.querySelector("#col-r").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();ok()}});
}
async function cambiaColeccion(vieja,nueva){ // nueva = null: borrar (con las de dentro)
  const mapa=c=>COL.dentro(c,vieja)?(nueva?nueva+c.slice(vieja.length):null):c;
  const afect=coleccionesDe().filter(c=>COL.dentro(c,vieja));
  afect.forEach(colFuera);if(nueva)afect.map(mapa).forEach(colAlta);
  for(const m of LIBROS)if((m.colecciones||[]).some(c=>COL.dentro(c,vieja))){const r=await DB.get("libros",m.id);r.colecciones=[...new Set((r.colecciones||[]).map(mapa).filter(Boolean))];await DB.put("libros",r)}
  store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]).map(mapa),...(nueva?[nueva]:[])].filter(Boolean))]);
  // los filtros y las vistas que miraban esa colección pasan a la nueva (o se quedan sin colección)
  const fc=f=>{if(f&&f.col&&COL.dentro(f.col,vieja))f.col=mapa(f.col)||""};
  fc(FILTRO.f);store.set("bib.filtro",FILTRO.vista==="vg"?F0():FILTRO.f);
  for(const g of vistas())if(g.f.col&&COL.dentro(g.f.col,vieja)){fc(g.f);guardaVista(g)}
  avisaCambio();cerrarHoja(true);
  const ir=nueva?mapa(FILTRO.col):COL.padre(vieja);
  FILTRO.col=ir||"";FILTRO.vista=ir?"col":"todo";store.set("bib.col",FILTRO.col);store.set("bib.vista",FILTRO.vista);
  await renderBiblio();toast(nueva?"Colección cambiada":"Colección borrada; los libros siguen en la biblioteca");
}
function nuevaColeccion(padre){
  const cols=coleccionesDe();
  const h=abrirHoja("Nueva colección",`<label class="lab" for="col-nn">Nombre</label><input type="text" id="col-nn" maxlength="40" placeholder="Por ejemplo: Derecho, Novela…" autocomplete="off">
    ${cols.length?`<label class="lab" for="col-np">Dentro de</label><select id="col-np">${opcionesArbol(cols,padre||"","Ninguna (colección principal)")}</select>`:""}
    ${LIBROS.length?`<h3>Libros que entran</h3><div class="col-l">${LIBROS.slice().sort((a,b)=>a.titulo.localeCompare(b.titulo,"es")).map(m=>`<label><input type="checkbox" data-lid="${esc(m.id)}"> ${esc(m.titulo)}</label>`).join("")}</div>`:""}`,
    `<button class="btn primario block" data-x="crear">Crear la colección</button>`);
  setTimeout(()=>h.querySelector("#col-nn").focus(),60);
  h.querySelector("[data-x=crear]").addEventListener("click",async()=>{
    const n=COL.limpia(h.querySelector("#col-nn").value);if(!n){h.querySelector("#col-nn").focus();return}
    const p=h.querySelector("#col-np"),v=COL.junta(p?p.value:"",n);colAlta(v);
    store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),v])]);
    for(const c of h.querySelectorAll("[data-lid]:checked")){const r=await DB.get("libros",c.dataset.lid);r.colecciones=[...new Set([...(r.colecciones||[]),v])];await DB.put("libros",r)}
    avisaCambio();cerrarHoja(true);await renderBiblio();irVista("col",v);toast("Colección «"+n+"» creada");
  });
}
document.querySelectorAll("#lateral,#pestanas").forEach(n=>n.addEventListener("click",e=>{const b=e.target.closest("[data-nav]");if(!b)return;
  if(b.dataset.nav==="nueva-col")return nuevaColeccion();irVista(b.dataset.nav,b.dataset.ncol)}));
$("#b-buscar").addEventListener("input",e=>{FILTRO.q=e.target.value;pintaEstante()});
$("#b-vista").addEventListener("click",e=>menuVista(e.currentTarget));
$("#b-filtro").addEventListener("click",e=>menuFiltro(e.currentTarget));
$("#b-elegir").addEventListener("click",()=>selEmpieza());
$("#b-cols").addEventListener("click",e=>{const b=e.target.closest("[data-col],[data-v],[data-carp],[data-vg]");if(!b)return;
  if(b.dataset.v)irVista(b.dataset.v);else if(b.dataset.carp)irVista("carp",b.dataset.carp);else if(b.dataset.vg)irVista("vg",b.dataset.vg);else if(b.dataset.col)irVista("col",b.dataset.col);else irVista("todo")});
$("#inicio").addEventListener("click",e=>{
  if(e.target.closest("[data-ini=objetivo]"))return abrirObjetivos();
  {const v=e.target.closest("[data-ini-ver]");if(v)return iniVerTodos(v.dataset.iniVer)}
  if(e.target.closest("[data-ini=notas]"))return irVista("notas");
  if(e.target.closest("[data-ini=repasar]"))return typeof vocRepasar==="function"&&vocRepasar();
  if(e.target.closest("[data-ini=citas]")){const d=store.get("bib.citas-dia",{}),k=hoyK();store.set("bib.citas-dia",{k,n:(d.k===k?(+d.n||0):0)+1});
    return inicioExtras($("#inicio")).then(()=>{const b=$("#inicio [data-ini=citas]");if(b)b.focus({preventScroll:true})})}
  const ir=e.target.closest("[data-ini-ir]");if(ir){const m=INI_M.find(x=>x.id===ir.dataset.iniIr)||(typeof INI_C!=="undefined"?INI_C.find(x=>x.id===ir.dataset.iniIr):null);if(m&&typeof ngIr==="function")ngIr(m);return}
  const a=e.target.closest("[data-abrir]");if(a){abrirLibro(a.dataset.abrir);return}
  const m=e.target.closest("[data-mas]");if(m)opcionesLibro(m.dataset.mas,m);
});
/* Recordatorio de copia de seguridad: si hay subrayados y la última copia es vieja (o no hay ninguna y ya hay bastante que perder) */
function avisoCopia(n,ant){
  const c=$("#aviso-copia"),um=store.get("bib.ultima-copia",0),uc=store.get("bib.copia-carp",0),u=Math.max(um,uc),pos=store.get("bib.copia-pospuesta",0),D=864e5,ahora=Date.now();
  const toca=n>0&&ahora>pos&&(u?ahora-u>30*D:(n>=10||ahora-ant>7*D));
  if(!toca){c.innerHTML="";return}
  c.innerHTML=`<div class="aviso" role="note"><div><b>💾 ${!u?"Aún no has guardado ninguna copia de tus subrayados.":uc>um?`Tu carpeta «_subrayados» no se pone al día desde hace ${Math.floor((ahora-u)/D)} días.`:`Tu última copia de seguridad es de hace ${Math.floor((ahora-u)/D)} días.`}</b><br>${nubeConectada()?"Están en este dispositivo y en tu servidor de sincronización, pero no en un archivo tuyo.":"Ahora solo están en este dispositivo."}${uc>um?" Abre Biblioteca en el ordenador con la carpeta conectada, o haz una copia aquí.":""}</div><button class="btn" data-x="copia">Hacer copia</button><button class="x" data-x="luego" aria-label="Recordármelo más adelante">×</button></div>`;
}
function avisoSinArchivo(){
  const c=$("#aviso-arch");if(!c)return;const s=LIBROS.filter(m=>m.sinArchivo).length;
  // carpeta conectada (2.10) a la que el navegador quiere volver a dar permiso
  if(typeof CARP!=="undefined"&&CARP.h&&CARP.permiso&&CARP.permiso!=="granted"){c.innerHTML=`<div class="aviso" role="note"><div><b>📁 Biblioteca necesita permiso para usar tu carpeta «${esc(CARP.nombre)}».</b><br>Con él une sola los libros que te faltan y pone al día tus subrayados en «_subrayados».</div><button class="btn" data-carp="permiso">Dar permiso</button></div>`;return}
  c.innerHTML=s>store.get("bib.aviso-arch-oculto",0)?`<div class="aviso" role="note"><div><b>☁︎ ${s===1?"Un libro de tu biblioteca no tiene":s+" libros de tu biblioteca no tienen"} el archivo en este dispositivo.</b><br>Aparecen en gris. Elige sus archivos (puedes elegir varios a la vez) y cada uno se une solo a su libro, con sus subrayados.</div>
    <label class="btn">Elegir archivos<input type="file" accept=".epub,application/epub+zip" multiple id="f-arch" hidden></label><button class="x" data-x="ocultar" aria-label="Ocultar este aviso">×</button></div>`:"";
}
$("#aviso-arch").addEventListener("change",async e=>{if(e.target.id!=="f-arch")return;const fs=[...e.target.files];e.target.value="";await unirVarios(fs)});
/* varios archivos elegidos a la vez: cada uno se une a su libro sin archivo (o entra como libro nuevo) */
async function unirVarios(fs){
  const antes=new Set(LIBROS.filter(m=>m.sinArchivo).map(m=>m.id));let unidos=0,otros=0;
  for(const f of fs){const id=await anadirLibro(f,{silencio:true});if(id&&antes.has(id))unidos++;else if(id)otros++}
  await renderBiblio();toast(unidos||otros?`${unidos?unidos+(unidos===1?" libro unido a su ficha":" libros unidos a sus fichas"):""}${unidos&&otros?" y ":""}${otros?otros+(otros===1?" libro nuevo":" libros nuevos"):""}`:"No se ha añadido ningún libro")}
$("#aviso-arch").addEventListener("click",e=>{const b=e.target.closest("[data-x=ocultar]");if(!b)return;store.set("bib.aviso-arch-oculto",LIBROS.filter(m=>m.sinArchivo).length);avisoSinArchivo()});
$("#aviso-copia").addEventListener("click",async e=>{const b=e.target.closest("[data-x]");if(!b)return;
  if(b.dataset.x==="copia")await exportarCopia(false);else store.set("bib.copia-pospuesta",Date.now()+7*864e5);
  renderBiblio()});
$("#estante").addEventListener("click",e=>{
  const a=e.target.closest("[data-abrir]");if(a){if(SEL.on)selToca(a.dataset.abrir);else abrirLibro(a.dataset.abrir);return}
  const m=e.target.closest("[data-mas]");if(m)opcionesLibro(m.dataset.mas,m);
});
async function opcionesLibro(id,btn){
  const m=await DB.get("libros",id);if(!m)return;
  const n=(await DB.marcasDe(id)).length;
  const h=abrirHoja(esc(m.titulo),`<p class="hint">${esc(m.autor||"")}${m.autor?" · ":""}${esc(textoProgreso(m))}${!m.terminado&&!esNuevo(m)&&restoLibro(m)?" · quedan "+duracion(restoLibro(m)):""}</p>
    ${ubicHtml(m,true)}
    <div class="lista-b"><button class="btn block primario" data-x="leer">${m.sinArchivo?"Elegir el archivo para leerlo":esNuevo(m)?"Empezar a leer":"Seguir leyendo"}</button>
    <div class="acc4" role="group" aria-label="Acciones del libro">
    <button class="btn" data-x="resumen" aria-label="Resumen de subrayados (${n})"><span data-i="resumen"></span>Resumen${n?` <small>${n}</small>`:""}</button>
    ${m.terminado?"":`<button class="btn" data-x="paraleer" aria-pressed="${!!m.paraLeer}" aria-label="${m.paraLeer?"Para leer: quitar de «Para leer»":"Para leer: añadir a «Para leer»"}"><span data-i="paraleer"></span>Para leer</button>`}
    <button class="btn" data-x="terminado" aria-pressed="${!!m.terminado}" aria-label="${m.terminado?"Terminado: marcar como no terminado":"Terminado: marcar como terminado"}"><span data-i="terminado"></span>Terminado</button>
    <button class="btn" data-x="cols" aria-label="Colecciones${(m.colecciones||[]).length?": "+esc(m.colecciones.join(", ")):""}"><span data-i="coleccion"></span>Colecciones${(m.colecciones||[]).length?` <small>${m.colecciones.length}</small>`:""}</button></div>
    ${autoresDe(m).slice(0,2).map(a=>`<button class="btn block" data-x="autor" data-k="${esc(claveNombre(a))}"><span data-i="persona"></span>Libros de ${esc(a)}</button>`).join("")}
    ${m.serie?`<button class="btn block" data-x="serie" data-k="${esc(claveNombre(m.serie))}"><span data-i="serie"></span>Serie «${esc(m.serie)}»${m.serieN?" · nº "+esc(String(m.serieN).replace(".",",")):""}</button>`:""}
    <button class="btn block" data-x="cua" aria-label="Notas del libro y valoración${m.cua&&m.cua.v?": "+m.cua.v+" de 5":""}"><span data-i="notas"></span>Notas del libro y valoración${m.cua&&m.cua.v?` <small aria-hidden="true">${estrellas(m.cua.v)}</small>`:""}</button>
    <button class="btn block" data-x="datos"><span data-i="lapiz"></span>Datos del libro</button>
    <details class="quitar-d"><summary class="btn block peligro">Quitar…</summary>
    ${m.sinArchivo?"":`<button class="btn block" data-x="sin-arch">Quitar solo de este dispositivo</button>`}
    <button class="btn block peligro" data-x="quitar">Quitar de la biblioteca</button></details></div>`,null,null,{ancla:btn});
  ultimoFoco=btn;enlazaUbic(h,m);
  h.addEventListener("click",async e=>{
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="leer"){cerrarHoja(true);abrirLibro(id)}
    else if(x.dataset.x==="datos"){cerrarHoja(true);editarDatos(id,btn)}
    else if(x.dataset.x==="cua"){cerrarHoja(true);abrirCuaderno(id,btn)}
    else if(x.dataset.x==="autor"||x.dataset.x==="serie"){cerrarHoja(true);irVista(x.dataset.x==="autor"?"aut":"ser",x.dataset.k)}
    else if(x.dataset.x==="sin-arch"){quitarDeAqui(m)}
    else if(x.dataset.x==="resumen"){cerrarHoja(true);location.hash="#resumen/"+id}
    else if(x.dataset.x==="paraleer"){m.paraLeer=!m.paraLeer;m.estT=Date.now();await DB.put("libros",m);cerrarHoja(true);await renderBiblio();toast(m.paraLeer?"Añadido a «Para leer»":"Quitado de «Para leer»")}
    else if(x.dataset.x==="terminado"){m.terminado=m.terminado?0:Date.now();if(m.terminado)m.paraLeer=false;m.estT=Date.now();await DB.put("libros",m);cerrarHoja(true);await renderBiblio();if(m.terminado)ofreceCierre(id,"Marcado como terminado");else toast("Ya no está en «Terminados»")}
    else if(x.dataset.x==="cols")editarColecciones(id);
    else if(x.dataset.x==="quitar"){
      const h2=abrirHoja("¿Quitar este libro?",`<p>Se quitará <b>«${esc(m.titulo)}»</b> de tu biblioteca${nubeConectada()?", en este dispositivo y en los demás que tengas sincronizados":""}. El archivo original (en iCloud Drive o donde lo tengas) no se toca.</p>${m.sinArchivo?"":`<p class="hint">Si solo quieres liberar sitio aquí, usa mejor «Quitar solo de este dispositivo».</p>`}${n?`<p>Tiene <b>${n}</b> subrayado${n===1?"":"s"}. Si los guardas, volverán solos cuando añadas otra vez este mismo libro.</p>`:""}`,
        (n?`<button class="btn block primario" data-borrar="libro">Quitar y guardar los subrayados</button><button class="btn block peligro" data-borrar="todo" style="margin-top:8px">Quitar el libro y sus subrayados</button>`:`<button class="btn block peligro" data-borrar="todo">Sí, quitar el libro</button>`)+`<button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h2.addEventListener("click",async e2=>{const b=e2.target.closest("[data-borrar]");if(!b)return;const todo=b.dataset.borrar==="todo";
        await quitarLibroYa(m,todo);cerrarHoja(true);await renderBiblio();toast(todo||!n?"Libro quitado":"Libro quitado; sus subrayados quedan guardados")});
    }
  });
}
/* quita un libro de la biblioteca (en todos los dispositivos); con todo=false sus subrayados quedan guardados y vuelven si se añade otra vez */
async function quitarLibroYa(m,todo){const id=m.id,q=store.get("bib.quitados",{});
  if(todo)delete q[id];else q[id]={titulo:m.titulo,pos:m.pos,prog:m.prog,resumen:m.resumen,marcadores:m.marcadores||[],colecciones:m.colecciones||[],paraLeer:!!m.paraLeer,terminado:m.terminado||0,estT:m.estT||0,cua:m.cua||null,fecha:Date.now(),quitado:1};
  store.set("bib.quitados",q);ponFuera(id);
  await DB.borrarLibro(id,todo);portadas.delete(id);if(todo&&PREF.lector.fsLibro[id]){delete PREF.lector.fsLibro[id];guardaPref()}}
function abrirLibro(id){const m=LIBROS.find(x=>x.id===id);if(m&&m.sinArchivo)return hojaSinArchivo(id);location.hash="#leer/"+id}
async function quitarDeAqui(m){
  const b=await DB.get("archivos",m.id),mb=b&&b.size?Math.max(1,Math.round(b.size/1048576)):0;
  const h=abrirHoja("¿Quitar solo de este dispositivo?",`<p>Se borra de aquí el archivo de <b>«${esc(m.titulo)}»</b>${mb?` (${mb} MB)`:""} para liberar sitio.</p>
    <p>El libro <b>sigue en tu biblioteca</b>, con sus subrayados, notas, marcadores y la página por la que vas${nubeConectada()?", y en tus otros dispositivos no cambia nada":""}. Aparecerá en gris; para leerlo otra vez aquí, tócalo y elige su archivo.</p>`,
    `<button class="btn block primario" data-x="si">Quitar de este dispositivo</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
  h.querySelector("[data-x=si]").addEventListener("click",async()=>{await quitarArchivo(m.id);portadas.delete(m.id);cerrarHoja(true);await renderBiblio();toast("Quitado de este dispositivo; sigue en tu biblioteca")});
}
/* Hoja de un libro sin archivo: elegir su archivo (se comprueba que es el mismo libro), bajarlo del servidor si aún está allí,
   ver el resumen o quitarlo de la biblioteca */
async function hojaSinArchivo(id){
  const m=await DB.get("libros",id);if(!m)return;
  const n=(await DB.marcasDe(id)).length;
  const h=abrirHoja(esc(m.titulo),`<p class="hint">${esc(m.autor||"")}${m.autor?" · ":""}${esc(textoProgreso(m))}</p>
    <p>Este libro está en tu biblioteca, pero <b>su archivo no está en este dispositivo</b>. ${n?`Sus ${n} subrayado${n===1?"":"s"}, las notas y la página por la que vas están guardados`:"La página por la que vas está guardada"}: al elegir el archivo, sigues donde lo dejaste.</p>
    ${ubicHtml(m,true)}
    <p class="hint">Búscalo ahí al tocar «Elegir el archivo» (en el selector también puedes escribir su nombre en la lupa). Tiene que ser el mismo archivo: otra edición del libro no vale.</p>
    <div class="lista-b"><label class="btn block primario">Elegir el archivo<input type="file" accept=".epub,application/epub+zip" id="f-este" hidden></label>
    <div id="sa-srv"></div>
    ${n?`<button class="btn block" data-x="resumen">Resumen de subrayados (${n})</button>`:""}
    <button class="btn block" data-x="opciones">Más opciones</button></div>
    <p class="hint">Consejo: con <b>Añadir libro</b> puedes elegir varios archivos a la vez; cada uno se une solo a su libro.</p>`,
    `<button class="btn block" data-cerrar="1">Cerrar</button>`);
  // Mientras el servidor aún guarde libros (hasta que se limpie), se puede bajar de allí
  if(nubeConectada())nubePide("/info").then(r=>r.ok?r.json():null).then(j=>{const c=h.querySelector("#sa-srv");
    if(c&&j&&(j.libros||[]).some(x=>x.id===id))c.innerHTML=`<button class="btn block" data-x="srv">Bajarlo de tu servidor</button>`}).catch(()=>{});
  enlazaUbic(h,m);
  h.querySelector("#f-este").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(f)await unirArchivo(m,f)});
  h.addEventListener("click",async e=>{const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="resumen"){cerrarHoja(true);location.hash="#resumen/"+id}
    else if(x.dataset.x==="opciones"){cerrarHoja(true);opcionesLibro(id,x)}
    else if(x.dataset.x==="srv"){x.disabled=true;x.textContent="Bajando…";
      try{const r=await nubePide("/libro/"+id,{espera:900000});if(!r.ok)throw await nubeError(r);
        const blob=await r.blob();cerrarHoja(true);await unirArchivo(m,new File([blob],(m.archivo||m.titulo+".epub"),{type:"application/epub+zip"}))}
      catch(err){x.disabled=false;x.textContent="Bajarlo de tu servidor";toast(err.message||"No se ha podido bajar")}}
  });
}
async function unirArchivo(m,f){
  let id=null;try{id=await hashDe(await f.arrayBuffer())}catch(e){}
  if(id===m.id){const ok=await anadirLibro(f);if(ok===m.id)location.hash="#leer/"+m.id;return}
  const h=abrirHoja("Ese archivo no es este libro",`<p><b>«${esc(f.name)}»</b> no es exactamente el archivo de <b>«${esc(m.titulo)}»</b>: puede ser otra edición, o el mismo libro retocado.</p>
    <p class="hint">Los subrayados van unidos al archivo exacto, para que cada uno caiga en su sitio. Si eliges otro archivo, entra en la biblioteca como un libro aparte, sin estos subrayados.</p>`,
    `<label class="btn block primario">Elegir otro archivo<input type="file" accept=".epub,application/epub+zip" id="f-otro" hidden></label>
     <button class="btn block" data-x="aparte" style="margin-top:8px">Añadirlo como libro aparte</button>
     <button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
  h.querySelector("#f-otro").addEventListener("change",async e=>{const g=e.target.files[0];e.target.value="";if(g){cerrarHoja(true);await unirArchivo(m,g)}});
  h.querySelector("[data-x=aparte]").addEventListener("click",async()=>{cerrarHoja(true);await anadirLibro(f)});
}
async function editarColecciones(id){
  const m=await DB.get("libros",id);if(!m)return;
  const lista=COL.arbol([...coleccionesDe(),...(m.colecciones||[])]);
  const h=abrirHoja("Colecciones",`<p class="hint">«${esc(m.titulo)}»</p><div class="col-l" id="col-l"></div>
    <label class="lab" for="col-n">Nueva colección</label><div class="busca-f"><input type="text" id="col-n" maxlength="40" placeholder="Por ejemplo: Derecho, Novela…" autocomplete="off"><button class="btn" data-x="nueva">Añadir</button></div>`,
    `<button class="btn primario block" data-cerrar="1">Listo</button>`);
  const pinta=()=>{h.querySelector("#col-l").innerHTML=lista.length?lista.map(c=>`<label style="--niv:${COL.nivel(c)}"><input type="checkbox" data-c="${esc(c)}" ${(m.colecciones||[]).includes(c)?"checked":""}> ${esc(COL.nombre(c))}${COL.nivel(c)?`<span class="sr">, dentro de ${esc(COL.padre(c))}</span>`:""}</label>`).join(""):`<p class="hint">Todavía no hay colecciones. Crea la primera aquí abajo.</p>`};
  const guarda=async()=>{await DB.put("libros",m);LIBROS=LIBROS.map(x=>x.id===m.id?{...x,colecciones:m.colecciones}:x);pintaEstante()};
  pinta();
  h.addEventListener("change",e=>{const c=e.target.dataset&&e.target.dataset.c;if(c==null)return;const st=new Set(m.colecciones||[]);if(e.target.checked)st.add(c);else st.delete(c);m.colecciones=[...st];guarda()});
  const nueva=()=>{const i=h.querySelector("#col-n"),v=COL.limpia(i.value);if(!v)return;colAlta(v);store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),v])]);if(!lista.includes(v)){lista.push(v);lista.splice(0,lista.length,...COL.arbol(lista))}m.colecciones=[...new Set([...(m.colecciones||[]),v])];i.value="";pinta();guarda();toast("Añadido a «"+v+"»")};
  h.querySelector("[data-x=nueva]").addEventListener("click",nueva);
  h.querySelector("#col-n").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();nueva()}});
}
$("#f-libro").addEventListener("change",async e=>{
  const fs=[...e.target.files];e.target.value="";
  for(const f of fs)await anadirLibro(f);
});
document.addEventListener("dragover",e=>{if($("#biblio").hidden)return;e.preventDefault()});
document.addEventListener("drop",async e=>{if($("#biblio").hidden)return;e.preventDefault();for(const f of [...(e.dataTransfer&&e.dataTransfer.files||[])])if(/\.epub$/i.test(f.name))await anadirLibro(f)});
async function anadirLibro(file,o={}){
  if(o.fondo)return anadirLibroFondo(file,o);
  const h=abrirHoja("Preparando el libro",`<p id="imp-t">Leyendo «${esc(file.name)}»…</p><div class="barra-p" style="height:8px"><i id="imp-b" style="width:3%"></i></div>`,null);
  try{
    const buf=await file.arrayBuffer();
    const id=await hashDe(buf);
    const ya=await DB.get("libros",id);
    if(ya&&!ya.sinArchivo){cerrarHoja(true);if(!o.silencio)toast("Ese libro ya estaba en la biblioteca");return id}
    const r=await EPUB.importar(buf,(i,n)=>{const b=$("#imp-b");if(b){b.style.width=Math.round(5+90*i/n)+"%";$("#imp-t").textContent=`Preparando el libro… capítulo ${i} de ${n}`}});
    const por=await EPUB.portada(r.libro);
    const cum=[];let t=0;r.longs.forEach(n=>{cum.push(t);t+=n});
    const rec={id,titulo:r.meta.titulo,autor:r.meta.autor,idioma:r.meta.idioma,...metaOrden(r.meta),nCap:r.longs.length,longs:r.longs,total:t,toc:r.toc,portada:por,limpieza:r.limpieza,pl:r.pl||[],
      anadido:Date.now(),alta:Date.now(),ultimo:Date.now(),pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true},marcadores:[],colecciones:[]};
    quitaFuera(id);
    const q=store.get("bib.quitados",{}),prev=q[id]; // se había quitado guardando los subrayados
    if(prev){Object.assign(rec,{pos:prev.pos||rec.pos,prog:prev.prog||0,resumen:prev.resumen||rec.resumen,marcadores:prev.marcadores||[],colecciones:prev.colecciones||[],paraLeer:!!prev.paraLeer,terminado:prev.terminado||0,estT:prev.estT||0,cua:normCua(prev.cua)||undefined,abierto:true});delete q[id];store.set("bib.quitados",q)}
    rec.archivo=file.name||"";rec.tam=buf.byteLength;
    if(ya)Object.assign(rec,usuarioDe(ya));aplicaEd(rec);   // tenía ficha sin archivo: sigue donde se dejó, con todo lo suyo
    await DB.put("archivos",new Blob([buf],{type:"application/epub+zip"}),id);
    await DB.put("libros",rec);
    const nm=(await DB.marcasDe(id)).length;
    if(ya){cerrarHoja(true);await renderBiblio();if(!o.silencio)toast("«"+rec.titulo+"» ya está en este dispositivo"+(nm?`, con sus ${nm} subrayado${nm===1?"":"s"}`:"")+". Sigues donde lo dejaste.");return id}
    cerrarHoja(true);await renderBiblio();
    if(!o.silencio)toast("«"+rec.titulo+"» añadido"+(nm?`, con ${nm} subrayado${nm===1?"":"s"} recuperado${nm===1?"":"s"}`:""));
    return id;
  }catch(err){
    cerrarHoja(true);
    abrirHoja("No se ha podido añadir",`<p>${esc(file.name)}: ${esc(err&&err.message||"Error desconocido")}</p><p class="hint">${err&&(err.name==="QuotaExceededError"||/quota/i.test(err.message||""))?"No queda sitio en este dispositivo para guardar el libro. Libera espacio (por ejemplo, con «Quitar solo de este dispositivo» en libros que no estés leyendo) y vuelve a intentarlo.":"Solo se pueden abrir libros EPUB sin protección (sin DRM). Los libros comprados en tiendas con protección no se pueden abrir."}</p>`);
  }
}

// Igual que anadirLibro, sin ventanas ni avisos: la usa la sincronización para traer libros de otro dispositivo
async function anadirLibroFondo(file){
  try{
    const buf=await file.arrayBuffer(),id=await hashDe(buf);
    const ya=await DB.get("libros",id);
    if(ya&&!ya.sinArchivo)return id;
    const r=await EPUB.importar(buf,()=>{}),por=await EPUB.portada(r.libro);
    let t=0;r.longs.forEach(n=>{t+=n});
    const rec={id,titulo:r.meta.titulo,autor:r.meta.autor,idioma:r.meta.idioma,...metaOrden(r.meta),nCap:r.longs.length,longs:r.longs,total:t,toc:r.toc,portada:por,limpieza:r.limpieza,pl:r.pl||[],
      anadido:Date.now(),alta:Date.now(),ultimo:0,pos:{cap:0,off:0},prog:0,resumen:{intro:"",agrupar:"capitulos",notas:true},marcadores:[],colecciones:[]};
    const q=store.get("bib.quitados",{}),prev=q[id];
    if(prev){Object.assign(rec,{pos:prev.pos||rec.pos,prog:prev.prog||0,resumen:prev.resumen||rec.resumen,marcadores:prev.marcadores||[],colecciones:prev.colecciones||[],paraLeer:!!prev.paraLeer,terminado:prev.terminado||0,estT:prev.estT||0,cua:normCua(prev.cua)||undefined,abierto:true});delete q[id];store.set("bib.quitados",q)}
    rec.archivo=file.name||"";rec.tam=buf.byteLength;
    if(ya)Object.assign(rec,usuarioDe(ya));aplicaEd(rec);
    await DB.put("archivos",new Blob([buf],{type:"application/epub+zip"}),id);
    await DB.put("libros",rec);
    return id;
  }catch(e){return null}
}
/* LIBROS SIN ARCHIVO (2.9). Un libro de la biblioteca cuyo archivo no está en este dispositivo: su ficha (título, índice,
   página, marcadores, resumen, colecciones…) llega con la sincronización y se guarda en «libros» con «sinArchivo».
   No se suben ni se bajan libros: al elegir el archivo (de iCloud Drive, por ejemplo) se une solo a su ficha, porque
   el libro se reconoce por la huella de su contenido. Los subrayados están en «marcas», como los de cualquier libro. */
const USUARIO=["pos","prog","ultimo","anadido","resumen","marcadores","colecciones","paraLeer","terminado","estT","abierto","tiempo","ubic","ubicA","ubicT","ed","cua"];
/* Dónde está el archivo (2.16): nota de texto en la ficha del libro («ubic»). La rellena sola el ordenador con la carpeta
   conectada (ubicA: puesta por la app; no pisa nunca una nota escrita a mano) y se puede escribir en las opciones del libro.
   Viaja con la sincronización y las copias: gana la cambiada más tarde (ubicT). */
const ubicDe=l=>l&&typeof l.ubic==="string"&&l.ubic.trim()?{ubic:l.ubic.slice(0,300),ubicA:!!l.ubicA,ubicT:+l.ubicT||0}:{};
function ubicHtml(m,editar){
  const u=(m.ubic||"").trim();
  return `<div class="ubic"><p class="hint ubic-t">📍 <b>Dónde está el archivo:</b> ${u?esc(u):"sin apuntar"}${m.archivo?`<br>Se llama <b>«${esc(m.archivo)}»</b>`:""}${u&&m.ubicA?`<br><small>Lo apuntó el ordenador con la carpeta conectada (en el iPad o el iPhone, la misma carpeta de iCloud Drive).</small>`:""}</p>
    ${editar?`<details class="ubic-ed"><summary>${u?"Cambiar la nota":"Apuntar dónde está"}</summary><label class="lab" for="ubic-i">Dónde está el archivo</label><textarea id="ubic-i" rows="2" maxlength="300" placeholder="Por ejemplo: iCloud Drive › Biblioteca › Libros › Historia">${esc(m.ubic||"")}</textarea><button class="btn" data-ubic="guardar">Guardar la nota</button></details>`:""}</div>`;
}
function enlazaUbic(h,m,repinta){
  h.addEventListener("click",async e=>{const b=e.target.closest("[data-ubic]");if(!b)return;
    const v=h.querySelector("#ubic-i").value.replace(/\s+/g," ").trim();
    const x=await DB.get("libros",m.id);if(!x)return;x.ubic=v;x.ubicA=false;x.ubicT=Date.now();await DB.put("libros",x);Object.assign(m,{ubic:v,ubicA:false,ubicT:x.ubicT});
    if(L&&L.id===m.id)Object.assign(L,{ubic:v,ubicA:false,ubicT:x.ubicT});
    const c=h.querySelector(".ubic");if(c)c.outerHTML=ubicHtml(m,true);
    toast(v?"Nota guardada":"Nota quitada");avisaCambio();if(repinta)repinta()});
}
const usuarioDe=m=>{const o={};USUARIO.forEach(k=>{if(m[k]!==undefined)o[k]=m[k]});return o};
const tocCorto=t=>(t||[]).slice(0,400).map(x=>({label:String(x.label||"").slice(0,120),cap:+x.cap||0,off:+x.off||0,nivel:+x.nivel||0}));
function fichaDe(l,bl){
  bl=bl||{};
  return aplicaEd({ed:normEd(l.ed)||undefined,id:l.id,titulo:l.titulo||"Libro sin título",autor:limpiaAutor(l.autor||""),idioma:l.idioma||"",archivo:l.archivo||"",tam:+l.tam||0,...metaOrden(l),
    nCap:+l.nCap||(l.longs||[]).length||0,longs:Array.isArray(l.longs)?l.longs:[],total:+l.total||0,toc:tocCorto(l.toc),pl:[],
    anadido:l.anadido||Date.now(),...(+l.alta?{alta:+l.alta}:{}),ultimo:l.ultimo||0,pos:l.pos||{cap:0,off:0},prog:l.prog||0,
    resumen:l.resumen||{intro:"",agrupar:"capitulos",notas:true},
    marcadores:(l.marcadores||[]).filter(x=>x&&!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0))),colecciones:l.colecciones||[],
    paraLeer:!!l.paraLeer,terminado:l.terminado||0,estT:+l.estT||0,abierto:!!l.abierto,tiempo:+l.tiempo||0,...ubicDe(l),cua:normCua(l.cua)||undefined,sinArchivo:true});
}
// Quitar solo el archivo de este dispositivo (para liberar sitio): el libro sigue en la biblioteca con todo lo suyo
async function quitarArchivo(id){
  const m=await DB.get("libros",id);if(!m)return;
  await DB.del("archivos",id);m.sinArchivo=true;await DB.put("libros",m);
}
// Hasta la 2.8 la ficha de un libro que no estaba aquí se guardaba en «bib.quitados»: pasa a ser un libro sin archivo
// (también al fusionar: un dispositivo que aún tenga la 2.8 las sigue mandando así). Las de libros quitados a propósito, no.
async function fichasDeQuitados(){
  const q=store.get("bib.quitados",{}),fl=store.get("bib.fuera",{}),ya=new Set((await DB.crudo("libros")).map(x=>x.id));let n=0;
  for(const [id,prev] of Object.entries(q)){if(ya.has(id)||fl[id]||!prev||prev.quitado)continue;
    await DB.put("libros",fichaDe({...prev,id,ultimo:prev.fecha||0}));delete q[id];n++}
  if(n)store.set("bib.quitados",q);
  return n;
}
// 2.10: el tamaño de cada archivo, para encontrar el libro en la carpeta conectada sin leer todos los archivos
async function migrarTam(){
  if(store.get("bib.tam-v",0)>=1)return;let n=0;
  for(const r of await DB.crudo("libros")){if(r.tam||r.sinArchivo)continue;const b=await DB.get("archivos",r.id);if(!b||!b.size)continue;
    const g=await DB.get("libros",r.id);if(!g)continue;g.tam=b.size;if(L&&L.id===g.id)L.tam=b.size;await DB.put("libros",g);n++}
  store.set("bib.tam-v",1);
}
async function migrarFichas(){
  if(store.get("bib.fichas-v",0)>=1)return;
  const n=await fichasDeQuitados();store.set("bib.fichas-v",1);
  store.set("bib.nube-sucio",1);   // sube el estado con los datos nuevos de cada libro (índice, capítulos) para las fichas de los demás
  if(n)await renderBiblio();
}
/* Libros quitados a propósito («bib.fuera»: id → cuándo). Con la sincronización se quitan también en los demás
   dispositivos, salvo que allí se hayan añadido después. Si vuelves a añadir el libro, se borra la marca. */
/* 2.36.1: «alta» es cuándo entró el libro en la biblioteca (o volvió a entrar). No vale «anadido»: Importar de Libros de Apple
   lo pone en la fecha del primer subrayado, y un libro quitado antes y luego importado se volvía a quitar al sincronizar. */
const entroDespues=(m,ts)=>Math.max(+m.anadido||0,+m.alta||0)>ts;
function quitaFuera(id){const f=store.get("bib.fuera",{});if(f[id]){delete f[id];store.set("bib.fuera",f)}}
function ponFuera(id){const f=store.get("bib.fuera",{}),ahora=Date.now();f[id]=ahora;for(const k of Object.keys(f))if(ahora-f[k]>365*864e5)delete f[k];store.set("bib.fuera",f)}
// Vuelve a leer los subrayados del libro abierto (tras traer cambios de otro dispositivo)
async function recargaMarcasLector(){
  if(!L||!lector)return;
  MARC=new Map();(await DB.marcasDe(L.id)).forEach(m=>{if(!MARC.has(m.cap))MARC.set(m.cap,[]);MARC.get(m.cap).push(m)});
  MARC.forEach(l=>l.sort((a,b)=>a.ini-b.ini));try{lector.pintar()}catch(e){}
}

/* ===================== LECTOR ===================== */
let L=null,LIB=null,MARC=new Map(),lector=null,ruta0=0,SALTO=null; // SALTO: nota de «Notas» que hay que abrir en su libro
const cumDe=(m)=>{const c=[];let t=0;m.longs.forEach(n=>{c.push(t);t+=n});return c};
function colorInfo(id){return COLORES.find(c=>c.id===id)||COLORES[0]}
function etiquetaDe(m,cap,off){let r=null;for(const t of m.toc||[]){if(t.cap<cap||(t.cap===cap&&t.off<=off))r=t;else if(t.cap>cap)break}return r?r.label:m.titulo}
const etiquetaPos=(cap,off)=>etiquetaDe(L,cap,off);
// página aproximada y resto de lectura de un libro cualquiera (no solo el abierto)
const CUMS=new WeakMap();
function cumMeta(m){if(m.cum&&m.cum.length===m.nCap)return m.cum;let c=CUMS.get(m);if(!c){c=cumDe(m);CUMS.set(m,c)}return c}
const pagDeMeta=(m,cap,off)=>Math.floor(((cumMeta(m)[cap]||0)+(off||0))/(m.cpp||1500))+1;
const restoLibro=m=>Math.max(0,(m.total||0)-((cumMeta(m)[(m.pos||{}).cap||0]||0)+((m.pos||{}).off||0)));
/* Ritmo de lectura: caracteres por segundo medidos al pasar página (solo pasos seguidos de 4 a 150 s, sin saltos).
   Mientras no hay 4 minutos medidos se usa un ritmo medio de unas 180 palabras por minuto. */
const RIT={prev:null},RITMO_BASE=1100/60;
const ritmoDatos=()=>Object.assign({c:0,s:0},store.get("bib.ritmo",{}));
const ritmoAfinado=()=>ritmoDatos().s>=240;
const cpsLectura=()=>{const r=ritmoDatos();return r.s>=240&&r.c>0?r.c/r.s:RITMO_BASE};
function sumaRitmo(abs){
  const t=Date.now(),p=RIT.prev;RIT.prev={t,abs};
  if(!p||ultSalto>=p.t)return;
  const dt=(t-p.t)/1000,dc=abs-p.abs;
  if(dt<4||dt>150||dc<=0||dc>cpp()*2.6)return;
  const r=ritmoDatos();r.c+=dc;r.s+=dt;if(r.s>36000){r.c/=2;r.s/=2}store.set("bib.ritmo",r);
}
function duracion(chars){
  let m=Math.round(chars/cpsLectura()/60);if(m<1)return "menos de 1 min";if(m<60)return m+" min";
  let h=Math.floor(m/60),r=Math.round((m%60)/5)*5;if(r===60){h++;r=0}return r?`${h} h ${r} min`:`${h} h`;
}
let guardaT=null;
function guardarPos(ya){clearTimeout(guardaT);const f=()=>{if(L)DB.put("libros",L).catch(()=>{})};if(ya)f();else guardaT=setTimeout(f,700)}
const pctDe=(cap,off)=>Math.min(100,Math.round(100*((L.cum[cap]||0)+off)/Math.max(1,L.total)));
const PROG={mov:false};
/* Número de página aproximado de todo el libro (como en Libros): caracteres por página medidos en un capítulo largo con la letra y el tamaño de ahora */
function midePaginas(){
  if(!L||!lector||!lector.tok||lector.barra)return;   // con la página acortada del modo Subrayar no se mide
  const P=PREF.lector,k=[fsActual(),P.guiones!==false,P.lh,P.margen,P.fuente,P.tema,P.negrita,lector.W,lector.H,!!P.continuo].join(",");
  if(L.cppK===k)return;
  const np=lector.npag*(lector.dos?2:1);
  if(np>=3&&(L.longs[lector.cap]||0)>2500){L.cpp=L.longs[lector.cap]/np;L.cppK=k}
}
const cpp=()=>L&&L.cpp||1500;
const pagDe=(cap,off)=>Math.floor(((L.cum[cap]||0)+(off||0))/cpp())+1;
// Página de la edición impresa (si el EPUB trae «page-list»): la última marca que queda antes del punto en que estás
function impresaDe(cap,off){
  const pl=L&&L.pl;if(!pl||pl.length<5)return "";
  let lo=0,hi=pl.length-1,r=-1;
  while(lo<=hi){const m=(lo+hi)>>1,t=pl[m];if(t.cap<cap||(t.cap===cap&&t.off<=off)){r=m;lo=m+1}else hi=m-1}
  return r<0?"":pl[r].label;
}
function alPaginaImpresa(){if(!lector||lector.cap<0)return;const imp=impresaDe(lector.cap,lector.offActual());if(imp&&$("#lector").classList.contains("fija"))$("#lt-run-bot").textContent=imp}
const pagTotal=()=>Math.max(1,Math.ceil(L.total/cpp()));
function alPagina(p){
  if(!L)return;
  actLect=Date.now();
  L.pos={cap:p.cap,off:p.off};L.ultimo=Date.now();L.abierto=true;if(typeof DISP_ID!=="undefined"){L.posD=DISP_ID;L.posN=DISP}
  const fin=p.cap===L.nCap-1&&p.pag===p.npag-1;
  const pct=fin?100:Math.min(99,pctDe(p.cap,p.off));
  L.prog=pct;
  midePaginas();
  const abs=(L.cum[p.cap]||0)+p.off;sumaRitmo(abs);
  const lab=etiquetaPos(p.cap,p.off),q=(p.npag-1-p.pag)*(lector.dos?2:1),pg=Math.min(pagTotal(),pagDe(p.cap,p.off)),tot=pagTotal();
  const tCap=fin?"":duracion(Math.max(0,(L.longs[p.cap]||0)-p.off)),tLib=fin?"":duracion(Math.max(0,L.total-abs));
  const corto=innerWidth<520&&PREF.lector.flechasCap!==false;   // 2.29: con las flechas « » en el móvil, el texto de abajo más corto para que quepa
  const quedan=(q===0&&p.npag===1&&!fin)?"":(corto?(q>1?`quedan ${q} en el capítulo`:q===1?"queda 1 en el capítulo":(fin?"fin del libro":"última del capítulo")):(q>1?`quedan ${q} páginas en el capítulo`:q===1?"queda 1 página en el capítulo":(fin?"fin del libro":"última página del capítulo")))+(tCap&&innerWidth>=520?` (≈ ${tCap})`:"");
  const sobrio=$("#lector").classList.contains("fija");   // ordenador: como Libros, solo el título arriba y el número de página abajo
  $("#lt-run-top").textContent=sobrio?L.titulo:lab;
  const imp=impresaDe(p.cap,p.off);
  $("#lt-run-bot").textContent=sobrio?(imp||String(pg)):`${imp?"Pág. "+imp:pg+" de "+tot} · ${pct} %${quedan?" · "+quedan:""}`;
  $("#lt-titulo").textContent=L.titulo;
  if(!PROG.mov){const r=$("#lt-prog");r.value=fin?1000:Math.round(1000*(L.cum[p.cap]+p.off)/Math.max(1,L.total));r.setAttribute("aria-valuetext",`Página ${pg} de ${tot}, ${pct} %, ${lab}${tLib?`, quedan unos ${tLib} para acabar el libro`:""}`);$("#lt-prog-t").textContent=$("#lector").classList.contains("fija")?`${imp?"Página "+imp+" de la edición impresa":"Página "+pg+" de "+tot} · ${quedan}${tLib?" · libro: "+tLib:""}`:pct+" %"+(tLib?" · "+tLib:"")}
  pintaCinta();pintaMapa();pintaCapNav();
  anuncia(`Página ${pg} de ${tot}. ${lab}`);
  if(fin&&!L.terminado&&Date.now()-ultSalto>1500){L.terminado=Date.now();L.paraLeer=false;L.estT=L.terminado;{const idF=L.id;setTimeout(()=>ofreceCierre(idF,"Has terminado el libro. Ahora está en «Terminados»."),900)}}
  guardarPos();
}
/* ---- deslizador: moverse por todo el libro ---- */
function posDeValor(v){
  const g=Math.max(0,Math.min(1,v/1000))*L.total;let c=0;
  for(let i=0;i<L.nCap;i++){if(L.cum[i]<=g&&(L.longs[i]>0||c===0))c=i}
  return {cap:c,off:Math.max(0,Math.min(L.longs[c],Math.round(g-L.cum[c])))};
}
$("#lt-prog").addEventListener("input",e=>{if(!L)return;PROG.mov=true;const v=+e.target.value,p=posDeValor(v),lab=etiquetaPos(p.cap,p.off);
  $("#lt-prog-t").textContent=$("#lector").classList.contains("fija")?`Página ${Math.min(pagTotal(),pagDe(p.cap,p.off))} de ${pagTotal()}`:Math.round(v/10)+" %";$("#lt-titulo").textContent=lab;e.target.setAttribute("aria-valuetext",`${Math.round(v/10)} %, ${lab}`)});
$("#lt-prog").addEventListener("change",async e=>{if(!L)return;const p=posDeValor(+e.target.value);PROG.mov=false;await irA(p.cap,p.off)});
/* ---- saltos con vuelta: índice, búsqueda, marcapáginas, enlaces, deslizador ---- */
let VOLVER=null;
function setVolver(){if(!lector||lector.cap<0)return;VOLVER={cap:lector.cap,off:lector.offActual()};$("#lt-volver").hidden=false}
function quitaVolver(){VOLVER=null;$("#lt-volver").hidden=true}
let ultSalto=0; // un salto (índice, nota al pie, búsqueda…) a la última página no da el libro por terminado
async function irA(cap,off,sinVolver){
  ultSalto=Date.now();
  if(!sinVolver)setVolver();
  if(cap===lector.cap)lector.irAOff(off);else await lector.irACap(cap,{off});
}
async function volver(){const v=VOLVER;quitaVolver();if(!v)return;await irA(v.cap,v.off,true)}
$("#lt-volver").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;if(b.dataset.a==="volver")volver();else quitaVolver()});
/* ---- marcapáginas ---- */
function marcaAqui(){if(!L||!lector||lector.cap<0||!lector.tok)return null;return (L.marcadores||[]).find(x=>x.cap===lector.cap&&lector.paginaDe(x.off)===lector.pag)||null}
/* Mapa en la barra de abajo (2.14): rayitas sobre el deslizador donde hay subrayados; más altas donde hay más */
function pintaMapa(){
  const el=$("#lt-mapa");if(!el||!L||!L.cum)return;
  const ms=[];MARC.forEach(l=>l.forEach(m=>ms.push(m)));
  const k=ms.length+":"+ms.reduce((a,m)=>a+m.cap*7919+m.ini,0)+":"+L.total;if(el._k===k)return;el._k=k;
  const N=90,b=new Array(N).fill(0),tot=Math.max(1,L.total);
  ms.forEach(m=>{b[Math.min(N-1,Math.floor(N*((L.cum[m.cap]||0)+m.ini)/tot))]++});
  const mx=Math.max(1,...b);
  el.innerHTML=b.map((n,i)=>n?`<i style="left:${(100*(i+.5)/N).toFixed(2)}%;height:${Math.round(35+65*n/mx)}%"></i>`:"").join("");
  el.hidden=!ms.length;
}
function pintaCinta(){const m=!!marcaAqui();$("#lt-cinta").hidden=!m;$("#lt-top [data-a=marcador]").setAttribute("aria-pressed",String(m))}
/* Un marcador quitado se apunta en «bib.borradas» (como los subrayados) para que una copia de otro dispositivo no lo devuelva */
function apuntaBorrado(id){if(!id)return;const b=store.get("bib.borradas",{});b[id]=Date.now();store.set("bib.borradas",b)}
function alternarMarcador(){
  const x=marcaAqui();
  if(x){L.marcadores=L.marcadores.filter(y=>y!==x);apuntaBorrado(x.id);toast("Marcapáginas quitado")}
  else{L.marcadores=[...(L.marcadores||[]),{id:nuevoId(),cap:lector.cap,off:lector.offActual(),fecha:Date.now()}];toast("Página marcada")}
  pintaCinta();guardarPos(true);
}
/* ---- enlaces y notas al pie ---- */
const esLlamadaNota=a=>a.dataset.nota==="1"||!!a.closest("sup")||!!a.querySelector("sup")||/^[\[(]?(\d{1,4}|[*†‡]{1,3}|[a-z])[\])]?$/i.test(a.textContent.trim());
async function textoNota(ruta,frag){
  if(!frag)return null;
  const i=LIB.spine.findIndex(m=>m.href===ruta);if(i<0)return null;
  const raiz=i===lector.cap?lector.raiz:(await EPUB.capitulo(LIB,i,false)).raiz;
  let el=null;try{el=raiz.querySelector('[id="'+String(frag).replace(/(["\\])/g,"\\$1")+'"]')}catch(_){}
  if(!el)return null;
  const bl=/^(P|LI|DD|BLOCKQUOTE|TD|DIV)$/.test(el.tagName)?el:(el.closest("p,li,dd,blockquote,td,div")||el);
  const t=bl.textContent.replace(/\s+/g," ").trim();
  return t&&t.length<=1500?t:null;
}
async function seguirEnlace(a){
  ultSalto=Date.now();
  if(a.dataset.ext){toast("Este enlace sale del libro y no se abre");return}
  const ruta=a.dataset.ruta,frag=a.dataset.frag;
  if(esLlamadaNota(a)){
    const t=await textoNota(ruta,frag).catch(()=>null);
    if(t){const h=abrirHoja("Nota",`<div class="nota-t">${esc(t)}</div>`,`<div class="fila"><button class="btn" data-x="ir">Ir a la nota</button><button class="btn primario" data-cerrar="1" style="margin-left:auto">Seguir leyendo</button></div>`);
      h.querySelector("[data-x=ir]").addEventListener("click",async()=>{cerrarHoja(true);ultSalto=Date.now();setVolver();if(!(await lector.irRuta(ruta,frag)))quitaVolver()});return}
  }
  setVolver();
  if(!(await lector.irRuta(ruta,frag)))quitaVolver();
}
// 2.12: el libro abierto puede tener su propio tamaño de letra; si no, el general
const fsPropio=()=>{const m=PREF.lector.fsLibro;return L&&m&&+m[L.id]?+m[L.id]:0};
const fsActual=()=>fsPropio()||PREF.lector.fs;
function prefEfectiva(){const P=PREF.lector,t=temaDe(P.tema);return {guiones:P.guiones!==false,fs:fsActual(),fuente:P.fuente==="tema"?t.fuente:P.fuente,lh:P.lh,margen:P.margen,justificar:P.justificar,negrita:!!(P.negrita||t.negrita),dos:P.dos!==false,estilo:P.estilo==="app"?"app":"libro",ancho:[0,1,2].includes(P.ancho)?P.ancho:0,continuo:!!P.continuo}}
function aplicaPrefLector(mantener){
  aplicaTema();
  lector.aplicarPref(prefEfectiva(),mantener);
}
// En el ordenador (pantalla ancha y ratón) las barras salen al mover el ratón o al tabular y se esconden solas, como en Libros del Mac
const mqFija=matchMedia("(min-width: 900px) and (hover: hover) and (pointer: fine)");
function fijaLector(){$("#lector").classList.toggle("fija",mqFija.matches)}
let chromeT=0;
function chromeVer(){
  const l=$("#lector");if(l.hidden||!l.classList.contains("fija"))return;
  l.classList.add("chrome");clearTimeout(chromeT);chromeT=setTimeout(chromeOcultar,2600);
}
function chromeOcultar(){
  const l=$("#lector");if(!l.classList.contains("fija")||l.hidden)return;
  // no se esconden con el ratón encima, con el foco dentro, ni con una ventana abierta
  if($("#lt-top").matches(":hover,:focus-within")||$("#lt-bot").matches(":hover,:focus-within")||!$("#sheet").hidden){chromeT=setTimeout(chromeOcultar,1200);return}
  l.classList.remove("chrome");
}
$("#lector").addEventListener("pointermove",e=>{if(e.pointerType==="mouse"&&!(e.movementX===0&&e.movementY===0))chromeVer()});
$("#lector").addEventListener("focusin",e=>{if(e.target.closest&&e.target.closest("#lt-top,#lt-bot"))chromeVer()});
function crearLector(){
  if(lector)return;
  lector=new Lector({stage:$("#lt-stage"),view:$("#lt-view"),cols:$("#lt-cols"),
    safe:()=>{const cs=getComputedStyle($("#lt-safe"));return {t:(parseFloat(cs.paddingTop)||0),r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0}},
    cb:{pagina:alPagina,marcasDe:cap=>MARC.get(cap)||[],aplicar:aplicarMarca,toqueMarca:editarMarca,centro:()=>{if(!$("#lector").classList.contains("fija"))$("#lector").classList.toggle("chrome")},
      enlace:seguirEnlace,imagen:im=>typeof tocaImagen==="function"&&tocaImagen(im),fin:()=>toast("Has llegado al final del libro"),
      aviso:(partes,borrar)=>borrar?toast("Subrayado borrado",{label:"Deshacer",fn:()=>restaurar(partes)}):avisoSub("Subrayado guardado",partes)}});
  lector.setSub(PREF.lector.sub);pintaColores();
  $("#lt-view").addEventListener("pointerdown",()=>{actLect=Date.now()});
}
let TRAS_RUTA=null;   // libro sin archivo al que se quería entrar (desde una nota, un enlace…): al volver a la biblioteca se abre su hoja
async function abrirLector(id){
  const meta=await DB.get("libros",id);
  if(!meta){toast("No encuentro ese libro");location.hash="";return false}
  const blob=await DB.get("archivos",id);
  if(!blob){if(meta.sinArchivo)TRAS_RUTA=id;else toast("El archivo del libro ya no está en este dispositivo");location.hash="";return false}
  try{LIB=await EPUB.abrir(await blob.arrayBuffer())}catch(e){toast(e.message||"No se puede abrir el libro");location.hash="";return false}
  if(meta.pl===undefined&&LIB.pl&&LIB.pl.length>=5){const m0=meta;EPUB.paginasImpresas(LIB).then(pl=>{m0.pl=pl;DB.put("libros",{...m0,cum:undefined}).catch(()=>{});if(L===m0)alPaginaImpresa()}).catch(()=>{})}
  else if(meta.pl===undefined){meta.pl=[];DB.put("libros",meta).catch(()=>{})}
  L=meta;L.cum=cumDe(L);L.marcadores=L.marcadores||[];L.abierto=true;actLect=Date.now();
  TXT=new Map();BUSQ={q:"",res:[]};quitaVolver();RIT.prev=null;
  MARC=new Map();(await DB.marcasDe(id)).forEach(m=>{if(!MARC.has(m.cap))MARC.set(m.cap,[]);MARC.get(m.cap).push(m)});
  MARC.forEach(l=>l.sort((a,b)=>a.ini-b.ini));
  crearLector();
  $("#biblio").hidden=true;$("#resumen").hidden=true;$("#lector").hidden=false;document.body.classList.add("en-lector");
  $("#lector").classList.remove("chrome","marcando");lector.barra=false;fijaLector();chromeVer();lector.modo="off";lector.color=PREF.lector.color||"amarillo";
  if(typeof LETRAS!=="undefined")await LETRAS.listas;   // 2.21: tus letras, antes de maquetar
  await lector.abrir(LIB,L.idioma);
  aplicaPrefLector(false);
  const ini=typeof posInicial==="function"?posInicial(L):{pos:L.pos||{cap:0,off:0},aviso:null};   // 2.21: si otro dispositivo va por otro sitio, se pregunta
  const p=ini.pos;ultSalto=Date.now();
  await lector.irACap(Math.min(p.cap,L.nCap-1),{off:p.off});
  if(SALTO&&SALTO.libro===id){const s=SALTO;SALTO=null;await irA(Math.min(s.cap,L.nCap-1),s.ini);senalaMarca(s.cap,s.ini,s.fin)}
  if(BUSCA_EN&&BUSCA_EN.libro===id){BUSQ={q:BUSCA_EN.q,res:[]};BUSCA_EN=null;abrirBuscar()}
  if(typeof extrasAbrir==="function"){extrasAbrir();if(ini.aviso)muestraOtro(ini.aviso)}
  if(!store.get("bib.visto-ayuda",0)){store.set("bib.visto-ayuda",1);toast("Toca el centro de la página para ver las opciones. Para subrayar, mantén el dedo sobre una palabra y arrastra.")}
  $("#lector").focus&&$("#lector").setAttribute("tabindex","-1");
  return true;
}
function cerrarLector(){
  if(!lector||$("#lector").hidden)return;
  guardarPos(true);quitaVolver();RIT.prev=null;if(typeof extrasCerrar==="function")extrasCerrar();clearTimeout(buscaR);lector.busca=null;lector.limpiarPintura();lector.liberar();lector.raiz=null;$("#lt-cols").replaceChildren();
  $("#lector").hidden=true;$("#lector").classList.remove("chrome","marcando");document.body.classList.remove("en-lector");
  L=null;LIB=null;
}
/* ---- subrayar ---- */
function fusionar(lista,libro,cap,ini,fin,color,sacar,rec){
  rec=rec||((a,b)=>[a,b]);
  const out=[];let nIni=ini,nFin=fin,idKeep=null;const notas=[],etq=[],rels=[];let fij=false;
  for(const m of lista){
    if(m.fin<=ini||m.ini>=fin){out.push(m);continue}
    if(color&&m.color===color){nIni=Math.min(nIni,m.ini);nFin=Math.max(nFin,m.fin);if(m.nota)notas.push(m.nota);etq.push(...(m.etiq||[]));rels.push(...(m.rel||[]));fij=fij||!!m.fija;idKeep=idKeep||m.id;continue}
    const izq=m.ini<ini,der=m.fin>fin;
    if(izq){const [a,b]=rec(m.ini,ini);out.push({...m,ini:a,fin:b,texto:sacar(a,b),textoRes:""})}
    if(der){const [a,b]=rec(fin,m.fin);out.push({...m,id:izq?nuevoId():m.id,ini:a,fin:b,nota:izq?"":m.nota,texto:sacar(a,b),textoRes:""})}
  }
  if(color)out.push({id:idKeep||nuevoId(),libro,cap,ini:nIni,fin:nFin,texto:sacar(nIni,nFin),color,nota:notas.join("\n"),fecha:Date.now(),incluir:true,...(etq.length?{etiq:etqUnicas(etq)}:{}),...(rels.length?{rel:[...new Set(rels)]}:{}),...(fij?{fija:true}:{})});
  return out.filter(m=>m.texto&&/[\p{L}\p{N}]/u.test(m.texto)).sort((a,b)=>a.ini-b.ini);
}
async function fijarMarcas(cap,nueva){
  const vieja=MARC.get(cap)||[],mapa=new Map(vieja.map(m=>[m.id,JSON.stringify(m)]));
  const puts=nueva.filter(m=>mapa.get(m.id)!==JSON.stringify(m)),ids=new Set(nueva.map(m=>m.id)),dels=vieja.filter(m=>!ids.has(m.id)).map(m=>m.id);
  MARC.set(cap,nueva.map(m=>({...m})));pintaMapa();
  // a la papelera, lo que desaparece de verdad: no lo que se junta con otro subrayado o se queda recortado (salvo si se pierde su nota)
  const papel=vieja.filter(m=>dels.includes(m.id)&&!nueva.some(n=>n.ini<m.fin&&n.fin>m.ini&&(!(m.nota||"").trim()||(n.nota||"").includes(m.nota.trim())))).map(m=>m.id);
  await DB.cambiarMarcas(puts,dels,false,papel);
}
// o.silencio: sin aviso (trozo de un subrayado que sigue en otro capítulo); o.antes: trozos anteriores, para deshacerlo todo junto
async function aplicarMarca(cap,ini,fin,color,o={}){
  const vieja=(MARC.get(cap)||[]).map(m=>({...m}));
  if(color&&lector.cap===cap)fin=lector.sinPuntFinal(ini,fin);   // 2.30: sin coma, punto y coma ni dos puntos al final
  const nueva=fusionar(vieja,L.id,cap,ini,fin,color,(a,b)=>lector.sacar(a,b),(a,b)=>lector.recortar(a,b));
  // 2.30.1: se pinta al momento, sin esperar a la base de datos (en Safari puede tardar si está ocupada); si no se guarda, se quita
  const guarda=fijarMarcas(cap,nueva);
  if(lector.cap===cap)lector.setMarcas(nueva);
  try{await guarda}catch(e){MARC.set(cap,vieja);pintaMapa();if(lector.cap===cap)lector.setMarcas(vieja);toast("No se ha podido guardar el subrayado");return null}
  const parte={cap,vieja};
  if(o.silencio)return parte;
  const todas=[...(o.antes||[]),parte];
  let msg=color?"Subrayado guardado":"Subrayado borrado";
  if(o.largo&&color&&!store.get("bib.visto-largo",0)){store.set("bib.visto-largo",1);msg=`Subrayado como «${colorInfo(color).nombre}». Toca otro color para cambiarlo.`}
  if(color)avisoSub(msg,todas);else toast(msg,{label:"Deshacer",fn:()=>restaurar(todas)});
  return parte;
}
/* 2.32: el aviso «Subrayado guardado · Deshacer» trae los cuadraditos de los colores para cambiar al momento el subrayado recién hecho.
   Lo recién hecho = lo que es nuevo o ha crecido respecto a como estaba antes del gesto (los trozos de otros subrayados que el gesto ha recortado no cuentan). */
function recienSub(partes){
  const base=new Map(),out=[];
  for(const p of partes)if(!base.has(p.cap))base.set(p.cap,p.vieja);
  for(const [cap,vieja] of base){const ant=new Map(vieja.map(m=>[m.id,m]));
    for(const m of MARC.get(cap)||[]){if(!m.color)continue;const a=ant.get(m.id);
      const es=a?(JSON.stringify(a)!==JSON.stringify(m)&&m.ini<=a.ini&&m.fin>=a.fin):!vieja.some(v=>v.color===m.color&&v.ini<=m.ini&&v.fin>=m.fin);
      if(es)out.push({cap,id:m.id,color:m.color})}}
  return out;
}
async function colorRecien(obj,color){
  const caps=[...new Set(obj.map(o=>o.cap))];
  for(const cap of caps){const ids=new Set(obj.filter(o=>o.cap===cap).map(o=>o.id));
    const lista=(MARC.get(cap)||[]).map(m=>ids.has(m.id)?{...m,color}:{...m});
    await fijarMarcas(cap,lista);if(lector&&lector.cap===cap)lector.setMarcas(lista)}
}
function avisoSub(msg,partes){
  const des={label:"Deshacer",fn:()=>restaurar(partes)},obj=recienSub(partes);
  if(!obj.length){toast(msg,des);return}
  const caja=document.createElement("div");caja.className="toast-cols";caja.setAttribute("role","radiogroup");caja.setAttribute("aria-label","Color del subrayado");
  caja.innerHTML=COLORES.map(c=>`<button class="toast-col" role="radio" aria-checked="${c.id===obj[0].color}" data-tc="${c.id}" aria-label="${esc(c.nombre)}" title="${esc(c.nombre)}">${muestraCol(c)}</button>`).join("");
  caja.addEventListener("click",async e=>{const b=e.target.closest("[data-tc]");if(!b)return;
    toast.dura(5000);   // sigue a la vista por si se quiere probar otro color
    caja.querySelectorAll("[data-tc]").forEach(x=>x.setAttribute("aria-checked",x===b));
    try{await colorRecien(obj,b.dataset.tc);anuncia(`Subrayado como «${colorInfo(b.dataset.tc).nombre}»`)}catch(_){toast("No se ha podido cambiar el color")}});
  toast(msg,des,caja);
}
async function restaurar(partes){
  for(const p of [...partes].reverse()){await fijarMarcas(p.cap,p.vieja);if(lector&&lector.cap===p.cap)lector.setMarcas(p.vieja)}
}
function urlDic(w){const l=String(L&&L.idioma||"es").slice(0,2).toLowerCase();w=encodeURIComponent(w.toLowerCase());return l==="es"||!/^[a-z]{2}$/.test(l)?`https://dle.rae.es/${w}`:`https://${l}.wiktionary.org/wiki/${w}`}
function editarMarca(m){
  const cap=m.cap!=null?m.cap:lector.cap;
  const real=(MARC.get(cap)||[]).find(x=>x.id===m.id);if(!real)return;
  const trozos=real.texto.split(/\s+/).filter(Boolean),pal=[...new Set(trozos.map(w=>w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"")).filter(w=>w.length>1))];
  const dic=trozos.length<=3&&pal.length?`<div class="dic fila">${pal.map(w=>`<a class="btn" href="${urlDic(w)}" target="_blank" rel="noopener" data-w="${esc(w)}">📖 «${esc(w)}» en el diccionario</a>`).join("")}</div><p class="hint">La palabra se guarda en Notas › Vocabulario para repasarla.</p>`:"";
  const cols=COLORES.map(c=>`<button class="col" role="radio" aria-checked="${c.id===real.color}" data-c="${c.id}">${muestraCol(c)}${c.nombre}</button>`).join("");
  const h=abrirHoja("Subrayado",`<p class="cita-t" style="--c:${colorInfo(real.color).css};font-family:inherit">«${esc(real.texto)}»</p>
    <div class="colores" role="radiogroup" aria-label="Color del subrayado" style="margin:.6rem 0">${cols}</div>
    <label class="lab" for="nota-m">Nota (opcional)</label><textarea id="nota-m" rows="3" placeholder="Escribe aquí lo que quieras recordar…">${esc(real.nota||"")}</textarea>${dic}`,
    `<div class="fila"><button class="btn" data-x="copiar">Copiar cita</button><button class="btn" data-x="tarjeta">🖼 Tarjeta</button><button class="btn peligro" data-x="borrar">Borrar subrayado</button><button class="btn primario" data-cerrar="1" style="margin-left:auto">Listo</button></div>`);
  const ta=h.querySelector("#nota-m");
  const guarda=async()=>{const lista=(MARC.get(cap)||[]).map(x=>({...x}));const x=lista.find(y=>y.id===real.id);if(!x)return;x.nota=ta.value.trim();await fijarMarcas(cap,lista);if(lector.cap===cap)lector.setMarcas(lista)};
  let t=null;ta.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(guarda,500)});
  ta.addEventListener("blur",guarda);
  h.addEventListener("click",async e=>{
    const dw=e.target.closest(".dic a[data-w]");if(dw&&typeof vocAnadir==="function"){vocAnadir(dw.dataset.w,real);return}   // 2.21
    const c=e.target.closest("[data-c]");
    if(c){const lista=(MARC.get(cap)||[]).map(x=>({...x}));const x=lista.find(y=>y.id===real.id);x.color=c.dataset.c;await fijarMarcas(cap,lista);if(lector.cap===cap)lector.setMarcas(lista);
      h.querySelectorAll("[data-c]").forEach(b=>b.setAttribute("aria-checked",b===c));h.querySelector(".cita-t").style.setProperty("--c",colorInfo(x.color).css);return}
    const x=e.target.closest("[data-x]");if(!x)return;
    if(x.dataset.x==="copiar"){copiarTexto(citaDe(real)).then(ok=>toast(ok?"Cita copiada":"No se ha podido copiar"))}   // 2.28: con su referencia
    if(x.dataset.x==="tarjeta")abrirTarjeta(datosTarjeta(real,L));
    if(x.dataset.x==="borrar"){const lista=(MARC.get(cap)||[]).filter(y=>y.id!==real.id);const vieja=(MARC.get(cap)||[]).map(y=>({...y}));await fijarMarcas(cap,lista);if(lector.cap===cap)lector.setMarcas(lista);cerrarHoja(true);
      toast("Subrayado borrado",{label:"Deshacer",fn:()=>restaurar([{cap,vieja}])})}
  });
}
async function copiarTexto(t){
  try{await navigator.clipboard.writeText(t);return true}catch(e){
    const ta=document.createElement("textarea");ta.value=t;ta.style.cssText="position:fixed;opacity:0";document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand("copy")}catch(_){}ta.remove();return ok}
}
/* ---- barras del lector ---- */
function pintaColores(){
  const caja=$("#lt-bot .colores");
  caja.innerHTML=COLORES.map(c=>`<button class="col" role="radio" aria-checked="false" data-modo="sub" data-c="${c.id}">${muestraCol(c)}${c.nombre}</button>`).join("")+
    `<button class="col" role="radio" aria-checked="false" data-modo="borrar"><i class="goma" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15.5 4.5l4 4-9 9H6.5l-2-2a1.4 1.4 0 0 1 0-2z"/><path d="M10.5 8.5l5 5M10.5 17.5H20"/></svg></i>Borrar</button>`;
  refrescaColores();
}
function refrescaColores(){
  document.querySelectorAll("#lt-bot .col").forEach(b=>{
    const on=lector.modo==="borrar"?b.dataset.modo==="borrar":(b.dataset.modo==="sub"&&b.dataset.c===lector.color);
    b.setAttribute("aria-checked",on);
  });
}
function modoSubrayar(on){
  $("#lector").classList.toggle("marcando",on);lector.setBarra(on);
  if(on){$("#lector").classList.remove("chrome");lector.modo=lector.modo==="off"?"sub":lector.modo;
    if(!store.get("bib.visto-sub",0)){store.set("bib.visto-sub",1);toast("Pasa el dedo sobre el texto para subrayarlo")}}
  else{lector.modo="off";lector.pintar()}
  $("#lt-top [data-a=p-subrayar]").setAttribute("aria-pressed",String(on));
  refrescaColores();
}
$("#lt-bot").addEventListener("click",e=>{
  const col=e.target.closest(".col");
  if(col){if(col.dataset.modo==="borrar")lector.modo="borrar";else{lector.modo="sub";lector.color=col.dataset.c;PREF.lector.color=lector.color;guardaPref()}refrescaColores();return}
  const b=e.target.closest("[data-a]");if(b)accionLector(b.dataset.a);
});
$("#lt-top").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b)accionLector(b.dataset.a)});
function accionLector(a){
  if(a==="salir"){location.hash="";return}
  if(a==="resumen"){location.hash="#resumen/"+L.id;return}
  if(a==="subrayar"){modoSubrayar(true);return}
  if(a==="listo"){modoSubrayar(false);return}
  if(a==="pag-sig"){lector.sig();return}
  if(a==="pag-ant"){lector.ant();return}
  const b=document.querySelector(`#lector [data-a="${a}"]`);
  if(a==="indice")return abrirPanel();
  if(a==="p-notas-b")return abrirPanel("marcas");
  if(a==="p-indice")return abrirPanel("indice",b);
  if(a==="p-marcadores")return abrirPanel("marcadores",b);
  if(a==="p-notas")return abrirPanel("marcas",b);
  if(a==="aa")return abrirTexto();
  if(a==="p-aa")return abrirTexto(b);
  if(a==="buscar")return abrirBuscar();
  if(a==="p-buscar")return abrirBuscar(b);
  if(a==="p-subrayar")return modoSubrayar(!$("#lector").classList.contains("marcando"));
  if(a==="marcador")return alternarMarcador();
}
function senalaMarca(cap,ini,fin,ms=2500){clearTimeout(buscaR);lector.busca={cap,ini,fin};lector.pintar();buscaR=setTimeout(()=>{if(lector){lector.busca=null;lector.pintar()}},ms)}
/* ---- buscar en el libro ---- */
let TXT=new Map(),BUSQ={q:"",res:[]},buscaT=0,buscaR=null;
async function textoCap(i){if(!TXT.has(i)){const {raiz}=await EPUB.capitulo(LIB,i,false);const t=EPUB.textoNodos(raiz).texto();TXT.set(i,{t,p:plano(t)})}return TXT.get(i)}
function abrirBuscar(ancla){
  const h=abrirHoja("Buscar en el libro",`<div class="busca-f"><input type="search" id="bq" aria-label="Qué buscar en el libro" placeholder="Palabra o frase" value="${esc(BUSQ.q)}" autocomplete="off" enterkeyhint="search"></div>
    <p class="hint" id="bq-e" role="status"></p><ul class="lista-m" id="bq-r"></ul>`,ancla&&innerWidth>=760?null:`<button class="btn block" data-cerrar="1">Cerrar</button>`,null,{ancla,clase:"panel"});
  const inp=h.querySelector("#bq");let t=null;
  inp.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(()=>buscar(h,inp.value),350)});
  inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(t);buscar(h,inp.value);inp.blur()}});
  h.querySelector("#bq-r").addEventListener("click",async e=>{const b=e.target.closest("[data-k]");if(!b)return;const r=BUSQ.res[+b.dataset.k];cerrarHoja(true);$("#lector").classList.remove("chrome");
    await irA(r.cap,r.ini);clearTimeout(buscaR);lector.busca={cap:r.cap,ini:r.ini,fin:r.fin};lector.pintar();
    buscaR=setTimeout(()=>{if(lector){lector.busca=null;lector.pintar()}},6000)});
  if(BUSQ.res.length)pintaRes(h);else if(BUSQ.q)buscar(h,BUSQ.q);
  setTimeout(()=>inp.focus({preventScroll:true}),80);
}
async function buscar(h,q){
  const tok=++buscaT;q=q.trim();BUSQ.q=q;BUSQ.res=[];
  const est=h.querySelector("#bq-e"),ul=h.querySelector("#bq-r");
  if(q.length<2){est.textContent=q?"Escribe al menos dos letras.":"";ul.innerHTML="";return}
  const re=new RegExp(plano(q).split(/\s+/).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+"),"g");
  for(let i=0;i<L.nCap;i++){
    if(!TXT.has(i))est.textContent=`Buscando… capítulo ${i+1} de ${L.nCap}`;
    const c=await textoCap(i);if(tok!==buscaT||!h.isConnected)return;
    re.lastIndex=0;let m;
    while((m=re.exec(c.p))){BUSQ.res.push({cap:i,ini:m.index,fin:m.index+m[0].length});if(BUSQ.res.length>=300)break}
    if(BUSQ.res.length>=300)break;
  }
  pintaRes(h);
}
function pintaRes(h){
  const est=h.querySelector("#bq-e"),ul=h.querySelector("#bq-r"),n=BUSQ.res.length,sp=x=>x.replace(/\s+/g," ");
  est.textContent=n?(n>=300?"Más de 300 resultados (se muestran los 300 primeros).":n===1?"1 resultado.":n+" resultados."):"No aparece en el libro.";
  ul.innerHTML=BUSQ.res.map((r,k)=>{const t=TXT.get(r.cap).t,a=Math.max(0,r.ini-60),b=Math.min(t.length,r.fin+80);
    return `<li><button class="fila-m" data-k="${k}"><span class="bq-t">${a>0?"…":""}${esc(sp(t.slice(a,r.ini)))}<mark>${esc(t.slice(r.ini,r.fin))}</mark>${esc(sp(t.slice(r.fin,b)))}${b<t.length?"…":""}<small>${esc(etiquetaPos(r.cap,r.ini))}</small></span><span class="nt-p">${pagDe(r.cap,r.ini)}</span></button></li>`}).join("");
}
document.addEventListener("keydown",e=>{
  if(e.target.closest&&e.target.closest("textarea,input"))return;
  if(e.key==="Escape"){if(!$("#sheet").hidden)cerrarHoja();else if(!$("#lector").hidden)location.hash="";return}
  if($("#lector").hidden||!$("#sheet").hidden||!lector)return;
  if(e.key==="ArrowRight"||e.key==="PageDown"||(e.key===" "&&!e.shiftKey)){e.preventDefault();lector.sig()}
  else if(e.key==="ArrowLeft"||e.key==="PageUp"||(e.key===" "&&e.shiftKey)){e.preventDefault();lector.ant()}
});
let rsz=null;
function alRedimensionar(){clearTimeout(rsz);rsz=setTimeout(()=>{if(lector&&!$("#lector").hidden&&lector.raiz){fijaLector();lector.aplicarPref({},true)}const p=document.querySelector(".sheet.pop");if(p)cerrarHoja(true)},180)}
addEventListener("resize",alRedimensionar);addEventListener("orientationchange",alRedimensionar);

/* ===================== RESUMEN ===================== */
let R=null;
async function abrirResumen(id){
  const meta=await DB.get("libros",id);if(!meta){location.hash="";return false}
  const marcas=await DB.marcasDe(id);
  R={meta,marcas,tab:"editar",ret:null};
  R.meta.resumen=Object.assign({intro:"",agrupar:"capitulos",notas:true,ubicacion:false,excluir:[],caps:{},indice:false,saltos:false},R.meta.resumen||{});
  if(!R.meta.resumen.caps||typeof R.meta.resumen.caps!=="object")R.meta.resumen.caps={};
  $("#biblio").hidden=true;$("#lector").hidden=true;$("#resumen").hidden=false;
  pintaResumen();$("#resumen").scrollTop=0;return true;
}
const modeloR=(todos)=>{const r=R.meta.resumen;return RESUMEN.modelo(R.meta,R.marcas,{agrupar:r.agrupar,notas:r.notas,intro:r.intro,ubicacion:r.ubicacion,excluir:r.excluir,caps:r.caps,indice:r.indice,saltos:r.saltos,ficha:r.ficha===false?null:cuaFicha(R.meta),todos})};
const cuentaR=()=>{const ex=R.meta.resumen.excluir||[],incl=R.marcas.filter(m=>m.incluir!==false&&!ex.includes(m.color)).length;return `${incl} de ${R.marcas.length} subrayados en el resumen. Quita la marca a los que no quieras incluir.`};
let guardaRT=null;
const guardaResumen=()=>{clearTimeout(guardaRT);const m=R.meta;m.resumen.mod=Date.now();guardaRT=setTimeout(()=>DB.put("libros",m).catch(()=>{}),500)};
function pintaResumen(){
  const r=R.meta.resumen,total=R.marcas.length;
  const el=$("#resumen");
  let cuerpo="";
  if(!total){
    cuerpo=`<div class="vacio"><div class="grande" aria-hidden="true">✍️</div><h2>Todavía no hay subrayados</h2><p>Abre el libro, toca el centro de la página y elige <b>Subrayar</b>. Después pasa el dedo sobre el texto.</p><button class="btn primario" data-r="leer">Abrir el libro</button></div>`;
  }else if(R.tab==="editar"){
    const M=modeloR(true);
    cuerpo=`<div class="opc">
      <div><div class="hint" id="l-ag">Ordenar por</div><div class="seg" role="group" aria-labelledby="l-ag"><button data-ag="capitulos" aria-pressed="${r.agrupar==="capitulos"}">Capítulos</button><button data-ag="colores" aria-pressed="${r.agrupar==="colores"}">Tipo de subrayado</button></div></div>
      <label class="cita-f"><input type="checkbox" id="o-notas" ${r.notas?"checked":""}> Incluir mis notas en el resumen</label>
      <label class="cita-f"><input type="checkbox" id="o-ubic" ${r.ubicacion?"checked":""}> Indicar el apartado y el % de cada cita</label>
      ${r.agrupar==="capitulos"?`<label class="cita-f"><input type="checkbox" id="o-idx" ${r.indice?"checked":""}> Índice de capítulos al principio</label>
      <label class="cita-f"><input type="checkbox" id="o-saltos" ${r.saltos?"checked":""}> Cada capítulo en una página nueva (Word y PDF)</label>`:""}
      ${(()=>{const us=COLORES.filter(c=>R.marcas.some(m=>m.color===c.id));return us.length>1?`<div><div class="hint" id="l-tip">Tipos de subrayado que entran</div><div class="tipos" role="group" aria-labelledby="l-tip">${us.map(c=>`<label><input type="checkbox" data-tipo="${c.id}" ${r.excluir.includes(c.id)?"":"checked"}><span class="chip ${c.id==="linea"?"linea":""}" style="${c.id==="linea"?"":"background:"+c.css}"></span>${esc(c.nombre)}</label>`).join("")}</div></div>`:""})()}
      <div class="fila"><button class="btn" data-r="todos-si">Incluir todos</button><button class="btn" data-r="todos-no">Quitar todos</button></div>
      <label class="cita-f"><input type="checkbox" id="o-ficha" ${r.ficha===false?"":"checked"}> Incluir mi valoración, la fecha en que lo terminé y las notas del libro</label>
      <div class="fila"><button class="btn" data-r="cua"><span data-i="notas"></span>Notas del libro y valoración${R.meta.cua&&R.meta.cua.v?` <small aria-hidden="true">${estrellas(R.meta.cua.v)}</small>`:""}</button></div>
      <div><label class="lab" for="o-intro" style="margin-top:0">Introducción o idea general (opcional)</label><textarea id="o-intro" rows="3" placeholder="Unas líneas sobre qué trata el libro o qué te llevas de él…">${esc(r.intro)}</textarea></div>
    </div>
    <p class="hint" id="r-cuenta">${cuentaR()}</p>`+
    M.secciones.map((s,si)=>s.cabeceras.map(h=>`<h2 class="res-sec n${Math.min(h.nivel,2)}">${esc(h.texto)}</h2>`).join("")+
      (r.agrupar==="capitulos"&&s.clave?`<div class="res-capr"><label for="rc-${si}">Tu resumen de «${esc(s.apartado)}» (opcional)</label><textarea id="rc-${si}" data-rcap="${esc(s.clave)}" rows="1" placeholder="Qué te llevas de este capítulo, con tus palabras…">${esc((r.caps||{})[s.clave]||"")}</textarea></div>`:"")+
      s.items.map(it=>{
      const c=colorInfo(it.color);
      const ed=R.ret===it.id;
      return `<div class="cita ${it.incl?"":"fuera"}" data-id="${esc(it.id)}">${ed?`<textarea class="ret" data-ret="${esc(it.id)}" rows="3" style="--c:${c.css}" aria-label="Texto de la cita en el resumen">${esc(it.texto)}</textarea>`:`<div class="cita-t${it.retocado?" retocado":""}" style="--c:${c.css}">«${esc(it.texto)}»</div>`}
        <div class="cita-f"><label><input type="checkbox" data-inc="${esc(it.id)}" ${it.marcado?"checked":""}> Incluir</label><button class="btn" data-ret-b="${esc(it.id)}">${ed?"Hecho":"Retocar texto"}</button>${it.retocado?`<button class="btn" data-orig="${esc(it.id)}">Volver al original</button>`:""}<span class="etq">${esc(c.nombre)}${it.ubic?" · "+esc(it.ubic):""}${it.tipoFuera?" · tipo no incluido":""}${it.retocado?" · retocado":""}</span></div>
        <textarea data-nota="${esc(it.id)}" rows="1" placeholder="Añadir nota…" aria-label="Nota del subrayado">${esc(R.marcas.find(m=>m.id===it.id).nota||"")}</textarea></div>`}).join("")).join("");
  }else{
    cuerpo=`<div class="doc">${RESUMEN.aHtml(modeloR(false))}</div>`;
  }
  const exp=total?`<div class="exportar" role="group" aria-label="Exportar"><button class="btn" data-r="docx"><span data-i="resumen"></span><span>Word</span></button><button class="btn" data-r="md"><span data-i="md"></span><span>Markdown</span></button><button class="btn" data-r="copiar"><span data-i="copiar"></span><span>Copiar texto</span></button><button class="btn" data-r="imprimir"><span data-i="imprimir"></span><span>Imprimir o PDF</span></button></div>`:"";
  el.innerHTML=`<div class="res-cab"><button class="btn volver" data-r="atras"><span data-i="atras"></span><span>Volver</span></button><h1>Resumen · ${esc(R.meta.titulo)}</h1></div>
    <div class="res-c">${total?`<div class="tab-s"><div class="seg" role="group" aria-label="Vista"><button data-tab="editar" aria-pressed="${R.tab==="editar"}">Editar</button><button data-tab="ver" aria-pressed="${R.tab==="ver"}">Vista previa</button></div></div>`:""}${exp}${cuerpo}</div>`;
  iconos(el);el.querySelectorAll("textarea[data-nota],textarea.ret,textarea[data-rcap]").forEach(autosize);
  const tr=el.querySelector("textarea.ret");if(tr)tr.focus({preventScroll:true});
}
function autosize(t){t.style.height="auto";t.style.height=Math.max(44,t.scrollHeight+2)+"px"}
$("#resumen").addEventListener("input",e=>{
  const t=e.target;
  if(t.matches("textarea[data-nota]")){autosize(t);const m=R.marcas.find(x=>x.id===t.dataset.nota);m.nota=t.value;clearTimeout(t._g);t._g=setTimeout(()=>DB.cambiarMarcas([{...m}],[]),400)}
  else if(t.id==="o-intro"){autosize(t);R.meta.resumen.intro=t.value;guardaResumen()}
  else if(t.matches("textarea[data-rcap]")){autosize(t);const c=Object.assign({},R.meta.resumen.caps);if(t.value.trim())c[t.dataset.rcap]=t.value;else delete c[t.dataset.rcap];R.meta.resumen.caps=c;guardaResumen()}
  else if(t.matches("textarea[data-ret]")){autosize(t);const m=R.marcas.find(x=>x.id===t.dataset.ret);const v=t.value.replace(/\s+/g," ").trim();m.textoRes=v&&v!==m.texto?v:"";clearTimeout(t._g);t._g=setTimeout(()=>DB.cambiarMarcas([{...m}],[]),400)}
});
$("#resumen").addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.inc){const m=R.marcas.find(x=>x.id===t.dataset.inc);m.incluir=t.checked;DB.cambiarMarcas([{...m}],[]);t.closest(".cita").classList.toggle("fuera",!t.checked||(R.meta.resumen.excluir||[]).includes(m.color));
    const c=$("#r-cuenta");if(c)c.textContent=cuentaR()}
  else if(t.id==="o-notas"){R.meta.resumen.notas=t.checked;guardaResumen()}
  else if(t.id==="o-ubic"){R.meta.resumen.ubicacion=t.checked;guardaResumen();pintaResumen()}
  else if(t.id==="o-idx"){R.meta.resumen.indice=t.checked;guardaResumen()}
  else if(t.id==="o-ficha"){R.meta.resumen.ficha=t.checked;guardaResumen()}
  else if(t.id==="o-saltos"){R.meta.resumen.saltos=t.checked;guardaResumen()}
  else if(t.dataset.tipo){const ex=new Set(R.meta.resumen.excluir||[]);if(t.checked)ex.delete(t.dataset.tipo);else ex.add(t.dataset.tipo);R.meta.resumen.excluir=[...ex];guardaResumen();pintaResumen()}
});
$("#resumen").addEventListener("click",async e=>{
  const ag=e.target.closest("[data-ag]");if(ag){R.meta.resumen.agrupar=ag.dataset.ag;guardaResumen();pintaResumen();return}
  const tab=e.target.closest("[data-tab]");if(tab){R.tab=tab.dataset.tab;pintaResumen();$("#resumen").scrollTop=0;return}
  const rb=e.target.closest("[data-ret-b]");if(rb){const ya=R.ret===rb.dataset.retB;if(ya){const t=$("#resumen textarea.ret");if(t){const m=R.marcas.find(x=>x.id===rb.dataset.retB);await DB.cambiarMarcas([{...m}],[])}}R.ret=ya?null:rb.dataset.retB;pintaResumen();return}
  const ob=e.target.closest("[data-orig]");if(ob){const m=R.marcas.find(x=>x.id===ob.dataset.orig);m.textoRes="";await DB.cambiarMarcas([{...m}],[]);R.ret=null;pintaResumen();toast("Cita con el texto original");return}
  const b=e.target.closest("[data-r]");if(!b)return;
  const a=b.dataset.r;
  if(a==="atras"){history.back();return}
  if(a==="todos-si"||a==="todos-no"){R.marcas.forEach(m=>{m.incluir=a==="todos-si"});await DB.cambiarMarcas(R.marcas.map(m=>({...m})),[]);pintaResumen();return}
  if(a==="leer"){location.hash="#leer/"+R.meta.id;return}
  if(a==="cua"){clearTimeout(guardaRT);await DB.put("libros",R.meta).catch(()=>{});abrirCuaderno(R.meta.id,b,{alCerrar:()=>setTimeout(()=>{if(R&&!$("#resumen").hidden)pintaResumen()},650)});return}
  const M=modeloR(false);
  if(!M.total){toast("No hay ningún subrayado incluido");return}
  if(a==="docx"){b.disabled=true;try{const blob=await RESUMEN.aDocx(M);await entregar(blob,RESUMEN.nombreArchivo(M.titulo,"docx"))}finally{b.disabled=false}}
  else if(a==="md"){await entregar(new Blob([RESUMEN.aMd(M)],{type:"text/markdown"}),RESUMEN.nombreArchivo(M.titulo,"md"))}
  else if(a==="copiar"){toast(await copiarTexto(RESUMEN.aTexto(M))?"Resumen copiado":"No se ha podido copiar")}
  else if(a==="imprimir"){$("#imprimir").innerHTML=RESUMEN.aHtml(M);setTimeout(()=>print(),60)}
});
async function entregar(blob,nombre){
  const f=new File([blob],nombre,{type:blob.type});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:nombre});return true}catch(e){if(e&&e.name==="AbortError")return false}}
  const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=nombre;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
  toast("Archivo guardado: "+nombre);return true;
}

/* ===================== RUTAS ===================== */
async function ruta(){
  const tok=++ruta0,h=location.hash.slice(1),m=h.match(/^(leer|resumen)\/(.+)$/);
  cerrarHoja(true);
  if(R&&(!m||m[1]!=="resumen")){R=null}
  if(!m){
    cerrarLector();$("#resumen").hidden=true;$("#biblio").hidden=false;
    try{await renderBiblio();if(TRAS_RUTA){const i=TRAS_RUTA;TRAS_RUTA=null;hojaSinArchivo(i)}}catch(e){$("#estante").innerHTML='<div class="vacio"><h2>No se puede usar el almacenamiento</h2><p>Este navegador no deja guardar libros aquí. Prueba a abrir la app desde Safari, fuera de la navegación privada.</p></div>'}
    $("#biblio").focus({preventScroll:true});return;
  }
  if(m[1]==="leer"){
    if(L&&L.id===m[2]&&!$("#lector").hidden)return;
    cerrarLector();const ok=await abrirLector(m[2]);if(tok!==ruta0)return;if(!ok)return;
  }else{
    cerrarLector();$("#resumen").hidden=true;await abrirResumen(m[2]);
  }
}
addEventListener("hashchange",ruta);

/* ===================== AJUSTES ===================== */
$("#b-ajustes").addEventListener("click",()=>abrirAjustes());
function abrirAjustes(){
  const h=abrirHoja("Ajustes",ajustesPlegados(`
    <h3>Apariencia</h3>
    <div class="hint" id="a-t">Tema de la app</div><div class="seg" role="group" aria-labelledby="a-t"><button data-tema="auto" aria-pressed="${PREF.tema==="auto"}">Automático</button><button data-tema="claro" aria-pressed="${PREF.tema==="claro"}">Claro</button><button data-tema="oscuro" aria-pressed="${PREF.tema==="oscuro"}">Oscuro</button></div>
    <div class="hint" id="a-l" style="margin-top:.7rem">Tamaño de letra de la app</div><div class="seg" role="group" aria-labelledby="a-l"><button data-fsapp="m" aria-pressed="${PREF.fsApp==="m"}">Normal</button><button data-fsapp="g" aria-pressed="${PREF.fsApp==="g"}">Grande</button><button data-fsapp="xg" aria-pressed="${PREF.fsApp==="xg"}">Muy grande</button></div>
    ${typeof alAbrirAjustesHTML==="function"?alAbrirAjustesHTML():""}
    ${citaAjustesHTML()}
    <h3>Instalar en el móvil</h3>
    <button class="btn block" data-x="instalar">${isStandalone()?"✓ Ya la estás usando como app instalada":"<span data-i=\"movil\"></span>Cómo añadirla a la pantalla de inicio"}</button>
    ${nubeAjustesHTML()}
    ${carpAjustesHTML()}
    ${typeof appleAjustesHTML==="function"?appleAjustesHTML():""}
    ${typeof papelAjustesHTML==="function"?papelAjustesHTML():""}
    ${typeof limpAjustesHTML==="function"?limpAjustesHTML():""}
    <h3>Copia de seguridad</h3>
    <p class="hint">${nubeConectada()?"Los libros y los subrayados se guardan en este dispositivo y en tu servidor de sincronización.":"Los libros y los subrayados se guardan solo en este móvil."} ${(()=>{const fd=t=>new Date(t).toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"}),u=store.get("bib.ultima-copia",0),c=store.get("bib.copia-carp",0);return (u?"Última copia: "+fd(u)+".":c?"":"Aún no has hecho ninguna copia.")+(c?(u?" ":"")+"La carpeta «_subrayados» se puso al día por última vez el "+fd(c)+".":"")})()}</p>
    <div class="lista-b"><button class="btn block" data-x="exportar">Guardar copia de subrayados y notas (.json)</button>
    <button class="btn block" data-x="exportar-todo">Guardar copia completa, con los libros (.zip)</button>
    <button class="btn block" data-x="perdido"><span data-i="salvavidas"></span>Recuperar lo perdido (copias automáticas)</button>
    <label class="btn block">Recuperar o fusionar una copia<input type="file" id="f-copia" accept=".json,.zip,application/json,application/zip" hidden></label></div>
    <p class="hint">Para tener lo mismo en otro iPhone, iPad o Mac: guarda aquí la copia completa en iCloud Drive y ábrela allí con «Recuperar o fusionar». No pisa lo que ya tienes: suma los libros y subrayados nuevos y se queda con la versión más reciente de cada nota.</p>
    ${HUERF?`<p class="hint">Hay ${HUERF} subrayado${HUERF===1?"":"s"} guardado${HUERF===1?"":"s"} de libros que quitaste. Vuelven solos si añades otra vez el mismo libro.</p><button class="btn block peligro" data-x="huerfanos">Borrar esos subrayados</button>`:""}
    <h3>Acerca de</h3>
    <div class="about"><img src="icon-192.png" alt="" width="56" height="56"><div><b>Biblioteca</b><div class="hint" style="margin:0">Versión ${esc(VERSION)}</div></div></div>
    <p class="hint">Autor: Carlos Moreno Otto.<br>© 2026 Carlos Moreno Otto. Todos los derechos reservados. Uso personal y educativo gratuito.</p>
    <div class="fila"><a class="btn" href="https://github.com/indalo-apps/biblioteca/issues" target="_blank" rel="noopener"><span data-i="sobre"></span>Contacto y sugerencias</a><button class="btn" data-x="privacidad"><span data-i="candado"></span>Privacidad</button></div>
    <h3>Fuentes</h3>
    <p class="hint">Letra Literata: de TypeTogether para Google Fonts, licencia SIL Open Font License 1.1 (va dentro de la app, solo con las letras latinas).</p><p class="hint">Lectura de archivos .zip: JSZip 3.10 (licencia MIT). Los libros son tuyos: la app no incluye ni descarga ninguno. El botón de diccionario abre el <i>Diccionario de la lengua española</i> de la RAE (dle.rae.es), o Wiktionary en libros de otros idiomas. Las definiciones en inglés de Vocabulario vienen de Free Dictionary API (dictionaryapi.dev, licencia CC BY-SA 3.0, textos de Wiktionary); los enlaces de traducción llevan a WordReference. La búsqueda de Datos del libro usa los datos y las portadas de <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a> (Internet Archive) y, para las portadas que le faltan, las de Apple Books (buscador público de Apple; las portadas son de sus editoriales).</p>
    <h3>Aviso</h3>
    <p class="hint">Esta app es una ayuda de lectura y puede contener errores. Si vas a citar un texto, comprueba la cita en el libro original. Solo abre EPUB sin protección (sin DRM).</p>
    <h3>Versión</h3>
    <div class="fila"><button class="btn" data-x="buscar"><span data-i="actualizar"></span>Buscar actualizaciones</button><button class="btn" data-x="novedades">Ver novedades</button></div><p class="hint" id="a-act" role="status">Se actualiza sola cuando hay una versión nueva.</p>
    ${typeof diagAjustesHTML==="function"?diagAjustesHTML():""}`),
    `<button class="btn primario block" data-cerrar="1">Cerrar</button>`);
  if(typeof alAbrirEnlaza==="function")alAbrirEnlaza(h);
  citaEnlaza(h);
  if(typeof diagEnlaza==="function")diagEnlaza(h);
  h.addEventListener("click",async e=>{
    const b=e.target.closest("button,label");if(!b||b.dataset.alabrir)return;
    if(b.dataset.tema){PREF.tema=b.dataset.tema;guardaPref();aplicaTema();h.querySelectorAll("[data-tema]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
    if(b.dataset.fsapp){PREF.fsApp=b.dataset.fsapp;guardaPref();aplicaTema();h.querySelectorAll("[data-fsapp]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
    const x=b.dataset.x;
    if(x&&x.startsWith("n-")){nubeAjustesAccion(x,h);return}
    if(x==="instalar"){cerrarHoja(true);abrirInstalar()}
    else if(x==="perdido")abrirCopiasAuto();
    else if(x==="apple"){if(typeof abrirImportarApple==="function")abrirImportarApple()}
    else if(x==="papelera"){if(typeof abrirPapelera==="function")abrirPapelera()}
    else if(x==="limpieza"){if(typeof abrirLimpieza==="function")abrirLimpieza()}
    else if(x==="exportar")exportarCopia(false);
    else if(x==="exportar-todo")exportarCopia(true);
    else if(x==="huerfanos"){const h2=abrirHoja("¿Borrar esos subrayados?",`<p>Se borrarán para siempre los ${HUERF} subrayados de libros que ya no están en la biblioteca.</p>`,`<button class="btn block peligro" data-hb="1">Sí, borrarlos</button><button class="btn block" data-cerrar="1" style="margin-top:8px">Cancelar</button>`);
      h2.querySelector("[data-hb]").addEventListener("click",async()=>{const ids=new Set((await DB.todos("libros")).map(l=>l.id));await DB.cambiarMarcas([],(await DB.todos("marcas")).filter(m=>!ids.has(m.libro)).map(m=>m.id));store.set("bib.quitados",{});cerrarHoja(true);await renderBiblio();toast("Subrayados borrados")})}
    else if(x==="privacidad")abrirHoja("Privacidad",`<p>Esta app <b>no recoge ningún dato</b>. No hay cuentas, ni publicidad, ni rastreo.</p><p>Tus libros, subrayados, notas y ajustes se guardan en este dispositivo, dentro del navegador o de la app instalada. Si borras los datos del navegador o desinstalas la app, se pierden: por eso conviene guardar de vez en cuando una copia de seguridad.</p><p>Si activas «Sincronizar entre dispositivos», tus subrayados, notas, marcadores, posiciones de lectura y los datos de cada libro (título, autor, índice) se guardan también en tu propio servidor de Cloudflare (no en uno de la app ni de nadie más), protegidos con tu clave. Los archivos de los libros no se suben. La clave no sale del dispositivo: solo se envía una huella de ella.</p><p>El botón «en el diccionario» abre la web de la RAE (o de Wiktionary) en el navegador: solo se envía la palabra que buscas.</p><p>Para las palabras de la lista Inglés de Vocabulario, la app pide su definición a Free Dictionary API (dictionaryapi.dev): también se envía solo la palabra.</p><p>Las letras que añades en Aa se guardan solo en este dispositivo; no se suben a ningún sitio.</p><p>«Buscar», en Datos del libro, solo envía a openlibrary.org el ISBN o el título y el autor que tengas escritos, y a Apple (itunes.apple.com) el título y el autor, y solo cuando tocas Buscar.</p>`);
    else if(x==="buscar"){const v=await buscarVersion(true);$("#a-act").textContent=!v?"No se ha podido comprobar (¿sin conexión?).":(verCmp(v,VERSION)>0?"Hay una versión nueva ("+v+"): se está instalando…":"✓ Tienes la última versión ("+VERSION+")")}
    else if(x==="novedades")verNovedades();
  });
  h.querySelector("#f-copia").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(f)importarCopia(f)});
}
async function datosCopia(){
  const libros=(await DB.todos("libros")).map(m=>({id:m.id,titulo:m.titulo,autor:m.autor,idioma:m.idioma||"",archivo:m.archivo||"",
    tam:m.tam||0,nCap:m.nCap||0,longs:m.longs||[],total:m.total||0,toc:tocCorto(m.toc),autorOrden:m.autorOrden||"",editorial:m.editorial||"",anio:m.anio||0,serie:m.serie||"",serieN:m.serieN||0,
    pos:m.pos,prog:m.prog,resumen:m.resumen,ultimo:m.ultimo,...(m.alta?{alta:m.alta}:{}),marcadores:m.marcadores||[],colecciones:m.colecciones||[],paraLeer:!!m.paraLeer,terminado:m.terminado||0,estT:m.estT||0,abierto:!!m.abierto,anadido:m.anadido||0,tiempo:m.tiempo||0,posD:m.posD||"",posN:m.posN||"",...ubicDe(m),ed:m.ed||null,cua:m.cua||null}));
  return {app:"biblioteca",version:5,fecha:new Date().toISOString(),libros,marcas:await DB.todos("marcas"),borradas:store.get("bib.borradas",{}),quitados:store.get("bib.quitados",{}),fuera:store.get("bib.fuera",{}),
    colecciones:store.get("bib.colecciones",[]),colFuera:store.get("bib.col-fuera",{}),colAlta:store.get("bib.col-alta",{}),vistas:vistasTodas(),lectura:store.get("bib.lectura",{}),objetivo:store.get("bib.objetivo",null),ritmo:store.get("bib.ritmo",null),subrayado:PREF.lector.sub,
    vocab:store.get("bib.vocab",[]),vocabBorr:store.get("bib.vocab-borr",{}),cita:store.get("bib.cita",null),letra:typeof letraParaCopia==="function"?letraParaCopia():null,copiaCarp:store.get("bib.copia-carp",0)};
}
async function exportarCopia(completa){
  const j=await datosCopia(),f=new Date().toISOString().slice(0,10);let ok=false;
  if(completa){
    abrirHoja("Preparando la copia",`<p>Juntando ${j.libros.length} libro${j.libros.length===1?"":"s"} y sus subrayados…</p>`,null);
    try{
      const z=new JSZip();z.file("biblioteca.json",JSON.stringify(j));
      for(const l of j.libros){const b=await DB.get("archivos",l.id);if(b)z.file("libros/"+l.id+".epub",b)}
      const blob=await z.generateAsync({type:"blob",mimeType:"application/zip",compression:"STORE"});
      cerrarHoja(true);ok=await entregar(blob,"Biblioteca copia completa "+f+".zip");
    }catch(e){cerrarHoja(true);toast("No se ha podido hacer la copia");return}
  }else ok=await entregar(new Blob([JSON.stringify(j)],{type:"application/json"}),"Biblioteca copia "+f+".json");
  if(ok){store.set("bib.ultima-copia",Date.now());store.set("bib.copia-pospuesta",0)}
}
/* FUSIÓN de una copia (archivo) o del estado del servidor de sincronización con lo de este dispositivo. Devuelve qué ha cambiado. */
const meta0=m=>({r:m.resumen,p:m.pos,g:m.prog,u:m.ultimo,k:m.marcadores,c:m.colecciones,l:!!m.paraLeer,t:m.terminado||0,e:m.estT||0,a:!!m.abierto,s:m.tiempo||0,d:(m.ed&&m.ed.t)||0,q:(m.cua&&m.cua.t)||0,w:[m.ubic||"",!!m.ubicA,m.ubicT||0],n:m.anadido||0,h:m.alta||0});
async function fusionarDatos(j){
  /* FUSIÓN: cada subrayado se queda en su versión más reciente (campo «mod»; en copias antiguas, su fecha);
     un subrayado borrado en un sitio después de su última edición en el otro se borra también. Nada se pisa a ciegas. */
  const tm=m=>m.mod||m.fecha||0,loc=new Map((await DB.todos("marcas")).map(m=>[m.id,m]));
  const bl=store.get("bib.borradas",{}),bj=j.borradas&&typeof j.borradas==="object"?j.borradas:{};
  const nuevas=[],cambiadas=[],quitar=[];
  for(const m of j.marcas){if(!m||!m.id||!m.libro)continue;const l=loc.get(m.id);
    if(!l){if(!(bl[m.id]&&bl[m.id]>=tm(m)))nuevas.push(m)}
    else if(tm(m)>tm(l))cambiadas.push(m)}
  for(const [id,ts] of Object.entries(bj)){const l=loc.get(id);if(l&&+ts>tm(l))quitar.push(id)}
  await DB.cambiarMarcas([...nuevas,...cambiadas],quitar,true);
  for(const [id,ts] of Object.entries(bj))if(+ts>(bl[id]||0))bl[id]=+ts;
  store.set("bib.borradas",bl);
  // 2.18: colecciones borradas o renombradas y vistas guardadas, antes de unir las colecciones de cada libro
  if(j.colFuera&&typeof j.colFuera==="object")store.set("bib.col-fuera",unePorFecha(store.get("bib.col-fuera",{}),j.colFuera));
  if(j.colAlta&&typeof j.colAlta==="object")store.set("bib.col-alta",unePorFecha(store.get("bib.col-alta",{}),j.colAlta));
  uneVistas(j.vistas);
  for(const l of j.libros||[]){const m=await DB.get("libros",l.id);if(!m)continue;const antes=JSON.stringify(meta0(m));
    // cuándo se añadió (2.24): la primera vez en cualquier dispositivo. Así todos tienen la misma ficha y no se pisan su paquete al sincronizar
    if(+l.anadido>0&&!(+m.anadido>0&&+m.anadido<=+l.anadido))m.anadido=+l.anadido;
    if(+l.alta>(+m.alta||0))m.alta=+l.alta;   // 2.36.1: la entrada más reciente (para los quitados en otro dispositivo)
    const rl=m.resumen||{},rc=l.resumen||{};   // el resumen: gana el cambiado más tarde («mod»); en copias sin fecha, como antes
    if(rl.mod||rc.mod){if((rc.mod||0)>(rl.mod||0))m.resumen=rc}else m.resumen=Object.assign({},rc,rl.intro?rl:{});
    if(l.pos&&(l.ultimo||0)>(m.ultimo||0)){   // la posición de lectura más reciente
      // 2.21: si viene de otro dispositivo, la de este se guarda aparte («posAqui») para preguntar al abrir el libro
      if(typeof DISP_ID!=="undefined"&&l.posD&&l.posD!==DISP_ID){if(m.pos&&(!m.posD||m.posD===DISP_ID))m.posAqui={pos:m.pos,prog:m.prog};if(L&&L.id===m.id&&typeof otroEnVivo==="function")otroEnVivo(l)}
      m.pos=l.pos;m.prog=l.prog;m.ultimo=l.ultimo;m.posD=l.posD||"";m.posN=l.posN||""}
    else if(l.pos&&!m.prog){m.pos=l.pos;m.prog=l.prog}
    const ids=new Set((m.marcadores||[]).map(x=>x.id));m.marcadores=[...(m.marcadores||[]),...(l.marcadores||[]).filter(x=>x&&!ids.has(x.id))].filter(x=>!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0)));   // borrado después de su última vez: fuera
    m.colecciones=[...new Set([...(m.colecciones||[]),...(l.colecciones||[])])].filter(colViva);
    /* «Para leer» y «Terminado» (2.19): gana el último cambio («estT»). Si ninguno de los dos lo sabe (copias de antes), como antes */
    const te=+l.estT||0;
    if(te||m.estT){if(te>(m.estT||0)){m.paraLeer=!!l.paraLeer;m.terminado=+l.terminado||0;m.estT=te}}
    else{if(l.paraLeer)m.paraLeer=true;if(l.terminado&&!m.terminado)m.terminado=l.terminado}
    if(l.abierto)m.abierto=true;
    if((+l.tiempo||0)>(m.tiempo||0))m.tiempo=+l.tiempo;   // tiempo de lectura: el mayor de los dos
    if(typeof l.ubic==="string"&&(+l.ubicT||0)>(m.ubicT||0)){m.ubic=l.ubic.slice(0,300);m.ubicA=!!l.ubicA;m.ubicT=+l.ubicT}   // dónde está el archivo: la nota más reciente
    if(uneEd(m,l)&&L&&L.id===m.id)aplicaL(m);
    uneCua(m,l);   // 2.28: notas del libro y valoración: gana el cambio más reciente   // datos del libro cambiados a mano (2.20): gana el cambio más reciente
    let completa=false;   // una ficha sin archivo que aún no tenía el índice o los capítulos (llegó de una versión anterior)
    if(m.sinArchivo&&((!m.tam&&+l.tam)||(!m.archivo&&l.archivo))){m.tam=m.tam||+l.tam||0;m.archivo=m.archivo||l.archivo||"";completa=true}   // para buscarlo en la carpeta (2.10)
    if(m.sinArchivo&&!m.nCap&&+l.nCap){Object.assign(m,{nCap:+l.nCap,longs:l.longs||[],total:+l.total||0,toc:tocCorto(l.toc),idioma:l.idioma||m.idioma||"",archivo:l.archivo||m.archivo||""},metaOrden(l));completa=true}
    if(JSON.stringify(meta0(m))===antes&&!completa)continue;   // sin cambios: no se vuelve a guardar
    if(L&&L.id===m.id){Object.assign(L,{ubic:m.ubic,ubicA:m.ubicA,ubicT:m.ubicT,marcadores:m.marcadores,colecciones:m.colecciones,paraLeer:m.paraLeer,terminado:m.terminado,estT:m.estT,resumen:m.resumen,cua:m.cua,tiempo:Math.max(L.tiempo||0,m.tiempo||0)});m.tiempo=L.tiempo;m.pos=L.pos;m.prog=L.prog;m.ultimo=L.ultimo;m.posD=L.posD;m.posN=L.posN;delete m.posAqui} // el libro abierto manda en su página
    await DB.put("libros",m)}
  if(Array.isArray(j.colecciones))store.set("bib.colecciones",[...new Set([...store.get("bib.colecciones",[]),...j.colecciones])].filter(colViva));
  if(j.lectura&&typeof j.lectura==="object"){const l=store.get("bib.lectura",{});Object.entries(j.lectura).forEach(([k,v])=>{l[k]=Math.max(l[k]||0,+v||0)});store.set("bib.lectura",l)}
  if(j.objetivo&&!store.get("bib.objetivo",null))store.set("bib.objetivo",j.objetivo);
  if(j.ritmo&&j.ritmo.s>ritmoDatos().s&&j.ritmo.c>0)store.set("bib.ritmo",{c:+j.ritmo.c,s:+j.ritmo.s});
  // Ajustes del subrayado: gana el cambio más reciente
  if(j.subrayado&&typeof j.subrayado==="object"&&(+j.subrayado.t||0)>(PREF.lector.sub.t||0)){PREF.lector.sub=normSub(j.subrayado);guardaPref();subColores(PREF.lector.sub);if(lector)lector.setSub(PREF.lector.sub);if(typeof pintaColores==="function"&&lector)pintaColores()}
  citaFusiona(j.cita);   // 2.28: cómo se copia una cita
  if(typeof letraFusiona==="function")letraFusiona(j.letra);   // 2.21: la letra elegida
  if(typeof vocFusiona==="function")vocFusiona(j.vocab,j.vocabBorr);   // 2.21: vocabulario
  if(+j.copiaCarp>store.get("bib.copia-carp",0))store.set("bib.copia-carp",+j.copiaCarp);   // 2.26: «_subrayados» puesta al día en otro dispositivo
  if(j.quitados&&typeof j.quitados==="object")store.set("bib.quitados",Object.assign({},j.quitados,store.get("bib.quitados",{})));
  /* Libros de la copia que no están aquí (2.9): entran en la biblioteca como libros sin archivo, con su página, marcadores,
     colecciones y resumen; al elegir el archivo se leen donde se dejaron. Los quitados a propósito (bib.fuera) no entran:
     se guardan como antes en «bib.quitados», para que vuelvan solos si se añade otra vez el EPUB */
  let fichas=0;
  {const ya=new Set((await DB.todos("libros")).map(x=>x.id)),q=store.get("bib.quitados",{}),flm=Object.assign({},store.get("bib.fuera",{}));let c=false;
    for(const [id,ts] of Object.entries(j.fuera&&typeof j.fuera==="object"?j.fuera:{}))if(+ts>(flm[id]||0))flm[id]=+ts;
    for(const l of j.libros||[]){if(!l||!l.id||ya.has(l.id))continue;
      if(!(flm[l.id]&&!entroDespues(l,flm[l.id]))){
        const f=fichaDe(l,bl),prev=q[l.id];
        if(prev){const ids=new Set(f.marcadores.map(x=>x.id));f.marcadores.push(...(prev.marcadores||[]).filter(x=>x&&!ids.has(x.id)&&!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0))));
          if((prev.fecha||0)>(f.ultimo||0)&&prev.pos){f.pos=prev.pos;f.prog=prev.prog||0}delete q[l.id];c=true}
        await DB.put("libros",f);ya.add(l.id);fichas++;continue}
      const fe=l.ultimo||0;if(q[l.id]&&(q[l.id].fecha||0)>=fe)continue;
      q[l.id]={titulo:l.titulo,pos:l.pos,prog:l.prog,resumen:l.resumen,marcadores:(l.marcadores||[]).filter(x=>x&&!(bl[x.id]&&bl[x.id]>=(x.mod||x.fecha||0))),colecciones:l.colecciones||[],paraLeer:!!l.paraLeer,terminado:l.terminado||0,estT:+l.estT||0,cua:normCua(l.cua),fecha:fe,quitado:1};c=true}
    if(c)store.set("bib.quitados",q)}
  // Libros quitados a propósito en otro dispositivo: se quitan aquí si no se han añadido aquí después (los subrayados se guardan)
  const fl=store.get("bib.fuera",{}),fj=j.fuera&&typeof j.fuera==="object"?j.fuera:{};
  for(const [id,ts] of Object.entries(fj))if(+ts>(fl[id]||0))fl[id]=+ts;
  let fuera=0;
  for(const m of await DB.todos("libros")){const ts=fl[m.id];if(!ts)continue;
    if(entroDespues(m,ts)){delete fl[m.id];continue}
    const q=store.get("bib.quitados",{});q[m.id]=Object.assign({titulo:m.titulo,pos:m.pos,prog:m.prog,resumen:m.resumen,marcadores:m.marcadores||[],colecciones:m.colecciones||[],paraLeer:!!m.paraLeer,terminado:m.terminado||0,estT:m.estT||0,cua:m.cua||null,fecha:Date.now()},q[m.id]||{},{quitado:1});store.set("bib.quitados",q);
    await DB.borrarLibro(m.id,false);portadas.delete(m.id);fuera++;if(L&&L.id===m.id)location.hash="";}
  for(const l of j.libros||[])if(fl[l.id]&&entroDespues(l,fl[l.id]))delete fl[l.id];
  store.set("bib.fuera",fl);
  fichas+=await fichasDeQuitados();
  if(L&&(nuevas.length||cambiadas.length||quitar.length))await recargaMarcasLector();
  return {nuevas,cambiadas,quitar,fuera,fichas};
}
async function importarCopia(f){
  await segCopia("antes");   // por si la copia que se fusiona no es la que se quería
  try{
    let j,nl=0;
    const NOCOPIA="Este archivo no es una copia de Biblioteca. Elige el archivo «Biblioteca copia completa (fecha).zip» o «Biblioteca copia (fecha).json».";
    const buf=await f.arrayBuffer(),cab=new Uint8Array(buf.slice(0,2));
    // Se reconoce el zip por su contenido (empieza por «PK»), no por el nombre: el iPhone y el Mac a veces cambian el nombre o el tipo.
    if((cab[0]===0x50&&cab[1]===0x4b)||/\.zip$/i.test(f.name)||/zip/.test(f.type)){
      const z=await JSZip.loadAsync(buf);
      const rutas=Object.keys(z.files).filter(r=>!z.files[r].dir&&!/(^|\/)(__MACOSX|\.)/.test(r));
      // Si al elegirla se escogió la carpeta ya descomprimida, el iPhone la vuelve a comprimir y todo queda dentro de una carpeta: se busca donde esté.
      const rj=rutas.filter(r=>/(^|\/)biblioteca\.json$/.test(r)).sort((a,b)=>a.length-b.length)[0];
      if(!rj){
        // Un EPUB también es un zip: si se ha elegido un libro, se añade como libro en vez de dar error.
        if(z.file("META-INF/container.xml")||/\.epub$/i.test(f.name)){
          if(await anadirLibro(new File([buf],/\.epub$/i.test(f.name)?f.name:f.name+".epub",{type:"application/epub+zip"}),{silencio:true})){await renderBiblio();toast("Ese archivo era un libro, no una copia: lo he añadido a tu biblioteca")}
          else toast("Ese archivo es un libro, no una copia, y no se ha podido añadir");
          return;
        }
        throw new Error(NOCOPIA);
      }
      const pre=rj.slice(0,-"biblioteca.json".length);
      try{j=JSON.parse(await z.file(rj).async("string"))}catch(e){throw new Error(NOCOPIA)}
      if(!j||j.app!=="biblioteca")throw new Error(NOCOPIA);
      const ya=new Set((await DB.todos("libros")).map(l=>l.id));
      for(const ruta of rutas.filter(r=>r.startsWith(pre+"libros/")&&/\.epub$/i.test(r)&&!r.slice(pre.length+7).includes("/"))){
        const id=ruta.slice(pre.length+7,-5);if(ya.has(id))continue;
        const l=(j.libros||[]).find(x=>x.id===id),b=await z.file(ruta).async("blob");
        if(await anadirLibro(new File([b],((l&&l.titulo)||id)+".epub",{type:"application/epub+zip"}),{silencio:true}))nl++;
      }
    }else{try{j=JSON.parse(new TextDecoder().decode(buf))}catch(e){throw new Error(NOCOPIA)}}
    if(!j||j.app!=="biblioteca"||!Array.isArray(j.marcas))throw new Error(NOCOPIA);
    const {nuevas,cambiadas,quitar,fuera}=await fusionarDatos(j);
    cerrarHoja(true);await renderBiblio();
    const pl=(n,s,p)=>n+" "+(n===1?s:p),partes=[];
    if(nl)partes.push(pl(nl,"libro nuevo","libros nuevos"));
    if(nuevas.length)partes.push(pl(nuevas.length,"subrayado nuevo","subrayados nuevos"));
    if(cambiadas.length)partes.push(pl(cambiadas.length,"puesto al día","puestos al día"));
    if(quitar.length)partes.push(pl(quitar.length,"borrado","borrados"));
    if(fuera)partes.push(pl(fuera,"libro quitado","libros quitados"));
    toast(partes.length?"Copia fusionada: "+partes.join(", "):"Todo estaba al día: la copia no traía nada nuevo");
  }catch(e){cerrarHoja(true);toast(e.message||"No se ha podido leer la copia")}
}

/* ===================== INSTALAR EN LA PANTALLA DE INICIO ===================== */
const UA=navigator.userAgent;
const IS_IOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const IS_ANDROID=/Android/.test(UA);
const IN_APP=/FBAN|FBAV|Instagram|Line\/|; wv\)|GSA\//.test(UA);
const IOS_OTHER=IS_IOS&&/CriOS|FxiOS|EdgiOS/.test(UA);
const IS_IPAD=/iPad/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let diferido=null;
function iosVersion(){const sv=UA.match(/Version\/(\d+)(?:\.(\d+))?.*Safari/);if(sv&&!IOS_OTHER)return [+sv[1],+(sv[2]||0)];const os=UA.match(/OS (\d+)_(\d+)/);return os?[+os[1],+os[2]]:[0,0]}
function isStandalone(){return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
addEventListener("beforeinstallprompt",ev=>{ev.preventDefault();diferido=ev;avisoInstalar()});
addEventListener("appinstalled",()=>{diferido=null;store.set("bib.inst-oculto",1);cerrarHoja(true);avisoInstalar()});
function avisoInstalar(){
  const c=$("#aviso-inst");
  if(isStandalone()||store.get("bib.inst-oculto",0)||(!IS_IOS&&!IS_ANDROID&&!diferido)){c.innerHTML="";document.body.style.paddingBottom="";return}
  c.innerHTML=`<div class="inst"><img src="icon-192.png" alt=""><div><b>📲 Instálala en tu móvil</b><br>Tenla en la pantalla de inicio, como una app. Así el iPhone no borrará tus libros aunque pases días sin abrirla.</div><button class="btn" id="ib-how">${diferido?"Instalar":"Ver cómo"}</button><button class="x" id="ib-x" aria-label="No mostrar más el aviso de instalar">×</button></div>`;
}
$("#aviso-inst").addEventListener("click",e=>{if(e.target.closest("#ib-how"))abrirInstalar();if(e.target.closest("#ib-x")){store.set("bib.inst-oculto",1);avisoInstalar()}});
async function instalarYa(){if(!diferido)return;diferido.prompt();try{await diferido.userChoice}catch(e){}diferido=null}
const SV=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const SHARE_SVG=SV('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>');
const DOTS_SVG=SV('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>');
const MENU3_SVG=SV('<path d="M5 7h14M5 12h14M5 17h10"/>');
const HDOTS_SVG=SV('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>');
const PLUS_SVG=SV('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>');
function abrirInstalar(){
  if(diferido&&!IS_IOS){instalarYa();return}
  let body;
  if(IN_APP){
    body=`<p>Has abierto el enlace dentro de otra app. Para instalarla, ábrela primero en el navegador:</p><ol class="steps-list"><li><span>Toca el menú ${DOTS_SVG} o el botón ${SHARE_SVG} de esta pantalla.</span></li><li><span>Elige <b>«Abrir en ${IS_IOS?"Safari":"Chrome"}»</b> (o «Abrir en el navegador»).</span></li><li><span>Allí, ve a <b>Ajustes → Cómo añadirla a la pantalla de inicio</b>.</span></li></ol>`;
  }else if(IS_IOS){
    const [maj,min]=iosVersion(),dev=IS_IPAD?"iPad":"iPhone";
    const ver=maj?`<p class="hintbox">Tu ${dev} tiene <b>iOS ${maj}${min?"."+min:""}</b>. Estos son los pasos para esa versión.</p>`:"";
    const fin=`<li><span>Si aparece <b>«Abrir como app web»</b>, déjalo activado y pulsa <span class="kbd">Añadir</span> (arriba a la derecha).</span></li><li><span>Listo: el icono <b>Biblioteca</b> aparecerá en tu pantalla de inicio. Ábrela siempre desde ahí.</span></li>`;
    if(maj&&(maj<16||(maj===16&&min<4))&&IOS_OTHER){
      body=ver+`<p>En esta versión de iOS solo se puede instalar desde <b>Safari</b>:</p><ol class="steps-list"><li><span>Copia el enlace y ábrelo en <b>Safari</b>. <button class="btn" id="inst-copy" style="margin-top:6px">Copiar enlace</button></span></li><li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG} de la barra de abajo.</span></li><li><span>Elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${fin}</ol>`;
    }else if(IOS_OTHER){
      body=ver+`<p>Desde este navegador (o desde Safari):</p><ol class="steps-list"><li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG}, en la barra de direcciones o en el menú del navegador.</span></li><li><span>Elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}. Si no está, toca <b>«Más»</b> o baja en la lista.</span></li>${fin}</ol>`;
    }else if(maj>=26){
      body=ver+`<ol class="steps-list"><li><span>${maj>=27&&!IS_IPAD?`Toca el botón ${MENU3_SVG} de tres rayas que está a la izquierda, dentro de la barra de la dirección (abajo).`:`Toca el botón ${HDOTS_SVG} que está a la derecha de la barra de la dirección${IS_IPAD?" (arriba)":" (abajo)"}.`}</span></li><li><span>Toca <b>«Compartir»</b> ${SHARE_SVG}.</span></li><li><span>Toca <b>«Ver más»</b> si hace falta, baja en la lista y elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${fin}</ol>`;
    }else{
      body=ver+`<ol class="steps-list"><li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG}${IS_IPAD?", arriba a la derecha.":", en el centro de la barra de abajo. Si no ves la barra, desliza un poco la página hacia arriba."}</span></li><li><span>Baja en la lista y elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${fin}</ol>`;
    }
  }else if(IS_ANDROID){
    body=`<p>En el móvil Android, con Chrome:</p><ol class="steps-list"><li><span>Toca el menú ${DOTS_SVG} (arriba a la derecha).</span></li><li><span>Elige <b>«Añadir a pantalla de inicio»</b> o <b>«Instalar aplicación»</b>.</span></li><li><span>Pulsa <span class="kbd">Instalar</span>. El icono aparecerá en tu pantalla de inicio.</span></li></ol>`;
  }else{
    body=`<p>Está pensada para el móvil: abre este mismo enlace en el teléfono y sigue los pasos que salen allí.</p><ol class="steps-list"><li><span>En el ordenador también se puede instalar con Chrome o Edge: busca el icono de instalar ${PLUS_SVG} a la derecha de la barra de direcciones.</span></li></ol>`;
  }
  const h=abrirHoja("Instalar la app",`<div class="about"><img src="icon-192.png" alt="" width="56" height="56"><span class="hint" style="margin:0">Gratis, sin tienda y sin registrarse</span></div>${body}<p class="hint">Una vez instalada se abre a pantalla completa, funciona sin conexión y se actualiza sola.</p>`,diferido?`<button class="btn primario block" id="inst-now">Instalar ahora</button>`:null);
  const c=h.querySelector("#inst-copy");if(c)c.addEventListener("click",async()=>{toast(await copiarTexto(location.origin+location.pathname)?"Enlace copiado":"No se ha podido copiar")});
  const n=h.querySelector("#inst-now");if(n)n.addEventListener("click",instalarYa);
}
if(/[?&]instalar\b/.test(location.search)&&!isStandalone()){history.replaceState(null,"",location.pathname);setTimeout(abrirInstalar,400)}

/* ===================== ACTUALIZACIÓN AUTOMÁTICA ===================== */
function verNovedades(desde){
  const todas=NOVEDADES.filter(([v])=>!desde||verCmp(v,desde)>0);if(!todas.length)return;
  abrirHoja(desde?"¡La app se ha actualizado!":"Novedades",`<div class="nov">${todas.slice(0,4).map(([v,it])=>`<h3>Versión ${v}</h3><ul>${it.map(i=>`<li>${i}</li>`).join("")}</ul>`).join("")}</div>`);
}
const EN_WEB=/\.github\.io$/.test(location.hostname)||location.hostname==="localhost";
let actPendiente=false;
// Nunca se recarga con una ventana abierta, escribiendo, con el dedo sobre el texto ni con un libro a medio cargar
function seguroRecargar(){
  if(!$("#sheet").hidden)return false;
  const a=document.activeElement;if(a&&/^(TEXTAREA|INPUT)$/.test(a.tagName))return false;
  if(lector&&(lector.g||lector.cargando))return false;
  return true;
}
function recargar(){guardarPos(true);$("#barra-act").hidden=false;const h=location.hash;setTimeout(()=>{location.replace(location.pathname+"?u="+Date.now()+h)},900)}
let ultComp=0;
async function buscarVersion(forzar){
  if(!EN_WEB)return null;
  if(!forzar&&Date.now()-ultComp<4000)return null;
  ultComp=Date.now();
  try{
    const j=await (await fetch("version.json?v="+Date.now(),{cache:"no-store"})).json();const v=j&&j.version;
    if(v&&verCmp(v,VERSION)>0){if(seguroRecargar())recargar();else actPendiente=true;return v}
    return v||null;
  }catch(e){return null}
}
setInterval(()=>{if(actPendiente&&seguroRecargar()){actPendiente=false;recargar()}},3000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")buscarVersion();else guardarPos(true)});
setInterval(buscarVersion,90*1000);
addEventListener("focus",()=>buscarVersion());addEventListener("pageshow",()=>buscarVersion());addEventListener("pagehide",()=>guardarPos(true));

/* ===================== ARRANQUE ===================== */
(async function(){
  if(document.readyState==="loading")await new Promise(r=>document.addEventListener("DOMContentLoaded",r,{once:true}));   // 2.27: que todos los scripts estén cargados antes de arrancar
  aplicaTema();iconos();
  if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("sw.js").catch(()=>{});
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  if(!(await DB.prueba()))$("#aviso-guardado").hidden=false;
  avisoInstalar();
  const vista=store.get("bib.version",null);
  if(vista&&vista!==VERSION)await segCopia("actualizacion",vista);   // copia de lo de antes, antes de que la versión nueva toque nada
  store.set("bib.version",VERSION);
  setTimeout(()=>segDiaria(),3000);
  if(typeof alAbrirApp==="function")await alAbrirApp();   // 2.21: ir directamente al último libro
  await ruta();
  migrarFichas().catch(()=>{}).then(migrarTam).catch(()=>{}).then(()=>carpInicio()).catch(()=>{}).then(migrarPortadas).then(migrarMeta).catch(()=>{}).then(migrarAutores).catch(()=>{});
  if(vista&&verCmp(VERSION,vista)>0)setTimeout(()=>verNovedades(vista),600);
  buscarVersion();
})();
