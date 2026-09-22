import unittest

import numpy as np
import pandas as pd

from xt.synthetic import default_true_model, simulate, true_xt
from xt.xt_model import (GridSpec, action_values, bootstrap_maps, build_actions, fit_xt,
                         player_ranking)

# Rejilla mínima: celda 0 = mitad propia (x < 0), celda 1 = mitad de ataque (x > 0).
TWO_CELLS = GridSpec(nx=2, ny=1)
EXACT = dict(prior_strength=0.0, goal_prior_strength=0.0, t_smoothing=0.0)


def _chain(pid, *steps):
    """steps: (tipo, x, y, resultado)."""
    return [dict(id_posesion=pid, orden=i, tipo=t, x=x, y=y, resultado=r)
            for i, (t, x, y, r) in enumerate(steps)]


def _toy_steps(n_loss_chains=0):
    rows = []
    for i in range(5):  # propia -> ataque, lanzamiento con gol
        rows += _chain(f'g{i}', ('pase', -15, 0, ''), ('lanzamiento', 10, 0, 'gol'))
    for i in range(5):  # propia -> ataque, lanzamiento fallado
        rows += _chain(f'f{i}', ('pase', -15, 0, ''), ('lanzamiento', 10, 0, 'fallo'))
    for i in range(n_loss_chains):
        rows += _chain(f'l{i}', ('perdida', -15, 0, ''))
    return pd.DataFrame(rows)


class ToyModelTest(unittest.TestCase):
    def test_two_cell_analytic_solution(self):
        actions = build_actions(_toy_steps(), TWO_CELLS)
        model = fit_xt(actions, TWO_CELLS, **EXACT)
        # Celda 1: solo lanzamientos, 5/10 goles. Celda 0: siempre pasa a la celda 1.
        np.testing.assert_allclose(model.xt, [0.5, 0.5])
        np.testing.assert_allclose(model.s, [0.0, 1.0])
        np.testing.assert_allclose(model.g[1], 0.5)

    def test_first_iteration_is_shooting_only(self):
        actions = build_actions(_toy_steps(), TWO_CELLS)
        model = fit_xt(actions, TWO_CELLS, **EXACT)
        np.testing.assert_allclose(model.history[0], 0.0)
        np.testing.assert_allclose(model.history[1], model.s * model.g)
        np.testing.assert_allclose(model.history[1], [0.0, 0.5])
        np.testing.assert_allclose(model.history[2], [0.5, 0.5])  # mover y lanzar

    def test_losses_absorbing_zero(self):
        # 5 pérdidas + 10 pases desde la celda 0 -> m0 = 10/15, xT0 = 10/15 * 0.5
        actions = build_actions(_toy_steps(n_loss_chains=5), TWO_CELLS)
        with_loss = fit_xt(actions, TWO_CELLS, **EXACT)
        np.testing.assert_allclose(with_loss.xt[0], 10 / 15 * 0.5)
        # Modo artículo: las pérdidas no cuentan
        paper = fit_xt(actions, TWO_CELLS, include_losses=False, **EXACT)
        np.testing.assert_allclose(paper.xt[0], 0.5)

    def test_losses_opponent_value(self):
        actions = build_actions(_toy_steps(n_loss_chains=10), TWO_CELLS)
        model = fit_xt(actions, TWO_CELLS, loss_value='opponent', **EXACT)
        # m0 = l0 = 0.5, xT1 = 0.5, espejo(0) = 1 -> xT0 = 0.5*0.5 - 0.5*0.5 = 0
        # (celda 1 sin pérdidas)
        m0 = 10 / 20
        expected0 = m0 * model.xt[1] - m0 * model.xt[1]
        np.testing.assert_allclose(model.xt[0], expected0, atol=1e-9)
        self.assertTrue(model.converged)

    def test_probabilities_are_consistent(self):
        actions = build_actions(simulate(default_true_model(), 2000, seed=1))
        model = fit_xt(actions)
        visited = model.n_actions > 0
        np.testing.assert_allclose((model.s + model.m + model.l)[visited], 1.0)
        np.testing.assert_allclose(model.T.sum(axis=1)[visited], 1.0)
        self.assertFalse(np.isnan(model.xt).any())
        self.assertTrue(((model.g >= 0) & (model.g <= 1)).all())

    def test_iterations_monotonic_without_loss_term(self):
        actions = build_actions(simulate(default_true_model(), 3000, seed=2))
        model = fit_xt(actions)
        for prev, nxt in zip(model.history, model.history[1:]):
            self.assertTrue((nxt >= prev - 1e-12).all())
        self.assertTrue(model.converged)

    def test_empty_actions_raise(self):
        actions = build_actions(_toy_steps()).iloc[0:0]
        with self.assertRaises(ValueError):
            fit_xt(actions, TWO_CELLS)


