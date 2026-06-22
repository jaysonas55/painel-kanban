from django.urls import re_path

from . import consumers

# A lista tem uma sala (ws/boards/) e cada quadro tem a sua (ws/boards/<id>/).
websocket_urlpatterns = [
    re_path(r"^ws/boards/$", consumers.LobbyConsumer.as_asgi()),
    re_path(r"^ws/boards/(?P<board_id>\d+)/$", consumers.BoardConsumer.as_asgi()),
]
