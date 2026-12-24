"""Small HTTPS client for the existing Рабочий штаб service."""
import json
from urllib.request import build_opener, HTTPCookieProcessor, HTTPRedirectHandler, Request
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from http.cookiejar import CookieJar

ORIGIN = "https://rabochiy-shtab-private.pages.dev"

class Error(Exception):
    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

class Client:
    def __init__(self, origin=ORIGIN):
        self.origin = origin
        self.jar = CookieJar()
        self.http = build_opener(NoRedirect(), HTTPCookieProcessor(self.jar))

    def request(self, route, method="GET", body=None, form=False, special=False):
        assert route.startswith("/") and not route.startswith("//")
        headers = {"Accept":"application/json", "User-Agent":"RabochiyShtabDesktop/0.1",
                   "Cache-Control":"no-store"}
        if method != "GET": headers["Origin"] = self.origin
        payload = None
        if body is not None:
            headers["Content-Type"] = "application/x-www-form-urlencoded" if form else "application/json"
            payload = (urlencode(body) if form else json.dumps(body, ensure_ascii=False)).encode("utf-8")
        try:
            res = self.http.open(Request(self.origin+route, data=payload, headers=headers, method=method), timeout=12)
        except HTTPError as exc:
            res = exc
        except (URLError, TimeoutError, OSError):
            raise Error("Не удалось связаться со Штабом. Проверь интернет и повтори.") from None
        with res:
            status = res.code
            if special and status in (302, 303):
                return res.headers.get("Location")
            try:
                raw = res.read(4_000_001)
                data = json.loads(raw) if len(raw) <= 4_000_000 else None
            except (ValueError, OSError):
                data = None
            if status < 200 or status >= 300 or not isinstance(data, dict):
                default = {401:"Сеанс закончился. Войди снова." if not form else "Проверь логин и пароль.",
                           403:"Сервер не разрешил это действие.",
                           429:"Слишком много попыток. Попробуй позже.",
                           409:"Запись уже изменилась на другом устройстве. Обнови список."}
                message = data.get("error") if isinstance(data, dict) else None
                raise Error(message or default.get(status, f"Не удалось получить ответ от Штаба ({status})."),status)
            return data

    def sign_in(self, login, password):
        self.jar.clear()
        if self.request("/login","POST",{"login":login,"password":password},True,True) != "/":
            self.jar.clear()
            raise Error("Сервер не подтвердил вход.")
        if not any(c.name=="__Host-shtab" and c.secure and c.path=="/" for c in self.jar):
            self.jar.clear()
            raise Error("Сервер не выдал защищённый сеанс.")

    def sign_out(self):
        try: self.request("/logout","POST",special=True)
        finally: self.jar.clear()

    def snapshot(self):
        result = {k:self.request("/api/"+k) for k in ("calendar","tasks","incoming","reminders","transfers","notes","contacts","notices")}
        if result["calendar"].get("data",{}).get("taskReset","") != result["tasks"].get("reset",""):
            raise Error("Список обновился на другом устройстве. Повтори синхронизацию.")
        return result

    def write(self, route, method, body, snapshot):
        if route == "tasks":
            body = {**body,"key":snapshot["tasks"]["key"],"reset":snapshot["tasks"]["reset"]}
        if route == "reminders": body = {**body,"key":snapshot["reminders"]["key"]}
        if route == "contacts": body={**body,"account":snapshot["contacts"]["account"]}
        return self.request("/api/"+route,method,body)
