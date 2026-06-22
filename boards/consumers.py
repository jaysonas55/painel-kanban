from asgiref.sync import async_to_sync
from channels.generic.websocket import JsonWebsocketConsumer


class BoardConsumer(JsonWebsocketConsumer):
    """
    WebSocket de um quadro. Ao conectar, entra no grupo "board_<id>"; as
    mutações na API emitem eventos para esse grupo (ver realtime.py) e o
    consumer apenas repassa cada evento aos clientes conectados.
    """

    def connect(self):
        self.board_id = self.scope["url_route"]["kwargs"]["board_id"]
        self.grupo = f"board_{self.board_id}"
        async_to_sync(self.channel_layer.group_add)(self.grupo, self.channel_name)
        self.accept()

    def disconnect(self, code):
        async_to_sync(self.channel_layer.group_discard)(self.grupo, self.channel_name)

    # Chamado pelo channel layer (type "board.event" -> board_event).
    def board_event(self, message):
        self.send_json({
            "event": message["event"],
            "sender": message.get("sender", ""),
        })


class LobbyConsumer(JsonWebsocketConsumer):
    """
    WebSocket da tela de lista. Recebe avisos quando quadros são criados,
    renomeados, movidos ou excluídos, para a lista atualizar em tempo real.
    """

    grupo = "boards_lista"

    def connect(self):
        async_to_sync(self.channel_layer.group_add)(self.grupo, self.channel_name)
        self.accept()

    def disconnect(self, code):
        async_to_sync(self.channel_layer.group_discard)(self.grupo, self.channel_name)

    def board_event(self, message):
        self.send_json({
            "event": message["event"],
            "sender": message.get("sender", ""),
        })
