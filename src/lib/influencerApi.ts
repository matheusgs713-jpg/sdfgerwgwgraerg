import {
  InfluencerProfile,
  InfluencerDashboardData,
  InfluencerReferredUser,
  InfluencerDepositItem,
  InfluencerCommissionItem,
  InfluencerWithdrawalItem,
  InfluencerNotificationItem,
  InfluencerPeriodFilter,
  InfluencerPixType,
} from '../types/influencer';

const INFLUENCER_TOKEN_KEY = 'influencer_portal_token';
const INFLUENCER_SESSION_KEY = 'influencer_portal_profile';

export class InfluencerApi {
  public static getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(INFLUENCER_TOKEN_KEY);
  }

  public static setSession(token: string, profile: InfluencerProfile) {
    localStorage.setItem(INFLUENCER_TOKEN_KEY, token);
    localStorage.setItem(INFLUENCER_SESSION_KEY, JSON.stringify(profile));
  }

  public static getSavedProfile(): InfluencerProfile | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(INFLUENCER_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  public static logout() {
    localStorage.removeItem(INFLUENCER_TOKEN_KEY);
    localStorage.removeItem(INFLUENCER_SESSION_KEY);
  }

  private static async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(endpoint, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401) {
        this.logout();
      }
      throw new Error(data.error || 'Erro na requisição');
    }

    return data;
  }

  // Auth
  static async login(email: string, password: string): Promise<{ token: string; profile: InfluencerProfile }> {
    const res = await this.request<{ token: string; profile: InfluencerProfile }>('/api/influencer/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setSession(res.token, res.profile);
    return res;
  }

  static async getProfile(): Promise<{ profile: InfluencerProfile }> {
    const res = await this.request<{ profile: InfluencerProfile }>('/api/influencer/auth/me');
    localStorage.setItem(INFLUENCER_SESSION_KEY, JSON.stringify(res.profile));
    return res;
  }

  static async forgotPassword(email: string): Promise<{ message: string }> {
    return this.request<{ message: string }>('/api/influencer/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  static async updateProfile(data: {
    whatsapp?: string;
    pixKey?: string;
    pixType?: InfluencerPixType;
    newPassword?: string;
    currentPassword?: string;
  }): Promise<{ profile: InfluencerProfile; message: string }> {
    const res = await this.request<{ profile: InfluencerProfile; message: string }>('/api/influencer/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    localStorage.setItem(INFLUENCER_SESSION_KEY, JSON.stringify(res.profile));
    return res;
  }

  // Dashboard
  static async getDashboard(period: InfluencerPeriodFilter = '30dias'): Promise<InfluencerDashboardData> {
    return this.request<InfluencerDashboardData>(`/api/influencer/dashboard?period=${period}`);
  }

  // Users (Meus Indicados)
  static async getReferredUsers(search?: string, status?: string): Promise<{ users: InfluencerReferredUser[] }> {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    return this.request<{ users: InfluencerReferredUser[] }>(`/api/influencer/users?${params.toString()}`);
  }

  static async getUsers(search?: string, status?: string): Promise<{ users: InfluencerReferredUser[] }> {
    return this.getReferredUsers(search, status);
  }

  // Deposits (Depósitos dos Indicados)
  static async getDeposits(period: InfluencerPeriodFilter = '30dias'): Promise<{
    deposits: InfluencerDepositItem[];
    summary: { totalCount: number; totalAmount: number; totalCommission: number };
  }> {
    return this.request(`/api/influencer/deposits?period=${period}`);
  }

  // Commissions (Minhas Comissões)
  static async getCommissions(): Promise<{
    commissions: InfluencerCommissionItem[];
    summary: {
      available: number;
      pending: number;
      approved: number;
      paid: number;
    };
  }> {
    return this.request('/api/influencer/commissions');
  }

  // Withdrawals (Meus Saques e Solicitação de Saque)
  static async getWithdrawals(): Promise<{ withdrawals: InfluencerWithdrawalItem[]; availableBalance: number }> {
    return this.request('/api/influencer/withdrawals');
  }

  static async requestWithdrawal(amount: number, pixKey: string, pixType: InfluencerPixType): Promise<{
    withdrawal: InfluencerWithdrawalItem;
    newAvailableBalance: number;
    message: string;
  }> {
    return this.request('/api/influencer/withdrawals', {
      method: 'POST',
      body: JSON.stringify({ amount, pixKey, pixType }),
    });
  }

  // Notifications
  static async getNotifications(): Promise<{ notifications: InfluencerNotificationItem[]; unreadCount: number }> {
    return this.request('/api/influencer/notifications');
  }

  static async markNotificationsRead(): Promise<{ success: boolean }> {
    return this.request('/api/influencer/notifications/read-all', {
      method: 'PUT',
    });
  }

  static async markNotificationsAsRead(): Promise<{ success: boolean }> {
    return this.markNotificationsRead();
  }
}
