import json
import tempfile
import unittest
from pathlib import Path

from xt.load_events import load_csv, load_events, load_json
from xt.xt_model import build_actions

# Posiciones con el origen (0, 0) en el centro (x -20..20, y -10..10).
ROWS = [
    {'marca_tiempo': '00:10.000', 'accion': 'Pase', 'equipo': 'local', 'jugador': 'A',
     'x': -12, 'y': 0, 'id_posesion': 1, 'orden': 1},
    {'marca_tiempo': '00:12.000', 'accion': 'Situación 1x1 (ataque)', 'equipo': 'local',
     'jugador': 'B', 'resultado': 'gana', 'x': '6', 'y': '-4', 'id_posesion': 1, 'orden': 2},
    {'marca_tiempo': '00:14.000', 'accion': 'Lanzamiento de 9 m', 'equipo': 'local',
     'jugador': 'B', 'resultado': 'gol', 'zona': 'central', 'x': 11, 'y': -1,
     'id_posesion': 1, 'orden': 3},
    {'marca_tiempo': '00:30.000', 'accion': 'Pérdida de balón al ataque', 'equipo': 'visitante',
     'x': -8, 'y': -6, 'id_posesion': 2, 'orden': 1},
    {'marca_tiempo': '00:40.000', 'accion': 'Lanzamiento de 7 m', 'equipo': 'local',
     'x': 13, 'y': 0, 'id_posesion': 3, 'orden': 1},          # ignorado
    {'marca_tiempo': '00:50.000', 'accion': 'Pase', 'x': 35, 'y': 0,
     'id_posesion': 4, 'orden': 1},                            # fuera de la cancha
    {'marca_tiempo': '00:55.000', 'accion': 'Pase', 'id_posesion': 4, 'orden': 2},  # sin posición
]


class LoadEventsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def _write_json(self, name='partido1.json', rows=None, centered=True):
        path = self.dir / name
        meta = {'sistema_coordenadas': 'centro'} if centered else {}
        path.write_text(json.dumps({'metadatos': meta, 'ataque': ROWS if rows is None else rows,
                                    'defensa': [], 'porteros': []}), encoding='utf-8')
        return path

    def test_json_maps_actions_to_steps_and_reports_drops(self):
        steps, report = load_events([self._write_json()])
        self.assertEqual(list(steps['tipo']), ['pase', 'regate', 'lanzamiento', 'perdida'])
        self.assertEqual(steps.loc[2, 'resultado'], 'gol')
        self.assertEqual(steps['id_posesion'].iloc[0], 'partido1:1')
        self.assertEqual(list(steps['x'][:2]), [-12.0, 6.0])              # ya centradas: sin cambios
        self.assertEqual(report, {'kept': 4, 'ignored_action': 1, 'missing_position': 1,
                                  'out_of_court': 1, 'ended_without_shot': 0,
                                  'legacy_coordinate_files': 0})

    def test_attack_towards_left_goal_is_mirrored(self):
        rows = [
            {'accion': 'Pase', 'x': 12, 'y': 3, 'id_posesion': 1, 'orden': 1, 'direccion_ataque': 'izquierda'},
            {'accion': 'Lanzamiento de 9 m', 'resultado': 'gol', 'x': -11, 'y': -1,
             'id_posesion': 1, 'orden': 2, 'direccion_ataque': 'izquierda'},
            {'accion': 'Pase', 'x': -12, 'y': 3, 'id_posesion': 2, 'orden': 1, 'direccion_ataque': 'derecha'},
            {'accion': 'Pase', 'x': -12, 'y': 3, 'id_posesion': 3, 'orden': 1},  # sin dato: derecha
        ]
        steps, _ = load_events([self._write_json(rows=rows)])
        self.assertEqual(list(zip(steps['x'], steps['y'])),
                         [(-12.0, -3.0), (11.0, 1.0), (-12.0, 3.0), (-12.0, 3.0)])

    def test_legacy_corner_origin_is_converted(self):
        rows = [{'accion': 'Pase', 'x': 8, 'y': 10, 'id_posesion': 1, 'orden': 1},
                {'accion': 'Lanzamiento de 9 m', 'resultado': 'gol', 'x': 31, 'y': 9,
                 'id_posesion': 1, 'orden': 2},
                {'accion': 'Pase', 'x': -5, 'y': 3, 'id_posesion': 2, 'orden': 1}]  # imposible en el sistema antiguo
        steps, report = load_events([self._write_json(rows=rows, centered=False)])
        self.assertEqual(list(zip(steps['x'], steps['y'])), [(-12.0, 0.0), (11.0, -1.0)])
        self.assertEqual(report['legacy_coordinate_files'], 1)
        self.assertEqual(report['out_of_court'], 1)

    def test_lost_one_vs_one_becomes_loss(self):
        rows = [{'accion': 'Situación 1x1 (ataque)', 'resultado': 'pierde', 'x': 0, 'y': 0,
                 'id_posesion': 1, 'orden': 1}]
        steps = load_json(self._write_json(rows=rows))
        self.assertEqual(list(steps['tipo']), ['perdida'])

    def test_shot_outcomes_blocked_and_disallowed_goals(self):
        def shot(resultado, motivo=None, order=1, pid=1):
            row = {'accion': 'Lanzamiento de 9 m', 'resultado': resultado, 'x': 10, 'y': 0,
                   'id_posesion': pid, 'orden': order}
            if motivo:
                row['motivo_anulacion'] = motivo
            return row
        rows = [shot('gol', pid=1), shot('fallo', pid=2), shot('bloqueado', pid=3),
                shot('gol anulado', 'falta ofensiva', pid=4),
                shot('gol anulado', 'pisa el área (Kreis)', pid=5),
                shot('gol anulado', 'falta defensiva', pid=6),
                {'accion': 'Falta al reglamento (ataque)', 'x': 5, 'y': -5, 'id_posesion': 7, 'orden': 1}]
        steps, report = load_events([self._write_json(rows=rows)])
        self.assertEqual(list(steps['tipo']),
                         ['lanzamiento', 'lanzamiento', 'lanzamiento', 'perdida', 'perdida', 'perdida'])
        self.assertEqual(list(steps['resultado'][:3]), ['gol', 'fallo', 'bloqueado'])
        self.assertEqual(report['ended_without_shot'], 1)
        actions = build_actions(steps)
        self.assertEqual(list(actions['goal']), [1, 0, 0, 0, 0, 0])  # solo el primero cuenta como gol

    def test_csv_export_with_bom_and_other_event_types(self):
        header = 'tipo_evento,marca_tiempo,accion,equipo,jugador,resultado,x,y,id_posesion,orden,direccion_ataque'
        lines = [header,
                 'Ataque,00:10.000,Pase,local,A,,-12,0,1,1,derecha',
                 'Ataque,00:14.000,Lanzamiento de 6 m,local,A,fallo,-13,1,1,2,izquierda',
                 'Defensa,00:20.000,Blocaje,local,C,,,,,,']
        path = self.dir / 'p.csv'
        path.write_text('\ufeff' + '\r\n'.join(lines), encoding='utf-8')
        steps = load_csv(path)
        self.assertEqual(list(steps['tipo']), ['pase', 'lanzamiento'])
        self.assertEqual(steps['resultado'].iloc[1], 'fallo')
        self.assertEqual(list(zip(steps['x'], steps['y'])), [(-12.0, 0.0), (13.0, -1.0)])

    def test_csv_without_direction_column_is_legacy(self):
        header = 'tipo_evento,marca_tiempo,accion,equipo,jugador,resultado,x,y,id_posesion,orden'
        path = self.dir / 'old.csv'
        path.write_text('\r\n'.join([header, 'Ataque,00:10.000,Pase,local,A,,8,10,1,1']), encoding='utf-8')
        steps, report = load_events([path])
        self.assertEqual(list(zip(steps['x'], steps['y'])), [(-12.0, 0.0)])
        self.assertEqual(report['legacy_coordinate_files'], 1)

    def test_order_falls_back_to_video_time(self):
        rows = [{'marca_tiempo': '00:14.000', 'accion': 'Lanzamiento de 9 m', 'resultado': 'gol',
                 'x': 11, 'y': -1, 'id_posesion': 1},
                {'marca_tiempo': '00:10.000', 'accion': 'Pase', 'x': -12, 'y': 0, 'id_posesion': 1}]
        steps = load_json(self._write_json(rows=rows)).sort_values('orden')
        self.assertEqual(list(steps['tipo']), ['pase', 'lanzamiento'])

    def test_matches_get_distinct_possession_ids(self):
        a, b = self._write_json('a.json'), self._write_json('b.json')
        steps, _ = load_events([a, b])
        self.assertEqual(steps['id_posesion'].nunique(), 4)  # 2 posesiones válidas por partido


if __name__ == '__main__':
    unittest.main()
