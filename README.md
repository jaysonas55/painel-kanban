# Painel (Kanban)

Aplicação web de gerenciamento de tarefas no estilo Kanban (parecido com o
Trello). Você cria quadros, cada quadro tem colunas e cada coluna tem cartões.
Os cartões podem ser arrastados entre as colunas, e as mudanças aparecem em
tempo real em outras abas abertas no mesmo quadro.

Projeto da disciplina de Introdução ao Desenvolvimento Web.

## Telas

![Lista de quadros](docs/01-lista.png)

![Visão do quadro](docs/02-quadro.png)

![Edição de cartão](docs/03-cartao.png)

## Funcionalidades

- Criar, renomear, reordenar e excluir quadros, colunas e cartões
- Arrastar cartões dentro da coluna e entre colunas (a posição fica salva)
- Marcar cartões como concluídos e adicionar subtarefas
- Cor opcional para quadros e colunas
- Menu de clique direito na coluna (cor, renomear, concluir todos, excluir)
- Sincronização em tempo real entre abas via WebSocket
- Layout responsivo

## Tecnologias

Frontend em HTML, CSS e JavaScript puro (com SortableJS para o arraste).
Backend em Django com Django REST Framework para a API e Django Channels para
o WebSocket, rodando sob o Daphne (ASGI). Banco PostgreSQL e Redis para o
canal de mensagens do tempo real. Tudo sobe junto com Docker Compose.

Sem variáveis de ambiente, o projeto cai para SQLite e canal em memória, o que
deixa rodar sem Docker em um único processo.

## Como rodar

Com Docker:

```bash
cp .env.example .env
docker compose up --build
```

As migrações rodam sozinhas. Acesse http://localhost:8000

Sem Docker (SQLite):

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Para ver o tempo real, abra o mesmo quadro em duas abas e mude algo em uma.

## API

A API fica em `/api/` (tem a interface navegável do DRF). As rotas principais
são `boards`, `columns`, `cards` e `subtasks`, com as actions `move/` para
reordenar e `concluir/` para marcar todos os cartões de uma coluna.

## Testes

```bash
python manage.py test
```

Cobrem os models, o CRUD da API e a reindexação das posições no `move/`.

## Estrutura

```
config/     projeto Django (settings, urls, asgi)
boards/     app principal (models, API, consumers, testes)
templates/  index.html
static/     css e js
```
