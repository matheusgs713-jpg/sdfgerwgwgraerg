import React from 'react';
import { Coins, ArrowUpRight } from 'lucide-react';
import { BetConfig } from '../types';

interface BettingBarProps {
  betConfig: BetConfig;
  onChangeBet: (config: BetConfig) => void;
  userBalance: number;
  inProgress: boolean;
  onOpenDeposit: () => void;
}

export const BettingBar: React.FC<BettingBarProps> = ({
  betConfig,
  onChangeBet,
  userBalance,
  inProgress,
  onOpenDeposit,
}) => {
  const betAmounts = [1, 5, 10, 20, 50, 100];

  const handleSelectAmount = (amt: number) => {
    if (inProgress) return;
    onChangeBet({
      amount: amt,
      multiplier: 2.0,
      potentialWin: Number((amt * 2.0).toFixed(2)),
    });
  };

  const isBalanceLow = userBalance < betConfig.amount;

  return (
    <div className="w-full bg-neutral-900/90 border border-neutral-800 rounded-3xl p-3.5 sm:p-4 shadow-xl mb-4 text-neutral-200">
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-neutral-100 flex items-center gap-1.5">
              <span>Valor da Aposta</span>
              {inProgress && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 font-semibold">
                  Em Rodada
                </span>
              )}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-400 font-mono">
            Retorno: <strong className="text-emerald-400">2.00x</strong>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {betAmounts.map((amt) => (
          <button
            key={amt}
            type="button"
            disabled={inProgress}
            onClick={() => handleSelectAmount(amt)}
            className={`flex-1 py-2 px-2 rounded-xl text-xs font-bold font-mono transition border cursor-pointer disabled:opacity-50 ${
              betConfig.amount === amt
                ? 'bg-emerald-500 text-neutral-950 border-emerald-400 font-black shadow-md'
                : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:bg-neutral-800'
            }`}
          >
            R$ {amt}
          </button>
        ))}
      </div>

      {isBalanceLow && (
        <div className="mt-3 p-2 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-between text-xs text-rose-300">
          <span>Saldo insuficiente para esta aposta.</span>
          <button
            type="button"
            onClick={onOpenDeposit}
            className="px-2 py-1 bg-emerald-500 text-neutral-950 font-bold rounded-lg text-[11px] flex items-center gap-1"
          >
            Depositar <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
};
