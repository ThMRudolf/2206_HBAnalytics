"""Gráficos de xT: mapa de calor sobre la cancha, comparación y ranking.

Paleta: rampa secuencial de un solo tono (azul, pasos 100 -> 700 de la paleta de
referencia), porque xT es una magnitud continua. La tinta del texto es neutra.
"""

from __future__ import annotations

import matplotlib.pyplot as plt
import numpy as np
import matplotlib.patheffects as pe
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patches import Arc, Rectangle

from .xt_model import LENGTH_M, WIDTH_M, XTModel

SEQ_BLUE = ['#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95', '#0d366b']
CMAP = LinearSegmentedColormap.from_list('xt_blue', SEQ_BLUE)
BAR_BLUE = '#2a78d6'
INK = '#0b0b0b'
INK_MUTED = '#52514e'
SURFACE = '#fcfcfb'
LINE = '#52514e'

HALF_L, HALF_W = LENGTH_M / 2, WIDTH_M / 2
GOAL_HALF = 1.5  # portería de 3 m


def _draw_goal_zone(ax, side: int, court, kw) -> None:
    """Portería, área de 6 m, línea de 9 m (discontinua) y marca de 7 m. side = +1 derecha, -1 izquierda."""
    goal_x = side * HALF_L
    ax.add_patch(Rectangle((goal_x if side > 0 else goal_x - 0.8, -GOAL_HALF), 0.8, 2 * GOAL_HALF,
                           fill=False, ec=LINE, lw=1.4, zorder=3))
    # Ángulos de los arcos alrededor de cada poste (matplotlib, sentido antihorario desde +x).
    upper, lower = ((90, 180), (180, 270)) if side > 0 else ((0, 90), (270, 360))
    for radius, style in ((6.0, '-'), (9.0, (0, (4, 3)))):
        for post_y, (t1, t2) in ((GOAL_HALF, upper), (-GOAL_HALF, lower)):
            arc = Arc((goal_x, post_y), 2 * radius, 2 * radius, theta1=t1, theta2=t2, ls=style, **kw)
            ax.add_patch(arc)
            arc.set_clip_path(court)  # el arco de 9 m termina en la línea de banda
        edge = goal_x - side * radius
        ax.plot([edge, edge], [-GOAL_HALF, GOAL_HALF], ls=style, **kw)
    seven = goal_x - side * 7
    ax.plot([seven, seven], [-0.5, 0.5], **kw)


def draw_court(ax) -> None:
    """Cancha 40 x 20 m con el origen (0, 0) en el centro y las dos zonas de portería."""
    # Núcleo claro con borde oscuro: legible sobre celdas claras y oscuras.
    kw = dict(color='#ffffff', lw=1.1, zorder=3,
              path_effects=[pe.withStroke(linewidth=2.6, foreground=LINE)])
    court = Rectangle((-HALF_L, -HALF_W), LENGTH_M, WIDTH_M, fill=False, ec=LINE, lw=1.4, zorder=3)
    ax.add_patch(court)
    ax.plot([0, 0], [-HALF_W, HALF_W], **kw)
    for side in (1, -1):
        _draw_goal_zone(ax, side, court, kw)
    ax.set_xlim(-HALF_L - 1.5, HALF_L + 1.5)
    ax.set_ylim(-HALF_W - 0.5, HALF_W + 0.5)
    ax.set_aspect('equal')
    ax.axis('off')


def plot_xt_map(model: XTModel, ax=None, annotate: bool = True, vmax: float | None = None,
                title: str | None = None):
    """Mapa de calor de xT. Las celdas no visitadas se dejan sin color."""
    if ax is None:
        _, ax = plt.subplots(figsize=(9, 4.8), facecolor=SURFACE)
    grid = model.grid
    values = np.where(model.n_actions > 0, model.xt, np.nan)
    data = values.reshape(grid.nx, grid.ny).T
    vmax = float(np.nanmax(data)) if vmax is None else vmax
    vmin = min(0.0, float(np.nanmin(data)))  # con pérdidas 'opponent' xT puede ser negativo
    image = ax.imshow(data, origin='lower', extent=(grid.x0, grid.x0 + grid.length, grid.y0, grid.y0 + grid.width),
                      cmap=CMAP,
                      vmin=vmin, vmax=vmax, zorder=1, interpolation='nearest')
    if annotate:
        cx, cy = grid.cell_centers()
        for cell, (x, y) in enumerate(zip(cx, cy)):
            if model.n_actions[cell] == 0:
                continue
            dark = (model.xt[cell] - vmin) / (vmax - vmin) > 0.55 if vmax > vmin else False
            ax.text(x, y, f'{model.xt[cell]:.2f}', ha='center', va='center', fontsize=8,
                    color='#ffffff' if dark else INK, zorder=4)
    draw_court(ax)
    ax.set_title(title or 'xT por zona (ataque hacia la derecha, origen en el centro)', color=INK, fontsize=11, loc='left')
    cbar = ax.figure.colorbar(image, ax=ax, fraction=0.035, pad=0.02)
    cbar.set_label('xT', color=INK_MUTED)
    cbar.outline.set_visible(False)
    return ax


def plot_comparison(models: dict[str, XTModel], annotate: bool = True):
    """Mapas de varios modelos (p. ej. equipos) con la misma escala de color."""
    vmax = max(float(np.nanmax(np.where(m.n_actions > 0, m.xt, np.nan))) for m in models.values())
    fig, axes = plt.subplots(1, len(models), figsize=(7 * len(models), 4.2), facecolor=SURFACE,
                             squeeze=False)
    for ax, (name, model) in zip(axes[0], models.items()):
        plot_xt_map(model, ax=ax, annotate=annotate, vmax=vmax, title=name)
    fig.tight_layout()
    return fig


def plot_ranking(ranking, top: int = 10, ax=None):
    """Barras horizontales: suma de xT de los movimientos por jugador."""
    if ax is None:
        _, ax = plt.subplots(figsize=(7, 0.45 * min(top, len(ranking)) + 1.2), facecolor=SURFACE)
    view = ranking.head(top).iloc[::-1]
    labels = [f"{r.jugador} ({r.equipo})" if 'equipo' in view.columns else str(r.jugador)
              for r in view.itertuples()]
    ax.barh(labels, view['xt_moves'], color=BAR_BLUE, height=0.6)
    ax.set_xlabel('Suma de xT de los movimientos', color=INK_MUTED)
    ax.tick_params(colors=INK_MUTED)
    for side in ('top', 'right', 'left'):
        ax.spines[side].set_visible(False)
    ax.spines['bottom'].set_color(LINE)
    ax.set_facecolor(SURFACE)
    return ax
