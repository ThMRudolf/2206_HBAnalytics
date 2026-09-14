Preguntas frecuentes
======================

¿Necesito internet para usar la herramienta?
-----------------------------------------------

No. Una vez que tienes los archivos de la aplicación en tu equipo,
funciona completamente sin conexión. Ni el video ni los eventos
etiquetados se envían a ningún servidor externo.

¿Puedo usar la herramienta en dos equipos a la vez?
-------------------------------------------------------

No de forma directa. Cada sesión vive en el navegador de un único
equipo (ver :doc:`persistencia`). Si necesitas repartir el trabajo,
exporta la sesión a CSV o JSON y combina los archivos después.

¿Qué pasa si cierro el navegador sin exportar?
--------------------------------------------------

Si vuelves a abrir ``index.html`` en el mismo navegador y equipo, la
sesión se restaura automáticamente gracias al guardado en
``localStorage``. Aun así, se recomienda exportar con frecuencia como
respaldo (ver :doc:`persistencia`).

¿Por qué el avance por fotograma no es exacto?
----------------------------------------------------

El navegador no expone la tasa de fotogramas real del archivo de
video. El paso de fotograma usa un valor fijo aproximado (1/25 de
segundo). Para un ajuste más preciso, combina el avance por fotograma
con la reproducción en cámara lenta (0.25x o 0.5x).

¿Puedo cambiar los atajos de teclado?
------------------------------------------

Los atajos de categoría de evento (``A``, ``D``, ``T``) están definidos
como constantes al inicio de ``code/js/app.js``, en el objeto
``SHORTCUTS``. El atajo ``P`` de la :doc:`pizarra_tactica`, junto con
``Espacio`` y las flechas, se gestiona aparte en el mismo archivo.
Cambiar cualquiera de ellos requiere editar el código.

¿La herramienta calcula estadísticas o modelos (por ejemplo, xG)?
------------------------------------------------------------------------

No. Esta es una herramienta de **captura de datos**: registra eventos
etiquetados manualmente con su tiempo, tipo, equipo, jugador y
resultado. El análisis estadístico o los modelos predictivos se
realizan después, a partir de los archivos CSV o JSON exportados, por
ejemplo con ``pandas`` en Python.
