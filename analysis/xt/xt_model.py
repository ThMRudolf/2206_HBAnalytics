"""Modelo de Expected Threat (xT) para balonmano.

Adaptación del modelo de fútbol (Singh, https://karun.in/blog/expected-threat.html):

    xT(c) = s(c) * g(c) + m(c) * sum_c' T(c -> c') * xT(c') - l(c) * V_perdida(c)

- s, m, l: proporción de lanzamientos, movimientos (pase / 1x1 con éxito) y
  pérdidas de balón que salen de la celda c (s + m + l = 1).
- g: probabilidad de gol de un lanzamiento desde c.
- T: matriz de transición de los movimientos.
- V_perdida: valor asignado a una pérdida. 'zero' (por defecto) la trata como
  estado absorbente con valor 0. 'opponent' resta el xT del rival en la celda
  espejo (el rival empieza su ataque donde se perdió el balón).

Coordenadas: metros con el origen (0, 0) en el CENTRO de la cancha; x en
[-20, 20], y en [-10, 10]. El modelo trabaja con posiciones normalizadas: el
equipo que ataca lo hace hacia x = +20 (portería en x = +20, y = 0). El cargador
(load_events) refleja los ataques hacia la portería izquierda.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

LENGTH_M = 40.0
WIDTH_M = 20.0

MOVE_KINDS = ('pase', 'regate')
SHOT_KINDS = ('lanzamiento',)
LOSS_KINDS = ('perdida',)


@dataclass(frozen=True)
class GridSpec:
    """Rejilla regular sobre la cancha. Índice de celda = ix * ny + iy."""

    nx: int = 10
    ny: int = 5
    length: float = LENGTH_M
    width: float = WIDTH_M

    @property
    def n_cells(self) -> int:
        return self.nx * self.ny

    @property
    def x0(self) -> float:
        return -self.length / 2

    @property
    def y0(self) -> float:
        return -self.width / 2

    def cell_index(self, x, y) -> np.ndarray:
        ix = np.clip(np.floor((np.asarray(x, dtype=float) - self.x0) / self.length * self.nx), 0, self.nx - 1)
        iy = np.clip(np.floor((np.asarray(y, dtype=float) - self.y0) / self.width * self.ny), 0, self.ny - 1)
        return ix.astype(int) * self.ny + iy.astype(int)

    def cell_bounds(self, idx: int) -> tuple[float, float, float, float]:
        """(x0, x1, y0, y1) de la celda."""
        ix, iy = divmod(int(idx), self.ny)
        dx, dy = self.length / self.nx, self.width / self.ny
        return self.x0 + ix * dx, self.x0 + (ix + 1) * dx, self.y0 + iy * dy, self.y0 + (iy + 1) * dy

    def cell_centers(self) -> tuple[np.ndarray, np.ndarray]:
        idx = np.arange(self.n_cells)
        ix, iy = np.divmod(idx, self.ny)
        return (self.x0 + (ix + 0.5) * self.length / self.nx,
                self.y0 + (iy + 0.5) * self.width / self.ny)

    def mirror_index(self) -> np.ndarray:
        """Celda espejo (giro de 180 grados): dónde empieza el rival tras una pérdida."""
        ix, iy = np.divmod(np.arange(self.n_cells), self.ny)
        return (self.nx - 1 - ix) * self.ny + (self.ny - 1 - iy)


@dataclass
class XTModel:
    grid: GridSpec
    xt: np.ndarray            # (n_cells,) valor de cada celda
    s: np.ndarray             # prob. de lanzar
    m: np.ndarray             # prob. de mover
    l: np.ndarray             # prob. de perder el balón
    g: np.ndarray             # prob. de gol dado un lanzamiento
    T: np.ndarray             # (n_cells, n_cells) transición de movimientos
    n_actions: np.ndarray     # acciones observadas por celda (0 = celda no visitada)
    loss_value: str
    history: list[np.ndarray] = field(default_factory=list)  # history[k] = xT tras k iteraciones
    converged: bool = True

    @property
    def n_iter(self) -> int:
        return len(self.history) - 1

    def xt_map(self) -> np.ndarray:
        """Matriz (ny, nx) con y hacia arriba: lista para imshow(origin='lower')."""
        return self.xt.reshape(self.grid.nx, self.grid.ny).T

    def value_at(self, x, y) -> np.ndarray:
        return self.xt[self.grid.cell_index(x, y)]


def _safe_div(num: np.ndarray, den: np.ndarray) -> np.ndarray:
    out = np.zeros_like(num, dtype=float)
    np.divide(num, den, out=out, where=den > 0)
    return out


def build_actions(steps: pd.DataFrame, grid: GridSpec = GridSpec()) -> pd.DataFrame:
    """Convierte pasos de posesión en acciones (move / shot / loss).

    `steps` necesita: id_posesion, orden, tipo (pase|regate|lanzamiento|perdida),
    x, y y, para los lanzamientos, resultado ('gol'|'fallo'). Otras columnas
    (partido, equipo, jugador...) se conservan.

    Un movimiento va de la posición del paso i a la del paso i+1 de la misma
    posesión. Un pase sin paso siguiente (cadena incompleta) se descarta.
    """
    df = steps.dropna(subset=['x', 'y']).sort_values(['id_posesion', 'orden']).reset_index(drop=True)
    grp = df.groupby('id_posesion', sort=False)
    df['x_end'] = grp['x'].shift(-1)
    df['y_end'] = grp['y'].shift(-1)

    is_move = df['tipo'].isin(MOVE_KINDS) & df['x_end'].notna()
    is_shot = df['tipo'].isin(SHOT_KINDS)
    is_loss = df['tipo'].isin(LOSS_KINDS)

    df['kind'] = np.select([is_move, is_shot, is_loss], ['move', 'shot', 'loss'], default='')
    df = df[df['kind'] != ''].copy()
    df['start'] = grid.cell_index(df['x'], df['y'])
    df['end'] = -1
    moves = df['kind'] == 'move'
    df.loc[moves, 'end'] = grid.cell_index(df.loc[moves, 'x_end'], df.loc[moves, 'y_end'])
    resultado = df['resultado'] if 'resultado' in df.columns else pd.Series('', index=df.index)
    df['goal'] = ((df['kind'] == 'shot') & (resultado == 'gol')).astype(int)
    return df.reset_index(drop=True)


def solve_xt(s, g, m, T, l=None, mirror=None, tol: float = 1e-8, max_iter: int = 100):
    """Iteración de valor. Devuelve (xt, history, converged).

    history[0] = ceros; history[1] = s*g (proporcional a xG); history[k] = valor
    de marcar en las próximas k acciones.
    """
    base = s * g
    xt = np.zeros_like(base)
    history = [xt.copy()]
    converged = False
    for _ in range(max_iter):
        new = base + m * (T @ xt)
        if l is not None and mirror is not None:
            new = new - l * xt[mirror]
        history.append(new)
        done = np.max(np.abs(new - xt)) < tol
        xt = new
        if done:
            converged = True
            break
    return xt, history, converged


def fit_xt(
    actions: pd.DataFrame,
    grid: GridSpec = GridSpec(),
    prior_strength: float = 1.0,
    goal_prior_strength: float = 5.0,
    t_smoothing: float = 0.5,
    include_losses: bool = True,
    loss_value: str = 'zero',
    tol: float = 1e-8,
    max_iter: int = 100,
) -> XTModel:
    """Estima s, m, l, g, T desde `actions` (ver build_actions) y resuelve xT.

    prior_strength: pseudo-observaciones de la proporción global (s, m, l).
    goal_prior_strength: pseudo-lanzamientos con la tasa global de gol.
    t_smoothing: pseudo-movimientos repartidos según el destino global.
    include_losses=False reproduce el artículo (las pérdidas no cuentan).
    loss_value: 'zero' o 'opponent' (ver cabecera del módulo).
    """
    if loss_value not in ('zero', 'opponent'):
        raise ValueError("loss_value debe ser 'zero' u 'opponent'")
    n = grid.n_cells
    moves = actions[actions['kind'] == 'move']
    shots = actions[actions['kind'] == 'shot']
    losses = actions[actions['kind'] == 'loss'] if include_losses else actions.iloc[0:0]

    n_move = np.bincount(moves['start'], minlength=n).astype(float)
    n_shot = np.bincount(shots['start'], minlength=n).astype(float)
    n_loss = np.bincount(losses['start'], minlength=n).astype(float)
    n_goal = np.bincount(shots['start'], weights=shots['goal'], minlength=n)
    n_act = n_move + n_shot + n_loss
    total = n_act.sum()
    if total == 0:
        raise ValueError('No hay acciones para ajustar el modelo')
    visited = n_act > 0

    p0 = np.array([n_shot.sum(), n_move.sum(), n_loss.sum()]) / total
    den = n_act + prior_strength
    s = np.where(visited, _safe_div(n_shot + prior_strength * p0[0], den), 0.0)
    m = np.where(visited, _safe_div(n_move + prior_strength * p0[1], den), 0.0)
    l = np.where(visited, _safe_div(n_loss + prior_strength * p0[2], den), 0.0)

    g0 = n_goal.sum() / n_shot.sum() if n_shot.sum() > 0 else 0.0
    g = _safe_div(n_goal + goal_prior_strength * g0, n_shot + goal_prior_strength)
    if goal_prior_strength == 0:
        g = np.where(n_shot > 0, g, g0)

    counts = np.zeros((n, n))
    np.add.at(counts, (moves['start'].to_numpy(), moves['end'].to_numpy()), 1.0)
    dest = counts.sum(axis=0)
    dest = dest / dest.sum() if dest.sum() > 0 else np.zeros(n)
    T = counts + t_smoothing * dest[None, :]
    row_den = n_move + t_smoothing
    T = T / np.where(row_den > 0, row_den, 1.0)[:, None]
    T[~visited] = 0.0

    mirror = grid.mirror_index()
    xt, history, converged = solve_xt(
        s, g, m, T, l=l if loss_value == 'opponent' else None,
        mirror=mirror if loss_value == 'opponent' else None, tol=tol, max_iter=max_iter)
    return XTModel(grid, xt, s, m, l, g, T, n_act.astype(int), loss_value, history, converged)


def action_values(actions: pd.DataFrame, model: XTModel) -> pd.DataFrame:
    """Valor de cada acción como diferencia de xT entre el estado final e inicial.

    move: xT(fin) - xT(inicio). shot: gol(0/1) - xT(inicio). loss: valor de la
    pérdida - xT(inicio). Sumada sobre una posesión, la cadena telescopa a
    (resultado final - xT de la primera celda). `finishing` = gol - g(zona)
    mide la definición sobre lo esperado (solo lanzamientos).
    """
    out = actions.copy()
    xt_start = model.xt[out['start'].to_numpy()]
    xt_end = np.zeros(len(out))
    mv = (out['kind'] == 'move').to_numpy()
    xt_end[mv] = model.xt[out.loc[mv, 'end'].to_numpy()]
    sh = (out['kind'] == 'shot').to_numpy()
    xt_end[sh] = out.loc[sh, 'goal'].to_numpy()
    ls = (out['kind'] == 'loss').to_numpy()
    if model.loss_value == 'opponent':
        xt_end[ls] = -model.xt[model.grid.mirror_index()[out.loc[ls, 'start'].to_numpy()]]
    out['xt_start'] = xt_start
    out['xt_end'] = xt_end
    out['value'] = xt_end - xt_start
    out['finishing'] = np.nan
    out.loc[sh, 'finishing'] = out.loc[sh, 'goal'] - model.g[out.loc[sh, 'start'].to_numpy()]
    return out


def player_ranking(valued: pd.DataFrame) -> pd.DataFrame:
    """Suma de valor por jugador: creación (movimientos) y definición (lanzamientos)."""
    if 'jugador' not in valued.columns:
        raise ValueError("Se necesita la columna 'jugador'")
    keys = [c for c in ('equipo', 'jugador') if c in valued.columns]
    v = valued[valued['jugador'].fillna('').astype(str).str.strip() != '']
    moves = v[v['kind'] == 'move'].groupby(keys)['value'].agg(n_moves='size', xt_moves='sum')
    shots = v[v['kind'] == 'shot'].groupby(keys)['finishing'].agg(n_shots='size', finishing='sum')
    out = moves.join(shots, how='outer').fillna(0)
    out[['n_moves', 'n_shots']] = out[['n_moves', 'n_shots']].astype(int)
    return out.sort_values('xt_moves', ascending=False).reset_index()


def bootstrap_maps(
    actions: pd.DataFrame,
    grid: GridSpec = GridSpec(),
    n_boot: int = 200,
    seed: int = 0,
    group_col: str | None = None,
    **fit_kwargs,
) -> np.ndarray:
    """Mapas xT (n_boot, n_cells) remuestreando partidos (o posesiones si hay uno solo)."""
    if group_col is None:
        group_col = 'partido' if 'partido' in actions.columns and actions['partido'].nunique() > 1 \
            else 'id_posesion'
    groups = list(actions.groupby(group_col).indices.values())
    rng = np.random.default_rng(seed)
    maps = np.empty((n_boot, grid.n_cells))
    for b in range(n_boot):
        pick = rng.integers(0, len(groups), size=len(groups))
        idx = np.concatenate([groups[i] for i in pick])
        maps[b] = fit_xt(actions.iloc[idx], grid, **fit_kwargs).xt
    return maps
