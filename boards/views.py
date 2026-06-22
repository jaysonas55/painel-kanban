from django.db import transaction
from django.db.models import F
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.generic import TemplateView

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Board, Column, Card, Subtask
from .realtime import notificar_lista, notificar_quadro
from .serializers import (
    BoardDetailSerializer,
    BoardSerializer,
    CardSerializer,
    ColumnSerializer,
    SubtaskSerializer,
)


def _sender(request):
    """Identificador do cliente que originou a ação (para ignorar o eco)."""
    return request.headers.get("X-Client-Id", "")


# ensure_csrf_cookie garante que o cookie csrftoken chegue ao navegador,
# para o JavaScript poder enviá-lo nas requisições que alteram dados.
@method_decorator(ensure_csrf_cookie, name="dispatch")
class IndexView(TemplateView):
    """Página única que carrega o app JavaScript."""

    template_name = "index.html"

    def get_context_data(self, **kwargs):
        contexto = super().get_context_data(**kwargs)
        contexto["asset_version"] = self._asset_version()
        return contexto

    @staticmethod
    def _asset_version():
        # Maior data de modificação entre os JS/CSS. Vira o "?v=" das URLs:
        # ao mudar um arquivo, a URL muda e o navegador baixa a versão nova.
        from pathlib import Path

        from django.conf import settings

        base = Path(settings.BASE_DIR) / "static"
        arquivos = list(base.glob("js/*.js")) + list(base.glob("css/*.css"))
        return int(max((f.stat().st_mtime for f in arquivos), default=0))


