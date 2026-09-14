Instalación y ejecución
=======================

La herramienta no necesita instalación, ni ``npm``, ni un servidor web.
Está compuesta por tres archivos dentro de la carpeta ``code/`` del
proyecto:

.. code-block:: text

   code/
   ├── html/index.html   ← archivo que se abre en el navegador
   ├── css/styles.css
   └── js/app.js

Abrir la aplicación
--------------------

1. Localiza el archivo ``code/html/index.html``.
2. Ábrelo con doble clic, o arrástralo a una ventana de tu navegador
   (Chrome, Edge o Firefox).
3. La aplicación se carga por completo desde archivos locales: no se
   envía ningún dato a internet ni se sube ningún video a un servidor.

.. warning::
   No cambies de lugar los archivos ``styles.css`` y ``app.js`` respecto
   a ``index.html`` sin mantener la misma estructura de carpetas
   (``html/``, ``css/``, ``js/`` como carpetas hermanas dentro de
   ``code/``), ya que ``index.html`` los referencia con rutas relativas
   (``../css/styles.css`` y ``../js/app.js``).

Requisitos
----------

- Un navegador moderno (Chrome, Edge, Firefox) con soporte para
  ``<video>`` HTML5.
- El video del partido en formato ``.mp4`` guardado en el equipo local.
- No se requiere conexión a internet una vez descargados los archivos
  de la herramienta.

Funcionamiento sin servidor
----------------------------

Al abrir ``index.html`` directamente desde el disco (protocolo
``file://``), todas las funciones descritas en este manual funcionan con
normalidad: carga de video, etiquetado, exportación y guardado
automático en el navegador. No es necesario levantar un servidor local
para usar la aplicación día a día.
