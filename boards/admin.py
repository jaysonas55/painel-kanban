from django.contrib import admin

from .models import Board, Column, Card, Subtask


class ColumnInline(admin.TabularInline):
    model = Column
    extra = 1


class CardInline(admin.TabularInline):
    model = Card
    extra = 1


class SubtaskInline(admin.TabularInline):
    model = Subtask
    extra = 1


@admin.register(Board)
class BoardAdmin(admin.ModelAdmin):
    list_display = ["title", "created_at"]
    inlines = [ColumnInline]


@admin.register(Column)
class ColumnAdmin(admin.ModelAdmin):
    list_display = ["title", "board", "position"]
    list_filter = ["board"]
    inlines = [CardInline]


@admin.register(Card)
class CardAdmin(admin.ModelAdmin):
    list_display = ["title", "column", "position", "done"]
    list_filter = ["column"]
    search_fields = ["title", "description"]
    inlines = [SubtaskInline]
