import importlib

import pytest


@pytest.mark.parametrize("name", ["gridlens_ml", "gridlens_sim", "gridlens_opt", "gridlens_control", "gridlens_api",
                                  "gridlens_copilot"])
def test_package_imports(name):
    assert importlib.import_module(name) is not None
