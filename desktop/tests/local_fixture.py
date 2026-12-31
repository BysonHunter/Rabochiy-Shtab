"""Visual tests never use the live client or platform credential vault."""

class OfflineClient:
    def snapshot(self):
        raise AssertionError("Unexpected client request in offline Qt test")

def isolated_app(app_cls,data):
    app=app_cls(client=OfflineClient(),source=data)
    app.sync.stop()
    return app
