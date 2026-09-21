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

GOAL_Y0, GOAL_Y1 = 8.5, 11.5


def draw_court(ax) -> None:
    """Cancha 40 x 20 m; la portería atacada está a la derecha (x = 40)."""
    # Núcleo claro con borde oscuro: legible sobre celdas claras y oscuras.
    kw = dict(color='#ffffff', lw=1.1, zorder=3,
              path_effects=[pe.withStroke(linewidth=2.6, foreground=LINE)])
    court = Rectangle((0, 0), LENGTH_M, WIDTH_M, fill=False, ec=LINE, lw=1.4, zorder=3)
    ax.add_patch(court)
    ax.plot([LENGTH_M / 2] * 2, [0, WIDTH_M], **kw)
    ax.add_patch(Rectangle((LENGTH_M, GOAL_Y0), 0.8, GOAL_Y1 - GOAL_Y0, fill=False, ec=LINE, lw=1.4, zorder=3))
    for radius, style in ((6.0, '-'), (9.0, (0, (4, 3)))):
        edge = LENGTH_M - radius
        for post_y, t1, t2 in ((GOAL_Y1, 90, 180), (GOAL_Y0, 180, 270)):
            arc = Arc((LENGTH_M, post_y), 2 * radius, 2 * radius, theta1=t1, theta2=t2, ls=style, **kw)
            ax.add_patch(arc)
            arc.set_clip_path(court)  # el arco de 9 m termina en la línea de banda
        ax.plot([edge, edge], [GOAL_Y0, GOAL_Y1], ls=style, **kw)
    ax.plot([LENGTH_M - 7, LENGTH_M - 7], [9.5, 10.5], **kw)  # marca de 7 m
    ax.set_xlim(-0.5, LENGTH_M + 1.5)
    ax.set_ylim(-0.5, WIDTH_M + 0.5)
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
    image = ax.imshow(data, origin='lower', extent=(0, grid.length, 0, grid.width), cmap=CMAP,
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
    ax.set_title(title or 'xT por zona (ataque hacia la derecha)', color=INK, fontsize=11, loc='left')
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
