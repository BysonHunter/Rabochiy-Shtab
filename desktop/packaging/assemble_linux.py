"""Portable x86-64 build from a relocatable CPython and the official Qt wheels."""
import shutil as sh, sys
from pathlib import Path
from zipfile import ZipFile
root=Path(sys.argv[1]); out=Path(sys.argv[2]); py=Path(sys.argv[3])
if out.exists(): raise SystemExit("use a new destination")
rt=out/"runtime"
(rt/"bin").mkdir(parents=True)
sh.copy2((py/"bin/python3.12").resolve(),rt/"bin/python3")
lib=rt/"lib"
sh.copytree(py/"lib/python3.12",lib/"python3.12",symlinks=True,ignore=sh.ignore_patterns("__pycache__","site-packages","tkinter","test","idlelib","_tkinter*","turtle*","ensurepip"))
sh.copy2((py/"lib/libpython3.12.so.1.0").resolve(),lib/"libpython3.12.so.1.0")
for name in ("share/licenses","LICENSE","LICENSE.txt"):
    p=py/name
    if p.is_dir(): sh.copytree(p,rt/name)
    elif p.exists(): sh.copy2(p,rt/name)
keep={"Core","Gui","Widgets","DBus","Network","OpenGL","Svg","WaylandClient","WaylandEglClientHwIntegration","WlShellIntegration","XcbQpa"}
for wheel in list((root/"deps").glob("PySide6_Essentials-*.whl"))+list((root/"deps").glob("shiboken6-*.whl")):
    with ZipFile(wheel) as z:
        for name in z.namelist():
            if name.endswith("/"): continue
            p=Path(name)
            ok=name.startswith("shiboken6/") or ".dist-info/" in name
            root_qt=name.startswith("PySide6/") and len(p.parts)==2
            qtlib=name.startswith("PySide6/Qt/lib/libQt6") and any(p.name.startswith("libQt6"+k+".so") for k in keep)
            pside=root_qt and (p.suffix==".py" or p.name.startswith(("libpyside6","QtCore.","QtGui.","QtWidgets.")))
            plugins=name.startswith(("PySide6/Qt/plugins/platforms/libqxcb.","PySide6/Qt/plugins/platforms/libqoffscreen.","PySide6/Qt/plugins/platforms/libqminimal.","PySide6/Qt/plugins/platforms/libqwayland","PySide6/Qt/plugins/imageformats/libqwebp.","PySide6/Qt/plugins/wayland","PySide6/Qt/translations/qtbase_ru.qm"))
            if ok or pside or qtlib or plugins or name.startswith("PySide6/Qt/lib/libicu"):
                target=Path(z.extract(name,lib/"python3.12/site-packages"))
                mode=z.getinfo(name).external_attr>>16
                if mode: target.chmod(mode & 0o777)
for path in ("main.py","model.py","client.py","visuals.py","credential_vault.py"): sh.copy2(root/"desktop"/path,out/path)
sh.copytree(root/"desktop/assets",out/"assets")
runner=out/"RabochiyShtab"
runner.write_text('#!/bin/sh\nset -eu\ncd -- "$(dirname -- "$0")"\nHERE="$(pwd -P)"\nexec "$HERE/runtime/bin/python3" -E -s -B "$HERE/main.py" "$@"\n',encoding="utf-8")
runner.chmod(0o755)

sh.copy2(root/"desktop/packaging/Install-menu.sh",out/"Install-menu.sh")
