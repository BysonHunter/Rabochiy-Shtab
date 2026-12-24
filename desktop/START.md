Инструкции по запуску: desktop/README.md
Сборка: desktop/packaging/BUILD.md

Интеграционный тест, если имеется копия сервера:
mkdir -p exact
# Положить локальную копию Cloudflare Worker: exact/candidate.mjs
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=127.0.0.1' -addext 'subjectAltName=IP:127.0.0.1' -keyout tests/key.pem -out tests/cert.pem
python tests/test_desktop.py
python tests/test_visual.py

Проверка длинных строк и плотного расписания:
QT_SCALE_FACTOR=1.5 python tests/test_dpi.py --large-text

Проверка календарной сетки и колонки времени:
QT_SCALE_FACTOR=1.5 python tests/test_day_grid.py
