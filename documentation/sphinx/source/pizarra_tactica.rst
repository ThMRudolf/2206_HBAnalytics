Pizarra táctica
=================

Además de registrar eventos, la herramienta permite dibujar sobre un
fotograma congelado del video para explicar una jugada (por ejemplo,
marcar un desplazamiento, un bloqueo o una superioridad), sin salir del
flujo de etiquetado.

Abrir la pizarra
-------------------

Se abre con la tecla ``P`` o el botón **Pizarra táctica**, en la parte
inferior de la columna de video.

1. El video debe estar cargado; si no lo está, aparece un aviso y la
   pizarra no se abre.
2. El video se pausa automáticamente y el fotograma actual se captura
   como fondo del lienzo de dibujo.
3. Se muestra el tiempo del video correspondiente a ese fotograma en la
   parte superior de la ventana.

.. note::
   Pulsar ``Esc`` cierra la pizarra sin guardar, igual que con los
   formularios de evento (ver :doc:`reproduccion_video`).

Herramientas de dibujo
--------------------------

.. list-table::
   :header-rows: 1
   :widths: 20 80

   * - Herramienta
     - Uso
   * - ✏️ Lápiz
     - Dibujo libre a mano alzada mientras se mantiene pulsado el
       botón/dedo sobre el lienzo.
   * - ➜ Flecha
     - Pulsa en el punto de origen, arrastra hasta el destino y suelta.
       Útil para indicar desplazamientos de jugadores o del balón.
   * - ◯ Círculo
     - Pulsa en el centro, arrastra hasta el radio deseado y suelta.

Color y grosor
------------------

- Seis colores predefinidos (rojo, azul, verde, amarillo, negro,
  blanco), disponibles como pastillas de color en la barra de
  herramientas.
- Un selector de color personalizado, para cualquier otro color.
- Un control deslizante de **grosor** (de 2 a 20 píxeles), que aplica
  tanto al lápiz como a las flechas y círculos.

El color y el grosor elegidos se mantienen para todos los trazos
siguientes, hasta que se cambien de nuevo.

Deshacer y borrar todo
---------------------------

- **Deshacer** elimina únicamente el último trazo dibujado.
- **Borrar todo** elimina todos los trazos del lienzo actual, previa
  confirmación, pero conserva el fotograma de fondo.

Guardar la pizarra
----------------------

Al pulsar **Guardar imagen**:

1. Se añade una marca en la esquina inferior izquierda de la imagen con
   los equipos, la fecha (tomados de :doc:`datos_partido`) y el tiempo
   del video.
2. La imagen se descarga automáticamente como archivo ``.png``, con un
   nombre construido así:

   .. code-block:: text

      {equipo_local}_vs_{equipo_visitante}_{fecha}_pizarra_{tiempo}_{consecutivo}.png

3. La imagen se añade a la galería **Pizarras guardadas en esta
   sesión**, en la parte inferior de la ventana de la pizarra.

Haz clic en cualquier miniatura de la galería para mover el video al
instante en que se dibujó esa pizarra y cerrar la ventana.

.. warning::
   La galería de pizarras de la sesión **no** se guarda en
   ``localStorage`` ni se restaura al volver a abrir la aplicación (a
   diferencia de los eventos y los datos del partido, ver
   :doc:`persistencia`): solo existe mientras la página permanece
   abierta. El archivo ``.png`` descargado en el paso anterior es la
   única copia permanente de cada pizarra, así que consérvalo igual que
   los archivos exportados en CSV o JSON.
