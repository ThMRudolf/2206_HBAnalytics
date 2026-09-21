Registro de eventos
======================

La herramienta organiza los eventos en tres categorías, cada una con su
propio atajo de teclado y botón: **Ataque** (``A``), **Defensa**
(``D``) y **Actuación del portero** (``T``).

Flujo general para etiquetar un evento
-----------------------------------------

1. Mientras el video se reproduce (o en pausa), pulsa el atajo de la
   categoría correspondiente (``A``, ``D`` o ``T``), o haz clic en su
   botón. El video se pausa automáticamente y se abre un formulario.
2. El campo **Tiempo** se completa solo, con el instante actual del
   video.
3. Para **Ataque** y **Defensa**: elige la **Acción** en la lista
   desplegable (por ejemplo, "Lanzamiento de 6 m" o "Robo de balón").
   Al cambiar la acción, el resto del formulario se actualiza
   automáticamente para mostrar solo los campos que corresponden a esa
   acción.
4. Completa los campos restantes. Los campos marcados con ``*`` son
   obligatorios.
5. Pulsa **Guardar (Enter)**, o simplemente la tecla ``Enter`` estando
   en cualquier campo de texto. Pulsa **Cancelar** o ``Esc`` para
   descartar el formulario sin guardar.
6. El evento aparece de inmediato en la tabla de la derecha.

.. tip::
   Puedes navegar entre los campos del formulario con la tecla ``Tab``
   sin usar el mouse, lo que agiliza el etiquetado durante la
   reproducción.

Ataque
--------

Un ataque se etiqueta de dos maneras:

* **Ataque (cadena de balón)**, tecla ``A``: abre el panel de ataque debajo
  del video. Se hace clic en la cancha en cada cambio de portador y el
  ataque se guarda de una vez al elegir el **cierre** (lanzamiento, pérdida
  de balón o falta ofensiva). Ver :doc:`xt`.
* **Otra acción de ataque**, tecla ``O``: abre el formulario de un solo
  evento para el resto de acciones (contraataque, 1x1, pivote, permuta,
  desdoble, cruce, lanzamiento de 7 m...). Estas son las acciones
  disponibles y sus campos:

Contraataque
~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre (nombre o número)
   * - Resultado
     - Sí
     - gol / error
   * - Ola de contraataque
     - No
     - 1:5 / 2:4

Situación 1x1 (ataque)
~~~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo del atacante
     - Sí
     - local / visitante
   * - Atacante
     - Sí
     - texto libre (nombre o número)
   * - Defensor rival
     - No
     - texto libre
   * - Resultado
     - Sí
     - gana / pierde

Juego con pivote
~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre
   * - Resultado
     - Sí
     - buen pase / mal pase

Permuta
~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador(es)
     - No
     - texto libre
   * - Resultado
     - Sí
     - se hace la permuta / se rompe la permuta / se logra lanzar

Desdoble
~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre
   * - Resultado
     - Sí
     - genera superioridad / no genera superioridad

Cruce y correspondencia
~~~~~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre
   * - Resultado
     - Sí
     - si cruza no corresponde / no cruza y corresponde / si cruza y
       corresponde / se genera ventaja del cruce

Lanzamiento de 6 m / Lanzamiento de 9 m
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

Ambas acciones comparten la misma estructura de campos; solo cambia la
distancia de lanzamiento.

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Lanzador
     - Sí
     - texto libre (nombre o número)
   * - Zona
     - Sí
     - central / pivote / lateral derecho / lateral izquierdo /
       extremo derecho / extremo izquierdo
   * - Resultado
     - Sí
     - gol / fallo / bloqueado (la defensa bloquea el lanzamiento) /
       gol anulado (entra, pero el gol no cuenta)
   * - El gol no cuenta por
     - Sí, si el resultado es *gol anulado*
     - falta ofensiva / falta defensiva / pisa el área (Kreis)

Lanzamiento de 7 m
~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Lanzador
     - Sí
     - texto libre (nombre o número)
   * - Resultado
     - Sí
     - gol / fallo

.. note::
   El lanzamiento de 7 metros no tiene campo de zona, ya que se ejecuta
   siempre desde el mismo punto.

Falta al reglamento (ataque)
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - Sí
     - texto libre (nombre o número)
   * - Tipo de falta
     - Sí
     - doble bote / pasos

Pérdida de balón al ataque
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre
   * - Zona de cancha
     - Sí
     - cancha propia / cancha contraria
   * - Causa
     - Sí
     - mal pase / mala toma de decisión

Defensa
---------

Se accede con la tecla ``D`` o el botón **Defensa**. Estas son las seis
acciones disponibles y sus campos:

Repliegue defensivo
~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre
   * - Resultado
     - Sí
     - se recupera el balón / no se recupera el balón / se hace falta /
       hay sanción por falta

Tipo de defensa
~~~~~~~~~~~~~~~~~~

Marca el sistema defensivo utilizado en ese momento del partido. No
tiene campo de jugador, ya que es una acción de equipo.

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Sistema de defensa
     - Sí
     - 5:1 / 6:0 / 4:2 / 3:2:1 / 3:3 / Personal / Personal todos

Situación 1x1 (defensa)
~~~~~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo del defensor
     - Sí
     - local / visitante
   * - Defensor
     - Sí
     - texto libre (nombre o número)
   * - Atacante rival
     - No
     - texto libre
   * - Resultado
     - Sí
     - gana / pierde

Falta al reglamento (defensa)
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - Sí
     - texto libre (nombre o número)
   * - Consecuencia de la falta
     - Sí
     - tiro libre / exclusión de 2 min / tarjeta amarilla / tarjeta roja

Robo de balón
~~~~~~~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre
   * - Zona
     - Sí
     - zona central / zona lateral derecho / pivote / zona lateral
       izquierdo / zona extremo derecho / zona extremo izquierdo

Blocaje
~~~~~~~~~

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Equipo
     - Sí
     - local / visitante
   * - Jugador
     - No
     - texto libre
   * - Zona
     - Sí
     - zona central / zona lateral derecho / zona lateral izquierdo

Actuación del portero
------------------------

Se accede con la tecla ``T`` o el botón **Actuación del portero**. A
diferencia de Ataque y Defensa, esta categoría no tiene selector de
acción: siempre usa el mismo conjunto de campos.

.. list-table::
   :header-rows: 1
   :widths: 25 15 60

   * - Campo
     - Obligatorio
     - Opciones / notas
   * - Portero
     - Sí
     - texto libre (nombre o número)
   * - Equipo
     - Sí
     - local / visitante
   * - Zona de lanzamiento relacionada
     - No
     - central / pivote / lateral derecho / lateral izquierdo /
       extremo derecho / extremo izquierdo
   * - Reacción
     - Sí
     - parada / desviado / gol recibido / sin reacción necesaria
