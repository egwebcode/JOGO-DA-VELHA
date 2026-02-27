'use client';

import { useGame, PlayerSymbol } from '@/hooks/useGame';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, Trophy, XCircle, RefreshCcw } from 'lucide-react';

export default function Home() {
  const { status, userId, mySymbol, gameState, findMatch, makeMove, playAgain } = useGame();

  const isMyTurn = gameState.currentTurn === userId;
  const winner = gameState.winner;
  const isDraw = gameState.isDraw;

  const getStatusMessage = () => {
    switch (status) {
      case 'CONNECTING':
        return 'Connecting to server...';
      case 'LOBBY':
        return 'Ready to play';
      case 'SEARCHING':
        return 'Searching for opponent...';
      case 'PLAYING':
        if (winner) return winner === userId ? 'You Won!' : 'You Lost!';
        if (isDraw) return 'Draw!';
        return isMyTurn ? 'Your Turn' : "Opponent's Turn";
      case 'OPPONENT_DISCONNECTED':
        return 'Opponent Disconnected';
      default:
        return '';
    }
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-4 selection:bg-cyan-500/30">
      
      {/* Header */}
      <header className="mb-8 text-center">
        <h1 className="text-4xl md:text-6xl font-black tracking-tighter bg-gradient-to-br from-cyan-400 to-fuchsia-500 bg-clip-text text-transparent mb-2">
          TIC-TAC-TOE
        </h1>
        <p className="text-zinc-500 font-mono text-sm tracking-widest uppercase">
          Online Multiplayer
        </p>
      </header>

      {/* Game Area */}
      <div className="w-full max-w-md aspect-square relative">
        
        {/* Overlay for Lobby/Searching/GameOver */}
        <AnimatePresence>
          {status !== 'PLAYING' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-10 bg-zinc-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 rounded-2xl border border-zinc-800"
            >
              {status === 'CONNECTING' && (
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
                  <span className="text-zinc-400 font-mono">Connecting...</span>
                </div>
              )}

              {status === 'LOBBY' && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={findMatch}
                  className="px-8 py-4 bg-zinc-100 text-zinc-950 font-bold rounded-full shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)] transition-shadow"
                >
                  FIND MATCH
                </motion.button>
              )}

              {status === 'SEARCHING' && (
                <div className="flex flex-col items-center gap-4">
                  <div className="relative">
                    <div className="absolute inset-0 bg-cyan-500/20 blur-xl rounded-full animate-pulse" />
                    <Loader2 className="w-12 h-12 text-cyan-400 animate-spin relative z-10" />
                  </div>
                  <span className="text-zinc-300 font-medium animate-pulse">Looking for player...</span>
                </div>
              )}

              {(status === 'GAME_OVER' || status === 'OPPONENT_DISCONNECTED') && (
                <div className="text-center">
                  {winner === userId && (
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mb-4 flex flex-col items-center"
                    >
                      <Trophy className="w-16 h-16 text-yellow-400 mb-2" />
                      <h2 className="text-3xl font-bold text-white">VICTORY</h2>
                    </motion.div>
                  )}
                  {winner && winner !== userId && (
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mb-4 flex flex-col items-center"
                    >
                      <XCircle className="w-16 h-16 text-red-500 mb-2" />
                      <h2 className="text-3xl font-bold text-white">DEFEAT</h2>
                    </motion.div>
                  )}
                  {isDraw && (
                    <h2 className="text-3xl font-bold text-zinc-400 mb-4">DRAW</h2>
                  )}
                  {status === 'OPPONENT_DISCONNECTED' && (
                    <div className="mb-6 text-red-400 font-mono">Opponent Disconnected</div>
                  )}
                  
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={playAgain}
                    className="flex items-center gap-2 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full transition-colors mx-auto"
                  >
                    <RefreshCcw className="w-4 h-4" />
                    Play Again
                  </motion.button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* The Board */}
        <div className="grid grid-cols-3 gap-2 h-full bg-zinc-900 p-2 rounded-2xl border border-zinc-800 shadow-2xl">
          {gameState.board.map((cell, index) => (
            <Cell
              key={index}
              value={cell}
              onClick={() => makeMove(index)}
              disabled={status !== 'PLAYING' || !isMyTurn || cell !== null}
              highlight={false} // Could add winning line highlight later
            />
          ))}
        </div>
      </div>

      {/* Status Bar */}
      <div className="mt-8 flex items-center gap-4 bg-zinc-900/50 px-6 py-3 rounded-full border border-zinc-800/50 backdrop-blur-sm">
        <div className={`w-3 h-3 rounded-full ${
          status === 'PLAYING' && isMyTurn ? 'bg-green-500 animate-pulse' :
          status === 'PLAYING' ? 'bg-yellow-500' :
          status === 'SEARCHING' ? 'bg-cyan-500 animate-pulse' :
          'bg-zinc-600'
        }`} />
        <span className="font-mono text-sm text-zinc-300">
          {getStatusMessage()}
        </span>
      </div>

      {/* Footer Info */}
      <div className="mt-auto pt-8 text-center text-zinc-600 text-xs font-mono">
        <p>ID: {userId?.slice(0, 8)}...</p>
        <p className="mt-1">Playing as: <span className={mySymbol === 'X' ? 'text-cyan-400' : 'text-fuchsia-400'}>{mySymbol || '-'}</span></p>
      </div>
    </main>
  );
}

function Cell({ value, onClick, disabled, highlight }: { value: PlayerSymbol, onClick: () => void, disabled: boolean, highlight: boolean }) {
  return (
    <motion.button
      whileHover={!disabled ? { backgroundColor: 'rgba(39, 39, 42, 1)' } : {}}
      whileTap={!disabled ? { scale: 0.95 } : {}}
      onClick={onClick}
      disabled={disabled}
      className={`
        relative w-full h-full rounded-xl flex items-center justify-center text-5xl font-black
        bg-zinc-800/50 transition-colors
        ${disabled ? 'cursor-default' : 'cursor-pointer'}
        ${highlight ? 'bg-zinc-700/80' : ''}
      `}
    >
      <AnimatePresence>
        {value === 'X' && (
          <motion.span
            initial={{ scale: 0.5, opacity: 0, rotate: -45 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            className="text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.5)]"
          >
            X
          </motion.span>
        )}
        {value === 'O' && (
          <motion.span
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-fuchsia-400 drop-shadow-[0_0_10px_rgba(232,121,249,0.5)]"
          >
            O
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
