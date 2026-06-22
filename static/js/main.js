import * as api from "./api.js";
import {
  renderBoardList,
  renderBoardView,
  editarInline,
  menuDeCor,
  valorDaCor,
} from "./board.js";
import { conectarQuadro, conectarLista, desconectar } from "./socket.js";

// Telas
const telaLista = document.getElementById("tela-lista");
const telaQuadro = document.getElementById("tela-quadro");

let quadroAtual = null; // id do quadro aberto

function mostrar(tela) {
  telaLista.hidden = tela !== "lista";
  telaQuadro.hidden = tela !== "quadro";
}

// Aviso discreto no canto da tela (some sozinho).
let toastTimer = null;
function aviso(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 3000);
}

// Executa uma ação assíncrona tratando erro de forma amigável.
async function tentar(fn, mensagemErro) {
  try {
    await fn();
  } catch (e) {
    aviso(mensagemErro || "Algo deu errado. Tente de novo.");
  }
}

async function carregarLista() {
  desconectar(); // saiu do quadro: fecha o WebSocket
  const boards = await api.getBoards();
  renderBoardList(boards, {
    onOpen: abrirQuadro,
    onRename: (board) =>
      tentar(async () => {
        const nome = prompt("Novo nome do quadro:", board.title);
        if (nome && nome.trim()) {
          await api.renameBoard(board.id, nome.trim());
          carregarLista();
        }
      }, "Não foi possível renomear o quadro."),
    onDelete: (board) =>
      tentar(async () => {
        if (confirm(`Excluir o quadro "${board.title}"?`)) {
          await api.deleteBoard(board.id);
          carregarLista();
        }
      }, "Não foi possível excluir o quadro."),
    onMoveBoard: async (id, posicao) => {
      try {
        await api.moveBoard(id, posicao);
        carregarLista();
      } catch (e) {
        aviso("Não foi possível mover o quadro.");
        carregarLista();
      }
    },
  });
  mostrar("lista");
  // Tempo real: atualiza a lista quando outra aba cria/renomeia/move/exclui.
  conectarLista(() => carregarLista());
}

async function abrirQuadro(id) {
  quadroAtual = id;
  await recarregarQuadro();
  mostrar("quadro");
  // Tempo real: recarrega o quadro quando outra aba/usuário muda algo.
  conectarQuadro(id, () => recarregarQuadro());
}

async function recarregarQuadro() {
  const board = await api.getBoard(quadroAtual);
  renderBoardView(board, {
    onAddColumn: (titulo, cor) =>
      tentar(async () => {
        await api.createColumn(board.id, titulo, cor);
        recarregarQuadro();
      }, "Não foi possível criar a coluna."),
    onRenameColumn: (coluna, novo) =>
      tentar(async () => {
        await api.renameColumn(coluna.id, novo);
        recarregarQuadro();
      }, "Não foi possível renomear a coluna."),
    onDeleteColumn: (coluna) =>
      tentar(async () => {
        if (confirm(`Excluir a coluna "${coluna.title}" e seus cartões?`)) {
          await api.deleteColumn(coluna.id);
          recarregarQuadro();
        }
      }, "Não foi possível excluir a coluna."),
    onMoveColumn: async (id, posicao) => {
      try {
        await api.moveColumn(id, posicao);
        recarregarQuadro();
      } catch (e) {
        aviso("Não foi possível mover a coluna.");
        recarregarQuadro();
      }
    },
    onSetColumnColor: (coluna, cor) =>
      tentar(async () => {
        await api.updateColumn(coluna.id, { color: cor });
        recarregarQuadro();
      }, "Não foi possível mudar a cor da coluna."),
    onCompleteColumn: (coluna) =>
      tentar(async () => {
        await api.completeColumn(coluna.id);
        recarregarQuadro();
      }, "Não foi possível concluir os cartões."),
    onAddCard: (colunaId, titulo) =>
      tentar(async () => {
        await api.createCard(colunaId, titulo);
        recarregarQuadro();
      }, "Não foi possível criar o cartão."),
    onToggleCard: (card, concluido) =>
      tentar(async () => {
        await api.updateCard(card.id, { done: concluido });
        recarregarQuadro();
      }, "Não foi possível atualizar o cartão."),
    onMoveCard: async (cartaoId, colunaDestino, posicao) => {
      // O SortableJS já moveu o cartão na tela (atualização otimista).
      // Persistimos; se falhar, recarregamos para reverter ao estado real.
      try {
        await api.moveCard(cartaoId, colunaDestino, posicao);
        recarregarQuadro();
      } catch (e) {
        aviso("Não foi possível mover o cartão.");
        recarregarQuadro();
      }
    },
    onEditCard: abrirDialogoCartao,
  });
}

// Diálogo de edição de cartão
const dialogo = document.getElementById("dialogo-cartao");
const campoTitulo = document.getElementById("cartao-titulo");
const campoDescricao = document.getElementById("cartao-descricao");
const formCartao = document.getElementById("form-cartao");
const listaSubtarefas = document.getElementById("lista-subtarefas");
const subProgresso = document.getElementById("sub-progresso");
let cartaoEmEdicao = null;

