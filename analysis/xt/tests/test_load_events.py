import json
import tempfile
import unittest
from pathlib import Path

from xt.load_events import load_csv, load_events, load_json
from xt.xt_model import build_actions

ROWS = [
    {'marca_tiempo': '00:10.000', 'accion': 'Pase', 'equipo': 'local', 'jugador': 'A',
     'x': 8, 'y': 10, 'id_posesion': 1, 'orden': 1},
    {'marca_tiempo': '00:12.000', 'accion': 'Situación 1x1 (ataque)', 'equipo': 'local',
     'jugador': 'B', 'resultado': 'gana', 'x': '26', 'y': '6', 'id_posesion': 1, 'orden': 2},
    {'marca_tiempo': '00:14.000', 'accion': 'Lanzamiento de 9 m', 'equipo': 'local',
     'jugador': 'B', 'resultado': 'gol', 'zona': 'central', 'x': 31, 'y': 9,
     'id_posesion': 1, 'orden': 3},
    {'marca_tiempo': '00:30.000', 'accion': 'Pérdida de balón al ataque', 'equipo': 'visitante',
     'x': 12, 'y': 4, 'id_posesion': 2, 'orden': 1},
    {'marca_tiempo': '00:40.000', 'accion': 'Lanzamiento de 7 m', 'equipo': 'local',
     'x': 33, 'y': 10, 'id_posesion': 3, 'orden': 1},          # ignorado
    {'marca_tiempo': '00:50.000', 'accion': 'Pase', 'x': 55, 'y': 10,
     'id_posesion': 4, 'orden': 1},                            # fuera de la cancha
    {'marca_tiempo': '00:55.000', 'accion': 'Pase', 'id_posesion': 4, 'orden': 2},  # sin posición
]


class LoadEventsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def _write_json(self, name='partido1.json'):
        path = self.dir / name
        path.write_text(json.dumps({'metadatos': {}, 'ataque': ROWS, 'defensa': [], 'porteros': []}),
                        encoding='utf-8')
        return path

    def test_json_maps_actions_to_steps_and_reports_drops(self):
        steps, report = load_events([self._write_json()])
        self.assertEqual(list(steps['tipo']), ['pase', 'regate', 'lanzamiento', 'perdida'])
        self.assertEqual(steps.loc[2, 'resultado'], 'gol')
        self.assertEqual(steps['id_posesion'].iloc[0], 'partido1:1')
        self.assertEqual(report, {'kept': 4, 'ignored_action': 1, 'missing_position': 1,
                                  'out_of_court': 1, 'ended_without_shot': 0})

    def test_lost_one_vs_one_becomes_loss(self):
        rows = [{'accion': 'Situación 1x1 (ataque)', 'resultado': 'pierde', 'x': 20, 'y': 10,
                 'id_posesion': 1, 'orden': 1}]
        path = self.dir / 'p.json'
        path.write_text(json.dumps({'ataque': rows}), encoding='utf-8')
        steps = load_json(path)
        self.assertEqual(list(steps['tipo']), ['perdida'])

    def test_shot_outcomes_blocked_and_disallowed_goals(self):
        def shot(resultado, motivo=None, order=1, pid=1):
            row = {'accion': 'Lanzamiento de 9 m', 'resultado': resultado, 'x': 30, 'y': 10,
                   'id_posesion': pid, 'orden': order}
            if motivo:
                row['motivo_anulacion'] = motivo
            return row
        rows = [shot('gol', pid=1), shot('fallo', pid=2), shot('bloqueado', pid=3),
                shot('gol anulado', 'falta ofensiva', pid=4),
                shot('gol anulado', 'pisa el área (Kreis)', pid=5),
                shot('gol anulado', 'falta defensiva', pid=6),
                {'accion': 'Falta al reglamento (ataque)', 'x': 25, 'y': 5, 'id_posesion': 7, 'orden': 1}]
        path = self.dir / 'p.json'
        path.write_text(json.dumps({'ataque': rows}), encoding='utf-8')
        steps, report = load_events([path])
        self.assertEqual(list(steps['tipo']),
                         ['lanzamiento', 'lanzamiento', 'lanzamiento', 'perdida', 'perdida', 'perdida'])
        self.assertEqual(list(steps['resultado'][:3]), ['gol', 'fallo', 'bloqueado'])
        self.assertEqual(report['ended_without_shot'], 1)
        actions = build_actions(steps)
        self.assertEqual(list(actions['goal']), [1, 0, 0, 0, 0, 0])  # solo el primero cuenta como gol

    def test_csv_export_with_bom_and_other_event_types(self):
        header = 'tipo_evento,marca_tiempo,accion,equipo,jugador,resultado,x,y,id_posesion,orden'
        lines = [header,
                 'Ataque,00:10.000,Pase,local,A,,8,10,1,1',
                 'Ataque,00:14.000,Lanzamiento de 6 m,local,A,fallo,33,10,1,2',
                 'Defensa,00:20.000,Blocaje,local,C,,,,,']
        path = self.dir / 'p.csv'
        path.write_text('﻿' + '\r\n'.join(lines), encoding='utf-8')
        steps = load_csv(path)
        self.assertEqual(list(steps['tipo']), ['pase', 'lanzamiento'])
        self.assertEqual(steps['resultado'].iloc[1], 'fallo')

    def test_order_falls_back_to_video_time(self):
        rows = [{'marca_tiempo': '00:14.000', 'accion': 'Lanzamiento de 9 m', 'resultado': 'gol',
                 'x': 31, 'y': 9, 'id_posesion': 1},
                {'marca_tiempo': '00:10.000', 'accion': 'Pase', 'x': 8, 'y': 10, 'id_posesion': 1}]
        path = self.dir / 'p.json'
        path.write_text(json.dumps({'ataque': rows}), encoding='utf-8')
        steps = load_json(path).sort_values('orden')
        self.assertEqual(list(steps['tipo']), ['pase', 'lanzamiento'])

    def test_matches_get_distinct_possession_ids(self):
        a, b = self._write_json('a.json'), self._write_json('b.json')
        steps, _ = load_events([a, b])
        self.assertEqual(steps['id_posesion'].nunique(), 4)  # 2 posesiones válidas por partido


if __name__ == '__main__':
    unittest.main()
