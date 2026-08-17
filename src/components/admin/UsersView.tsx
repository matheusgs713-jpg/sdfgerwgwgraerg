import React, { useState, useEffect, type FormEvent } from 'react';
import {
  Users,
  Search,
  Filter,
  UserCheck,
  UserX,
  ShieldAlert,
  Edit3,
  DollarSign,
  ArrowDownRight,
  ArrowUpRight,
  History,
  Info,
  X,
  CheckCircle2,
  Calendar,
  Phone,
  Mail,
  Share2,
  Globe,
  PlusCircle,
  MinusCircle,
  Loader2,
} from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { PlatformUser, DepositRecord, WithdrawalRecord, BetRecord, AuditLogRecord } from '../../types/admin';

interface UsersViewProps {
  initialUserId?: string;
}

export function UsersView({ initialUserId }: UsersViewProps) {
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  // Selected User Modal
  const [selectedUser, setSelectedUser] = useState<PlatformUser | null>(null);
  const [userDetails, setUserDetails] = useState<{
    deposits: DepositRecord[];
    withdrawals: WithdrawalRecord[];
    bets: BetRecord[];
    logs: AuditLogRecord[];
  } | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activeTab, setActiveTab] = useState<'geral' | 'depositos' | 'saques' | 'apostas' | 'tracking' | 'logs'>('geral');

  // Balance Adjustment Modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustType, setAdjustType] = useState<'credit' | 'debit'>('credit');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await AdminApi.getUsers({
        search: search.trim() || undefined,
        status: statusFilter,
      });
      setUsers(data.users);
      if (initialUserId) {
        const found = data.users.find((u) => u.id === initialUserId);
        if (found) handleOpenDetails(found);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search, statusFilter]);

  const handleOpenDetails = async (user: PlatformUser) => {
    setSelectedUser(user);
    setLoadingDetails(true);
    setActiveTab('geral');
    try {
      const details = await AdminApi.getUserDetails(user.id);
      setUserDetails(details);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleUpdateStatus = async (newStatus: string) => {
    if (!selectedUser) return;
    try {
      const updated = await AdminApi.updateUserStatus(selectedUser.id, newStatus, `Alterado para ${newStatus} pelo painel`);
      setSelectedUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err: any) {
      alert(err.message || 'Erro ao alterar status');
    }
  };

  const handleAdjustBalance = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setAdjustLoading(true);
    setAdjustError(null);

    try {
      const updated = await AdminApi.adjustUserBalance(
        selectedUser.id,
        Number(adjustAmount),
        adjustType,
        adjustReason
      );
      setSelectedUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setShowAdjustModal(false);
      setAdjustAmount('');
      setAdjustReason('');
      // Refresh details
      const details = await AdminApi.getUserDetails(updated.id);
      setUserDetails(details);
    } catch (err: any) {
      setAdjustError(err.message || 'Erro ao ajustar saldo');
    } finally {
      setAdjustLoading(false);
    }
  };

  const formatCurrency = (v: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            Gestão de Usuários da Plataforma
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Base completa de jogadores, saldos, históricos e atribuição de divulgadores
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-400 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
          <span>Total cadastrados:</span>
          <span className="font-bold text-white">{users.length}</span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone, e-mail ou ID do usuário..."
            className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="todos">Todos os Status</option>
            <option value="ativo">Ativo</option>
            <option value="em_analise">Em Análise</option>
            <option value="suspenso">Suspenso</option>
            <option value="bloqueado">Bloqueado</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4">Usuário / Contato</th>
                <th className="py-3.5 px-4">Data Cadastro</th>
                <th className="py-3.5 px-4 text-right">Saldo Disponível</th>
                <th className="py-3.5 px-4 text-right">Total Depositado</th>
                <th className="py-3.5 px-4 text-right">Total Sacado</th>
                <th className="py-3.5 px-4">Divulgador</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-400 mb-2" />
                    Carregando usuários do banco de dados...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Nenhum usuário encontrado com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-slate-800/40 transition-colors cursor-pointer group"
                    onClick={() => handleOpenDetails(u)}
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white group-hover:text-indigo-300 transition-colors">
                        {u.name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                        <span>{u.phone}</span>
                        {u.email && <span>• {u.email}</span>}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">
                      {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                      <div className="text-[10px] text-slate-500">
                        {new Date(u.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                      {formatCurrency(u.balance)}
                      {u.bonus > 0 && (
                        <div className="text-[10px] text-amber-400 font-normal">
                          Bônus: {formatCurrency(u.bonus)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-200">
                      {formatCurrency(u.totalDeposited)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-400">
                      {formatCurrency(u.totalWithdrawn)}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.affiliateName ? (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono text-[11px]">
                          <Share2 className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[120px]">{u.affiliateRefCode}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500 font-mono text-[11px]">Direto / Orgânico</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-mono uppercase font-bold border ${
                          u.status === 'ativo'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : u.status === 'em_analise'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : u.status === 'suspenso'
                            ? 'bg-orange-500/10 text-orange-400 border-orange-500/20'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleOpenDetails(u)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-300 rounded-lg border border-slate-700 transition-colors font-medium cursor-pointer"
                      >
                        Ver Detalhes
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Details Drawer / Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex items-start justify-between bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-lg">
                  {selectedUser.name.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-white">{selectedUser.name}</h2>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase font-bold border ${
                        selectedUser.status === 'ativo'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                      }`}
                    >
                      {selectedUser.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">
                    ID: {selectedUser.id} • Tel: {selectedUser.phone}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAdjustModal(true)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  Ajustar Saldo
                </button>
                <button
                  onClick={() => setSelectedUser(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Financial Summary Ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-4 bg-slate-950 border-b border-slate-800 text-xs">
              <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800">
                <div className="text-slate-400 font-medium">Saldo em Conta</div>
                <div className="text-base font-bold text-emerald-400 mt-0.5">
                  {formatCurrency(selectedUser.balance)}
                </div>
              </div>
              <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800">
                <div className="text-slate-400 font-medium">Total Depositado</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {formatCurrency(selectedUser.totalDeposited)}
                </div>
              </div>
              <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800">
                <div className="text-slate-400 font-medium">Total Sacado</div>
                <div className="text-base font-bold text-slate-300 mt-0.5">
                  {formatCurrency(selectedUser.totalWithdrawn)}
                </div>
              </div>
              <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800">
                <div className="text-slate-400 font-medium">Resultado do Jogador</div>
                <div
                  className={`text-base font-bold mt-0.5 ${
                    selectedUser.netResult >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(selectedUser.netResult)}
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-800 px-4 bg-slate-900/80 overflow-x-auto text-xs">
              {[
                { id: 'geral', label: 'Dados Cadastrais' },
                { id: 'depositos', label: `Depósitos (${userDetails?.deposits.length || 0})` },
                { id: 'saques', label: `Saques (${userDetails?.withdrawals.length || 0})` },
                { id: 'apostas', label: `Apostas (${userDetails?.bets.length || 0})` },
                { id: 'tracking', label: 'Origem & Divulgador' },
                { id: 'logs', label: 'Logs de Auditoria' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`py-3 px-4 font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-indigo-500 text-indigo-400'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {loadingDetails ? (
                <div className="py-12 text-center text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-400 mb-2" />
                  Carregando dados históricos do usuário...
                </div>
              ) : (
                <>
                  {activeTab === 'geral' && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Informações Pessoais
                          </h3>
                          <div className="space-y-2 text-xs">
                            <div className="flex justify-between py-1 border-b border-slate-900">
                              <span className="text-slate-400">Nome Completo:</span>
                              <span className="text-white font-medium">{selectedUser.name}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-900">
                              <span className="text-slate-400">Telefone:</span>
                              <span className="font-mono text-white">{selectedUser.phone}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-900">
                              <span className="text-slate-400">E-mail:</span>
                              <span className="font-mono text-white">{selectedUser.email || 'Não informado'}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-900">
                              <span className="text-slate-400">CPF / Documento:</span>
                              <span className="font-mono text-white">{selectedUser.document || 'Não cadastrado'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Segurança & Acesso
                          </h3>
                          <div className="space-y-2 text-xs">
                            <div className="flex justify-between py-1 border-b border-slate-900">
                              <span className="text-slate-400">Data de Cadastro:</span>
                              <span className="text-white font-mono">
                                {new Date(selectedUser.createdAt).toLocaleString('pt-BR')}
                              </span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-900">
                              <span className="text-slate-400">Último Login:</span>
                              <span className="text-white font-mono">
                                {selectedUser.lastLoginAt ? new Date(selectedUser.lastLoginAt).toLocaleString('pt-BR') : 'Nunca'}
                              </span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-900">
                              <span className="text-slate-400">Último IP Registrado:</span>
                              <span className="text-white font-mono">{selectedUser.lastLoginIp || 'N/A'}</span>
                            </div>
                          </div>

                          <div className="pt-2">
                            <label className="block text-[11px] text-slate-400 mb-1.5 font-medium">
                              Alterar Status da Conta:
                            </label>
                            <div className="flex gap-2">
                              {['ativo', 'em_analise', 'suspenso', 'bloqueado'].map((st) => (
                                <button
                                  key={st}
                                  onClick={() => handleUpdateStatus(st)}
                                  className={`px-2.5 py-1 text-[11px] font-mono rounded-lg border uppercase font-bold transition-all cursor-pointer ${
                                    selectedUser.status === st
                                      ? 'bg-indigo-600 text-white border-indigo-500'
                                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'depositos' && (
                    <div className="space-y-3">
                      {userDetails?.deposits.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">Nenhum depósito realizado.</div>
                      ) : (
                        <div className="divide-y divide-slate-800 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                          {userDetails?.deposits.map((d) => (
                            <div key={d.id} className="p-3 flex items-center justify-between text-xs">
                              <div>
                                <div className="font-bold text-white">
                                  {formatCurrency(d.amount)} ({d.paymentMethod})
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  Tx: {d.gatewayTxId} • {new Date(d.createdAt).toLocaleString('pt-BR')}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono text-[10px] uppercase font-bold border ${
                                  d.status === 'aprovado'
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                }`}
                              >
                                {d.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'saques' && (
                    <div className="space-y-3">
                      {userDetails?.withdrawals.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">Nenhum saque solicitado.</div>
                      ) : (
                        <div className="divide-y divide-slate-800 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                          {userDetails?.withdrawals.map((w) => (
                            <div key={w.id} className="p-3 flex items-center justify-between text-xs">
                              <div>
                                <div className="font-bold text-white">
                                  {formatCurrency(w.amount)} via Chave PIX: {w.pixKey} ({w.pixType})
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  {new Date(w.createdAt).toLocaleString('pt-BR')}
                                  {w.adminNotes && ` • Obs: ${w.adminNotes}`}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono text-[10px] uppercase font-bold border ${
                                  w.status === 'pago'
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : w.status === 'pendente'
                                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                    : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                }`}
                              >
                                {w.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'apostas' && (
                    <div className="space-y-3">
                      {userDetails?.bets.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">Nenhuma aposta registrada.</div>
                      ) : (
                        <div className="divide-y divide-slate-800 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                          {userDetails?.bets.map((b) => (
                            <div key={b.id} className="p-3 flex items-center justify-between text-xs">
                              <div>
                                <div className="font-semibold text-white">
                                  {b.gameName} • Aposta: {formatCurrency(b.amount)}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  Retorno: {formatCurrency(b.payout)} • {new Date(b.createdAt).toLocaleString('pt-BR')}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono text-[10px] uppercase font-bold ${
                                  b.payout > 0
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                                }`}
                              >
                                {b.result}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'tracking' && (
                    <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 text-xs">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        <Share2 className="w-3.5 h-3.5" />
                        Atribuição do Divulgador & Campanha
                      </h3>
                      <div className="space-y-2">
                        <div className="flex justify-between py-1 border-b border-slate-900">
                          <span className="text-slate-400">Divulgador Responsável:</span>
                          <span className="font-bold text-white">
                            {selectedUser.affiliateName || 'Nenhum (Cadastro Direto)'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-900">
                          <span className="text-slate-400">Código de Referência:</span>
                          <span className="font-mono text-amber-400 font-bold">
                            {selectedUser.affiliateRefCode || 'N/A'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-900">
                          <span className="text-slate-400">UTM Source:</span>
                          <span className="font-mono text-white">
                            {selectedUser.tracking?.utmSource || 'direct'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-900">
                          <span className="text-slate-400">UTM Medium:</span>
                          <span className="font-mono text-white">
                            {selectedUser.tracking?.utmMedium || 'none'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-900">
                          <span className="text-slate-400">UTM Campaign:</span>
                          <span className="font-mono text-white">
                            {selectedUser.tracking?.utmCampaign || 'none'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'logs' && (
                    <div className="space-y-2">
                      {userDetails?.logs.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">
                          Nenhum log de auditoria específico deste usuário.
                        </div>
                      ) : (
                        userDetails?.logs.map((l) => (
                          <div
                            key={l.id}
                            className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs font-mono"
                          >
                            <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                              <span className="text-indigo-400 font-bold">{l.action}</span>
                              <span>{new Date(l.createdAt).toLocaleString('pt-BR')}</span>
                            </div>
                            <p className="text-slate-200">{l.details}</p>
                            <div className="text-[10px] text-slate-500 mt-1">
                              Admin: {l.adminName} ({l.adminRole}) • IP: {l.ip}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Balance Adjustment Modal */}
      {showAdjustModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                Ajuste Manual de Saldo
              </h3>
              <button
                onClick={() => setShowAdjustModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              Usuário: <span className="text-white font-bold">{selectedUser.name}</span> (Saldo atual:{' '}
              <span className="text-emerald-400 font-mono">{formatCurrency(selectedUser.balance)}</span>)
            </p>

            {adjustError && (
              <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-xl">
                {adjustError}
              </div>
            )}

            <form onSubmit={handleAdjustBalance} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustType('credit')}
                  className={`py-2 px-3 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer ${
                    adjustType === 'credit'
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  <PlusCircle className="w-4 h-4" />
                  Crédito (+)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType('debit')}
                  className={`py-2 px-3 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer ${
                    adjustType === 'debit'
                      ? 'bg-rose-600 text-white border-rose-500'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  <MinusCircle className="w-4 h-4" />
                  Débito (-)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Valor (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0.01"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Justificativa Obrigatória (Auditoria)
                </label>
                <textarea
                  required
                  rows={3}
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Ex: Bonificação promocional de live / Correção de aposta / Suporte autorizado..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdjustModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={adjustLoading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  {adjustLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirmar Ajuste
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
