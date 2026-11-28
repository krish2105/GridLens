import numpy as np
import pytest

from gridlens_ml.metrics import coverage, mae, pinball, wape


def test_basic_metrics():
    y = np.array([1.0, 2.0, 3.0, 4.0])
    yhat = np.array([1.0, 2.0, 2.0, 6.0])
    assert mae(y, yhat) == pytest.approx(0.75)
    assert wape(y, yhat) == pytest.approx(3.0 / 10.0)
    assert coverage(y, y - 1, y + 1) == pytest.approx(1.0)


def test_pinball_penalises_under_forecast_more_at_high_quantile():
    y = np.array([10.0])
    assert pinball(y, np.array([8.0]), 0.9) > pinball(y, np.array([12.0]), 0.9)
