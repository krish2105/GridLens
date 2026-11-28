import re
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_api_image_copies_every_package_the_project_builds():
    packages = tomllib.loads((ROOT / "pyproject.toml").read_text())["tool"]["hatch"]["build"]["targets"]["wheel"][
        "packages"]
    copied = set(re.findall(r"^COPY (\S+) \1$", (ROOT / "Dockerfile.api").read_text(), re.M))
    missing = {p.split("/")[0] for p in packages} - copied
    assert not missing, f"Dockerfile.api does not copy {sorted(missing)}"


def test_folders_the_image_copies_exist_in_a_clean_checkout():
    for folder in re.findall(r"^COPY (\S+) \1$", (ROOT / "Dockerfile.api").read_text(), re.M):
        tracked = [p for p in (ROOT / folder).rglob("*") if p.is_file() and "__pycache__" not in p.parts]
        assert tracked, f"{folder}/ has no files; COPY fails in a fresh clone"
