import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ArrowUpRight, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react';
import { AuthUser } from '../types';
import { requestWithdrawal } from '../lib/supabaseClient';

interface WithdrawModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onBalanceUpdated: (newBalance: number) => void;
}

export const WithdrawModal = ({
  isOpen,
  onClose,
  user,
  onBalanceUpdated,
}: WithdrawModalProps) => {
  const [amount, setAmount] = useState<string>('50');
  const [pixType, setPixType] = useState<'CPF' | 'TELEFONE' | 'EMAIL' | 'CHAVE_ALEATORIA'>('CPF');
  const [pixKey, setPixKey] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numAmount = parseFloat(amount) || 0;
  const currentBalance = user?.balance || 0;

  const handleWithdraw = async () => {
    setError(null);
    if (!user) {
      setError('Faça login para solicitar um saque.');
      return;
    }
    if (numAmount < 10) {
      setError('O valor mínimo para saque via PIX é R$ 10,00.');
      return;
    }
    if (numAmount > currentBalance) {
      setError(`Saldo insuficiente. Você possui R$ ${currentBalance.toFixed(2)}.`);
      return;
    }
    if (!pixKey.trim()) {
      setError('Informe a sua Chave PIX.');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await requestWithdrawal({
        userId: user.id,
        userName: user.name || 'Jogador Velha Bet',
        userPhone: user.phone,
        amount: numAmount,
        pixKey: pixKey.trim(),
        pixType: pixType,
      });

      if (res.success) {
        setSuccess(true);
        const newBal = Math.max(0, currentBalance - numAmount);
        onBalanceUpdated(newBal);
        setTimeout(() => {
          setSuccess(false);
          setIsProcessing(false);
          onClose();
        }, 1800);
      } else {
        setError(res.error || 'Erro ao processar solicitação de saque.');
        setIsProcessing(false);
      }
    } catch (err: any) {
      setError(err?.message || 'Erro de conexão.');
      setIsProcessing(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            className="relative w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-neutral-100 my-auto"
          >
            {/* Close */}
            <button
              id="btn-close-withdraw-modal"
              onClick={onClose}
              className="absolute top-4 right-4 p-2 text-neutral-400 hover:text-white rounded-xl bg-neutral-800/80 hover:bg-neutral-700 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-400">
                <ArrowUpRight className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-100">Solicitar Saque PIX</h3>
                <p className="text-xs text-neutral-400">
                  Saldo Disponível: <strong className="text-emerald-400">R$ {currentBalance.toFixed(2)}</strong>
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2.5 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/40 animate-bounce">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="text-lg font-bold text-emerald-300">Solicitação Enviada!</h4>
                <p className="text-xs text-neutral-300">
                  Seu saque de R$ {numAmount.toFixed(2)} foi registrado e enviado para a Fila de Liberação no Painel Master.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    Valor a Sacar (R$):
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-xs font-bold text-neutral-400">
                      R$
                    </span>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="50.00"
                      className="w-full pl-10 pr-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-100 text-sm font-semibold focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    Tipo de Chave PIX:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['CPF', 'TELEFONE', 'EMAIL', 'CHAVE_ALEATORIA'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setPixType(t)}
                        className={`py-2 px-1 text-center rounded-xl text-[11px] font-bold transition border cursor-pointer ${
                          pixType === t
                            ? 'bg-amber-500 text-neutral-950 border-amber-400'
                            : 'bg-neutral-800/80 text-neutral-300 border-neutral-700 hover:border-neutral-600'
                        }`}
                      >
                        {t === 'CHAVE_ALEATORIA' ? 'ALEATÓRIA' : t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    Chave PIX Destino:
                  </label>
                  <input
                    type="text"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    placeholder={
                      pixType === 'CPF'
                        ? '000.000.000-00'
                        : pixType === 'TELEFONE'
                        ? '(11) 98765-4321'
                        : pixType === 'EMAIL'
                        ? 'seu.email@exemplo.com'
                        : 'Chave aleatória EVP'
                    }
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-100 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center gap-2 text-[11px] text-neutral-400 bg-neutral-800/40 p-2.5 rounded-xl border border-neutral-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Transferência direta via PIX para o titular da conta.</span>
                </div>

                <button
                  type="button"
                  onClick={handleWithdraw}
                  disabled={isProcessing || numAmount < 10 || numAmount > currentBalance}
                  className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-neutral-950 font-bold text-sm rounded-2xl transition shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing ? (
                    <div className="w-5 h-5 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span>Confirmar Solicitação de Saque</span>
                  )}
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
