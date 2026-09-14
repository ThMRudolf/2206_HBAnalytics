Datos del partido
==================

Antes de empezar a etiquetar (o en cualquier momento durante la
sesión), es recomendable registrar los datos del partido, ya que se
usan para nombrar los archivos exportados.

Cómo registrar los datos
--------------------------

1. Haz clic en el botón **Datos del partido**, en la esquina superior
   derecha.
2. Completa los campos:

   - **Equipo local**
   - **Equipo visitante**
   - **Fecha**

3. Haz clic en **Guardar**.

Estos datos se guardan automáticamente en el navegador junto con los
eventos de la sesión (ver :doc:`persistencia`), y se usan para construir
el nombre de los archivos exportados, por ejemplo:

.. code-block:: text

   CB_Villa_vs_CB_Norte_2026-08-25.csv
   CB_Villa_vs_CB_Norte_2026-08-25.json

Si no se completan estos datos, la exportación usa valores por defecto
(``local``, ``visitante`` y la fecha del día en que se exporta).
