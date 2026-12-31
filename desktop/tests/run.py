"""Autonomous regression entry point. Requires Python 3.12+, Node 24, OpenSSL and Qt."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE=Path(__file__).resolve().parent

def main():
    suites=[
        ("test_model_parity.py",{},[]),
        ("test_desktop.py",{},[]),
        ("test_visual.py",{},[]),
        ("test_completion_and_login.py",{},[]),
        ("test_agenda_ui.py",{},[]),
        *[("test_dpi.py",{"QT_SCALE_FACTOR":scale},["--large-text"]) for scale in ("1","1.25","1.5","2")],
        ("test_day_grid.py",{"QT_SCALE_FACTOR":"1.5"},[]),
    ]
    failed=[]
    # Fresh QSettings directory for each subprocess; no user's settings or keys.
    for index,(script,overrides,args) in enumerate(suites,1):
        print(f"\n[{index}/{len(suites)}] {script} {overrides}",flush=True)
        with tempfile.TemporaryDirectory(prefix="shtab-qt-") as home:
            env={**os.environ,"QT_QPA_PLATFORM":"offscreen","XDG_CONFIG_HOME":home,
                 "XDG_DATA_HOME":home,"QT_SCALE_FACTOR":"1","PYTHONDONTWRITEBYTECODE":"1",**overrides}
            try:
                result=subprocess.run([sys.executable,str(HERE/script),*args],cwd=home,env=env,timeout=60)
                if result.returncode: failed.append((script,overrides,result.returncode))
            except subprocess.TimeoutExpired:
                failed.append((script,overrides,"timeout"))
    print(f"\n{len(suites)-len(failed)}/{len(suites)} executions passed.")
    for failure in failed: print("FAIL:",failure)
    return bool(failed)

if __name__=="__main__":
    sys.exit(main())
