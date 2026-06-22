from django.test import TestCase

from boards.models import Board, Column, Card


class ModelosTest(TestCase):
    def test_str_e_relacoes(self):
        quadro = Board.objects.create(title="Projeto")
        coluna = Column.objects.create(board=quadro, title="A fazer", position=0)
        cartao = Card.objects.create(column=coluna, title="Tarefa", position=0)

        self.assertEqual(str(quadro), "Projeto")
        self.assertEqual(str(cartao), "Tarefa")
        self.assertIn(coluna, quadro.columns.all())
        self.assertIn(cartao, coluna.cards.all())

    def test_ordenacao_por_position(self):
        quadro = Board.objects.create(title="Q")
        coluna = Column.objects.create(board=quadro, title="C", position=0)
        # criados fora de ordem de propósito
        Card.objects.create(column=coluna, title="Segundo", position=1)
        Card.objects.create(column=coluna, title="Primeiro", position=0)

        titulos = [c.title for c in coluna.cards.all()]
        self.assertEqual(titulos, ["Primeiro", "Segundo"])

    def test_exclusao_em_cascata(self):
        quadro = Board.objects.create(title="Q")
        coluna = Column.objects.create(board=quadro, title="C")
        Card.objects.create(column=coluna, title="T")

        quadro.delete()
        self.assertEqual(Column.objects.count(), 0)
        self.assertEqual(Card.objects.count(), 0)
