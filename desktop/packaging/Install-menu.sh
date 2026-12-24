#!/bin/sh
# Install an application-menu entry for the current user; no root required.
set -eu
cd -- "$(dirname -- "$0")"
base="$(pwd -P)"
dir="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p -- "$dir"
quote() { printf '%s' "$1" | sed -e 's/\\/\\\\\\\\/g' -e 's/["`$]/\\\\&/g' -e 's/%/%%/g'; }
exe="$(quote "$base/RabochiyShtab")"
icon="$(printf '%s' "$base/assets/maneki-neko.png" | sed 's/\\/\\\\/g')"
cat > "$dir/org.rabochiyshtab.Desktop.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Рабочий штаб
Comment=Календарь, задачи и покупки
Exec="$exe"
Icon=$icon
Terminal=false
StartupWMClass=RabochiyShtabDesktop
Categories=Office;Calendar;
EOF
printf '%s\n' 'Готово: «Рабочий штаб» добавлен в меню приложений.'
