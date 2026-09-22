Exportación de datos
======================

Los botones **Exportar CSV** y **Exportar JSON**, en la columna
derecha, generan y descargan un archivo con todos los eventos de la
sesión actual, ordenados por tiempo.

Nombre del archivo
---------------------

El nombre de ambos archivos se construye a partir de los
:doc:`datos_partido`:

.. code-block:: text

   {equipo_local}_vs_{equipo_visitante}_{fecha}.csv
   {equipo_local}_vs_{equipo_visitante}_{fecha}.json

Si no se completaron los datos del partido, se usan los valores por
defecto ``local``, ``visitante`` y la fecha del día en que se exporta.

Exportar a CSV
-----------------

Genera una fila por evento, con una estructura de columnas común para
las tres categorías (Ataque, Defensa y Portero). Las columnas que no
aplican a un evento quedan vacías en esa fila.

.. list-table::
   :header-rows: 1
   :widths: 30 70

   * - Columna
     - Contenido
   * - ``tipo_evento``
     - Categoría del evento: Ataque, Defensa o Actuación del portero.
   * - ``marca_tiempo``
     - Instante del evento en el video, formato ``mm:ss.mmm``.
   * - ``accion``
     - Acción específica dentro de Ataque o Defensa (por ejemplo,
       "Lanzamiento de 6 m" o "Robo de balón"). Vacío para eventos de
       portero.
   * - ``equipo``
     - local / visitante.
   * - ``jugador``
     - Jugador principal involucrado.
   * - ``jugador_rival``
     - Jugador rival, solo en situaciones 1x1.
   * - ``resultado``
     - Resultado de la acción (el significado depende de la acción;
       ver :doc:`registro_eventos`).
   * - ``zona``
     - Zona de la cancha, en lanzamientos, robo de balón y blocaje.
   * - ``sistema``
     - Sistema defensivo, solo en "Tipo de defensa".
   * - ``sancion``
     - Consecuencia de una falta defensiva: tiro libre, exclusión de
       2 min, tarjeta amarilla o tarjeta roja.
   * - ``ola``
     - Ola de contraataque (1:5 / 2:4), solo en contraataques.
   * - ``tipo_falta``
     - Tipo de falta ofensiva (doble bote / pasos).
   * - ``zona_cancha``
     - Cancha propia / cancha contraria, solo en pérdida de balón al
       ataque.
   * - ``causa``
     - Causa de la pérdida de balón al ataque.
   * - ``portero``
     - Nombre o número del portero, solo en eventos de portero.
   * - ``zona_lanzamiento_relacionada``
     - Zona del lanzamiento al que reaccionó el portero.
   * - ``reaccion``
     - Reacción del portero.
   * - ``id_posesion``
     - Número de la posesión a la que pertenece el evento (ver
       :doc:`xt`).
   * - ``orden``
     - Orden del evento dentro de la posesión.
   * - ``x``, ``y``
     - Posición del balón en metros, con el origen (0, 0) en el centro de
       la cancha (x de -20 a 20, y de -10 a 10).
   * - ``direccion_ataque``
     - Portería que ataca el equipo: derecha (x = +20) o izquierda
       (x = -20).
   * - ``superioridad``
     - igualdad / superioridad / inferioridad / portero jugador.
   * - ``motivo_anulacion``
     - Solo en lanzamientos con resultado *gol anulado*: falta ofensiva,
       falta defensiva o pisa el área (Kreis).

El archivo CSV usa codificación UTF-8 con BOM, para que Excel abra
correctamente los caracteres acentuados y la ``ñ``.

Exportar a JSON
------------------

Genera un archivo con los eventos agrupados por categoría, pensado
para cargarse fácilmente con ``pandas`` en Python:

.. code-block:: json

   {
     "metadatos": {
       "equipo_local": "...",
       "equipo_visitante": "...",
       "fecha": "...",
       "sistema_coordenadas": "centro"
     },
     "ataque": [ { "marca_tiempo": "...", "accion": "...", "...": "..." } ],
     "defensa": [ { "marca_tiempo": "...", "accion": "...", "...": "..." } ],
     "porteros": [ { "marca_tiempo": "...", "portero": "...", "...": "..." } ]
   }

Cada objeto dentro de ``ataque`` y ``defensa`` solo incluye las claves
que corresponden a la acción de ese evento (por ejemplo, un evento de
"Tipo de defensa" no incluye la clave ``jugador``, porque esa acción no
tiene ese campo).

.. code-block:: python

   import pandas as pd
   import json

   with open("CB_Villa_vs_CB_Norte_2026-08-25.json", encoding="utf-8") as f:
       datos = json.load(f)

   df_ataque = pd.DataFrame(datos["ataque"])
   df_defensa = pd.DataFrame(datos["defensa"])
   df_porteros = pd.DataFrame(datos["porteros"])
