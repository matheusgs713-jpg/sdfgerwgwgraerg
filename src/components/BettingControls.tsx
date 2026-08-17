import React, { useState, useEffect } from 'react';
import { Minus, Plus, Coins, ArrowUpRight, ShieldAlert, Loader2, Sparkles } from 'lucide-react';
import { BetConfig } from '../types';

interface BettingControlsProps {
  betConfig: BetConfig;
  onChangeAmount: (amount: number) => void;
  userBalance: number;
  inProgress: boolean;
  isStartingRound: boolean;
  onStartRound: () => void;
  onOpenDeposit: () => void;
}

export const BettingControls: React.FC<BettingControlsProps> = ({
  betConfig,
  onChangeAmount,
  userBalance,
  inProgress,
  isStartingRound,
  onStartRound,
  onOpenDeposit,
}) => {
  const quickAmounts = [1, 5, 10, 20, 50, 100];
  
  // Local string state to allow smooth typing in input
  const [inputValue, setInputValue] = useState<string>(String(betConfig.amount || 10));

  // Sync internal input string when external amount changes (e.g. clicking quick buttons)
  useEffect(() => {
    setInputValue(String(betConfig.amount));
  }, [betConfig.amount]);

  const currentAmount = Number(betConfig.amount) || 0;
  const isInsufficientBalance = userBalance < currentAmount;

  const winReturn = Number((currentAmount * 2.0).toFixed(2));
  const drawReturn = Number((currentAmount * 0.9).toFixed(2));
  const netProfit = Number((currentAmount * 1.0).toFixed(2));

  const updateAmount = (val: number) => {
    if (inProgress || isStartingRound) return;
    const clamped = Math.max(1, Math.min(500, Number(val.toFixed(2))));
    onChangeAmount(clamped);
    setInputValue(String(clamped));
  };

  const handleStepAmount = (delta: number) => {
    updateAmount(currentAmount + delta);
  };

  const handleMultiply = (factor: number) => {
    updateAmount(currentAmount * factor);
  };

  const handleMaxAmount = () => {
    const maxPossible = Math.min(500, Math.max(1, Math.floor(userBalance)));
    updateAmount(maxPossible);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (inProgress || isStartingRound) return;
    const raw = e.target.value;
    setInputValue(raw);
    const parsed = parseFloat(raw.replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed) && parsed > 0) {
      const clamped = Math.min(500, parsed);
      onChangeAmount(clamped);
    }
  };

  const handleInputBlur = () => {
    const parsed = parseFloat(inputValue.replace(/[^0-9.]/g, ''));
    if (isNaN(parsed) || parsed < 1) {
      updateAmount(1);
    } else {
      updateAmount(Math.min(500, parsed));
    }
  };

  return (
    <div className="w-full bg-neutral-900/90 border border-neutral-800 rounded-3xl p-4 sm:p-5 shadow-2xl backdrop-blur-xl text-neutral-200">
      {/* Primary Action Button: "JOGAR AGORA — R$ X,XX" (Positioned directly below the GameBoard) */}
      <div className="mb-4">
        {isInsufficientBalance ? (
          <div className="space-y-2">
            <div className="w-full py-2.5 px-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                Saldo insuficiente para esta aposta.
              </span>
              <span className="font-mono font-bold">R$ {userBalance.toFixed(2)}</span>
            </div>

            <button
              id="btn-deposit-insufficient-bet"
              type="button"
              onClick={onOpenDeposit}
              className="w-full py-3.5 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-black text-sm sm:text-base transition-all shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>DEPOSITAR AGORA</span>
              <ArrowUpRight className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        ) : (
          <button
            id="btn-main-play-bet"
            type="button"
            disabled={inProgress || isStartingRound || currentAmount <= 0}
            onClick={onStartRound}
            className={`w-full py-4 px-5 rounded-2xl font-black text-sm sm:text-base transition-all flex items-center justify-center gap-2 cursor-pointer select-none ${
              inProgress
                ? 'bg-neutral-800 text-neutral-400 border border-neutral-700 cursor-not-allowed opacity-80'
                : isStartingRound
                ? 'bg-emerald-600 text-white cursor-wait opacity-90'
                : 'bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-neutral-950 shadow-xl shadow-emerald-500/30 hover:scale-[1.01] active:scale-[0.99]'
            }`}
          >
            {isStartingRound ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>CONFIRMANDO APOSTA...</span>
              </>
            ) : inProgress ? (
              <span>RODADA EM ANDAMENTO</span>
            ) : (
              <>
                <span>JOGAR AGORA — R$ {currentAmount.toFixed(2)}</span>
                <ArrowUpRight className="w-4 h-4 stroke-[3]" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Title & Limits */}
      <div className="flex items-center justify-between gap-2 mb-3 pt-3 border-t border-neutral-800/80">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-neutral-100 uppercase tracking-wider">
              Valor da Aposta
            </h4>
          </div>
        </div>

        <span className="text-[11px] text-neutral-400 font-mono">
          Mín: R$ 1 • Máx: R$ 500
        </span>
      </div>

      {/* Main Input with [-] [+] controls */}
      <div className="flex items-center gap-2 mb-3">
        {/* Decrement Button */}
        <button
          id="btn-bet-minus"
          type="button"
          disabled={inProgress || isStartingRound || currentAmount <= 1}
          onClick={() => handleStepAmount(-1)}
          className="w-12 h-12 flex items-center justify-center rounded-2xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white font-bold text-lg transition disabled:opacity-40 cursor-pointer shrink-0"
          title="Diminuir R$ 1,00"
        >
          <Minus className="w-5 h-5" />
        </button>

        {/* Amount Input Display */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-neutral-400 font-bold text-sm">
            R$
          </div>
          <input
            id="input-bet-amount"
            type="text"
            inputMode="decimal"
            disabled={inProgress || isStartingRound}
            value={inputValue}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            className="w-full pl-11 pr-4 py-3 bg-neutral-950 border border-neutral-800 rounded-2xl text-neutral-100 font-mono font-black text-lg sm:text-xl text-center focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition disabled:opacity-70"
            placeholder="10"
          />
        </div>

        {/* Increment Button */}
        <button
          id="btn-bet-plus"
          type="button"
          disabled={inProgress || isStartingRound || currentAmount >= 500}
          onClick={() => handleStepAmount(1)}
          className="w-12 h-12 flex items-center justify-center rounded-2xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white font-bold text-lg transition disabled:opacity-40 cursor-pointer shrink-0"
          title="Aumentar R$ 1,00"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Amount Buttons */}
      <div className="grid grid-cols-6 gap-1.5 mb-2.5">
        {quickAmounts.map((amt) => (
          <button
            key={amt}
            id={`btn-quick-amount-${amt}`}
            type="button"
            disabled={inProgress || isStartingRound}
            onClick={() => updateAmount(amt)}
            className={`py-2 px-1 rounded-xl text-xs font-bold font-mono transition border cursor-pointer disabled:opacity-40 ${
              currentAmount === amt
                ? 'bg-emerald-500 text-neutral-950 border-emerald-400 font-black shadow-md shadow-emerald-500/20'
                : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-700 hover:bg-neutral-850'
            }`}
          >
            R$ {amt}
          </button>
        ))}
      </div>

      {/* Multiplier / Shortcuts (1/2, 2X, MAX) */}
      <div className="grid grid-cols-3 gap-2 mb-3.5">
        <button
          id="btn-shortcut-half"
          type="button"
          disabled={inProgress || isStartingRound || currentAmount <= 1}
          onClick={() => handleMultiply(0.5)}
          className="py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-[11px] font-bold text-neutral-300 hover:text-white transition disabled:opacity-40 cursor-pointer"
        >
          ½ (Metade)
        </button>

        <button
          id="btn-shortcut-double"
          type="button"
          disabled={inProgress || isStartingRound || currentAmount >= 250}
          onClick={() => handleMultiply(2)}
          className="py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-[11px] font-bold text-neutral-300 hover:text-white transition disabled:opacity-40 cursor-pointer"
        >
          2X (Dobro)
        </button>

        <button
          id="btn-shortcut-max"
          type="button"
          disabled={inProgress || isStartingRound || userBalance <= 0}
          onClick={handleMaxAmount}
          className="py-1.5 rounded-xl bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-[11px] font-bold text-emerald-400 hover:text-emerald-300 transition disabled:opacity-40 cursor-pointer"
        >
          MÁX
        </button>
      </div>

      {/* Confirmation & Return Summary - Live Dynamic Recalculation */}
      <div className="p-3 bg-neutral-950/80 rounded-2xl border border-neutral-800/80 text-xs space-y-2">
        <div className="flex items-center justify-between text-neutral-400">
          <span>Valor da aposta:</span>
          <span className="font-mono font-bold text-neutral-100 text-sm">
            R$ {currentAmount.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center justify-between text-neutral-400 pt-1 border-t border-neutral-800/60">
          <span className="text-emerald-400/90 font-medium flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Retorno potencial (Vitória • 2,0x):
          </span>
          <span className="font-mono font-black text-emerald-400 text-sm">
            R$ {winReturn.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center justify-between text-neutral-400">
          <span className="text-amber-400/90 font-medium">Retorno em caso de Empate (0.9x):</span>
          <span className="font-mono font-bold text-amber-300">
            R$ {drawReturn.toFixed(2)} <span className="text-[10px] text-neutral-400 font-normal">(90% do valor)</span>
          </span>
        </div>
      </div>
    </div>
  );
};
