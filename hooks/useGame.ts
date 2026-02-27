import { useEffect, useState, useRef, useCallback } from 'react';

export type GameStatus = 'CONNECTING' | 'LOBBY' | 'SEARCHING' | 'PLAYING' | 'GAME_OVER' | 'OPPONENT_DISCONNECTED';

export type PlayerSymbol = 'X' | 'O' | null;

export interface GameState {
  board: PlayerSymbol[];
  currentTurn: string | null; // userId
  winner: string | null; // userId or 'draw'
  isDraw: boolean;
}

export function useGame() {
  const [status, setStatus] = useState<GameStatus>('CONNECTING');
  const [userId, setUserId] = useState<string | null>(null);
  const [mySymbol, setMySymbol] = useState<PlayerSymbol>(null);
  const [gameState, setGameState] = useState<GameState>({
    board: Array(9).fill(null),
    currentTurn: null,
    winner: null,
    isDraw: false,
  });
  
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    // Connect to WebSocket
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const ws = new WebSocket(`${protocol}//${host}`);
    socketRef.current = ws;

    ws.onopen = () => {
      console.log('Connected to WebSocket');
      setStatus('LOBBY');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        switch (data.type) {
          case 'welcome':
            setUserId(data.userId);
            break;
          case 'waiting':
            setStatus('SEARCHING');
            break;
          case 'game_start':
            setStatus('PLAYING');
            setMySymbol(data.symbol);
            setGameState(prev => ({
              ...prev,
              currentTurn: data.currentTurn,
              board: Array(9).fill(null),
              winner: null,
              isDraw: false
            }));
            break;
          case 'game_update':
            setGameState(prev => ({
              ...prev,
              board: data.board,
              currentTurn: data.currentTurn,
              winner: data.winner,
              isDraw: data.isDraw
            }));
            if (data.winner || data.isDraw) {
              setStatus('GAME_OVER');
            }
            break;
          case 'opponent_disconnected':
            setStatus('OPPONENT_DISCONNECTED');
            break;
        }
      } catch (e) {
        console.error('Error parsing message', e);
      }
    };

    ws.onclose = () => {
      console.log('Disconnected');
      setStatus('CONNECTING');
    };

    return () => {
      ws.close();
    };
  }, []);

  const findMatch = useCallback(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'find_match' }));
      setStatus('SEARCHING');
    }
  }, []);

  const makeMove = useCallback((index: number) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'move', index }));
    }
  }, []);

  const playAgain = useCallback(() => {
    // Reset local state and find match again
    setGameState({
      board: Array(9).fill(null),
      currentTurn: null,
      winner: null,
      isDraw: false,
    });
    setMySymbol(null);
    findMatch();
  }, [findMatch]);

  return {
    status,
    userId,
    mySymbol,
    gameState,
    findMatch,
    makeMove,
    playAgain
  };
}
