// Cliente WebSocket. Conecta na sala do quadro aberto ou na sala da lista e
// chama onEvento quando o servidor avisa que algo mudou. Ignora o evento
// quando foi a própria aba que o causou (eco).

import { clientId } from "./api.js";

let socket = null;

function conectar(caminho, onEvento) {
  desconectar();
  const proto = location.protocol === "https:" ? "wss" : "ws";
  socket = new WebSocket(`${proto}://${location.host}${caminho}`);
  socket.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.sender === clientId) return; // ignora o eco das próprias ações
    onEvento(msg);
  });
}

export function conectarQuadro(boardId, onEvento) {
  conectar(`/ws/boards/${boardId}/`, onEvento);
}

export function conectarLista(onEvento) {
  conectar(`/ws/boards/`, onEvento);
}

export function desconectar() {
  if (socket) {
    socket.close();
    socket = null;
  }
}
