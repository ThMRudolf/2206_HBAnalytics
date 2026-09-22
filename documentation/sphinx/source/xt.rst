Amenaza esperada (xT)
=======================

**Expected Threat (xT)** asigna a cada zona de la cancha la probabilidad
de que una posesión que pasa por ella termine en gol en las siguientes
acciones. El valor de un pase o de un 1x1 es la diferencia de xT entre
donde acaba y donde empieza. El modelo está adaptado del artículo de
Karun Singh (fútbol) y necesita solo eventos con posición, no seguimiento
de jugadores.

Sistema de coordenadas
-------------------------

Las posiciones se miden en **metros con el origen (0, 0) en el centro de
la cancha**:

* ``x`` va de **-20** (portería izquierda) a **+20** (portería derecha).
* ``y`` va de **-10** (abajo) a **+10** (arriba).

La cancha del panel muestra **las dos zonas de portería** (área de 6 m
continua, línea de 9 m discontinua, marca de 7 m y portería de 3 m) y el
origen marcado en el centro. Cada equipo puede atacar cualquiera de las
dos porterías: la que ataca el ataque en curso se resalta y se guarda en
el campo ``direccion_ataque`` (*derecha* / *izquierda*). Al analizar, los
ataques hacia la izquierda se **reflejan** ((x, y) pasa a (-x, -y)), de modo
que el modelo trata todos los ataques como si fueran hacia la derecha.

Cómo registrar un ataque (cadena de balón)
---------------------------------------------

Cada clic es la posición del balón en un **cambio de portador**. Los
puntos se etiquetan uno detrás de otro y **el ataque se guarda de una
vez al cerrarlo**. El panel no bloquea el video: se puede reproducir y
avanzar fotograma a fotograma entre clic y clic, y cada punto guarda el
tiempo del video en que se hizo.

1. Pulsa **A** (Ataque): aparece el panel *Ataque en curso* debajo del
   video. Elige el **equipo que ataca**, la **portería atacada** y, si
   procede, la superioridad numérica. Tras guardar un ataque, el equipo y
   la portería pasan a los del rival; en el descanso cámbialos a mano.
2. Haz clic en la cancha en cada cambio de portador. Opcionalmente, escribe
   antes el *jugador con balón*: se aplica al siguiente punto.
   ``Retroceso`` (o *Quitar último punto*) borra el último punto; la ``×``
   de cada punto quita ese punto.
3. El **último punto** es la posición del cierre. Elige el **cierre del
   ataque** y completa sus campos:

   * **Lanzamiento de 9 m / 6 m**: lanzador, zona y resultado
     (*gol*, *fallo*, *bloqueado* o *gol anulado*, ver abajo).
   * **Pérdida de balón**: causa (la zona de cancha se deduce de la
     posición).
   * **Falta ofensiva**: jugador y tipo (pasos / doble bote).

4. Pulsa **Guardar ataque**. Los puntos anteriores se guardan como pases y
   el último como el evento de cierre, todos en la misma posesión. Se abre
   una posesión nueva y el equipo pasa al rival (se puede cambiar).

Hasta ese momento no se guarda nada en la tabla de eventos. Los puntos
en curso sí se conservan si se recarga la página; *Descartar puntos* los
borra.

Resultado del lanzamiento
~~~~~~~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 75

   * - Resultado
     - Significado y tratamiento en xT
   * - gol
     - El lanzamiento entra y cuenta.
   * - fallo
     - Parada del portero o lanzamiento fuera. Cuenta como lanzamiento
       sin gol.
   * - bloqueado
     - La defensa bloquea el lanzamiento. Cuenta como lanzamiento sin
       gol.
   * - gol anulado
     - Entra, pero no cuenta. Se elige el motivo (ver abajo).

Si el gol no cuenta, el motivo determina el tratamiento en xT:

.. list-table::
   :header-rows: 1
   :widths: 25 75

   * - Motivo
     - Tratamiento
   * - falta ofensiva
     - Se trata como **pérdida de balón** en la posición del cierre.
   * - pisa el área (Kreis)
     - Se trata como **pérdida de balón** en la posición del cierre.
   * - falta defensiva
     - La posesión termina con tiro libre a favor: **no es lanzamiento
       ni pérdida**. La cadena acaba sin valor (se descarta el último
       movimiento) y el análisis lo cuenta aparte (``ended_without_shot``).

