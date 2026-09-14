Vista general de la interfaz
=============================

La pantalla principal se divide en dos columnas:

.. list-table::
   :header-rows: 1
   :widths: 25 75

   * - Zona
     - Contenido
   * - Columna izquierda (video)
     - Reproductor de video, control de tiempo, controles de
       reproducción/velocidad, atajos de teclado, los tres botones para
       registrar eventos (**Ataque**, **Defensa**, **Actuación del
       portero**) y el botón de la **Pizarra táctica**.
   * - Columna derecha (eventos)
     - Contador de eventos registrados, botones de exportación
       (**Exportar CSV** / **Exportar JSON**) y la tabla con todos los
       eventos de la sesión, ordenada por tiempo.

En la cabecera de la aplicación, el botón **Datos del partido** abre un
formulario para registrar el equipo local, el equipo visitante y la
fecha del encuentro (ver :doc:`datos_partido`). El botón **Pizarra
táctica** abre una ventana para dibujar sobre el fotograma actual del
video (ver :doc:`pizarra_tactica`).

Notificaciones
---------------

Cada vez que se guarda, edita o elimina un evento, o se completa una
exportación, aparece un mensaje breve ("toast") en la parte inferior de
la pantalla confirmando la acción.

Diseño pensado para el etiquetado en vivo
------------------------------------------

La interfaz prioriza el video: el reproductor ocupa la mayor parte de
la pantalla y todos los formularios de etiquetado están optimizados
para completarse con el teclado (``Tab`` para moverse entre campos,
``Enter`` para guardar), de forma que el analista pueda mantener la
mirada en el video mientras etiqueta.
