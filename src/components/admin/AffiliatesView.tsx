import React, { useState, useEffect, type FormEvent } from 'react';
import {
  Share2,
  Plus,
  Users,
  DollarSign,
  TrendingUp,
  Link,
  Copy,
  Check,
  Eye,
  ExternalLink,
  UserCheck,
  ArrowDownRight,
  ArrowUpRight,
  X,
  Loader2,
  Percent,
} from 'lucide-react';
import { AdminApi } from '../../lib/adminApi';
import { Affiliate, PlatformUser, CommissionRecord } from '../../types/admin';

export function AffiliatesView() {
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // New Affiliate Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('');
  const [newRefCode, setNewRefCode] = useState('');
  const [newModel, setNewModel] = useState<'revshare' | 'cpa_deposit' | 'cpa_register'>('revshare');
  const [newRate, setNewRate] = useState('40');
  const [newMinDeposit, setNewMinDeposit] = useState('20');
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // View Attributed Users Modal
  const [viewingAffiliate, setViewingAffiliate] = useState<Affiliate | null>(null);
  const [attributedUsers, setAttributedUsers] = useState<PlatformUser[]>([]);
  const [affiliateCommissions, setAffiliateCommissions] = useState<CommissionRecord[]>([]);
  const [loadingUsersModal, setLoadingUsersModal] = useState(false);

  const fetchAffiliates = async () => {
    setLoading(true);
    try {
      const data = await AdminApi.getAffiliates();
      setAffiliates(data.affiliates);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAffiliates();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateError(null);

    try {
      const created = await AdminApi.createAffiliate({
        name: newName,
        email: newEmail,
        whatsapp: newWhatsapp,
        refCode: newRefCode,
        commissionModel: newModel,
        commissionRate: Number(newRate),
        minDepositQualify: Number(newMinDeposit),
      });

      setAffiliates((prev) => [created, ...prev]);
      setShowCreateModal(false);
      setNewName('');
      setNewEmail('');
      setNewWhatsapp('');
      setNewRefCode('');
    } catch (err: any) {
      setCreateError(err.message || 'Erro ao criar afiliado');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleOpenUsers = async (aff: Affiliate) => {
    setViewingAffiliate(aff);
    setLoadingUsersModal(true);
    try {
      const data = await AdminApi.getAffiliateUsers(aff.id);
      setAttributedUsers(data.users);
      setAffiliateCommissions(data.commissions);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingUsersModal(false);
    }
  };

  const getFullAffiliateLink = (refCode: string) => {
    const origin = window.location.origin;
    return `${origin}/cadastro?ref=${refCode}`;
  };

  const copyLink = (refCode: string) => {
    const link = getFullAffiliateLink(refCode);
    navigator.clipboard.writeText(link);
    setCopiedCode(refCode);
    setTimeout(() => setCopiedCode(null), 2500);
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
            <Share2 className="w-5 h-5 text-amber-400" />
            Divulgadores & Atribuição Automática por Link
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Rastreamento automático e persistente: visitantes acessam /cadastro?ref=CODIGO e são vinculados sem digitar cupom
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-bold rounded-xl shadow-lg shadow-amber-500/20 flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          Cadastrar Novo Divulgador
        </button>
      </div>

      {/* Affiliates Grid / Cards */}
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-amber-400 mb-2" />
            Carregando lista de divulgadores...
          </div>
        ) : affiliates.length === 0 ? (
          <div className="py-12 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl">
            Nenhum divulgador cadastrado ainda. Cadastre o primeiro para gerar links!
          </div>
        ) : (
          affiliates.map((aff) => {
            const clickToRegRate =
              aff.totalClicks > 0 ? ((aff.totalRegisters / aff.totalClicks) * 100).toFixed(1) : '0.0';
            const regToDepRate =
              aff.totalRegisters > 0 ? ((aff.totalDepositingUsers / aff.totalRegisters) * 100).toFixed(1) : '0.0';

            return (
              <div
                key={aff.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-sm transition-all space-y-4"
              >
                {/* Top Info Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 font-bold flex items-center justify-center text-base">
                      {aff.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-white">{aff.name}</h2>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono text-[10px] uppercase font-bold border border-emerald-500/20">
                          {aff.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 font-mono mt-0.5">
                        {aff.whatsapp && `WhatsApp: ${aff.whatsapp} • `}
                        Regra: {aff.commissionModel === 'revshare' ? `RevShare ${aff.commissionRate}%` : `CPA R$ ${aff.commissionRate.toFixed(2)}`}
                      </div>
                    </div>
                  </div>

                  {/* Copy Link Pill */}
                  <div className="flex items-center gap-2">
                    <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono">
                      <span className="text-slate-400 truncate max-w-[200px] sm:max-w-[300px]">
                        {getFullAffiliateLink(aff.refCode)}
                      </span>
                      <button
                        onClick={() => copyLink(aff.refCode)}
                        className="ml-2.5 p-1 text-amber-400 hover:text-amber-300 transition-colors"
                        title="Copiar Link de Divulgação"
                      >
                        {copiedCode === aff.refCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>

                    <button
                      onClick={() => handleOpenUsers(aff)}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      VER USUÁRIOS ({aff.totalRegisters})
                    </button>
                  </div>
                </div>

                {/* Metrics Breakdown Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
                  <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Cliques no Link</div>
                    <div className="text-base font-bold text-white font-mono mt-0.5">{aff.totalClicks}</div>
                    <div className="text-[10px] text-slate-500">Visitas únicas</div>
                  </div>

                  <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Cadastros</div>
                    <div className="text-base font-bold text-indigo-400 font-mono mt-0.5">{aff.totalRegisters}</div>
                    <div className="text-[10px] text-indigo-300/80">Conv: {clickToRegRate}%</div>
                  </div>

                  <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Depositantes</div>
                    <div className="text-base font-bold text-emerald-400 font-mono mt-0.5">{aff.totalDepositingUsers}</div>
                    <div className="text-[10px] text-emerald-300/80">Conv: {regToDepRate}%</div>
                  </div>

                  <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Total Depositado</div>
                    <div className="text-base font-bold text-white font-mono mt-0.5">
                      {formatCurrency(aff.totalDepositedAmount)}
                    </div>
                    <div className="text-[10px] text-slate-500">{aff.totalDepositsCount} depósitos</div>
                  </div>

                  <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Comissão Gerada</div>
                    <div className="text-base font-bold text-amber-400 font-mono mt-0.5">
                      {formatCurrency(aff.commissionGenerated)}
                    </div>
                    <div className="text-[10px] text-slate-500">Total acumulado</div>
                  </div>

                  <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Comissão Paga</div>
                    <div className="text-base font-bold text-emerald-400 font-mono mt-0.5">
                      {formatCurrency(aff.commissionPaid)}
                    </div>
                    <div className="text-[10px] text-emerald-500">Já liquidado</div>
                  </div>

                  <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                    <div className="text-slate-400 text-[11px]">Comissão Pendente</div>
                    <div className="text-base font-bold text-rose-400 font-mono mt-0.5">
                      {formatCurrency(aff.commissionPending)}
                    </div>
                    <div className="text-[10px] text-rose-400">Aguardando repasse</div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal "VER USUÁRIOS DO AFILIADO" */}
      {viewingAffiliate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-amber-400" />
                  Usuários Atribuídos a {viewingAffiliate.name}
                </h2>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  Link de Atribuição: /cadastro?ref={viewingAffiliate.refCode} • Total: {attributedUsers.length} usuários vinculados
                </p>
              </div>

              <button
                onClick={() => setViewingAffiliate(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* List Table */}
            <div className="p-4 overflow-y-auto flex-1">
              {loadingUsersModal ? (
                <div className="py-12 text-center text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-amber-400 mb-2" />
                  Carregando lista de usuários do afiliado...
                </div>
              ) : attributedUsers.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Nenhum usuário cadastrou-se através do link deste divulgador ainda.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400 font-semibold uppercase tracking-wider">
                        <th className="py-3 px-3">Nome / Usuário</th>
                        <th className="py-3 px-3">Data Cadastro</th>
                        <th className="py-3 px-3 text-right">Total Depositado</th>
                        <th className="py-3 px-3 text-right">Saldo Atual</th>
                        <th className="py-3 px-3">Canal / Origem</th>
                        <th className="py-3 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300 font-mono">
                      {attributedUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-3 font-sans">
                            <div className="font-bold text-white">{u.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{u.phone}</div>
                          </td>
                          <td className="py-3 px-3 text-slate-400">
                            {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-emerald-400">
                            {formatCurrency(u.totalDeposited)}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-200">
                            {formatCurrency(u.balance)}
                          </td>
                          <td className="py-3 px-3 font-sans text-slate-400 text-[11px]">
                            {u.tracking?.utmSource || 'link_afiliado'}
                          </td>
                          <td className="py-3 px-3 text-center font-sans">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold uppercase">
                              {u.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
              <span>Atribuição 100% persistente por Cookie/LocalStorage e Banco de Dados.</span>
              <button
                onClick={() => setViewingAffiliate(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal "CADASTRAR NOVO DIVULGADOR" */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Share2 className="w-5 h-5 text-amber-400" />
                Cadastrar Novo Divulgador / Influencer
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-xl">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nome do Divulgador / Canal
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: João Influencer TikTok"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Código de Referência Único (Ref Code)
                </label>
                <input
                  type="text"
                  required
                  value={newRefCode}
                  onChange={(e) => setNewRefCode(e.target.value.toUpperCase())}
                  placeholder="Ex: JOAO123"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-amber-400 font-mono font-bold text-xs focus:outline-none focus:border-amber-500"
                />
                <p className="text-[11px] text-slate-500 mt-1 font-mono">
                  Link gerado: /cadastro?ref={newRefCode || 'CODIGO'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">WhatsApp</label>
                  <input
                    type="text"
                    value={newWhatsapp}
                    onChange={(e) => setNewWhatsapp(e.target.value)}
                    placeholder="11999998888"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="afiliado@email.com"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Modelo de Comissão
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewModel('revshare');
                      setNewRate('40');
                    }}
                    className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                      newModel === 'revshare'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    RevShare (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewModel('cpa_deposit');
                      setNewRate('30');
                    }}
                    className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                      newModel === 'cpa_deposit'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    CPA Depósito
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewModel('cpa_register');
                      setNewRate('5');
                    }}
                    className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all ${
                      newModel === 'cpa_register'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    CPA Cadastro
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {newModel === 'revshare' ? 'Porcentagem RevShare (%)' : 'Valor Fixo da Comissão (R$)'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={newRate}
                  onChange={(e) => setNewRate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1.5"
                >
                  {createLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Gerar Link & Criar Divulgador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
