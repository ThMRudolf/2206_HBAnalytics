# Configuración de Sphinx para la documentación de usuario de la
# Herramienta de Etiquetado de Video de Balonmano.

project = 'Herramienta de Etiquetado de Video de Balonmano'
copyright = '2026, HBAnalitics'
author = 'HBAnalitics'
release = '1.0'

language = 'es'

extensions = [
    'sphinx_rtd_theme',
]

templates_path = ['_templates']
exclude_patterns = ['_build', 'Thumbs.db', '.DS_Store']

html_theme = 'sphinx_rtd_theme'
html_static_path = ['_static']
html_css_files = ['custom.css']
html_title = 'Manual de la Herramienta de Etiquetado de Video de Balonmano'

html_theme_options = {
    'navigation_depth': 3,
    'collapse_navigation': False,
}
