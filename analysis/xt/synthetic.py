"""Generador de posesiones sintéticas con un modelo verdadero conocido.

Sirve para validar la tubería (carga -> acciones -> xT) antes de tener partidos
reales: si se simulan muchas posesiones desde un modelo (s, g, l, T) conocido,
el xT ajustado debe acercarse al xT exacto de ese modelo.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from .xt_model import GridSpec, solve_xt


@dataclass
class TrueModel:
    grid: GridSpec
    s: np.ndarray
    g: np.ndarray
    l: np.ndarray
    T: np.ndarray
    p_start: np.ndarray

    @property
    def m(self) -> np.ndarray:
        return 1.0 - self.s - self.l


def default_true_model(grid: GridSpec = GridSpec()) -> TrueModel:
    """Modelo plausible: lanzamientos a 6-9 m, ~10 % de pérdidas, avance hacia la portería."""
    cx, cy = grid.cell_centers()
    d = np.hypot(grid.length / 2 - cx, cy)  # distancia al centro de la portería (+20, 0)
    s = 0.65 * np.exp(-(((d - 8.0) / 5.0) ** 2))
    s[cx < 0] = 0.0
    g = 0.30 + 0.30 * np.exp(-(((d - 7.0) / 7.0) ** 2))
    l = np.full(grid.n_cells, 0.10)

    dist = np.hypot(cx[:, None] - cx[None, :], cy[:, None] - cy[None, :])
    w = np.exp(-np.abs(dist - 6.0) / 3.0) * np.exp(0.06 * (cx[None, :] - cx[:, None]))
    T = w / w.sum(axis=1, keepdims=True)

    p_start = np.where(cx < 0, 1.0, 0.0)
    return TrueModel(grid, s, g, l, T, p_start / p_start.sum())


def true_xt(model: TrueModel) -> np.ndarray:
    xt, _, _ = solve_xt(model.s, model.g, model.m, model.T)
    return xt


def simulate(
    model: TrueModel,
    n_possessions: int,
    seed: int = 0,
    possessions_per_match: int = 110,
    max_steps: int = 60,
) -> pd.DataFrame:
    """Simula posesiones y las devuelve como pasos (mismo formato que load_events)."""
    rng = np.random.default_rng(seed)
    grid = model.grid
    n = grid.n_cells
    move_cum = np.cumsum(model.T, axis=1)
    rows = []
    for p in range(n_possessions):
        partido = f'sim{p // possessions_per_match:03d}'
        equipo = 'local' if p % 2 == 0 else 'visitante'
        cell = int(rng.choice(n, p=model.p_start))
        for orden in range(max_steps):
            x0, x1, y0, y1 = grid.cell_bounds(cell)
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            u = rng.random()
            base = {'partido': partido, 'id_posesion': f'{partido}:{p}', 'orden': orden,
                    'equipo': equipo, 'jugador': f'J{rng.integers(1, 8)}', 'x': x, 'y': y,
                    'resultado': ''}
            if u < model.s[cell]:
                rows.append({**base, 'tipo': 'lanzamiento',
                             'resultado': 'gol' if rng.random() < model.g[cell] else 'fallo'})
                break
            if u < model.s[cell] + model.l[cell]:
                rows.append({**base, 'tipo': 'perdida'})
                break
            rows.append({**base, 'tipo': 'pase'})
            cell = int(np.searchsorted(move_cum[cell], rng.random() * move_cum[cell, -1]))
            cell = min(cell, n - 1)
    return pd.DataFrame(rows)
