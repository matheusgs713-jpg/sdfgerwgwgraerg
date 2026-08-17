import React, { useState, useEffect, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  FileText,
  DollarSign,
  Share2,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { WithdrawalRecord } from '../../types/admin';

interface WithdrawalsViewProps {
  initialWithdrawalId?: string;
}

export function WithdrawalsView({ initialWithdrawalId }: WithdrawalsViewProps) {
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  // Action Modal
  const [selectedWd, setSelectedWd] = useState<WithdrawalRecord | null>(null);
  const [actionType, setActionType] = useState<'aprovar' | 'recusar' | 'em_analise'>('aprovar');
  const [adminNotes, setAdminNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchWithdrawals = async () => {
    setLoading(true);
    try {
      const data = await AdminApi.getWithdrawals({
        search: search.trim() || undefined,
        status: statusFilter !== 'todos' ? statusFilter : undefined,
      });
      setWithdrawals(data.withdrawals);
      setPendingCount(data.pendingCount);
      setPendingTotal(data.pendingTotal);

      if (initialWithdrawalId) {
        const found = data.withdrawals.find((w) => w.id === initialWithdrawalId);
        if (found) setSelectedWd(found);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWithdrawals();
  }, [search, statusFilter]);

  const handleExecuteAction = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedWd) return;
    setActionLoading(true);

    try {
      const updated = await AdminApi.processWithdrawal(selectedWd.id, actionType, adminNotes);
      setWithdrawals((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      setSelectedWd(null);
      setAdminNotes('');
      fetchWithdrawals();
    } catch (err: any) {
      alert(err.message || 'Erro ao processar saque');
    } finally {
      setActionLoading(false);
    }
  };

  const copyPixKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const formatCurrency = (v: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  };

  const pendingWithdrawalsList = withdrawals.filter((w) => w.status === 'pendente' || w.status === 'em_analise');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ArrowUpRight className="w-5 h-5 text-rose-400" />
            Fila de Saques & Transferências PIX
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Processamento manual e automatizado com controle de auditoria e liberação financeira
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs font-mono">
            <span className="text-amber-400 font-bold">{pendingCount} Pendentes</span>
            <span className="text-slate-400 ml-1.5">({formatCurrency(pendingTotal)})</span>
          </div>
        </div>
      </div>

      {/* Pending Highlight Banner */}
      {pendingWithdrawalsList.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-900 border border-amber-500/30 p-4 rounded-2xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
              <Clock className="w-4 h-4 animate-pulse" />
              Fila Prioritária de Saques Aguardando Liberação ({pendingWithdrawalsList.length})
            </div>
            <span className="text-[11px] text-slate-400">Verifique chaves PIX e saldo do usuário</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingWithdrawalsList.slice(0, 3).map((w) => (
              <div key={w.id} className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">{w.userName}</span>
                    <span className="text-emerald-400 font-mono font-bold text-sm">
                      {formatCurrency(w.amount)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-1 flex items-center justify-between">
                    <span>Chave {w.pixType}: {w.pixKey}</span>
                    <button
                      onClick={() => copyPixKey(w.pixKey)}
                      className="p-1 hover:text-white text-slate-500"
                      title="Copiar Chave PIX"
                    >
                      {copiedKey === w.pixKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500 font-mono">
                    {new Date(w.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <button
                    onClick={() => {
                      setSelectedWd(w);
                      setActionType('aprovar');
                    }}
                    className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded-lg transition-colors cursor-pointer"
                  >
                    Analisar / Pagar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por usuário, telefone, chave PIX ou ID do saque..."
            className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-rose-500 transition-colors"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-rose-500"
        >
          <option value="todos">Todos os Status</option>
          <option value="pendente">Pendente</option>
          <option value="em_analise">Em Análise</option>
          <option value="pago">Pago / Aprovado</option>
          <option value="recusado">Recusado</option>
        </select>
      </div>

      {/* Withdrawals Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">ID</th>
                <th className="py-3.5 px-4">Usuário</th>
                <th className="py-3.5 px-4 text-right">Valor Solicitado</th>
                <th className="py-3.5 px-4">Chave PIX / Destino</th>
                <th className="py-3.5 px-4">Divulgador</th>
                <th className="py-3.5 px-4">Data / Hora</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-rose-400 mb-2" />
                    Carregando saques...
                  </td>
                </tr>
              ) : withdrawals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Nenhum saque encontrado.
                  </td>
                </tr>
              ) : (
                withdrawals.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-800/40 transition-colors font-mono">
                    <td className="py-3.5 px-4 font-bold text-white text-[11px]">{w.id}</td>
                    <td className="py-3.5 px-4 font-sans">
                      <div className="font-semibold text-slate-200">{w.userName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{w.userPhone}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-rose-400 text-sm">
                      {formatCurrency(w.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="text-white font-medium">{w.pixKey}</span>
                        <button
                          onClick={() => copyPixKey(w.pixKey)}
                          className="p-1 hover:text-white text-slate-500"
                          title="Copiar Chave PIX"
                        >
                          {copiedKey === w.pixKey ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase font-sans">Tipo: {w.pixType}</div>
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      {w.affiliateName ? (
                        <span className="text-amber-400 text-[11px] flex items-center gap-1">
                          <Share2 className="w-2.5 h-2.5" />
                          {w.affiliateName}
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">Direto</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                      {new Date(w.createdAt).toLocaleDateString('pt-BR')}
                      <div className="text-[10px] text-slate-500">
                        {new Date(w.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-mono uppercase font-bold border ${
                          w.status === 'pago'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : w.status === 'pendente'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : w.status === 'em_analise'
                            ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {w.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      <button
                        onClick={() => setSelectedWd(w)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 transition-colors cursor-pointer"
                      >
                        Gerenciar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action / Detail Modal */}
      {selectedWd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
                Processamento do Saque #{selectedWd.id}
              </h3>
              <button onClick={() => setSelectedWd(null)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            {/* Quick Details Box */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Usuário Solicitante:</span>
                <span className="text-white font-bold">{selectedWd.userName} ({selectedWd.userPhone})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Valor Solicitado:</span>
                <span className="text-rose-400 font-bold text-sm">{formatCurrency(selectedWd.amount)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-sans">Chave PIX Destino ({selectedWd.pixType}):</span>
                <span className="text-white bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                  {selectedWd.pixKey}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Status Atual:</span>
                <span className="uppercase text-amber-400">{selectedWd.status}</span>
              </div>
            </div>

            <form onSubmit={handleExecuteAction} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Ação Financeira
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setActionType('aprovar')}
                    className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                      actionType === 'aprovar'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    Aprovar / Pagar
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionType('em_analise')}
                    className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                      actionType === 'em_analise'
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    Em Análise
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionType('recusar')}
                    className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                      actionType === 'recusar'
                        ? 'bg-rose-600 text-white border-rose-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    Recusar & Devolver
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Observação Administrativa / Justificativa (Auditada)
                </label>
                <textarea
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Ex: Saque aprovado via PIX / Chave inválida / Rollover não cumprido..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedWd(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className={`px-4 py-2 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 ${
                    actionType === 'aprovar'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : actionType === 'recusar'
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
                >
                  {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirmar Ação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
