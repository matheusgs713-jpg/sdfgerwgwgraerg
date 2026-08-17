import React, { useState, useEffect } from 'react';
import {
  Percent,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  DollarSign,
  Share2,
  CreditCard,
  Send,
  Loader2,
  AlertCircle,
  Sliders,
} from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { CommissionRecord } from '../../types/admin';

export function CommissionsView() {
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('todos');
  const [search, setSearch] = useState('');

  const [payingId, setPayingId] = useState<string | null>(null);

  const fetchCommissions = async () => {
    setLoading(true);
    try {
      const data = await AdminApi.getCommissions({
        status: statusFilter !== 'todos' ? statusFilter : undefined,
      });
      setCommissions(data.commissions);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommissions();
  }, [statusFilter]);

  const handlePayCommission = async (commId: string) => {
    const pixTx = prompt('Informe o ID da transferência / comprovante PIX:');
    if (!pixTx) return;
    setPayingId(commId);

    try {
      const updated = await AdminApi.payCommission(commId, pixTx);
      setCommissions((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err: any) {
      alert(err.message || 'Erro ao pagar comissão');
    } finally {
      setPayingId(null);
    }
  };

  const formatCurrency = (v: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  };

  const getAmount = (c: any) => c.commissionAmount ?? c.amount ?? 0;
  const getRate = (c: any) => c.rateApplied ?? c.rate ?? 0;
  const getModel = (c: any) => c.type ?? c.model ?? 'revshare';

  const totalGenerated = commissions.reduce((acc, c) => acc + getAmount(c), 0);
  const totalPending = commissions.filter((c) => c.status === 'pendente' || c.status === 'aprovada').reduce((acc, c) => acc + getAmount(c), 0);
  const totalPaid = commissions.filter((c) => c.status === 'paga' || (c.status as any) === 'pago').reduce((acc, c) => acc + getAmount(c), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Percent className="w-5 h-5 text-amber-400" />
            Gestão de Comissões & Repasses de Divulgadores
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Controle financeiro de RevShare e CPA gerados automaticamente em cada aposta e depósito
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 bg-slate-950 rounded-xl border border-slate-800 text-xs font-mono">
            <span className="text-slate-400">Pendente de Repasse: </span>
            <span className="text-rose-400 font-bold">{formatCurrency(totalPending)}</span>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 uppercase font-semibold">Total em Comissões Geradas</div>
          <div className="text-2xl font-bold text-white font-mono mt-1">{formatCurrency(totalGenerated)}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{commissions.length} registros contábeis</div>
        </div>

        <div className="bg-slate-900 border border-amber-500/30 bg-gradient-to-b from-amber-500/5 to-transparent p-4 rounded-2xl">
          <div className="text-xs text-amber-400 uppercase font-semibold">Comissões Pendentes (A Pagar)</div>
          <div className="text-2xl font-bold text-amber-400 font-mono mt-1">{formatCurrency(totalPending)}</div>
          <div className="text-[11px] text-amber-300/80 mt-0.5">Aguardando transferência</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs text-slate-400 uppercase font-semibold">Comissões Já Liquidadas</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono mt-1">{formatCurrency(totalPaid)}</div>
          <div className="text-[11px] text-emerald-500 mt-0.5">Pagas via PIX aos afiliados</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-amber-500"
        >
          <option value="todos">Todos os Status</option>
          <option value="pendente">Pendente</option>
          <option value="aprovada">Aprovada</option>
          <option value="paga">Paga</option>
          <option value="cancelada">Cancelada</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">ID</th>
                <th className="py-3.5 px-4">Divulgador</th>
                <th className="py-3.5 px-4">Usuário Referenciado</th>
                <th className="py-3.5 px-4">Tipo / Modelo</th>
                <th className="py-3.5 px-4 text-right">Base de Cálculo</th>
                <th className="py-3.5 px-4 text-right">Comissão Devida</th>
                <th className="py-3.5 px-4">Data de Criação</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-amber-400 mb-2" />
                    Carregando comissões...
                  </td>
                </tr>
              ) : commissions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Nenhuma comissão registrada.
                  </td>
                </tr>
              ) : (
                commissions.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-white text-[11px]">{c.id}</td>
                    <td className="py-3.5 px-4 font-sans font-semibold text-slate-200">
                      {c.affiliateName}
                    </td>
                    <td className="py-3.5 px-4 font-sans text-slate-300">{c.userName}</td>
                    <td className="py-3.5 px-4 font-sans">
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px] uppercase font-bold">
                        {getModel(c)} ({getRate(c)}%)
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-400">
                      {formatCurrency(c.baseAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-amber-400 text-sm">
                      {formatCurrency(getAmount(c))}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                      {new Date(c.createdAt).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border ${
                          c.status === 'paga' || (c.status as any) === 'pago'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : c.status === 'pendente'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      {(c.status === 'pendente' || c.status === 'aprovada') && (
                        <button
                          onClick={() => handlePayCommission(c.id)}
                          disabled={payingId === c.id}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 mx-auto transition-colors cursor-pointer"
                        >
                          {payingId === c.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          Pagar PIX
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
