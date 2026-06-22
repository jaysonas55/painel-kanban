from django.db import models


# Cores disponíveis (slug guardado no banco; o tom em si é definido no front).
# "" = sem cor.
CORES = ["", "gray", "blue", "green", "amber", "purple", "red"]


class Board(models.Model):
    title = models.CharField(max_length=200)
    color = models.CharField(max_length=20, blank=True, default="")
    position = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return self.title


class Column(models.Model):
    board = models.ForeignKey(
        Board, on_delete=models.CASCADE, related_name="columns"
    )
    title = models.CharField(max_length=200)
    color = models.CharField(max_length=20, blank=True, default="")
    position = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["position"]

    def __str__(self):
        return f"{self.title} ({self.board.title})"


class Card(models.Model):
    column = models.ForeignKey(
        Column, on_delete=models.CASCADE, related_name="cards"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    done = models.BooleanField(default=False)
    position = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["position"]

    def __str__(self):
        return self.title


class Subtask(models.Model):
    card = models.ForeignKey(
        Card, on_delete=models.CASCADE, related_name="subtasks"
    )
    title = models.CharField(max_length=200)
    done = models.BooleanField(default=False)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["position"]

    def __str__(self):
        return self.title
