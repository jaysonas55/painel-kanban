// Renderização da interface. Estas funções só montam o DOM e disparam os
// callbacks recebidos; quem fala com a API e recarrega a tela é o main.js.

// Atalho para criar elementos. A chave "dataset" é tratada à parte porque
// element.dataset é só-leitura (não dá para sobrescrever direto).
function el(tag, props = {}, filhos = []) {
  const { dataset, ...resto } = props;
  const node = Object.assign(document.createElement(tag), resto);
  if (dataset) {
    Object.assign(node.dataset, dataset);
  }
  for (const filho of filhos) {
    node.append(filho);
  }
  return node;
}

// Paleta fixa (combina com o visual sóbrio). O slug é o que vai pro banco;
// o tom em si fica aqui no front. "" = sem cor.
const CORES = [
  { slug: "", nome: "Sem cor", valor: "" },
  { slug: "gray", nome: "Cinza", valor: "#8b949e" },
  { slug: "blue", nome: "Azul", valor: "#3b82a0" },
  { slug: "green", nome: "Verde", valor: "#3f9d6b" },
  { slug: "amber", nome: "Âmbar", valor: "#d09a3c" },
  { slug: "purple", nome: "Roxo", valor: "#8a6fb0" },
  { slug: "red", nome: "Vermelho", valor: "#c0564e" },
];

export function valorDaCor(slug) {
  const c = CORES.find((c) => c.slug === slug);
  return c ? c.valor : "";
}

// Menu de cores: um <details> cujo "resumo" é um pontinho com a cor atual;
// ao abrir, mostra as opções. Usar <details> evita controlar abre/fecha na mão.
export function menuDeCor(corAtual, onEscolher) {
  const ponto = el("span", { className: "ponto-cor", title: "Mudar cor" });
  ponto.style.background = valorDaCor(corAtual) || "transparent";

  const swatches = CORES.map((c) => {
    const b = el("button", {
      type: "button",
      className: "swatch" + (c.slug === corAtual ? " ativa" : "") + (c.slug ? "" : " sem-cor"),
      title: c.nome,
      onclick: () => {
        det.open = false;
        onEscolher(c.slug);
      },
    });
    if (c.valor) b.style.background = c.valor;
    return b;
  });

  const det = el("details", { className: "menu-cor" }, [
    el("summary", {}, [ponto]),
    el("div", { className: "swatches" }, swatches),
  ]);
  return det;
}

// Menu de contexto da coluna (clique direito)
function fecharMenuContexto() {
  const aberto = document.querySelector(".menu-contexto");
  if (aberto) aberto.remove();
  document.removeEventListener("click", fecharMenuContexto);
}

