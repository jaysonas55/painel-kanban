// Cliente da API REST. Cada função devolve uma Promise com o JSON da resposta.

const BASE = "/api";

// Identificador único desta aba. Vai no header das requisições para que o
// servidor saiba quem originou a mudança e a própria aba ignore seu eco.
export const clientId = Math.random().toString(36).slice(2);

// Lê um cookie pelo nome (precisamos do csrftoken para POST/PATCH/DELETE).
function getCookie(nome) {
  const par = document.cookie
    .split("; ")
    .find((c) => c.startsWith(nome + "="));
  return par ? decodeURIComponent(par.split("=")[1]) : null;
}

async function request(url, { method = "GET", body } = {}) {
  const headers = { "X-Client-Id": clientId };
  const opts = { method, headers };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers["X-CSRFToken"] = getCookie("csrftoken");
  }

  const res = await fetch(url, opts);
  if (!res.ok) {
    throw new Error(`Requisição falhou (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

// Quadros
export const getBoards = () => request(`${BASE}/boards/`);
export const getBoard = (id) => request(`${BASE}/boards/${id}/`);
export const createBoard = (title, color = "") =>
  request(`${BASE}/boards/`, { method: "POST", body: { title, color } });
export const renameBoard = (id, title) =>
  request(`${BASE}/boards/${id}/`, { method: "PATCH", body: { title } });
export const deleteBoard = (id) =>
  request(`${BASE}/boards/${id}/`, { method: "DELETE" });
export const moveBoard = (id, to_position) =>
  request(`${BASE}/boards/${id}/move/`, {
    method: "POST",
    body: { to_position },
  });

// Colunas
export const createColumn = (board, title, color = "") =>
  request(`${BASE}/columns/`, { method: "POST", body: { board, title, color } });
export const renameColumn = (id, title) =>
  request(`${BASE}/columns/${id}/`, { method: "PATCH", body: { title } });
export const updateColumn = (id, dados) =>
  request(`${BASE}/columns/${id}/`, { method: "PATCH", body: dados });
export const deleteColumn = (id) =>
  request(`${BASE}/columns/${id}/`, { method: "DELETE" });
export const moveColumn = (id, to_position) =>
  request(`${BASE}/columns/${id}/move/`, {
    method: "POST",
    body: { to_position },
  });
export const completeColumn = (id) =>
  request(`${BASE}/columns/${id}/concluir/`, { method: "POST" });

// Cartões
export const getCard = (id) => request(`${BASE}/cards/${id}/`);
export const createCard = (column, title) =>
  request(`${BASE}/cards/`, { method: "POST", body: { column, title } });
export const updateCard = (id, dados) =>
  request(`${BASE}/cards/${id}/`, { method: "PATCH", body: dados });
export const deleteCard = (id) =>
  request(`${BASE}/cards/${id}/`, { method: "DELETE" });
export const moveCard = (id, to_column, to_position) =>
  request(`${BASE}/cards/${id}/move/`, {
    method: "POST",
    body: { to_column, to_position },
  });

// Subtarefas
export const createSubtask = (card, title) =>
  request(`${BASE}/subtasks/`, { method: "POST", body: { card, title } });
export const updateSubtask = (id, dados) =>
  request(`${BASE}/subtasks/${id}/`, { method: "PATCH", body: dados });
export const deleteSubtask = (id) =>
  request(`${BASE}/subtasks/${id}/`, { method: "DELETE" });
