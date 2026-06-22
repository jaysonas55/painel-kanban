from rest_framework.test import APITestCase

from boards.models import Board, Column, Card, Subtask


class APITest(APITestCase):
    def setUp(self):
        self.quadro = Board.objects.create(title="Quadro")
        self.coluna = Column.objects.create(
            board=self.quadro, title="A fazer", position=0
        )

    # --- CRUD básico ------------------------------------------------------

    def test_criar_quadro(self):
        resp = self.client.post("/api/boards/", {"title": "Novo"}, format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertTrue(Board.objects.filter(title="Novo").exists())

    def test_listar_quadros(self):
        resp = self.client.get("/api/boards/")
        self.assertEqual(resp.status_code, 200)
        self.assertGreaterEqual(len(resp.data), 1)

    def test_detalhe_quadro_aninhado(self):
        Card.objects.create(column=self.coluna, title="T", position=0)
        resp = self.client.get(f"/api/boards/{self.quadro.id}/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["title"], "Quadro")
        self.assertEqual(len(resp.data["columns"]), 1)
        self.assertEqual(len(resp.data["columns"][0]["cards"]), 1)

    # --- Posição automática ao criar --------------------------------------

    def test_posicao_automatica_coluna(self):
        # já existe a coluna em position 0 (setUp); a nova vai para 1
        resp = self.client.post(
            "/api/columns/", {"board": self.quadro.id, "title": "Nova"}, format="json"
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["position"], 1)

    def test_posicao_automatica_cartao(self):
        Card.objects.create(column=self.coluna, title="C0", position=0)
        resp = self.client.post(
            "/api/cards/", {"column": self.coluna.id, "title": "C1"}, format="json"
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["position"], 1)

    # --- Mover cartão (reindexação) ---------------------------------------

    def test_mover_cartao_entre_colunas_reindexa(self):
        feito = Column.objects.create(board=self.quadro, title="Feito", position=1)
        cards = [
            Card.objects.create(column=self.coluna, title=f"C{i}", position=i)
            for i in range(3)
        ]
        # move o último (C2) para a outra coluna, posição 0
        resp = self.client.post(
            f"/api/cards/{cards[2].id}/move/",
            {"to_column": feito.id, "to_position": 0},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        # origem reindexada: C0, C1 em 0, 1 (sem buraco)
        self.assertEqual(
            list(self.coluna.cards.values_list("title", "position")),
            [("C0", 0), ("C1", 1)],
        )
        # destino: C2 na posição 0
        self.assertEqual(
            list(feito.cards.values_list("title", "position")), [("C2", 0)]
        )

    def test_mover_cartao_mesma_coluna(self):
        cards = [
            Card.objects.create(column=self.coluna, title=f"C{i}", position=i)
            for i in range(3)
        ]
        # move C0 (pos 0) para o fim (pos 2)
        self.client.post(
            f"/api/cards/{cards[0].id}/move/",
            {"to_column": self.coluna.id, "to_position": 2},
            format="json",
        )
        self.assertEqual(
            list(self.coluna.cards.values_list("title", "position")),
            [("C1", 0), ("C2", 1), ("C0", 2)],
        )

    # --- Mover coluna e quadro --------------------------------------------

    def test_mover_coluna_reindexa(self):
        Column.objects.create(board=self.quadro, title="X1", position=1)
        x2 = Column.objects.create(board=self.quadro, title="X2", position=2)
        # move X2 (pos 2) para a posição 0
        self.client.post(
            f"/api/columns/{x2.id}/move/", {"to_position": 0}, format="json"
        )
        self.assertEqual(
            list(self.quadro.columns.values_list("title", "position")),
            [("X2", 0), ("A fazer", 1), ("X1", 2)],
        )

    def test_mover_quadro_reindexa(self):
        Board.objects.create(title="B2", position=1)
        b3 = Board.objects.create(title="B3", position=2)
        # move B3 (pos 2) para a posição 0
        self.client.post(f"/api/boards/{b3.id}/move/", {"to_position": 0}, format="json")
        self.assertEqual(
            list(Board.objects.values_list("title", "position")),
            [("B3", 0), ("Quadro", 1), ("B2", 2)],
        )

    # --- Concluído e subtarefas -------------------------------------------

    def test_marcar_cartao_concluido(self):
        card = Card.objects.create(column=self.coluna, title="T", position=0)
        self.client.patch(f"/api/cards/{card.id}/", {"done": True}, format="json")
        card.refresh_from_db()
        self.assertTrue(card.done)

    def test_concluir_coluna_inteira(self):
        Card.objects.create(column=self.coluna, title="A", position=0)
        Card.objects.create(column=self.coluna, title="B", position=1)
        resp = self.client.post(
            f"/api/columns/{self.coluna.id}/concluir/", {}, format="json"
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(all(c.done for c in self.coluna.cards.all()))

    def test_subtarefas_crud(self):
        card = Card.objects.create(column=self.coluna, title="T", position=0)
        # cria
        resp = self.client.post(
            "/api/subtasks/", {"card": card.id, "title": "S1"}, format="json"
        )
        self.assertEqual(resp.status_code, 201)
        sid = resp.data["id"]
        self.assertEqual(resp.data["position"], 0)
        # aparece aninhada no cartão
        resp = self.client.get(f"/api/cards/{card.id}/")
        self.assertEqual(len(resp.data["subtasks"]), 1)
        # marca como feita
        self.client.patch(f"/api/subtasks/{sid}/", {"done": True}, format="json")
        self.assertTrue(Subtask.objects.get(id=sid).done)
        # exclui
        self.client.delete(f"/api/subtasks/{sid}/")
        self.assertEqual(Subtask.objects.count(), 0)
