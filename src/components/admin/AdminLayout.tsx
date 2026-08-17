import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  ArrowDownRight,
  ArrowUpRight,
  Share2,
  Percent,
  Flame,
  Sliders,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { AdminUser, AdminNotification } from '../../types/admin';
import { AdminApi } from '../../lib/adminApi';
import { GlobalSearchModal } from './GlobalSearchModal';

// Views
import { DashboardView } from './DashboardView';
import { UsersView } from './UsersView';
import { DepositsView } from './DepositsView';
import { WithdrawalsView } from './WithdrawalsView';
import { AffiliatesView } from './AffiliatesView';
import { CommissionsView } from './CommissionsView';
import { BetsView } from './BetsView';
import { SettingsView } from './SettingsView';

interface AdminLayoutProps {
  admin: AdminUser;
  onLogout: () => void;
  onExitAdmin?: () => void;
}

export function AdminLayout({ admin, onLogout, onExitAdmin }: AdminLayoutProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [extraParams, setExtraParams] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const fetchNotifications = async () => {
    try {
      const data = await AdminApi.getNotifications();
      setNotifications(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    try {
      await AdminApi.markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard Geral', icon: LayoutDashboard, section: 'PRINCIPAL' },
    { id: 'usuarios', label: 'Gestão de Usuários', icon: Users, section: 'OPERAÇÃO' },
    { id: 'depositos', label: 'Depósito PIX', icon: ArrowDownRight, section: 'OPERAÇÃO' },
    { id: 'saques', label: 'Fila de Saque', icon: ArrowUpRight, section: 'OPERAÇÃO' },
    { id: 'divulgadores', label: 'Divulgadores e Afiliados', icon: Share2, section: 'CRESCIMENTO' },
    { id: 'comissoes', label: 'Comissão e Repasse', icon: Percent, section: 'CRESCIMENTO' },
    { id: 'apostas', label: 'Apostas em Tempo Real', icon: Flame, section: 'JOGOS' },
    { id: 'configuracoes', label: 'Configurações Globais', icon: Sliders, section: 'SISTEMA' },
  ];

  const handleNavigateTab = (tabId: string, extraData?: any) => {
    setActiveTab(tabId);
    setExtraParams(extraData || null);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased selection:bg-amber-500 selection:text-black">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500 rounded-xl text-slate-950 font-bold shadow-md shadow-amber-500/20">
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                PAINEL MASTER <span className="text-[10px] px-2 py-0.2 rounded-full bg-amber-500/20 text-amber-400 font-mono border border-amber-500/30">v2.5</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono hidden sm:block">
                Administração Oficial & Auditoria
              </div>
            </div>
          </div>
        </div>

        {/* Global Search Bar */}
        <div className="flex-1 max-w-md mx-4 hidden md:block">
          <button
            onClick={() => setSearchModalOpen(true)}
            className="w-full flex items-center justify-between px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-400 hover:border-slate-700 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              <span>Buscar jogadores, transações, PIX, afiliados...</span>
            </div>
            <kbd className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 rounded text-[10px] font-mono text-slate-500">
              CTRL + K
            </kbd>
          </button>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSearchModalOpen(true)}
            className="md:hidden p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors relative cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-amber-500 rounded-full animate-ping" />
              )}
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-amber-500 rounded-full" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-50 animate-in fade-in">
                <div className="p-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Central de Notificações</span>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Marcar lidas
                    </button>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/60 text-xs">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-slate-500">Nenhuma notificação recente.</div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 transition-colors ${n.read ? 'bg-slate-900 text-slate-400' : 'bg-slate-800/40 text-slate-200'}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-white text-[11px]">{n.title}</span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {new Date(n.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[11px]">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Admin Profile & Role Badge */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
            {onExitAdmin && (
              <button
                onClick={onExitAdmin}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
                title="Voltar para a área de jogadores"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ver Jogo</span>
              </button>
            )}

            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-white leading-tight">{admin.name}</div>
              <div className="text-[10px] text-amber-400 font-mono font-semibold">{admin.role}</div>
            </div>

            <button
              onClick={onLogout}
              title="Sair do Painel Master"
              className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main App Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Navigation */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0 top-14' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="p-3 overflow-y-auto space-y-4 flex-1">
            {/* Sections */}
            {['PRINCIPAL', 'OPERAÇÃO', 'CRESCIMENTO', 'JOGOS', 'SISTEMA'].map((sec) => {
              const secItems = menuItems.filter((i) => i.section === sec);
              if (secItems.length === 0) return null;

              return (
                <div key={sec}>
                  <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    {sec}
                  </div>
                  <div className="space-y-0.5">
                    {secItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleNavigateTab(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                            isActive
                              ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/15'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
                            <span className="truncate">{item.label}</span>
                          </div>
                          {isActive && <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sidebar Footer */}
          <div className="p-3 bg-slate-950/60 border-t border-slate-800 text-[11px] text-slate-400 space-y-2">
            <div className="flex items-center justify-between font-mono">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                API Online
              </span>
              <span className="text-slate-500">v2.5.0</span>
            </div>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="w-full py-1.5 px-2 bg-slate-900 hover:bg-slate-800 text-amber-400/90 rounded-lg flex items-center justify-center gap-1.5 border border-slate-800 transition-colors font-medium text-[11px]"
            >
              <span>Ver Plataforma Pública</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
          {activeTab === 'dashboard' && <DashboardView />}
          {activeTab === 'usuarios' && <UsersView initialUserId={extraParams?.userId} />}
          {activeTab === 'depositos' && <DepositsView initialDepositId={extraParams?.depositId} />}
          {activeTab === 'saques' && <WithdrawalsView initialWithdrawalId={extraParams?.withdrawalId} />}
          {activeTab === 'divulgadores' && <AffiliatesView />}
          {activeTab === 'comissoes' && <CommissionsView />}
          {activeTab === 'apostas' && <BetsView />}
          {activeTab === 'configuracoes' && <SettingsView />}
        </main>
      </div>

      {/* Global Search Modal */}
      <GlobalSearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onNavigateTab={handleNavigateTab}
      />
    </div>
  );
}
