# Reproducible packaging inputs

Run from the root of the source archive, with Python 3.12+, pip and zip/tar. Put a copy of the source directory in `desktop/` relative to the build directory (or use a symlink); run these commands from that build directory.

    python -m pip download --only-binary=:all: -d deps PySide6-Essentials==6.8.3
    python -m pip download --only-binary=:all: --platform win_amd64 --python-version 3.12 -d win-deps PySide6-Essentials==6.8.3

Download the official [Windows x64 embeddable Python 3.12.10](https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip) as `win-python.zip`. For Linux use the python-build-standalone 3.12.16 Linux x86-64 GNU distribution, installable via `uv python install 3.12.16`.

    python desktop/packaging/assemble_windows.py . out/Windows
    python desktop/packaging/icon_resource.py desktop/assets/maneki-neko.ico application.res
    zig cc -target x86_64-windows-gnu -O2 -municode -Wl,--subsystem,windows desktop/packaging/launcher.c application.res -o out/Windows/RabochiyShtab.exe
    python desktop/packaging/assemble_linux.py . out/Linux /path/to/standalone-python

Installers aren’t needed. Run from the build outputs, or archive each whole output directory with its README and licenses.
