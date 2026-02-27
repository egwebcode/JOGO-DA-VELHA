import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();
const port = 3000;

// Game Types
type Player = {
  id: string;
  socket: WebSocket;
  symbol: 'X' | 'O';
};

type GameState = {
  id: string;
  players: [Player, Player];
  board: (string | null)[];
  currentTurn: string; // player ID
  winner: string | null; // player ID or 'draw'
  isDraw: boolean;
};

// State
const games = new Map<string, GameState>();
const playerMap = new Map<WebSocket, string>(); // socket -> gameId
let waitingPlayer: { socket: WebSocket; id: string } | null = null;

app.prepare().then(() => {
  const server = express();
  const httpServer = createServer(server);
  const wss = new WebSocketServer({ server: httpServer });

  // WebSocket Logic
  wss.on('connection', (ws) => {
    const userId = uuidv4();
    console.log(`User connected: ${userId}`);

    // Send initial ID to client
    ws.send(JSON.stringify({ type: 'welcome', userId }));

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === 'find_match') {
          handleFindMatch(ws, userId);
        } else if (data.type === 'move') {
          handleMove(ws, userId, data.index);
        } else if (data.type === 'play_again') {
            // simplified: just disconnect/reset for now, client can reload or re-queue
            // Ideally, we'd have a rematch logic, but for MVP, re-queue is safer.
        }
      } catch (e) {
        console.error('Error parsing message:', e);
      }
    });

    ws.on('close', () => {
      console.log(`User disconnected: ${userId}`);
      handleDisconnect(ws, userId);
    });
  });

  // Matchmaking
  function handleFindMatch(ws: WebSocket, userId: string) {
    // Check if player is in a finished game
    const existingGameId = playerMap.get(ws);
    if (existingGameId) {
      const game = games.get(existingGameId);
      if (game) {
        if (game.winner || game.isDraw) {
          // Game is over, remove player from this game mapping
          // We don't delete the game yet because the other player might still be viewing it
          // But we can remove this player from playerMap so they can join a new one
          playerMap.delete(ws);
        } else {
          // Game is still active, ignore (or handle reconnect)
          return;
        }
      } else {
        // Game doesn't exist (maybe cleaned up), just remove from map
        playerMap.delete(ws);
      }
    }

    // If this player is already waiting, ignore
    if (waitingPlayer?.id === userId) return;

    if (waitingPlayer) {
      // Match found!
      const opponent = waitingPlayer;
      waitingPlayer = null;

      const gameId = uuidv4();
      const player1: Player = { id: opponent.id, socket: opponent.socket, symbol: 'X' };
      const player2: Player = { id: userId, socket: ws, symbol: 'O' };

      const gameState: GameState = {
        id: gameId,
        players: [player1, player2],
        board: Array(9).fill(null),
        currentTurn: player1.id, // X starts
        winner: null,
        isDraw: false,
      };

      games.set(gameId, gameState);
      playerMap.set(opponent.socket, gameId);
      playerMap.set(ws, gameId);

      // Notify players
      opponent.socket.send(JSON.stringify({
        type: 'game_start',
        gameId,
        symbol: 'X',
        opponentId: userId,
        currentTurn: player1.id
      }));

      ws.send(JSON.stringify({
        type: 'game_start',
        gameId,
        symbol: 'O',
        opponentId: opponent.id,
        currentTurn: player1.id
      }));

      console.log(`Game started: ${gameId} (${player1.id} vs ${player2.id})`);

    } else {
      // Add to queue
      waitingPlayer = { socket: ws, id: userId };
      ws.send(JSON.stringify({ type: 'waiting' }));
      console.log(`User ${userId} added to queue`);
    }
  }

  // Move Logic
  function handleMove(ws: WebSocket, userId: string, index: number) {
    const gameId = playerMap.get(ws);
    if (!gameId) return;

    const game = games.get(gameId);
    if (!game) return;

    // Validation
    if (game.winner || game.isDraw) return;
    if (game.currentTurn !== userId) return; // Not your turn
    if (game.board[index] !== null) return; // Cell occupied

    // Update board
    const player = game.players.find(p => p.id === userId);
    if (!player) return;

    game.board[index] = player.symbol;

    // Check Win/Draw
    const win = checkWin(game.board);
    if (win) {
      game.winner = userId;
    } else if (game.board.every(cell => cell !== null)) {
      game.isDraw = true;
    } else {
      // Switch turn
      const opponent = game.players.find(p => p.id !== userId);
      game.currentTurn = opponent!.id;
    }

    // Broadcast update
    const updateMsg = JSON.stringify({
      type: 'game_update',
      board: game.board,
      currentTurn: game.currentTurn,
      winner: game.winner,
      isDraw: game.isDraw
    });

    game.players.forEach(p => {
      if (p.socket.readyState === WebSocket.OPEN) {
        p.socket.send(updateMsg);
      }
    });

    if (game.winner || game.isDraw) {
        // Game over logic cleanup could happen here or on disconnect
        // For now, we keep the game state so players can see the result
    }
  }

  // Disconnect Logic
  function handleDisconnect(ws: WebSocket, userId: string) {
    // Remove from queue if waiting
    if (waitingPlayer?.socket === ws) {
      waitingPlayer = null;
    }

    // Handle active game
    const gameId = playerMap.get(ws);
    if (gameId) {
      const game = games.get(gameId);
      if (game) {
        // Notify opponent
        const opponent = game.players.find(p => p.socket !== ws);
        if (opponent && opponent.socket.readyState === WebSocket.OPEN) {
          opponent.socket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        games.delete(gameId);
        if (opponent) playerMap.delete(opponent.socket);
      }
      playerMap.delete(ws);
    }
  }

  function checkWin(board: (string | null)[]): boolean {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
      [0, 4, 8], [2, 4, 6]             // Diags
    ];

    for (const [a, b, c] of lines) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return true;
      }
    }
    return false;
  }

  // Express Routes
  server.all(/.*/, (req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  httpServer.listen(port, () => {
    console.log(`> Ready on http://localhost:${port}`);
  });
});
