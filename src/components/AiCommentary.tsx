import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Terminal } from 'lucide-react';
import { GameStatus } from '../types';

interface AiCommentaryProps {
  comment: string;
  gameStatus: GameStatus;
  isAiThinking: boolean;
}

export const AiCommentary: React.FC<AiCommentaryProps> = ({
  comment,
  gameStatus,
  isAiThinking,
}) => {
  return (
    <div className="w-full max-w-md mx-auto mt-4">
      <div className="flex items-center gap-2.5 px-4 py-3 bg-neutral-900/80 border border-neutral-800 rounded-2xl backdrop-blur-md">
        <div className="p-2 rounded-xl bg-neutral-950 text-emerald-400 shrink-0 border border-neutral-800">
          {isAiThinking ? (
            <Terminal className="w-4 h-4 animate-pulse text-amber-400" />
          ) : (
            <Sparkles className="w-4 h-4 text-emerald-400" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-bold tracking-wider uppercase text-neutral-400">
            {isAiThinking ? 'Analisando Tabuleiro' : 'Análise da Partida'}
          </div>
          <AnimatePresence mode="wait">
            <motion.p
              key={comment}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.2 }}
              className={`text-xs sm:text-sm font-medium leading-snug truncate sm:whitespace-normal ${
                gameStatus === 'ai_won'
                  ? 'text-rose-300'
                  : gameStatus === 'draw'
                  ? 'text-amber-300'
                  : gameStatus === 'player_won'
                  ? 'text-emerald-300'
                  : 'text-neutral-200'
              }`}
            >
              {comment}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
