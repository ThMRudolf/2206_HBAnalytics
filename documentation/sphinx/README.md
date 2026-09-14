# Documentación (Sphinx)

Manual de uso de la Herramienta de Etiquetado de Video de Balonmano,
generado con [Sphinx](https://www.sphinx-doc.org/).

Esta documentación describe **cómo usar la aplicación** (`code/`), no
cómo programarla — la aplicación en sí es HTML/CSS/JS puro y no
necesita Sphinx ni Python para funcionar. Sphinx solo se usa para
generar este manual en HTML.

## Compilar el manual

```bash
python -m pip install -r requirements.txt
python -m sphinx -b html source build
```

Luego abre `build/index.html` en el navegador.

## Estructura

```
sphinx/
├── requirements.txt
└── source/
    ├── conf.py
    ├── index.rst
    ├── instalacion.rst
    ├── interfaz.rst
    ├── datos_partido.rst
    ├── reproduccion_video.rst
    ├── registro_eventos.rst
    ├── edicion_eliminacion.rst
    ├── exportacion.rst
    ├── persistencia.rst
    └── preguntas_frecuentes.rst
```

La salida compilada (`build/`) no se versiona; se regenera con el
comando de arriba.
