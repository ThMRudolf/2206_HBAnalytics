"""Lectura de los exportes de la herramienta de etiquetado (JSON / CSV).

Convierte los eventos de ataque con posición en "pasos" de posesión. Las posiciones
usan el origen (0, 0) en el centro de la cancha (x -20..20, y -10..10) y se
normalizan: si el equipo ataca la portería izquierda (``direccion_ataque`` =
izquierda) se reflejan (x, y) -> (-x, -y), de modo que todos los ataques van
hacia x = +20. Los exportes antiguos (origen en la esquina, x 0-40, y 0-20) se
reconocen porque el JSON no tiene ``metadatos.sistema_coordenadas = "centro"``
(o el CSV no tiene la columna ``direccion_ataque``) y se convierten.

Columnas de salida:

    partido, id_posesion, orden, tipo, x, y, resultado, equipo, jugador, marca_tiempo

Correspondencia acción -> tipo:

    Pase                           -> pase
    Situación 1x1 (ataque)         -> regate    (resultado 'gana')
                                   -> perdida   (resultado 'pierde')
    Lanzamiento de 6 m / 9 m       -> lanzamiento (resultado gol / fallo / bloqueado)
    Lanzamiento con 'gol anulado'  -> perdida   (falta ofensiva, pisa el área)
                                   -> sin paso  (falta defensiva: la cadena acaba
                                                 sin lanzamiento; se cuenta aparte)
    Pérdida de balón al ataque     -> perdida
    Falta al reglamento (ataque)   -> perdida

Un lanzamiento bloqueado sigue siendo un lanzamiento (sin gol). Se ignoran el
lanzamiento de 7 m (balón parado) y las acciones de defensa / portero. Las filas
sin x, y o id_posesion, o con la posición fuera de la cancha (|x| > 20 o |y| > 10),
se descartan y se cuentan en el informe devuelto.
"""

from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

import pandas as pd

from .xt_model import LENGTH_M, WIDTH_M

HALF_L, HALF_W = LENGTH_M / 2, WIDTH_M / 2

STEP_COLUMNS = ['partido', 'id_posesion', 'orden', 'tipo', 'x', 'y', 'resultado',
                'equipo', 'jugador', 'marca_tiempo']


def _norm(text) -> str:
    text = unicodedata.normalize('NFKD', str(text or ''))
    return ''.join(c for c in text if not unicodedata.combining(c)).strip().lower()


_SHOTS = ('lanzamiento de 6 m', 'lanzamiento de 9 m')
_LOSSES = ('perdida de balon al ataque', 'falta al reglamento (ataque)')
_ONE_VS_ONE = 'situacion 1x1 (ataque)'
NO_SHOT = 'sin_lanzamiento'  # la cadena acaba sin lanzamiento ni pérdida (falta defensiva)


def _classify(row) -> tuple[str | None, str]:
    """Devuelve (tipo, resultado normalizado). tipo None = acción que no entra en xT."""
    accion = _norm(row.get('accion'))
    resultado = _norm(row.get('resultado'))
    if accion == 'pase':
        return 'pase', ''
    if accion == _ONE_VS_ONE:
        return ('regate' if resultado == 'gana' else 'perdida'), ''
    if accion in _LOSSES:
        return 'perdida', ''
    if accion in _SHOTS:
        if resultado == 'gol anulado':
            defensive = 'defensiva' in _norm(row.get('motivo_anulacion'))
            return (NO_SHOT if defensive else 'perdida'), ''
        return 'lanzamiento', resultado
    return None, ''


def _parse_time(text) -> float:
    match = re.fullmatch(r'\s*(\d+):(\d+(?:\.\d+)?)\s*', str(text or ''))
    return int(match.group(1)) * 60 + float(match.group(2)) if match else float('nan')


def _rows_to_steps(rows: list[dict], partido: str, report: dict, legacy: bool = False) -> pd.DataFrame:
    if legacy:
        report['legacy_coordinate_files'] += 1
    steps = []
    for row in rows:
        tipo, resultado = _classify(row)
        if tipo is None:
            report['ignored_action'] += 1
            continue
        if tipo == NO_SHOT:
            report['ended_without_shot'] += 1
            continue
        try:
            x, y = float(row['x']), float(row['y'])
            posesion = row['id_posesion']
            if posesion in (None, ''):
                raise KeyError('id_posesion')
        except (KeyError, TypeError, ValueError):
            report['missing_position'] += 1
            continue
        if legacy:  # origen en la esquina -> origen en el centro
            x, y = x - HALF_L, y - HALF_W
        if not (-HALF_L <= x <= HALF_L and -HALF_W <= y <= HALF_W):
            report['out_of_court'] += 1
            continue
        if _norm(row.get('direccion_ataque')) == 'izquierda':  # normalizar a ataque hacia +x
            x, y = -x, -y
        try:
            orden = float(row['orden'])
        except (KeyError, TypeError, ValueError):
            orden = float('nan')
        steps.append({
            'partido': partido,
            'id_posesion': f'{partido}:{posesion}',
            'orden': orden,
            'tipo': tipo,
            'x': x,
            'y': y,
            'resultado': resultado,
            'equipo': row.get('equipo', ''),
            'jugador': row.get('jugador', ''),
            'marca_tiempo': _parse_time(row.get('marca_tiempo')),
        })
        report['kept'] += 1
    df = pd.DataFrame(steps, columns=STEP_COLUMNS)
    if df.empty:
        return df
    # Sin 'orden' explícito, se ordena por el tiempo de vídeo dentro de la posesión.
    by_time = df.sort_values('marca_tiempo').groupby('id_posesion').cumcount()
    df['orden'] = df['orden'].fillna(by_time.reindex(df.index).astype(float))
    return df


def load_json(path, report: dict | None = None) -> pd.DataFrame:
    path = Path(path)
    report = report if report is not None else _new_report()
    data = json.loads(path.read_text(encoding='utf-8-sig'))
    legacy = (data.get('metadatos') or {}).get('sistema_coordenadas') != 'centro'
    return _rows_to_steps(data.get('ataque', []), path.stem, report, legacy)


def load_csv(path, report: dict | None = None) -> pd.DataFrame:
    path = Path(path)
    report = report if report is not None else _new_report()
    raw = pd.read_csv(path, encoding='utf-8-sig', dtype=str, keep_default_na=False)
    legacy = 'direccion_ataque' not in raw.columns
    raw = raw[raw['tipo_evento'].map(_norm) == 'ataque']
    return _rows_to_steps(raw.to_dict('records'), path.stem, report, legacy)


def _new_report() -> dict:
    return {'kept': 0, 'ignored_action': 0, 'missing_position': 0, 'out_of_court': 0,
            'ended_without_shot': 0, 'legacy_coordinate_files': 0}


def load_events(paths) -> tuple[pd.DataFrame, dict]:
    """Carga varios exportes (.json / .csv). Devuelve (pasos, informe de descartes)."""
    report = _new_report()
    frames = []
    for path in map(Path, paths):
        loader = load_json if path.suffix.lower() == '.json' else load_csv
        frames.append(loader(path, report))
    frames = [f for f in frames if not f.empty]
    steps = pd.concat(frames, ignore_index=True) if frames else pd.DataFrame(columns=STEP_COLUMNS)
    return steps, report
