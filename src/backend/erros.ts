// Somente as mensagens escritas para o jogador atravessam a fronteira HTTP/WebSocket.
export class GameError extends Error {}
export class Unavailable extends GameError {}
export class RoomGone extends GameError {}