class BuildActionsTest(unittest.TestCase):
    def test_move_end_is_next_step_and_unfinished_pass_dropped(self):
        steps = pd.DataFrame(_chain('a', ('pase', -15, 0, ''), ('pase', 5, 0, ''),
                                    ('lanzamiento', 15, 0, 'gol'))
                             + _chain('b', ('pase', -15, 0, '')))  # sin paso siguiente
        actions = build_actions(steps, TWO_CELLS)
        self.assertEqual(list(actions['kind']), ['move', 'move', 'shot'])
        self.assertEqual(list(actions['start']), [0, 1, 1])
        self.assertEqual(list(actions['end'][:2]), [1, 1])
        self.assertEqual(int(actions['goal'].sum()), 1)

    def test_positions_outside_are_clipped_to_edge_cells(self):
        grid = GridSpec(nx=4, ny=2)
        self.assertEqual(int(grid.cell_index(20.0, 10.0)), 3 * 2 + 1)    # esquina superior derecha
        self.assertEqual(int(grid.cell_index(-20.0, -10.0)), 0)          # esquina inferior izquierda
        self.assertEqual(int(grid.cell_index(30.0, 15.0)), 3 * 2 + 1)    # fuera: se recorta al borde

    def test_origin_is_court_center(self):
        grid = GridSpec(nx=4, ny=2)
        self.assertEqual(int(grid.cell_index(0.1, 0.1)), 2 * 2 + 1)      # justo tras el centro
        self.assertEqual(int(grid.cell_index(-0.1, -0.1)), 1 * 2 + 0)    # justo antes del centro
        cx, cy = GridSpec().cell_centers()
        self.assertAlmostEqual(cx.mean(), 0.0)
        self.assertAlmostEqual(cy.mean(), 0.0)
        self.assertEqual((cx.min(), cx.max()), (-18.0, 18.0))            # 10 celdas de 4 m
        x0, x1, y0, y1 = GridSpec().cell_bounds(0)
        self.assertEqual((x0, x1, y0, y1), (-20.0, -16.0, -10.0, -6.0))

    def test_mirror_cell_is_point_reflection(self):
        grid = GridSpec()
        cx, cy = grid.cell_centers()
        mirror = grid.mirror_index()
        np.testing.assert_allclose(cx[mirror], -cx)
        np.testing.assert_allclose(cy[mirror], -cy)


class ValuesTest(unittest.TestCase):
    def test_chain_values_telescope_to_outcome(self):
        actions = build_actions(_toy_steps(), TWO_CELLS)
        model = fit_xt(actions, TWO_CELLS, **EXACT)
        valued = action_values(actions, model)
        chain = valued[valued['id_posesion'] == 'g0']
        # gol (1) - xT de la primera celda (0.5)
        self.assertAlmostEqual(chain['value'].sum(), 1 - model.xt[0])

    def test_player_ranking_sums_by_player(self):
        steps = _toy_steps()
        steps['jugador'] = ['A', 'B'] * (len(steps) // 2)
        actions = build_actions(steps, TWO_CELLS)
        model = fit_xt(actions, TWO_CELLS, **EXACT)
        ranking = player_ranking(action_values(actions, model))
        self.assertEqual(set(ranking['jugador']), {'A', 'B'})


class RecoveryTest(unittest.TestCase):
    """Con muchas posesiones simuladas, xT ajustado ~ xT exacto del modelo verdadero."""

    def test_fitted_xt_close_to_true_xt(self):
        truth = default_true_model()
        actions = build_actions(simulate(truth, 30000, seed=7))
        model = fit_xt(actions, prior_strength=0.5, goal_prior_strength=2.0, t_smoothing=0.2)
        well_observed = model.n_actions >= 150
        self.assertGreater(well_observed.sum(), 15)
        error = np.abs(model.xt - true_xt(truth))[well_observed]
        self.assertLess(error.mean(), 0.02)
        self.assertLess(error.max(), 0.06)

    def test_xt_is_higher_near_the_goal(self):
        truth = default_true_model()
        actions = build_actions(simulate(truth, 10000, seed=3))
        model = fit_xt(actions)
        cx, cy = model.grid.cell_centers()
        near = model.xt[(cx > 8) & (np.abs(cy) < 6) & (model.n_actions > 30)]
        far = model.xt[(cx < -8) & (model.n_actions > 30)]
        self.assertGreater(near.mean(), far.mean() * 1.5)


class BootstrapTest(unittest.TestCase):
    def test_bootstrap_shape_and_spread(self):
        actions = build_actions(simulate(default_true_model(), 2200, seed=5))
        maps = bootstrap_maps(actions, n_boot=20, seed=1)
        self.assertEqual(maps.shape, (20, GridSpec().n_cells))
        self.assertGreater(maps.std(axis=0).max(), 0)


if __name__ == '__main__':
    unittest.main()
