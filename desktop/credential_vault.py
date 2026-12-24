"""One optional, per-OS-user credential for the fixed production HQ server."""
import ctypes as c
import json
import shutil
import subprocess
import sys
from ctypes import wintypes as w

TARGET = "RabochiyShtabDesktop:rabochiy-shtab-private.pages.dev:v1"
ATTRS = ("service", TARGET)
GENERIC = 1
LOCAL_MACHINE = 2
NOT_FOUND = 1168

class VaultError(Exception):
    pass

class Credential(c.Structure):
    _fields_ = [
        ("Flags", w.DWORD), ("Type", w.DWORD), ("TargetName", w.LPWSTR),
        ("Comment", w.LPWSTR), ("LastWritten", w.FILETIME),
        ("CredentialBlobSize", w.DWORD), ("CredentialBlob", c.POINTER(c.c_ubyte)),
        ("Persist", w.DWORD), ("AttributeCount", w.DWORD), ("Attributes", c.c_void_p),
        ("TargetAlias", w.LPWSTR), ("UserName", w.LPWSTR),
    ]

class WindowsVault:
    def __init__(self):
        try:
            api = c.WinDLL("Advapi32.dll", use_last_error=True)
        except OSError:
            raise VaultError() from None
        self.api = api
        specs = (
            ("CredReadW", (w.LPCWSTR, w.DWORD, w.DWORD, c.POINTER(c.POINTER(Credential))), w.BOOL),
            ("CredWriteW", (c.POINTER(Credential), w.DWORD), w.BOOL),
            ("CredDeleteW", (w.LPCWSTR, w.DWORD, w.DWORD), w.BOOL),
            ("CredFree", (c.c_void_p,), None),
        )
        for name, args, rest in specs:
            f = getattr(api, name)
            f.argtypes, f.restype = args, rest

    def read(self):
        ptr = c.POINTER(Credential)()
        if not self.api.CredReadW(TARGET, GENERIC, 0, c.byref(ptr)):
            if c.get_last_error() == NOT_FOUND:
                return None
            raise VaultError()
        try:
            item = ptr.contents
            if not (item.CredentialBlob and 0 < item.CredentialBlobSize <= 2560):
                raise VaultError()
            return c.string_at(item.CredentialBlob, item.CredentialBlobSize)
        finally:
            self.api.CredFree(ptr)

    def write(self, payload):
        if not 0 < len(payload) <= 2560:
            raise VaultError()
        buf = (c.c_ubyte * len(payload)).from_buffer_copy(payload)
        item = Credential(Type=GENERIC, TargetName=TARGET, CredentialBlobSize=len(buf),
                          CredentialBlob=buf, Persist=LOCAL_MACHINE)
        try:
            if not self.api.CredWriteW(c.byref(item), 0):
                raise VaultError()
        finally:
            c.memset(buf, 0, len(buf))

    def clear(self):
        if not self.api.CredDeleteW(TARGET, GENERIC, 0) and c.get_last_error() != NOT_FOUND:
            raise VaultError()

class LinuxVault:
    def __init__(self, tool):
        self.tool = tool

    def _invoke(self, op, *options, payload=b""):
        try:
            r = subprocess.run([self.tool, op, *options, *ATTRS], input=payload,
                               capture_output=True, timeout=12, check=False)
        except (OSError, subprocess.SubprocessError):
            raise VaultError() from None
        if r.returncode == 0:
            return r.stdout
        if op in ("lookup", "clear") and r.returncode == 1 and not r.stderr and not r.stdout:
            return None
        raise VaultError()

    def read(self):
        return self._invoke("lookup")

    def write(self, payload):
        self._invoke("store", "--label=Рабочий штаб (настольная версия)", payload=payload)

    def clear(self):
        self._invoke("clear")
        # A locked collection may have been skipped by clear.
        if self.read() is not None:
            self._invoke("clear")
            if self.read() is not None:
                raise VaultError()

class Vault:
    def __init__(self, backend):
        self.backend = backend

    def load(self):
        payload = self.backend.read()
        if payload is None:
            return None
        try:
            data = json.loads(payload)
            user, password = data["user"], data["password"]
            if not (isinstance(user, str) and 0 < len(user) <= 64
                    and isinstance(password, str) and 0 < len(password) <= 128):
                raise ValueError()
        except (TypeError, ValueError, KeyError):
            raise VaultError() from None
        return user, password

    def save(self, user, password):
        self.backend.write(json.dumps({"user": user, "password": password}, ensure_ascii=False).encode("utf-8"))

    def forget(self):
        self.backend.clear()

def platform_vault():
    if sys.platform == "win32":
        try:
            return Vault(WindowsVault())
        except VaultError:
            return None
    if sys.platform.startswith("linux") and (tool := shutil.which("secret-tool")):
        return Vault(LinuxVault(tool))
    return None
