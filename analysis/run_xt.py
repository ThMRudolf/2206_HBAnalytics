"""Calcula xT a partir de los exportes de la herramienta de etiquetado.

    python run_xt.py exportes/*.json --out resultados
    python run_xt.py --synthetic 5000 --out demo        # datos simulados

Genera en --out: mapa_xt.png, ranking_jugadores.png, xt_por_celda.csv,
acciones_con_valor.csv y ranking_jugadores.csv.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

from xt.load_events import load_events  # noqa: E402
from xt.plots import plot_ranking, plot_xt_map  # noqa: E402
from xt.synthetic import default_true_model, simulate  # noqa: E402
from xt.xt_model import (GridSpec, action_values, bootstrap_maps, build_actions, fit_xt,  # noqa: E402
                         player_ranking)

MIN_MATCHES_HINT = 10  # por debajo, el mapa es orientativo (ver documentación)


def parse_grid(text: str) -> GridSpec:
    nx, ny = (int(v) for v in text.lower().split('x'))
    return GridSpec(nx=nx, ny=ny)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('files', nargs='*', help='exportes .json o .csv de la herramienta')
    parser.add_argument('--synthetic', type=int, metavar='N', help='simula N posesiones en vez de leer archivos')
    parser.add_argument('--grid', default='10x5', help='rejilla NXxNY (por defecto 10x5)')
    parser.add_argument('--losses', choices=['zero', 'opponent', 'ignore'], default='zero',
                        help="pérdidas: valor 0, xT del rival (espejo) o ignoradas como en el artículo")
    parser.add_argument('--bootstrap', type=int, default=0, metavar='B',
                        help='remuestreos por partido para medir la incertidumbre (0 = no)')
    parser.add_argument('--out', default='resultados', help='carpeta de salida')
    args = parser.parse_args(argv)

    if not args.files and not args.synthetic:
        parser.error('indica archivos de exporte o --synthetic N')

    grid = parse_grid(args.grid)
    if args.synthetic:
        steps = simulate(default_true_model(grid), args.synthetic)
        print(f'Datos simulados: {args.synthetic} posesiones')
    else:
        steps, report = load_events(args.files)
        print('Carga:', report)
        if report['legacy_coordinate_files']:
            print(f"Nota: {report['legacy_coordinate_files']} archivo(s) con el origen antiguo (esquina) "
                  'se convirtieron al origen en el centro.')
        if steps.empty:
            print('No hay pasos con posición y posesión; nada que calcular.', file=sys.stderr)
            return 1

    actions = build_actions(steps, grid)
    n_matches = steps['partido'].nunique()
    print(f'{n_matches} partido(s), {actions["id_posesion"].nunique()} posesiones, '
          f'{(actions["kind"] == "move").sum()} movimientos, {(actions["kind"] == "shot").sum()} lanzamientos, '
          f'{(actions["kind"] == "loss").sum()} pérdidas')
    if n_matches < MIN_MATCHES_HINT:
        print(f'AVISO: con menos de {MIN_MATCHES_HINT} partidos el mapa es orientativo (celdas poco observadas).')

    model = fit_xt(actions, grid, include_losses=args.losses != 'ignore',
                   loss_value='opponent' if args.losses == 'opponent' else 'zero')
    print(f'xT convergió: {model.converged} tras {model.n_iter} iteraciones; '
          f'rango {model.xt.min():.3f}-{model.xt.max():.3f}')

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    ax = plot_xt_map(model)
    ax.figure.savefig(out / 'mapa_xt.png', dpi=150, bbox_inches='tight')
    plt.close(ax.figure)

    valued = action_values(actions, model)
    valued.to_csv(out / 'acciones_con_valor.csv', index=False, encoding='utf-8-sig')

    cx, cy = grid.cell_centers()
    cells = {'celda': range(grid.n_cells), 'x_centro': cx, 'y_centro': cy, 'xt': model.xt,
             's': model.s, 'm': model.m, 'l': model.l, 'g': model.g, 'n_acciones': model.n_actions}
    if args.bootstrap:
        maps = bootstrap_maps(actions, grid, n_boot=args.bootstrap,
                              include_losses=args.losses != 'ignore',
                              loss_value='opponent' if args.losses == 'opponent' else 'zero')
        cells['xt_p05'] = np.quantile(maps, 0.05, axis=0)
        cells['xt_p95'] = np.quantile(maps, 0.95, axis=0)
    pd.DataFrame(cells).to_csv(out / 'xt_por_celda.csv', index=False, encoding='utf-8-sig')

    if 'jugador' in valued.columns and valued['jugador'].fillna('').astype(str).str.strip().ne('').any():
        ranking = player_ranking(valued)
        ranking.to_csv(out / 'ranking_jugadores.csv', index=False, encoding='utf-8-sig')
        ax = plot_ranking(ranking)
        ax.figure.savefig(out / 'ranking_jugadores.png', dpi=150, bbox_inches='tight')
        plt.close(ax.figure)

    print('Resultados en', out.resolve())
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
