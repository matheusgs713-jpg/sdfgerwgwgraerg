import React from 'react';
import { Volume2, VolumeX, HelpCircle, Settings2, Dices } from 'lucide-react';
import { Player } from '../types';

interface GameControlsProps {
  humanPlayer: Player;
  onToggleSymbol: (symbol: Player) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenHowToPlay: () => void;
  inProgress: boolean;
}

export const GameControls: React.FC<GameControlsProps> = ({
  humanPlayer,
  onToggleSymbol,
  soundEnabled,
  onToggleSound,
  onOpenHowToPlay,
  inProgress,
}) => {
  return (
    <div className="w-full mx-auto flex flex-col gap-2.5">
      {/* Settings Panel */}
      <div className="p-3.5 bg-neutral-900/90 border border-neutral-800 rounded-3xl backdrop-blur-md">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-neutral-800">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-300">
            <Settings2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Configurações</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id="btn-rules-header-help"
              type="button"
              onClick={onOpenHowToPlay}
              className="px-2.5 py-1 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-emerald-400 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>Como Jogar</span>
            </button>

            <button
              id="btn-toggle-sound"
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Silenciar som' : 'Ativar som'}
              className="p-1.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white transition cursor-pointer"
              aria-label="Controle de Som"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-neutral-500" />
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          {/* Symbol Selector */}
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-neutral-400 font-medium">Seu Símbolo:</span>
            <div className="flex bg-neutral-950 p-1 rounded-xl border border-neutral-800">
              <button
                id="btn-select-x"
                type="button"
                disabled={inProgress}
                onClick={() => onToggleSymbol('X')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition text-center min-h-[32px] flex items-center justify-center cursor-pointer disabled:opacity-50 ${
                  humanPlayer === 'X'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                X
              </button>
              <button
                id="btn-select-o"
                type="button"
                disabled={inProgress}
                onClick={() => onToggleSymbol('O')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition text-center min-h-[32px] flex items-center justify-center cursor-pointer disabled:opacity-50 ${
                  humanPlayer === 'O'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                O
              </button>
            </div>
          </div>

          {/* First Move Fixed as Random Draw */}
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-neutral-400 font-medium flex items-center justify-between">
              <span>Primeiro Lance:</span>
              <span className="text-[10px] text-amber-400 font-mono">50% / 50%</span>
            </span>
            <div className="flex items-center justify-center gap-1.5 bg-neutral-950 py-2 px-2.5 rounded-xl border border-neutral-800 text-neutral-300 font-medium text-xs min-h-[40px]">
              <Dices className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-spin-slow" />
              <span className="font-bold text-amber-400">Sorteio Aleatório</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