function abrirDialogoCartao(card) {
  cartaoEmEdicao = card;
  campoTitulo.value = card.title;
  campoDescricao.value = card.description || "";
  renderSubtarefas(card.subtasks || []);
  dialogo.showModal();
}

// Monta a lista de subtarefas dentro do diálogo.
function renderSubtarefas(subtasks) {
  listaSubtarefas.replaceChildren();
  const feitas = subtasks.filter((s) => s.done).length;
  subProgresso.textContent = subtasks.length ? `${feitas}/${subtasks.length}` : "";

  for (const st of subtasks) {
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = st.done;
    check.addEventListener("change", () => alterarSubtarefa(st.id, { done: check.checked }));

    const titulo = document.createElement("span");
    titulo.className = "sub-titulo" + (st.done ? " concluida" : "");
    titulo.textContent = st.title;

    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.className = "link perigo";
    excluir.textContent = "×";
    excluir.title = "Excluir subtarefa";
    excluir.addEventListener("click", () => removerSubtarefa(st.id));

    const li = document.createElement("li");
    li.append(check, titulo, excluir);
    listaSubtarefas.append(li);
  }
}

// Recarrega o cartão (com suas subtarefas) e redesenha a lista.
async function recarregarSubtarefas() {
  cartaoEmEdicao = await api.getCard(cartaoEmEdicao.id);
  renderSubtarefas(cartaoEmEdicao.subtasks || []);
}

function alterarSubtarefa(id, dados) {
  tentar(async () => {
    await api.updateSubtask(id, dados);
    await recarregarSubtarefas();
  }, "Não foi possível atualizar a subtarefa.");
}

function removerSubtarefa(id) {
  tentar(async () => {
    await api.deleteSubtask(id);
    await recarregarSubtarefas();
  }, "Não foi possível excluir a subtarefa.");
}

document.getElementById("form-subtarefa").addEventListener("submit", (e) => {
  e.preventDefault();
  const campo = document.getElementById("nova-subtarefa");
  const titulo = campo.value.trim();
  if (!titulo) return;
  tentar(async () => {
    await api.createSubtask(cartaoEmEdicao.id, titulo);
    campo.value = "";
    await recarregarSubtarefas();
  }, "Não foi possível criar a subtarefa.");
});

formCartao.addEventListener("submit", (e) => {
  e.preventDefault();
  tentar(async () => {
    await api.updateCard(cartaoEmEdicao.id, {
      title: campoTitulo.value.trim(),
      description: campoDescricao.value,
    });
    dialogo.close();
  }, "Não foi possível salvar o cartão.");
});

document.getElementById("cartao-cancelar").addEventListener("click", () => {
  dialogo.close();
});

document.getElementById("cartao-excluir").addEventListener("click", () => {
  tentar(async () => {
    if (confirm("Excluir este cartão?")) {
      await api.deleteCard(cartaoEmEdicao.id);
      dialogo.close();
    }
  }, "Não foi possível excluir o cartão.");
});

// Ao fechar o diálogo (salvar/cancelar/excluir/Esc), atualiza o quadro
// para refletir mudanças (título, contagem de subtarefas, etc.).
dialogo.addEventListener("close", () => {
  if (quadroAtual) recarregarQuadro();
});

// Seletor de cor do formulário de novo quadro (cor escolhida só na criação).
const formNovoQuadro = document.getElementById("form-novo-quadro");
let corNovoQuadro = "";
const seletorNovoQuadro = menuDeCor("", (slug) => {
  corNovoQuadro = slug;
  seletorNovoQuadro.querySelector(".ponto-cor").style.background =
    valorDaCor(slug) || "transparent";
});
formNovoQuadro
  .querySelector("button[type=submit]")
  .insertAdjacentElement("beforebegin", seletorNovoQuadro);

formNovoQuadro.addEventListener("submit", (e) => {
  e.preventDefault();
  const campo = document.getElementById("titulo-novo-quadro");
  const titulo = campo.value.trim();
  if (!titulo) return;
  tentar(async () => {
    await api.createBoard(titulo, corNovoQuadro);
    campo.value = "";
    corNovoQuadro = "";
    seletorNovoQuadro.querySelector(".ponto-cor").style.background = "transparent";
    carregarLista();
  }, "Não foi possível criar o quadro.");
});

document.getElementById("voltar").addEventListener("click", carregarLista);

document.getElementById("excluir-quadro").addEventListener("click", () => {
  tentar(async () => {
    if (confirm("Excluir este quadro e tudo dentro dele?")) {
      await api.deleteBoard(quadroAtual);
      carregarLista();
    }
  }, "Não foi possível excluir o quadro.");
});

// Renomear o quadro aberto: clicar no título o edita ali mesmo.
editarInline(document.getElementById("titulo-quadro"), (novo) =>
  tentar(async () => {
    await api.renameBoard(quadroAtual, novo);
    recarregarQuadro();
  }, "Não foi possível renomear o quadro.")
);

// Início
carregarLista().catch(() => aviso("Não foi possível carregar os quadros."));