Otras acciones de ataque
~~~~~~~~~~~~~~~~~~~~~~~~~~~

El resto de acciones de ataque (contraataque, 1x1, pivote, permuta,
desdoble, cruce, lanzamiento de 7 m...) se siguen etiquetando con
**Otra acción de ataque** (``O``). También sirve para corregir un evento
de la cadena con **Editar**. Los campos ``Posesión nº`` y ``Orden en la
posesión`` permiten reordenar la cadena.

.. important::
   Marca la posición **real** del balón en la cancha y elige bien la
   portería atacada: el análisis usa ese dato para normalizar la dirección.

Reglas
~~~~~~~~

* **Nueva posesión (N)** solo hace falta al etiquetar con *Otra acción de
  ataque*; el panel de ataque abre una posesión nueva al guardar.
* El lanzamiento de 7 m no lleva posición y no entra en el modelo: es
  balón parado.
* Una **situación 1x1 (ataque)** con resultado *gana* cuenta como un
  movimiento; con *pierde* cuenta como pérdida de balón.
* Con el formulario de un solo evento, la posición es opcional en
  lanzamientos y pérdidas, pero sin ella el evento no entra en el modelo.
* Anota la ``Superioridad numérica`` si hay exclusión o portero jugador;
  el modelo actual todavía no separa estos casos.

Cálculo del modelo
---------------------

El cálculo se hace fuera de la aplicación, con Python (numpy, pandas,
matplotlib):

.. code-block:: bash

   cd analysis
   pip install -r xt/requirements.txt
   python run_xt.py exportes/*.json --out resultados

Opciones útiles:

``--grid 10x5``
   Rejilla (por defecto 10 x 5 celdas de 4 m). Una rejilla más fina
   necesita muchos más partidos.
``--losses zero|opponent|ignore``
   ``zero``: la pérdida es un estado final de valor 0 (por defecto).
   ``opponent``: la pérdida resta el xT del rival en la posición
   espejo (aproximación del contraataque). ``ignore``: como en el
   artículo, las pérdidas no cuentan.
``--bootstrap 200``
   Remuestrea partidos y guarda un intervalo 5-95 % por celda.
``--synthetic N``
   Prueba la tubería con posesiones simuladas.

Resultados en la carpeta de salida: ``mapa_xt.png``,
``xt_por_celda.csv``, ``acciones_con_valor.csv`` y, si hay jugadores,
``ranking_jugadores.csv/.png``. Las coordenadas de las celdas y de las
acciones usan el mismo origen en el centro y ya están normalizadas hacia
la portería derecha (x = +20).

.. note::
   Los exportes creados antes del cambio de origen (esquina de la cancha,
   x de 0 a 40 e y de 0 a 20) se reconocen porque no llevan
   ``metadatos.sistema_coordenadas = "centro"`` (JSON) ni la columna
   ``direccion_ataque`` (CSV). ``run_xt.py`` los convierte solo y avisa; se
   asume que atacaban hacia la derecha. Las sesiones que ya estaban en el
   navegador se convierten al abrir la aplicación.

Interpretación y límites
---------------------------

* xT es un promedio de las posesiones registradas, no un juicio sobre
  la defensa rival (no se modela la formación defensiva).
* Pases o cruces que no ganan terreno valen ≈ 0 aunque tengan valor
  táctico (el valor no depende del camino).
* La posición se estima en el video con una cámara que sigue el balón:
  hay error de posición de varios metros.
* **Tamaño de muestra:** un mapa 10 x 5 necesita muchos partidos
  completos. Como orden de magnitud aproximado (estimación, no medida),
  del orden de 10 a 20 partidos; con menos, trata el mapa como
  orientativo y usa ``--bootstrap``.
* Los mapas por equipo o por jugador necesitan bastantes más datos que
  un mapa promedio.
* Con ``--losses opponent`` xT puede ser negativo en zonas propias; la
  escala del mapa se ajusta a ese caso.

Pruebas del modelo:

.. code-block:: bash

   cd analysis
   python -m unittest discover -s xt/tests -t .