def _ler_posicao(request):
    """Lê e valida o to_position do corpo. Devolve (posicao, erro_response)."""
    bruto = request.data.get("to_position")
    if bruto is None:
        return None, Response(
            {"detail": "to_position é obrigatório."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        return int(bruto), None
    except (TypeError, ValueError):
        return None, Response(
            {"detail": "to_position inválido."},
            status=status.HTTP_400_BAD_REQUEST,
        )


class BoardViewSet(viewsets.ModelViewSet):
    queryset = Board.objects.all()

    def get_serializer_class(self):
        # No detalhe do quadro devolvemos colunas e cartões aninhados.
        if self.action == "retrieve":
            return BoardDetailSerializer
        return BoardSerializer

    def perform_create(self, serializer):
        # Quadro novo entra no fim da lista.
        if "position" not in serializer.validated_data:
            serializer.save(position=Board.objects.count())
        else:
            serializer.save()
        notificar_lista("board.created", _sender(self.request))

    def perform_update(self, serializer):
        # Renomear/mudar cor avisa quem está com o quadro aberto e a lista.
        board = serializer.save()
        notificar_quadro(board.id, "board.updated", _sender(self.request))
        notificar_lista("board.updated", _sender(self.request))

    def perform_destroy(self, instance):
        instance.delete()
        notificar_lista("board.deleted", _sender(self.request))

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        board = self.get_object()
        to_position, erro = _ler_posicao(request)
        if erro:
            return erro

        with transaction.atomic():
            # Fecha o buraco na posição antiga.
            Board.objects.filter(position__gt=board.position).update(
                position=F("position") - 1
            )
            total = Board.objects.exclude(pk=board.pk).count()
            to_position = max(0, min(to_position, total))
            # Abre espaço na nova posição.
            Board.objects.filter(position__gte=to_position).exclude(
                pk=board.pk
            ).update(position=F("position") + 1)
            board.position = to_position
            board.save()

        notificar_lista("board.moved", _sender(request))
        return Response(BoardSerializer(board).data)


class ColumnViewSet(viewsets.ModelViewSet):
    queryset = Column.objects.all()
    serializer_class = ColumnSerializer

    def perform_create(self, serializer):
        # Sem position no corpo, a coluna entra no fim do quadro.
        board = serializer.validated_data["board"]
        if "position" not in serializer.validated_data:
            coluna = serializer.save(position=Column.objects.filter(board=board).count())
        else:
            coluna = serializer.save()
        notificar_quadro(coluna.board_id, "column.created", _sender(self.request))

    def perform_update(self, serializer):
        coluna = serializer.save()
        notificar_quadro(coluna.board_id, "column.updated", _sender(self.request))

    def perform_destroy(self, instance):
        board_id = instance.board_id
        instance.delete()
        notificar_quadro(board_id, "column.deleted", _sender(self.request))

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        column = self.get_object()
        to_position, erro = _ler_posicao(request)
        if erro:
            return erro

        with transaction.atomic():
            board = column.board
            # Fecha o buraco na posição antiga (dentro do mesmo quadro).
            Column.objects.filter(
                board=board, position__gt=column.position
            ).update(position=F("position") - 1)
            total = Column.objects.filter(board=board).exclude(pk=column.pk).count()
            to_position = max(0, min(to_position, total))
            # Abre espaço na nova posição.
            Column.objects.filter(
                board=board, position__gte=to_position
            ).exclude(pk=column.pk).update(position=F("position") + 1)
            column.position = to_position
            column.save()

        notificar_quadro(column.board_id, "column.moved", _sender(request))
        return Response(ColumnSerializer(column).data)

    @action(detail=True, methods=["post"])
    def concluir(self, request, pk=None):
        # Marca todos os cartões da coluna como concluídos.
        column = self.get_object()
        column.cards.update(done=True)
        notificar_quadro(column.board_id, "column.updated", _sender(request))
        return Response(ColumnSerializer(column).data)


class CardViewSet(viewsets.ModelViewSet):
    queryset = Card.objects.all()
    serializer_class = CardSerializer

    def perform_create(self, serializer):
        # Sem position no corpo, o cartão entra no fim da coluna.
        column = serializer.validated_data["column"]
        if "position" not in serializer.validated_data:
            card = serializer.save(position=Card.objects.filter(column=column).count())
        else:
            card = serializer.save()
        notificar_quadro(card.column.board_id, "card.created", _sender(self.request))

    def perform_update(self, serializer):
        card = serializer.save()
        notificar_quadro(card.column.board_id, "card.updated", _sender(self.request))

    def perform_destroy(self, instance):
        board_id = instance.column.board_id
        instance.delete()
        notificar_quadro(board_id, "card.deleted", _sender(self.request))

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        card = self.get_object()
        to_column_id = request.data.get("to_column")
        to_position = request.data.get("to_position")

        if to_column_id is None or to_position is None:
            return Response(
                {"detail": "to_column e to_position são obrigatórios."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            destino = Column.objects.get(pk=to_column_id)
            to_position = int(to_position)
        except (Column.DoesNotExist, ValueError):
            return Response(
                {"detail": "to_column ou to_position inválidos."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            origem = card.column

            # Fecha o buraco deixado na coluna de origem.
            Card.objects.filter(
                column=origem, position__gt=card.position
            ).update(position=F("position") - 1)

            # Limita a posição ao tamanho atual da coluna de destino.
            total_destino = (
                Card.objects.filter(column=destino).exclude(pk=card.pk).count()
            )
            to_position = max(0, min(to_position, total_destino))

            # Abre espaço no destino e grava o cartão na nova posição.
            Card.objects.filter(
                column=destino, position__gte=to_position
            ).exclude(pk=card.pk).update(position=F("position") + 1)

            card.column = destino
            card.position = to_position
            card.save()

        notificar_quadro(destino.board_id, "card.moved", _sender(request))
        return Response(CardSerializer(card).data)


class SubtaskViewSet(viewsets.ModelViewSet):
    queryset = Subtask.objects.all()
    serializer_class = SubtaskSerializer

    def perform_create(self, serializer):
        # Sem position no corpo, a subtarefa entra no fim da lista do cartão.
        card = serializer.validated_data["card"]
        if "position" not in serializer.validated_data:
            sub = serializer.save(position=Subtask.objects.filter(card=card).count())
        else:
            sub = serializer.save()
        notificar_quadro(sub.card.column.board_id, "card.updated", _sender(self.request))

    def perform_update(self, serializer):
        sub = serializer.save()
        notificar_quadro(sub.card.column.board_id, "card.updated", _sender(self.request))

    def perform_destroy(self, instance):
        board_id = instance.card.column.board_id
        instance.delete()
        notificar_quadro(board_id, "card.updated", _sender(self.request))
