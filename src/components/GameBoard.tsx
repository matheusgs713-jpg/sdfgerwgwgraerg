import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BoardState, Player, WinInfo } from '../types';

interface GameBoardProps {
  board: BoardState;
  onCellClick: (index: number) => void;
  disabled: boolean;
  winInfo: WinInfo | null;
  humanPlayer: Player;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  board,
  onCellClick,
  disabled,
  winInfo,
  humanPlayer,
}) => {
  // SVG strike line coordinates based on winning combination
  const getStrikeLineStyle = (combo: [number, number, number]) => {
    const key = combo.join('-');
    switch (key) {
      // Horizontal Rows
      case '0-1-2':
        return { x1: '8%', y1: '16.66%', x2: '92%', y2: '16.66%' };
      case '3-4-5':
        return { x1: '8%', y1: '50%', x2: '92%', y2: '50%' };
      case '6-7-8':
        return { x1: '8%', y1: '83.33%', x2: '92%', y2: '83.33%' };
      // Vertical Columns
      case '0-3-6':
        return { x1: '16.66%', y1: '8%', x2: '16.66%', y2: '92%' };
      case '1-4-7':
        return { x1: '50%', y1: '8%', x2: '50%', y2: '92%' };
      case '2-5-8':
        return { x1: '83.33%', y1: '8%', x2: '83.33%', y2: '92%' };
      // Diagonals
      case '0-4-8':
        return { x1: '10%', y1: '10%', x2: '90%', y2: '90%' };
      case '2-4-6':
        return { x1: '90%', y1: '10%', x2: '10%', y2: '90%' };
      default:
        return null;
    }
  };

  const strikeCoords = winInfo ? getStrikeLineStyle(winInfo.combination) : null;
  const isWinningCell = (idx: number) => winInfo?.combination.includes(idx);

  return (
    <div className="relative w-full max-w-[310px] xs:max-w-[340px] sm:max-w-[370px] md:max-w-[390px] aspect-square mx-auto p-2.5 sm:p-3.5 bg-neutral-900/95 rounded-2xl sm:rounded-3xl border border-neutral-800 shadow-2xl backdrop-blur-xl touch-manipulation">
      {/* 3x3 Grid */}
      <div className="grid grid-cols-3 grid-rows-3 gap-2 sm:gap-2.5 w-full h-full">
        {board.map((cell, index) => {
          const isWinner = isWinningCell(index);
          const isInteractive = !cell && !disabled;

          return (
            <button
              key={index}
              id={`cell-${index}`}
              onClick={() => onCellClick(index)}
              disabled={!isInteractive}
              aria-label={`Casa ${index + 1}: ${cell || 'vazia'}`}
              className={`relative flex items-center justify-center rounded-xl sm:rounded-2xl transition-all duration-200 select-none group min-h-[64px] sm:min-h-[76px]
                ${
                  cell === null
                    ? 'bg-neutral-800/60 hover:bg-neutral-800 hover:border-blue-500/40 border border-neutral-700/40 active:scale-95 cursor-pointer'
                    : isWinner
                    ? cell === humanPlayer
                      ? 'bg-blue-600/30 border-2 border-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.5)]'
                      : 'bg-rose-600/30 border-2 border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.5)]'
                    : 'bg-neutral-800/90 border border-neutral-700/60 cursor-default'
                }
                ${disabled && !cell ? 'cursor-not-allowed opacity-75' : ''}
              `}
            >
              {/* Ghost preview on hover for human player turn */}
              {isInteractive && (
                <span className="absolute text-neutral-600/30 font-black text-3xl sm:text-5xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  {humanPlayer}
                </span>
              )}

              {/* Number key helper badge for desktop/PC (subtle in corner) */}
              {cell === null && (
                <span className="absolute top-1.5 right-2 text-[9px] font-mono text-neutral-600 opacity-0 sm:group-hover:opacity-60 transition-opacity hidden sm:inline">
                  {index + 1}
                </span>
              )}

              {/* Render Mark with Motion */}
              <AnimatePresence>
                {cell === 'X' && (
                  <motion.svg
                    initial={{ scale: 0, rotate: -45, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                    viewBox="0 0 100 100"
                    className="w-12 h-12 xs:w-14 xs:h-14 sm:w-16 sm:h-16"
                  >
                    <motion.line
                      x1="22"
                      y1="22"
                      x2="78"
                      y2="78"
                      stroke={cell === humanPlayer ? '#60a5fa' : '#f43f5e'}
                      strokeWidth="12"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.22 }}
                    />
                    <motion.line
                      x1="78"
                      y1="22"
                      x2="22"
                      y2="78"
                      stroke={cell === humanPlayer ? '#60a5fa' : '#f43f5e'}
                      strokeWidth="12"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.22, delay: 0.08 }}
                    />
                  </motion.svg>
                )}

                {cell === 'O' && (
                  <motion.svg
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                    viewBox="0 0 100 100"
                    className="w-12 h-12 xs:w-14 xs:h-14 sm:w-16 sm:h-16"
                  >
                    <motion.circle
                      cx="50"
                      cy="50"
                      r="30"
                      fill="none"
                      stroke={cell === humanPlayer ? '#60a5fa' : '#f43f5e'}
                      strokeWidth="11"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.28 }}
                    />
                  </motion.svg>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>

      {/* Winning Strike Animated SVG Overlay */}
      {strikeCoords && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-20 p-2.5 sm:p-3.5"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <motion.line
            x1={strikeCoords.x1}
            y1={strikeCoords.y1}
            x2={strikeCoords.x2}
            y2={strikeCoords.y2}
            stroke={winInfo?.winner === humanPlayer ? '#60a5fa' : '#f43f5e'}
            strokeWidth="4"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            style={{
              filter: `drop-shadow(0 0 10px ${
                winInfo?.winner === humanPlayer ? 'rgba(59,130,246,0.9)' : 'rgba(244,63,94,0.9)'
              })`,
            }}
          />
        </svg>
      )}
    </div>
  );
};
