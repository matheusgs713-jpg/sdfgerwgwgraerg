import React, { useState, useEffect } from 'react';
import { 
  Wallet, 
  ArrowUpRight, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  ShieldCheck, 
  DollarSign, 
  Info,
  Send,
  Plus
} from 'lucide-react';
import { InfluencerApi } from '../../lib/influencerApi';
import { InfluencerWithdrawalItem, InfluencerProfile } from '../../types/influencer';

interface InfluencerWithdrawalsViewProps {
  profile: InfluencerProfile;
  onBalanceUpdated?: (newBalance: number) => void;
}

export const InfluencerWithdrawalsView: React.FC<InfluencerWithdrawalsViewProps> = ({
  profile,
  onBalanceUpdated,
}) => {
  const [withdrawals, setWithdrawals] = useState<InfluencerWithdrawalItem[]>([]);
  const [availableBalance, setAvailableBalance] = useState<number>(profile.availableBalance || 0);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Form State
  const [amount, setAmount] = useState('');
  const [pixKey, setPixKey] = useState(profile.pixKey || '');
  const [pixType, setPixType] = useState(profile.pixType || 'CPF');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const fetchWithdrawals = async () => {
    setLoading(true);
    try {
      const res = await InfluencerApi.getWithdrawals();
      setWithdrawals(res.withdrawals || []);
      if (res.availableBalance !== undefined) {
        setAvailableBalance(res.availableBalance);
        if (onBalanceUpdated) onBalanceUpdated(res.availableBalance);
      }
    } catch (err) {
      console.error('Error fetching influencer withdrawals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWithdrawals();
  }, []);

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amount.replace(',', '.'));

    if (isNaN(val) || val <= 0) {
      setFormError('Informe um valor válido para o saque.');
      return;
    }

    if (val < 20) {
      setFormError('O valor mínimo para solicitação de saque é de R$ 20,00.');
      return;
    }

    if (val > availableBalance) {
      setFormError(`Saldo insuficiente. Seu saldo disponível é de R$ ${availableBalance.toFixed(2)}.`);
      return;
    }

    if (!pixKey.trim()) {
      setFormError('Informe sua chave PIX para transferência.');
      return;
    }

    setFormLoading(true);
    setFormError(null);

    try {
      const res = await InfluencerApi.requestWithdrawal(val, pixKey.trim(), pixType);
      setFormSuccess(res.message || 'Solicitação de saque enviada com sucesso!');
      setAmount('');
      if (res.newAvailableBalance !== undefined) {
        setAvailableBalance(res.newAvailableBalance);
        if (onBalanceUpdated) onBalanceUpdated(res.newAvailableBalance);
      }
      setTimeout(() => {
        fetchWithdrawals();
        setShowModal(false);
        setFormSuccess(null);
      }, 1800);
    } catch (err: any) {
      setFormError(err.message || 'Erro ao processar solicitação de saque.');
    } finally {
      setFormLoading(false);
    }
  };

  const setQuickAmount = (percentage: number) => {
    const calculated = (availableBalance * percentage).toFixed(2);
    setAmount(calculated);
    setFormError(null);
  };

  const formatCurrency = (val?: number) => {
    return (val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const totalPaid = withdrawals
    .filter((w) => w.status === 'pago')
    .reduce((s, w) => s + w.amount, 0);

  const totalPending = withdrawals
    .filter((w) => w.status === 'pendente')
    .reduce((s, w) => s + w.amount, 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <Wallet className="w-6 h-6 text-emerald-400" />
            <span>Meus Saques & Carteira PIX</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Solicite o resgate das suas comissões aprovadas via PIX instantâneo
          </p>
        </div>

        <button
          onClick={() => {
            setFormError(null);
            setFormSuccess(null);
            setShowModal(true);
          }}
          disabled={availableBalance < 20}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/25 flex items-center space-x-2 transition transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Solicitar Novo Saque</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-950/40 border border-emerald-500/40 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Saldo Disponível para Saque</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <h2 className="text-3xl font-extrabold text-white mt-2 tracking-tight">
            {formatCurrency(availableBalance)}
          </h2>
          <p className="text-[11px] text-emerald-400/80 mt-1 flex items-center">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Mínimo para saque: R$ 20,00
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Saques em Análise</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <h2 className="text-3xl font-extrabold text-white mt-2 tracking-tight">
            {formatCurrency(totalPending)}
          </h2>
          <p className="text-[11px] text-slate-400 mt-1">
            {withdrawals.filter((w) => w.status === 'pendente').length} solicitação(ões) em processamento
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-400">Total Já Liquidado</span>
            <CheckCircle2 className="w-4 h-4 text-teal-400" />
          </div>
          <h2 className="text-3xl font-extrabold text-white mt-2 tracking-tight">
            {formatCurrency(totalPaid)}
          </h2>
          <p className="text-[11px] text-slate-400 mt-1">
            Transferido para sua chave PIX cadastrada
          </p>
        </div>

      </div>

      {/* Withdrawals History Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden space-y-3">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white tracking-tight">Histórico de Solicitações de Saque</h3>
          <span className="text-xs text-slate-400">{withdrawals.length} registros</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">ID do Saque</th>
                <th className="py-3.5 px-4">Data Solicitação</th>
                <th className="py-3.5 px-4">Chave PIX / Tipo</th>
                <th className="py-3.5 px-4 text-right">Valor Solicitado</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Comprovante / Notas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Carregando histórico de saques...
                  </td>
                </tr>
              ) : withdrawals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Nenhum saque solicitado até o momento.
                  </td>
                </tr>
              ) : (
                withdrawals.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-300">
                      {w.id}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">
                      {new Date(w.requestedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div>
                        <span className="font-mono text-white text-xs">{w.pixKey}</span>
                        <span className="block text-[10px] text-slate-400 font-semibold">({w.pixType})</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-white text-sm">
                      {formatCurrency(w.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      {w.status === 'pago' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Pago / Liquidado
                        </span>
                      ) : w.status === 'pendente' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <Clock className="w-3 h-3 mr-1" />
                          Em Análise
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          <XCircle className="w-3 h-3 mr-1" />
                          Recusado
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px] max-w-xs truncate">
                      {w.txId ? (
                        <span className="font-mono text-emerald-400 font-medium">TX: {w.txId}</span>
                      ) : (
                        w.adminNotes || '—'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request Withdrawal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5 relative">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Solicitar Saque de Comissões</h3>
                  <p className="text-xs text-slate-400">Transferência via chave PIX</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleRequestWithdrawal} className="space-y-4">
              
              {/* Saldo info */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Saldo Disponível:</span>
                <span className="font-extrabold text-emerald-400">{formatCurrency(availableBalance)}</span>
              </div>

              {/* Amount input */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Valor a Sacar (R$)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-500 text-sm">
                    R$
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="20"
                    max={availableBalance}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0,00"
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm font-bold text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Quick percentage buttons */}
                <div className="flex items-center space-x-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setQuickAmount(0.25)}
                    className="flex-1 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition"
                  >
                    25%
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickAmount(0.5)}
                    className="flex-1 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickAmount(1)}
                    className="flex-1 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[11px] font-bold transition"
                  >
                    100% (Tudo)
                  </button>
                </div>
              </div>

              {/* Pix Key Type */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Tipo de Chave PIX
                  </label>
                  <select
                    value={pixType}
                    onChange={(e) => setPixType(e.target.value as any)}
                    className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="CPF">CPF</option>
                    <option value="CNPJ">CNPJ</option>
                    <option value="EMAIL">E-mail</option>
                    <option value="TELEFONE">Telefone</option>
                    <option value="ALEATORIA">Chave Aleatória</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Chave PIX
                  </label>
                  <input
                    type="text"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    placeholder="Sua chave..."
                    required
                    className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-400 space-y-1">
                <div className="flex items-center text-slate-300 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 mr-1" />
                  Garantia de Liquidação
                </div>
                <p>Os saques de afiliados são processados automaticamente para a chave informada em até poucos minutos após aprovação financeira.</p>
              </div>

              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={formLoading || availableBalance < 20}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-xs font-bold hover:from-emerald-400 hover:to-teal-400 flex items-center justify-center space-x-1.5 disabled:opacity-50"
                >
                  {formLoading ? (
                    <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Confirmar Saque</span>
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
};