"""Build the portable Windows tree from official Python/Qt wheels."""
from pathlib import Path
from zipfile import ZipFile
from shutil import copy2,copytree
import sys
root=Path(sys.argv[1])
out=Path(sys.argv[2])
rt=out/"runtime"
rt.mkdir(parents=True,exist_ok=True)
with ZipFile(root/"win-python.zip") as z:
    z.extractall(rt)
(rt/"python312._pth").write_text("python312.zip\n.\n..\n",encoding="ascii")
for w in (root/"win-deps").glob("*.whl"):
    with ZipFile(w) as z:
        for name in z.namelist():
            if name.endswith("/"): continue
            if name.startswith("shiboken6/") or ".dist-info/" in name:
                z.extract(name,rt)
            elif name.startswith("PySide6/"):
                path=Path(name)
                roots={"QtCore.pyd","QtGui.pyd","QtWidgets.pyd","__init__.py","_config.py","_git_pyside_version.py","_setup.py","_version.py","pyside6.abi3.dll","pyside6.dll","Qt6Core.dll","Qt6Gui.dll","Qt6Widgets.dll","opengl32sw.dll","d3dcompiler_47.dll","MSVCP140.dll","MSVCP140_1.dll","MSVCP140_2.dll"}
                if path.name in roots or path.name.lower() in {"msvcp140.dll","msvcp140_1.dll","msvcp140_2.dll","msvcp140_codecvt_ids.dll","vcruntime140.dll","vcruntime140_1.dll"} or name.startswith(("PySide6/plugins/platforms/qwindows.dll","PySide6/plugins/imageformats/qwebp.dll","PySide6/translations/qtbase_ru.qm")):
                    z.extract(name,rt)
for path in ("main.py","model.py","client.py","visuals.py","credential_vault.py"): copy2(root/"desktop"/path,out/path)
copytree(root/"desktop/assets",out/"assets",dirs_exist_ok=True)
