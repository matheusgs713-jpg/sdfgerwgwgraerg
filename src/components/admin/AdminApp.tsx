import { useState, useEffect } from 'react';
import { AdminUser } from '../../types/admin';
import { AdminApi } from '../../lib/adminApi';
import { AdminLogin } from './AdminLogin';
import { AdminLayout } from './AdminLayout';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from '../ErrorBoundary';

interface AdminAppProps {
  onExitAdmin?: () => void;
}

export function AdminApp({ onExitAdmin }: AdminAppProps) {
  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('master_admin_token');
        if (token) {
          const res = await AdminApi.getProfile();
          if (res.admin) {
            setCurrentAdmin(res.admin);
          } else {
            localStorage.removeItem('master_admin_token');
          }
        }
      } catch (e) {
        console.error('Falha ao verificar sessão do admin', e);
        localStorage.removeItem('master_admin_token');
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  const handleLogout = () => {
    AdminApi.logout();
    setCurrentAdmin(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin mb-3" />
        <p className="text-xs font-mono tracking-wider">Verificando credenciais do Painel Master...</p>
      </div>
    );
  }

  if (!currentAdmin) {
    return (
      <ErrorBoundary>
        <AdminLogin
          onLoginSuccess={(admin) => setCurrentAdmin(admin)}
          onExitAdmin={onExitAdmin}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AdminLayout admin={currentAdmin} onLogout={handleLogout} onExitAdmin={onExitAdmin} />
    </ErrorBoundary>
  );
}

