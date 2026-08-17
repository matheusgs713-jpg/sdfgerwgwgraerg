import React, { useState } from 'react';
import { 
  DollarSign, 
  Users, 
  TrendingUp, 
  ArrowUpRight, 
  Copy, 
  Check, 
  QrCode, 
  Share2, 
  Wallet, 
  Clock, 
  CheckCircle2, 
  Calendar, 
  Filter, 
  ExternalLink,
  MessageSquare,
  Send,
  Zap,
  Percent,
  Layers,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { InfluencerDashboardData, InfluencerProfile } from '../../types/influencer';

interface InfluencerDashboardProps {
  data: InfluencerDashboardData;
  profile: InfluencerProfile;
  onRequestWithdrawal: () => void;
  onNavigateTo: (view: string) => void;
  onPeriodChange: (period: string) => void;
  currentPeriod: string;
}

export const InfluencerDashboard: React.FC<InfluencerDashboardProps> = ({
  data,
  profile,
  onRequestWithdrawal,
  onNavigateTo,
  onPeriodChange,
  currentPeriod,
}) => {
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const refCode = profile.refCode || 'PARCEIRO';
  const referralUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}/?ref=${refCode}` 
    : `https://velhabet.com/?ref=${refCode}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const shareWhatsApp = () => {
    const text = encodeURIComponent(`🔥 Jogue e ganhe bônus de boas-vindas no Velha Bet! Cadastre-se pelo meu link oficial: ${referralUrl}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  const shareTelegram = () => {
    const text = encodeURIComponent(`Venha lucrar no Velha Bet! Acesse meu link exclusivo:`);
    window.open(`https://t.me/share/url?url=${encodeURIComponent(referralUrl)}&text=${text}`, '_blank');
  };

  const shareTwitter = () => {
    const text = encodeURIComponent(`Confira a melhor plataforma de apostas e jogos online! Use meu link oficial: ${referralUrl}`);
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank');
  };

  const formatCurrency = (val?: number) => {
    return (val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const metrics = data.metrics;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Top Banner / Greeting */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/40 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-1">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
              Painel de Desempenho
            </span>
            <span className="text-xs text-slate-400">
              Modelo: <strong className="text-white">{profile.commissionModel === 'revshare' ? `${profile.commissionRate}% RevShare` : `R$ ${profile.commissionRate.toFixed(2)} CPA`}</strong>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Olá, <span className="text-emerald-400">{profile.name}</span> 👋
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Acompanhe o desempenho das suas campanhas, tráfego e faturamento em tempo real.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-1.5 bg-slate-950/70 border border-slate-800 rounded-xl p-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-500 ml-2" />
            <button
              onClick={() => onPeriodChange('hoje')}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                currentPeriod === 'hoje' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Hoje
            </button>
            <button
              onClick={() => onPeriodChange('7dias')}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                currentPeriod === '7dias' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              7 Dias
            </button>
            <button
              onClick={() => onPeriodChange('30dias')}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                currentPeriod === '30dias' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              30 Dias
            </button>
          </div>

          <button
            onClick={onRequestWithdrawal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 flex items-center space-x-2 transition transform active:scale-95"
          >
            <Wallet className="w-4 h-4" />
            <span>Solicitar Saque PIX</span>
          </button>
        </div>

        {/* Ambient Glow */}
        <div className="absolute right-0 top-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Referral Link & Social Share Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Seu Link Exclusivo de Divulgação</h3>
              <p className="text-xs text-slate-400">Todos os cadastros e depósitos realizados através deste link são atribuídos a você</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400">Código de Referência:</span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono font-bold text-xs">
              {refCode}
            </span>
          </div>
        </div>

        {/* Copy Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex-1 relative">
            <input
              type="text"
              readOnly
              value={referralUrl}
              className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm font-mono text-emerald-400 select-all focus:outline-none focus:border-emerald-500 transition"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className={`px-4 py-3 rounded-xl font-bold text-xs flex items-center justify-center space-x-2 transition ${
                copied
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-slate-950 stroke-[3]" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Link</span>
                </>
              )}
            </button>

            <button
              onClick={() => setShowQrModal(true)}
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              title="Ver QR Code"
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Social Share Buttons */}
        <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 font-medium mr-1 flex items-center">
            <Share2 className="w-3.5 h-3.5 mr-1" /> Compartilhar rápido:
          </span>
          <button
            onClick={shareWhatsApp}
            className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/20 font-medium flex items-center space-x-1.5 transition"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          <button
            onClick={shareTelegram}
            className="px-3 py-1.5 rounded-lg bg-sky-600/20 text-sky-400 hover:bg-sky-600/30 border border-sky-500/20 font-medium flex items-center space-x-1.5 transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Telegram</span>
          </button>
          <button
            onClick={shareTwitter}
            className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700 font-medium flex items-center space-x-1.5 transition"
          >
            <span>Twitter / X</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* 1. Saldo Disponível */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-950/30 border border-emerald-500/30 shadow-lg relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Saldo Disponível</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {formatCurrency(metrics.availableBalance)}
            </h2>
            <p className="text-[11px] text-emerald-400/80 mt-1 flex items-center">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Liberado para saque imediato via PIX
            </p>
          </div>
          <button
            onClick={onRequestWithdrawal}
            className="mt-4 w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition flex items-center justify-center space-x-1"
          >
            <span>Sacar Agora</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2. Comissão Pendente */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Comissão Pendente</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {formatCurrency(metrics.pendingCommission)}
            </h2>
            <p className="text-[11px] text-slate-400 mt-1">
              Aguardando liquidação dos depósitos
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Comissão Total Gerada:</span>
            <span className="font-semibold text-slate-300">{formatCurrency(metrics.totalCommissionGenerated)}</span>
          </div>
        </div>

        {/* 3. Usuários Indicados & Depositantes */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Usuários & Conversão</span>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline space-x-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {metrics.totalReferredUsers}
              </h2>
              <span className="text-xs text-slate-400">indicados</span>
            </div>
            <p className="text-[11px] text-cyan-400 mt-1">
              {metrics.totalDepositingUsers} depositantes ativos ({metrics.depositorConversionRate}%)
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Total de Cliques:</span>
            <span className="font-semibold text-slate-300">{metrics.totalClicks}</span>
          </div>
        </div>

        {/* 4. Total Depositado pelos Indicados */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-400">Volume Depositado</span>
            <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {formatCurrency(metrics.totalDepositedAmount)}
            </h2>
            <p className="text-[11px] text-slate-400 mt-1">
              Total pago a você: <strong className="text-emerald-400">{formatCurrency(metrics.totalCommissionPaid)}</strong>
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Taxa do Modelo:</span>
            <span className="font-semibold text-slate-300">
              {profile.commissionModel === 'revshare' ? `${profile.commissionRate}% RevShare` : `R$ ${profile.commissionRate.toFixed(2)} CPA`}
            </span>
          </div>
        </div>

      </div>

      {/* Performance Chart */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">Evolução de Comissões e Depósitos</h3>
            <p className="text-xs text-slate-400">Desempenho diário gerado através da sua audiência</p>
          </div>
          <div className="flex items-center space-x-4 text-xs">
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
              <span className="text-slate-300">Comissão (R$)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-full bg-teal-400 inline-block" />
              <span className="text-slate-300">Volume Depositado (R$)</span>
            </div>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="commGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="depGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} tickFormatter={(v) => `R$${v}`} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                formatter={(value: any) => [`R$ ${Number(value).toFixed(2)}`, '']}
              />
              <Area type="monotone" dataKey="depositsVolume" name="Volume Depositado" stroke="#2dd4bf" strokeWidth={2} fillOpacity={1} fill="url(#depGrad)" />
              <Area type="monotone" dataKey="commissionGenerated" name="Comissão Gerada" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#commGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Two Columns: Recent Users & Recent Commissions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Recent Referred Users */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Últimos Indicados</h3>
              <p className="text-xs text-slate-400">Usuários registrados pelo seu link</p>
            </div>
            <button
              onClick={() => onNavigateTo('users')}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1"
            >
              <span>Ver todos</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {data.recentUsers.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Nenhum usuário registrado ainda. Compartilhe seu link para começar!
              </div>
            ) : (
              data.recentUsers.slice(0, 5).map((u) => (
                <div key={u.id} className="py-3 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-semibold text-white">{u.name}</span>
                      <span className="text-[10px] font-mono text-slate-400">{u.maskedPhone}</span>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Cadastrado em {new Date(u.registeredAt).toLocaleDateString('pt-BR')} • {u.depositsCount > 0 ? `${u.depositsCount} depósitos` : 'Sem depósito'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-400">
                      +{formatCurrency(u.commissionGenerated)}
                    </span>
                    <p className="text-[10px] text-slate-400">
                      Dep: {formatCurrency(u.totalDeposited)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Commissions */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Últimas Comissões</h3>
              <p className="text-xs text-slate-400">Ganhos creditados em sua carteira</p>
            </div>
            <button
              onClick={() => onNavigateTo('commissions')}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1"
            >
              <span>Extrato completo</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {data.recentCommissions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Nenhuma comissão registrada no período.
              </div>
            ) : (
              data.recentCommissions.slice(0, 5).map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-semibold text-white">{c.userName}</span>
                      <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold ${
                        c.status === 'pago' || c.status === 'aprovado'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}>
                        {c.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Depósito base: {formatCurrency(c.depositAmount)} • {new Date(c.createdAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-emerald-400">
                      +{formatCurrency(c.commissionAmount)}
                    </span>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {c.model === 'revshare' ? `${c.rate}% RevShare` : 'CPA'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* QR Code Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl text-center space-y-4 relative">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">QR Code do Seu Link</h3>
              <p className="text-xs text-slate-400 mt-1">Ideal para lives, vídeos no YouTube ou Stories do Instagram</p>
            </div>

            {/* Simulated QR Code Canvas/SVG */}
            <div className="p-4 bg-white rounded-xl inline-block shadow-inner">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(referralUrl)}`}
                alt="QR Code de Divulgação"
                className="w-48 h-48 mx-auto"
              />
            </div>

            <p className="text-[11px] font-mono text-emerald-400 bg-slate-950 p-2 rounded-lg break-all border border-slate-800">
              {referralUrl}
            </p>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

    </div>
  );
};