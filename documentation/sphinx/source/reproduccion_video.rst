Reproducción del video
========================

Cargar un video
-----------------

1. Haz clic en el botón **Cargar video**.
2. Selecciona un archivo ``.mp4`` desde el equipo local.
3. El video se carga directamente en el reproductor; el nombre del
   archivo aparece junto al botón y la duración total se muestra junto
   al tiempo actual.

El video **no se sube a ningún servidor**: se reproduce localmente en
el navegador mediante el elemento nativo ``<video>``.

Controles de reproducción
----------------------------

.. list-table::
   :header-rows: 1
   :widths: 30 70

   * - Control
     - Función
   * - ▶ Reproducir / ⏸ Pausar
     - Inicia o detiene la reproducción.
   * - ⏮ Fotograma / Fotograma ⏭
     - Retrocede o avanza un fotograma (pausa el video automáticamente
       si estaba en reproducción).
   * - 0.25x / 0.5x / 1x
     - Cambia la velocidad de reproducción, útil para revisar jugadas
       rápidas en cámara lenta.

El tiempo actual se muestra siempre en formato ``mm:ss.ms`` (minutos,
segundos y milisegundos), junto a la duración total del video.

Atajos de teclado
--------------------

.. list-table::
   :header-rows: 1
   :widths: 25 75

   * - Tecla
     - Acción
   * - Espacio
     - Reproducir / Pausar
   * - ← (flecha izquierda)
     - Retroceder un fotograma
   * - → (flecha derecha)
     - Avanzar un fotograma
   * - ``A``
     - Abrir formulario de un nuevo evento de **Ataque**
   * - ``D``
     - Abrir formulario de un nuevo evento de **Defensa**
   * - ``T``
     - Abrir formulario de **Actuación del portero**
   * - ``P``
     - Abrir la :doc:`pizarra_tactica`
   * - ``Esc``
     - Cerrar el formulario de evento o la pizarra táctica sin guardar

.. note::
   Los atajos de una sola letra (``A``, ``D``, ``T``) solo funcionan
   cuando el foco del teclado **no** está dentro de un campo de texto o
   una lista desplegable, para evitar que se activen mientras escribes
   el nombre de un jugador o los datos del partido.