function abrirMenuColuna(x, y, coluna, tituloEl, acoes) {
  fecharMenuContexto();
  const menu = el("div", { className: "menu-contexto" });

  // Linha de cores
  const swatches = CORES.map((c) => {
    const b = el("button", {
      type: "button",
      className: "swatch" + (c.slug === coluna.color ? " ativa" : "") + (c.slug ? "" : " sem-cor"),
      title: c.nome,
      onclick: () => {
        fecharMenuContexto();
        acoes.onSetColumnColor(coluna, c.slug);
      },
    });
    if (c.valor) b.style.background = c.valor;
    return b;
  });
  menu.append(
    el("div", { className: "mc-cor" }, [
      el("span", { className: "mc-rotulo", textContent: "Cor" }),
      el("div", { className: "swatches-inline" }, swatches),
    ])
  );

  // Demais ações
  const item = (texto, onClick, perigo = false) =>
    el("button", {
      type: "button",
      className: "mc-item" + (perigo ? " perigo" : ""),
      textContent: texto,
      onclick: () => {
        fecharMenuContexto();
        onClick();
      },
    });

  menu.append(item("Renomear", () => tituloEl.click()));
  menu.append(item("Concluir todos os cartões", () => acoes.onCompleteColumn(coluna)));
  menu.append(item("Excluir coluna", () => acoes.onDeleteColumn(coluna), true));

  // Cliques dentro do menu não devem fechá-lo (só cliques fora).
  menu.addEventListener("click", (e) => e.stopPropagation());

  document.body.append(menu);

  // Posiciona no cursor, recuando se passar da borda da tela.
  const r = menu.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - r.width - 8);
  const top = Math.min(y, window.innerHeight - r.height - 8);
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${Math.max(8, top)}px`;

  // Fecha ao clicar fora (ou com Esc). Outro clique direito é tratado pelo
  // próprio abrirMenuColuna, que fecha o menu anterior antes de abrir o novo.
  setTimeout(() => {
    document.addEventListener("click", fecharMenuContexto, { once: true });
  }, 0);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") fecharMenuContexto();
});

// Torna um texto editável ao clicar: vira um input, salva no Enter/blur,
// cancela no Esc. Usado nos títulos de quadro e coluna.
export function editarInline(elemento, onSalvar) {
  elemento.classList.add("editavel");
  elemento.title = "Clique para renomear";
  elemento.addEventListener("click", () => {
    const valor = elemento.textContent;
    const input = el("input", { type: "text", value: valor });
    input.className = elemento.className.replace("editavel", "").trim();
    elemento.replaceWith(input);
    input.focus();
    input.select();

    let concluido = false;
    const finalizar = (salvar) => {
      if (concluido) return;
      concluido = true;
      input.replaceWith(elemento);
      const novo = input.value.trim();
      if (salvar && novo && novo !== valor) {
        onSalvar(novo);
      }
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        finalizar(true);
      } else if (e.key === "Escape") {
        finalizar(false);
      }
    });
    input.addEventListener("blur", () => finalizar(true));
  });
}

let sortableBoards = null;

export function renderBoardList(boards, acoes) {
  const lista = document.getElementById("lista-quadros");
  const vazia = document.getElementById("lista-vazia");
  if (sortableBoards) {
    sortableBoards.destroy();
    sortableBoards = null;
  }
  lista.replaceChildren();
  vazia.hidden = boards.length > 0;

  for (const board of boards) {
    const alca = el("span", { className: "grip", title: "Arraste para reordenar" });
    const nome = el("span", { className: "nome-quadro", textContent: board.title });
    const abrir = el("button", {
      className: "cartao-quadro",
      onclick: () => acoes.onOpen(board.id),
    }, [nome]);

    const renomear = el("button", {
      className: "link",
      textContent: "Renomear",
      onclick: () => acoes.onRename(board),
    });
    const excluir = el("button", {
      className: "link perigo",
      textContent: "Excluir",
      onclick: () => acoes.onDelete(board),
    });
    const acoesQuadro = el("div", { className: "acoes-card" }, [renomear, excluir]);

    const li = el("li", { dataset: { id: board.id } }, [alca, abrir, acoesQuadro]);
    // Faixa colorida à esquerda como detalhe (ou nada, se "sem cor").
    li.style.borderLeft = board.color
      ? `4px solid ${valorDaCor(board.color)}`
      : "";
    lista.append(li);
  }

  // Arrastar quadros para reordenar (pela alça à esquerda).
  sortableBoards = Sortable.create(lista, {
    draggable: "li",
    handle: ".grip",
    animation: 150,
    forceFallback: true,
    onEnd: (evt) => {
      const id = Number(evt.item.dataset.id);
      const itens = [...lista.querySelectorAll("li")];
      acoes.onMoveBoard(id, itens.indexOf(evt.item));
    },
  });
}

// Instâncias do SortableJS ativas; destruídas antes de cada re-render.
let sortables = [];

export function renderBoardView(board, acoes) {
  const titulo = document.getElementById("titulo-quadro");
  titulo.textContent = board.title;

  const container = document.getElementById("colunas");
  sortables.forEach((s) => s.destroy());
  sortables = [];
  container.replaceChildren();

  if (board.columns.length === 0) {
    container.append(
      el("p", {
        className: "vazio",
        textContent: "Nenhuma coluna ainda. Crie a primeira ao lado →",
      })
    );
  }
  for (const coluna of board.columns) {
    container.append(montarColuna(coluna, acoes));
  }
  container.append(montarNovaColuna(acoes));

  ativarArrastar(acoes);

  // Arrastar colunas para reordenar (pelo cabeçalho da coluna).
  const sColunas = Sortable.create(container, {
    draggable: ".coluna",
    handle: ".coluna-topo",
    animation: 150,
    forceFallback: true,
    onEnd: (evt) => {
      const id = Number(evt.item.dataset.id);
      const cols = [...container.querySelectorAll(".coluna")];
      acoes.onMoveColumn(id, cols.indexOf(evt.item));
    },
  });
  sortables.push(sColunas);
}

// Liga o arrastar-e-soltar em cada coluna. Todas compartilham o mesmo grupo
// ("cartoes"), o que permite mover cartões entre colunas diferentes.
function ativarArrastar(acoes) {
  for (const lista of document.querySelectorAll(".cartoes")) {
    const s = Sortable.create(lista, {
      group: "cartoes",
      animation: 150,
      draggable: ".cartao",
      filter: ".sem-cartoes", // o aviso "Sem cartões" não é arrastável
      ghostClass: "arrastando",
      // Usa o arraste próprio do SortableJS (não o nativo do navegador):
      // mais consistente entre navegadores e funciona bem no toque.
      forceFallback: true,
      onEnd: (evt) => {
        const cartaoId = Number(evt.item.dataset.id);
        const colunaDestino = Number(evt.to.closest(".coluna").dataset.id);
        // Posição = quantos cartões reais vêm antes deste no destino.
        const irmaos = [...evt.to.querySelectorAll(".cartao")];
        const posicao = irmaos.indexOf(evt.item);
        acoes.onMoveCard(cartaoId, colunaDestino, posicao);
      },
    });
    sortables.push(s);
  }
}

function montarColuna(coluna, acoes) {
  const titulo = el("span", {
    className: "titulo-coluna",
    textContent: coluna.title,
  });
  editarInline(titulo, (novo) => acoes.onRenameColumn(coluna, novo));

  const contador = el("span", {
    className: "contador",
    textContent: coluna.cards.length,
    title: "Cartões nesta coluna",
  });
  const excluir = el("button", {
    className: "link perigo",
    textContent: "×",
    title: "Excluir coluna",
    onclick: () => acoes.onDeleteColumn(coluna),
  });
  const topo = el("div", { className: "coluna-topo" }, [titulo, contador, excluir]);

  const cartoes = el("ul", { className: "cartoes" });
  if (coluna.cards.length === 0) {
    cartoes.append(el("li", { className: "sem-cartoes", textContent: "Sem cartões" }));
  }
  for (const card of coluna.cards) {
    cartoes.append(montarCartao(card, acoes));
  }

  const input = el("input", { type: "text", placeholder: "+ Adicionar cartão" });
  const form = el("form", {
    onsubmit: (e) => {
      e.preventDefault();
      const valor = input.value.trim();
      if (valor) {
        acoes.onAddCard(coluna.id, valor);
        input.value = "";
      }
    },
  }, [input]);
  const adicionar = el("div", { className: "add-cartao" }, [form]);

  const node = el("div", { className: "coluna", dataset: { id: coluna.id } }, [
    topo,
    cartoes,
    adicionar,
  ]);

  // Clique direito na coluna abre o menu de contexto.
  node.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    abrirMenuColuna(e.clientX, e.clientY, coluna, titulo, acoes);
  });

  // Cor da coluna: contorno colorido em volta + um topo mais grosso.
  if (coluna.color) {
    const valor = valorDaCor(coluna.color);
    node.style.border = `2px solid ${valor}`;
    node.style.borderTopWidth = "5px";
  }
  return node;
}

function montarCartao(card, acoes) {
  // Checkbox de concluído. Para o clique nele não abrir o diálogo do cartão.
  const check = el("input", { type: "checkbox", className: "check-cartao" });
  check.checked = card.done;
  check.title = "Marcar como concluído";
  check.addEventListener("click", (e) => e.stopPropagation());
  check.addEventListener("change", () => acoes.onToggleCard(card, check.checked));

  const titulo = el("span", { className: "titulo", textContent: card.title });
  const topo = el("div", { className: "cartao-topo" }, [check, titulo]);
  const filhos = [topo];

  if (card.description) {
    // Prévia curta da descrição, para dar contexto sem abrir o cartão.
    const previa = card.description.length > 60
      ? card.description.slice(0, 60) + "…"
      : card.description;
    filhos.push(el("span", { className: "previa-descricao", textContent: previa }));
  }

  // Contador de subtarefas (ex.: "2/3"), só se houver subtarefas.
  const subs = card.subtasks || [];
  if (subs.length) {
    const feitas = subs.filter((s) => s.done).length;
    filhos.push(
      el("span", {
        className: "sub-contagem" + (feitas === subs.length ? " completo" : ""),
        textContent: `${feitas}/${subs.length} subtarefas`,
      })
    );
  }

  return el("li", {
    className: "cartao" + (card.done ? " concluido" : ""),
    dataset: { id: card.id },
    onclick: () => acoes.onEditCard(card),
  }, filhos);
}

function montarNovaColuna(acoes) {
  const input = el("input", { type: "text", placeholder: "Nome da coluna" });
  const botao = el("button", { type: "submit", textContent: "Adicionar coluna" });

  // Cor opcional já na criação da coluna.
  let corEscolhida = "";
  const seletor = menuDeCor("", (slug) => {
    corEscolhida = slug;
    seletor.querySelector(".ponto-cor").style.background =
      valorDaCor(slug) || "transparent";
  });
  const linhaCor = el("label", { className: "linha-cor" }, [
    el("span", { textContent: "Cor:" }),
    seletor,
  ]);

  const form = el("form", {
    onsubmit: (e) => {
      e.preventDefault();
      const valor = input.value.trim();
      if (valor) {
        acoes.onAddColumn(valor, corEscolhida);
        input.value = "";
      }
    },
  }, [input, linhaCor, botao]);
  return el("div", { className: "nova-coluna" }, [form]);
}
