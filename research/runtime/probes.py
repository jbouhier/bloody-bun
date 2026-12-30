"""Reproduce the original 295 comparisons using the maintained CI probes."""
from pathlib import Path
import runpy

if __name__ == "__main__":
    runpy.run_path(str(Path(__file__).resolve().parents[2] / "tests/fuzz/modules.py"), run_name="__main__")
