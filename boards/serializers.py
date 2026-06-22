from rest_framework import serializers

from .models import Board, Column, Card, Subtask


class SubtaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subtask
        fields = ["id", "card", "title", "done", "position"]


class CardSerializer(serializers.ModelSerializer):
    subtasks = SubtaskSerializer(many=True, read_only=True)

    class Meta:
        model = Card
        fields = [
            "id", "column", "title", "description", "done", "position", "subtasks",
        ]


class ColumnSerializer(serializers.ModelSerializer):
    cards = CardSerializer(many=True, read_only=True)

    class Meta:
        model = Column
        fields = ["id", "board", "title", "color", "position", "cards"]


class BoardSerializer(serializers.ModelSerializer):
    class Meta:
        model = Board
        fields = ["id", "title", "color", "position", "created_at", "updated_at"]


# Usado no GET /api/boards/{id}/: traz colunas e cartões aninhados.
class BoardDetailSerializer(serializers.ModelSerializer):
    columns = ColumnSerializer(many=True, read_only=True)

    class Meta:
        model = Board
        fields = ["id", "title", "color", "columns"]
