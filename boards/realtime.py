from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer


def notificar_quadro(board_id, evento, sender=""):
    """
    Avisa todos os clientes conectados ao quadro que algo mudou.

    Enviamos só o nome do evento e quem originou (sender); o cliente recarrega
    o quadro ao receber, e ignora o eco das próprias ações comparando o sender.
    """
    layer = get_channel_layer()
    if layer is None:
        return
    async_to_sync(layer.group_send)(
        f"board_{board_id}",
        {"type": "board.event", "event": evento, "sender": sender or ""},
    )


def notificar_lista(evento, sender=""):
    """Avisa quem está na tela de lista que os quadros mudaram."""
    layer = get_channel_layer()
    if layer is None:
        return
    async_to_sync(layer.group_send)(
        "boards_lista",
        {"type": "board.event", "event": evento, "sender": sender or ""},
    )
