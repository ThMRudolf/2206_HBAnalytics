Guardado automático y prevención de pérdida de datos
=======================================================

La aplicación no usa ningún servidor ni base de datos: toda la sesión
(eventos y datos del partido) vive únicamente en el navegador donde se
abrió la herramienta.

Guardado automático
-----------------------

- Cada vez que se crea, edita o elimina un evento, o se guardan los
  datos del partido, la sesión completa se guarda de inmediato en el
  almacenamiento local del navegador (``localStorage``).
- Además, la sesión se vuelve a guardar automáticamente cada 15
  segundos como respaldo adicional.
- Al volver a abrir ``index.html`` en el **mismo navegador y mismo
  equipo**, la sesión anterior se restaura automáticamente y aparece
  un mensaje indicando cuántos eventos se recuperaron.

Aviso al cerrar la página
-----------------------------

Si hay eventos registrados en la sesión, el navegador muestra una
advertencia de confirmación al intentar cerrar la pestaña o navegar a
otra página, para evitar perder el trabajo de etiquetado por accidente.

Limitaciones importantes
----------------------------

.. warning::
   El guardado automático es **local al navegador**. Ten en cuenta lo
   siguiente:

   - La sesión **no** se comparte entre navegadores distintos ni entre
     equipos distintos.
   - Borrar el historial o los datos de navegación del navegador
     elimina también la sesión guardada.
   - Abrir el archivo en modo incógnito/privado normalmente no
     conserva los datos al cerrar esa ventana.

Por estas razones, se recomienda **exportar a CSV o JSON con
frecuencia** durante una sesión larga de etiquetado (ver
:doc:`exportacion`), en lugar de depender únicamente del guardado
automático del navegador.

.. note::
   El guardado automático solo cubre los eventos y los datos del
   partido. Las imágenes de la :doc:`pizarra_tactica` **no** se
   incluyen: cada una se descarga como archivo ``.png`` en el momento
   de guardarla, y esa descarga es su única copia permanente.
