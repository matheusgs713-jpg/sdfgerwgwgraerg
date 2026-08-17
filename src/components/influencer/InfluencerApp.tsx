import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Users, 
  DollarSign, 
  Wallet, 
  User, 
  LogOut, 
  Bell, 
  Menu, 
  X, 
  Copy, 
  Check, 
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Zap,
  Sparkles,
  ArrowUpRight,
  Layers
} from 'lucide-react';
import { InfluencerApi } from '../../lib/influencerApi';
import { 
  InfluencerProfile, 
  InfluencerDashboardData, 
  InfluencerNotification, 
  InfluencerPeriodFilter 
} from '../../types/influencer';
import { InfluencerLogin } from './InfluencerLogin';
import { InfluencerDashboard } from './InfluencerDashboard';
import { InfluencerUsersView } from './InfluencerUsersView';
import { InfluencerDepositsView } from './InfluencerDepositsView';
import { InfluencerCommissionsView } from './InfluencerCommissionsView';
import { InfluencerWithdrawalsView } from './InfluencerWithdrawalsView';
import { InfluencerProfileView } from './InfluencerProfileView';

interface InfluencerAppProps {
  onGoToHome?: () => void;
}

export const InfluencerApp: React.FC<InfluencerAppProps> = ({ onGoToHome }) => {
  const [profile, setProfile] = useState<InfluencerProfile | null>(null);
  const [dashboardData, setDashboardData] = useState<InfluencerDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'deposits' | 'commissions' | 'withdrawals' | 'profile'>('dashboard');
  const [period, setPeriod] = useState<InfluencerPeriodFilter>('30dias');
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<InfluencerNotification[]>([]);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState(0);
  const [showNotifsDropdown, setShowNotifsDropdown] = useState(false);

  // Global Quick Withdrawal Modal Trigger
  const [triggerWithdrawalModal, setTriggerWithdrawalModal] = useState(false);

  const initAuth = async () => {
    setLoading(true);
    try {
      const token = InfluencerApi.getToken();
      if (!token) {
        setProfile(null);
        setLoading(false);
        return;
      }
      const self = await InfluencerApi.getProfile();
      setProfile(self.profile);
      await loadDashboard(period);
      await loadNotifications();
    } catch (err) {
      console.warn('Influencer auth failed:', err);
      InfluencerApi.logout();
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const loadDashboard = async (selectedPeriod: InfluencerPeriodFilter) => {
    try {
      const res = await InfluencerApi.getDashboard(selectedPeriod);
      setDashboardData(res);
      if (res.profile) setProfile(res.profile);
    } catch (err) {
      console.error('Error loading influencer dashboard:', err);
    }
  };

  const loadNotifications = async () => {
    try {
      const res = await InfluencerApi.getNotifications();
      setNotifications(res.notifications || []);
      setUnreadNotifsCount(res.unreadCount || 0);
    } catch (err) {}
  };

  const markNotifsAsRead = async () => {
    try {
      await InfluencerApi.markNotificationsAsRead();
      setUnreadNotifsCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {}
  };

  useEffect(() => {
    initAuth();
  }, []);

  const handlePeriodChange = (newPeriod: string) => {
    const p = newPeriod as InfluencerPeriodFilter;
    setPeriod(p);
    loadDashboard(p);
  };

  const handleLoginSuccess = (newProfile: InfluencerProfile) => {
    setProfile(newProfile);
    loadDashboard(period);
    loadNotifications();
  };

  const handleLogout = async () => {
    await InfluencerApi.logout();
    setProfile(null);
    setDashboardData(null);
  };

  const copyReferralUrl = () => {
    if (!profile) return;
    const url = typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${profile.refCode}`
      : `https://velhabet.com/?ref=${profile.refCode}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 space-y-4">
        <div className="w-10 h-10 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-semibold tracking-wider uppercase text-emerald-400">Carregando Portal de Afiliados...</span>
      </div>
    );
  }

  if (!profile) {
    return <InfluencerLogin onLoginSuccess={handleLoginSuccess} onGoToHome={onGoToHome} />;
  }

  const formatCurrency = (val?: number) => {
    return (val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const availableBal = profile.availableBalance ?? (dashboardData?.metrics.availableBalance || 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row selection:bg-emerald-500 selection:text-white">
      
      {/* Mobile Header */}
      <header className="lg:hidden w-full border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-md px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center font-extrabold text-slate-950 text-xs">
              VB
            </div>
            <span className="font-extrabold text-sm tracking-tight text-white">Portal Afiliados</span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-extrabold text-xs">
            {formatCurrency(availableBal)}
          </div>
          <button
            onClick={() => {
              setShowNotifsDropdown(!showNotifsDropdown);
              if (!showNotifsDropdown && unreadNotifsCount > 0) markNotifsAsRead();
            }}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 relative"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifsCount > 0 && (
              <span className="w-2 h-2 bg-emerald-400 rounded-full absolute top-1.5 right-1.5 animate-pulse" />
            )}
          </button>
        </div>
      </header>

      {/* Left Sidebar (Desktop & Mobile Drawer) */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-slate-900/95 border-r border-slate-800/80 p-5 flex flex-col justify-between backdrop-blur-xl transition-transform duration-300 ease-in-out
        lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="space-y-6">
          
          {/* Brand Logo & Switch */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 ring-1 ring-emerald-400/30">
                <TrendingUp className="w-5 h-5 text-slate-950 font-black stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="font-extrabold text-base tracking-tight text-white">VELHA BET</span>
                  <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">PRO</span>
                </div>
                <p className="text-[11px] text-slate-400">Painel do Influencer</p>
              </div>
            </div>

            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Influencer Profile Card */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center font-bold text-slate-950 text-sm shadow-md">
                {profile.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-white truncate">{profile.name}</h4>
                <div className="flex items-center space-x-1 mt-0.5">
                  <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.2 rounded">
                    {profile.refCode}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate">• {profile.commissionModel === 'revshare' ? `${profile.commissionRate}%` : 'CPA'}</span>
                </div>
              </div>
            </div>

            {/* Live Available Balance Badge */}
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">Saldo Disponível:</span>
              <span className="text-xs font-extrabold text-emerald-400">{formatCurrency(availableBal)}</span>
            </div>
          </div>

          {/* Quick Copy Link Button */}
          <button
            onClick={copyReferralUrl}
            className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition ${
              copiedLink
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-800/80 hover:bg-slate-800 text-emerald-400 border border-emerald-500/20'
            }`}
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-slate-950 stroke-[3]" />
                <span>Link Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copiar Meu Link Exclusivo</span>
              </>
            )}
          </button>

          {/* Nav Items */}
          <nav className="space-y-1">
            <button
              onClick={() => {
                setActiveTab('dashboard');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'dashboard'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <TrendingUp className="w-4 h-4 shrink-0" />
              <span>Dashboard Geral</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('users');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'users'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Meus Indicados</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('deposits');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'deposits'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span>Depósitos dos Indicados</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('commissions');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'commissions'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <DollarSign className="w-4 h-4 shrink-0" />
              <span>Minhas Comissões</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('withdrawals');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'withdrawals'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Wallet className="w-4 h-4 shrink-0" />
              <span>Meus Saques (PIX)</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('profile');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === 'profile'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span>Meu Perfil</span>
            </button>
          </nav>
        </div>

        {/* Bottom Actions: Logout & Casino Return */}
        <div className="pt-6 border-t border-slate-800/80 space-y-2">
          {onGoToHome && (
            <button
              onClick={onGoToHome}
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <span className="flex items-center space-x-2">
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                <span>Ir para a Plataforma</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            </button>
          )}

          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Encerrar Sessão</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex w-full border-b border-slate-800/80 bg-slate-900/40 backdrop-blur-md px-8 py-4 items-center justify-between sticky top-0 z-30">
          <div className="flex items-center space-x-4">
            <span className="text-xs font-medium text-slate-400">
              Ambiente de Afiliado: <strong className="text-white font-mono">{profile.name}</strong> ({profile.refCode})
            </span>
          </div>

          <div className="flex items-center space-x-4">
            {/* Quick Balance Pill */}
            <div 
              onClick={() => setActiveTab('withdrawals')}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-emerald-500/30 hover:border-emerald-500 text-xs flex items-center space-x-2 cursor-pointer transition shadow-sm"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-400">Saldo:</span>
              <span className="font-extrabold text-emerald-400">{formatCurrency(availableBal)}</span>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifsDropdown(!showNotifsDropdown);
                  if (!showNotifsDropdown && unreadNotifsCount > 0) markNotifsAsRead();
                }}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition relative"
                title="Notificações"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifsCount > 0 && (
                  <span className="w-2 h-2 bg-emerald-400 rounded-full absolute top-1.5 right-1.5 animate-pulse" />
                )}
              </button>

              {/* Notifications Dropdown */}
              {showNotifsDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-4 z-50 animate-in fade-in">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <h4 className="text-xs font-bold text-white">Notificações do Afiliado</h4>
                    <span className="text-[10px] text-slate-400">{notifications.length} avisos</span>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/60 my-2">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500">
                        Nenhuma notificação no momento.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="py-2.5 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">{n.title}</span>
                            <span className="text-[9px] text-slate-500">
                              {new Date(n.createdAt).toLocaleDateString('pt-BR')}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-snug">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30 transition"
              title="Sair do Portal"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* View Switcher Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && dashboardData && (
            <InfluencerDashboard
              data={dashboardData}
              profile={profile}
              onRequestWithdrawal={() => setActiveTab('withdrawals')}
              onNavigateTo={(view) => setActiveTab(view as any)}
              onPeriodChange={handlePeriodChange}
              currentPeriod={period}
            />
          )}

          {activeTab === 'users' && <InfluencerUsersView />}

          {activeTab === 'deposits' && <InfluencerDepositsView />}

          {activeTab === 'commissions' && (
            <InfluencerCommissionsView onRequestWithdrawal={() => setActiveTab('withdrawals')} />
          )}

          {activeTab === 'withdrawals' && (
            <InfluencerWithdrawalsView
              profile={profile}
              onBalanceUpdated={(newBal) => {
                setProfile((prev) => prev ? { ...prev, availableBalance: newBal } : null);
                loadDashboard(period);
              }}
            />
          )}

          {activeTab === 'profile' && (
            <InfluencerProfileView
              profile={profile}
              onProfileUpdated={(updated) => setProfile(updated)}
            />
          )}
        </main>

        {/* Footer */}
        <footer className="py-4 text-center text-xs text-slate-500 border-t border-slate-900/80 bg-slate-950">
          © {new Date().getFullYear()} Velha Bet Afiliados • Painel de Gestão de Influenciadores
        </footer>
      </div>

    </div>
  );
};