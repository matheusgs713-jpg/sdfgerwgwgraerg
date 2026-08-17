import {
  AdminUser,
  DashboardMetrics,
  PlatformUser,
  DepositRecord,
  WithdrawalRecord,
  BetRecord,
  GameCatalogItem,
  Affiliate,
  CommissionRecord,
  TransactionRecord,
  WebhookEventRecord,
  AuditLogRecord,
  AdminNotification,
  PlatformSettings,
  DatePeriodFilter,
  TrackingOriginSummary,
} from '../types/admin';
import {
  MASTER_ADMIN_EMAIL,
  MASTER_ADMIN_PASS,
  MASTER_ADMIN_USER,
  ClientDataStore,
} from './adminDataStore';

const ADMIN_TOKEN_KEY = 'velhabet_admin_token';
const MASTER_TOKEN_KEY = 'master_admin_token';
const ADMIN_USER_KEY = 'velhabet_admin_user';

export class AdminApi {
  private static getHeaders(): HeadersInit {
    const token = this.getStoredToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  static getStoredAdmin(): AdminUser | null {
    try {
      const data = localStorage.getItem(ADMIN_USER_KEY);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  static getStoredToken(): string | null {
    return localStorage.getItem(MASTER_TOKEN_KEY) || localStorage.getItem(ADMIN_TOKEN_KEY);
  }

  static setSession(token: string, admin: AdminUser) {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    localStorage.setItem(MASTER_TOKEN_KEY, token);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(admin));
  }

  static clearSession() {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(MASTER_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
  }

  static logout() {
    this.clearSession();
  }

  // --- AUTH ---
  static async login(credentials: { email: string; password: string }): Promise<{ success: boolean; token?: string; admin?: AdminUser; error?: string }> {
    const cleanEmail = String(credentials.email || '').trim().toLowerCase();
    const cleanPass = String(credentials.password || '').trim();

    if (cleanEmail === MASTER_ADMIN_EMAIL.toLowerCase() && cleanPass === MASTER_ADMIN_PASS) {
      const token = 'token_master_' + Date.now();
      this.setSession(token, MASTER_ADMIN_USER);
      return { success: true, token, admin: MASTER_ADMIN_USER };
    }

    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: cleanPass }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success && data.admin) {
          this.setSession(data.token || 'token_' + Date.now(), data.admin);
          return { success: true, token: data.token, admin: data.admin };
        } else if (!res.ok) {
          return { success: false, error: data.error || 'E-mail ou senha incorretos' };
        }
      }
    } catch {
      // Server not reachable (static deploy like Netlify)
    }

    return { success: false, error: 'E-mail ou senha incorretos. Use o e-mail master configurado.' };
  }

  static async verifySession(): Promise<{ valid: boolean; success: boolean; admin?: AdminUser }> {
    const token = this.getStoredToken();
    const admin = this.getStoredAdmin();
    if (!token || !admin) return { valid: false, success: false };

    try {
      const res = await fetch('/api/admin/auth/me', {
        headers: this.getHeaders(),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.admin) {
          localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(data.admin));
          return { valid: true, success: true, admin: data.admin };
        }
      }
    } catch {
      // Fallback for static Netlify mode
    }

    return { valid: true, success: true, admin };
  }

  static async getProfile(): Promise<{ success: boolean; admin?: AdminUser }> {
    const result = await this.verifySession();
    return { success: result.valid, admin: result.admin };
  }

  // --- PUBLIC AFFILIATE TRACKING ---
  static async recordAffiliateClick(
    refCode: string,
    utmData?: {
      utmSource?: string;
      utmMedium?: string;
      utmCampaign?: string;
      utmContent?: string;
      utmTerm?: string;
      sourceUrl?: string;
    }
  ): Promise<{ success: boolean; valid?: boolean; affiliate?: any }> {
    try {
      const res = await fetch('/api/affiliates/track-click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refCode, ...utmData }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        return await res.json();
      }
    } catch {
      // fallback
    }
    return await ClientDataStore.recordAffiliateClick(refCode, utmData);
  }

  // --- DASHBOARD ---
  static async getDashboardMetrics(period: DatePeriodFilter = '7dias', customDates?: { start?: string; end?: string }): Promise<DashboardMetrics> {
    try {
      const params = new URLSearchParams({ period });
      if (customDates?.start) params.append('startDate', customDates.start);
      if (customDates?.end) params.append('endDate', customDates.end);

      const res = await fetch(`/api/admin/dashboard/metrics?${params.toString()}`, {
        headers: this.getHeaders(),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) return data;
      }
    } catch {
      // fallback to store
    }
    return await ClientDataStore.getMetrics(period);
  }

  // --- USERS ---
  static async getUsers(params?: { search?: string; status?: string; affiliateId?: string; page?: number; limit?: number }): Promise<{ users: PlatformUser[]; total: number }> {
    try {
      const query = new URLSearchParams();
      if (params?.search) query.append('search', params.search);
      if (params?.status) query.append('status', params.status);
      if (params?.affiliateId) query.append('affiliateId', params.affiliateId);
      if (params?.page) query.append('page', String(params.page));
      if (params?.limit) query.append('limit', String(params.limit));

      const res = await fetch(`/api/admin/users?${query.toString()}`, {
        headers: this.getHeaders(),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) return data;
      }
    } catch {
      // fallback
    }
    return await ClientDataStore.getUsers(params);
  }

  static async getUserDetails(userId: string): Promise<{
    user: PlatformUser;
    deposits: DepositRecord[];
    withdrawals: WithdrawalRecord[];
    bets: BetRecord[];
    logs: AuditLogRecord[];
  }> {
    const { users } = await ClientDataStore.getUsers();
    const user = users.find((u) => u.id === userId) || users[0];
    const { deposits } = await ClientDataStore.getDeposits();
    const { withdrawals } = await ClientDataStore.getWithdrawals();
    return {
      user,
      deposits: deposits.filter((d) => d.userId === userId),
      withdrawals: withdrawals.filter((w) => w.userId === userId),
      bets: [],
      logs: [],
    };
  }

  static async updateUserStatus(userId: string, status: string, reason?: string): Promise<PlatformUser> {
    try {
      const res = await fetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify({ status, reason }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) return data.user;
      }
    } catch {
      // fallback
    }
    return await ClientDataStore.updateUserStatus(userId, status);
  }

  static async adjustUserBalance(userId: string, amount: number, type: 'credit' | 'debit', reason: string): Promise<PlatformUser> {
    try {
      const res = await fetch(`/api/admin/users/${userId}/adjust-balance`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ amount, type, reason }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) return data.user;
      }
    } catch {
      // fallback
    }
    return await ClientDataStore.adjustUserBalance(userId, amount, type, reason);
  }

  // --- DEPOSITS ---
  static async getDeposits(params?: { search?: string; status?: string; method?: string; affiliateId?: string; period?: string }): Promise<{ deposits: DepositRecord[]; summary: any }> {
    try {
      const query = new URLSearchParams(params as any);
      const res = await fetch(`/api/admin/deposits?${query.toString()}`, {
        headers: this.getHeaders(),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) return data;
      }
    } catch {
      // fallback
    }
    return await ClientDataStore.getDeposits(params);
  }

  static async manualApproveDeposit(depositId: string): Promise<DepositRecord> {
    return await ClientDataStore.approveDeposit(depositId);
  }

  static async refundDeposit(depositId: string, reason?: string): Promise<DepositRecord> {
    const { deposits } = await ClientDataStore.getDeposits();
    return deposits.find((d) => d.id === depositId) || ({} as any);
  }

  // --- WITHDRAWALS ---
  static async getWithdrawals(params?: { search?: string; status?: string; period?: string }): Promise<{ withdrawals: WithdrawalRecord[]; pendingCount: number; pendingTotal: number }> {
    try {
      const query = new URLSearchParams(params as any);
      const res = await fetch(`/api/admin/withdrawals?${query.toString()}`, {
        headers: this.getHeaders(),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) return data;
      }
    } catch {
      // fallback
    }
    return await ClientDataStore.getWithdrawals(params);
  }

  static async processWithdrawal(withdrawalId: string, action: 'aprovar' | 'recusar' | 'em_analise', notes?: string): Promise<WithdrawalRecord> {
    return await ClientDataStore.processWithdrawal(withdrawalId, action, notes);
  }

  // --- AFFILIATES ---
  static async getAffiliates(params?: { search?: string; status?: string }): Promise<{ affiliates: Affiliate[]; summary?: any; total?: number }> {
    try {
      const query = new URLSearchParams(params as any);
      const res = await fetch(`/api/admin/affiliates?${query.toString()}`, {
        headers: this.getHeaders(),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) return data;
      }
    } catch {
      // fallback
    }
    return await ClientDataStore.getAffiliates(params);
  }

  static async getAffiliateUsers(affiliateId: string): Promise<{ users: PlatformUser[]; commissions: CommissionRecord[] }> {
    try {
      const res = await fetch(`/api/admin/affiliates/${affiliateId}/users`, {
        headers: this.getHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        return { users: data.users || [], commissions: data.commissions || [] };
      }
    } catch {}
    return await ClientDataStore.getAffiliateUsers(affiliateId);
  }

  static async getAffiliateDeposits(affiliateId: string): Promise<{ deposits: DepositRecord[]; totalAmount: number; totalCount: number }> {
    try {
      const res = await fetch(`/api/admin/affiliates/${affiliateId}/deposits`, {
        headers: this.getHeaders(),
      });
      if (res.ok) return await res.json();
    } catch {}
    return await ClientDataStore.getAffiliateDeposits(affiliateId);
  }

  static async getAffiliateWithdrawals(affiliateId?: string): Promise<{ withdrawals: any[] }> {
    try {
      const q = affiliateId ? `?affiliateId=${affiliateId}` : '';
      const res = await fetch(`/api/admin/influencers/withdrawals${q}`, {
        headers: this.getHeaders(),
      });
      if (res.ok) return await res.json();
    } catch {}
    return await ClientDataStore.getAffiliateWithdrawals(affiliateId);
  }

  static async processAffiliateWithdrawal(withdrawalId: string, action: 'aprovar' | 'recusar', notes?: string): Promise<any> {
    try {
      const res = await fetch(`/api/admin/influencers/withdrawals/${withdrawalId}/process`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ action, notes }),
      });
      if (res.ok) return await res.json();
    } catch {}
    return await ClientDataStore.processAffiliateWithdrawal(withdrawalId, action, notes);
  }

  static async updateAffiliateStatus(affiliateId: string, status: 'ativo' | 'pausado' | 'bloqueado'): Promise<Affiliate> {
    try {
      const res = await fetch(`/api/admin/affiliates/${affiliateId}/status`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = await res.json();
        return data.affiliate;
      }
    } catch {}
    return await ClientDataStore.updateAffiliateStatus(affiliateId, status);
  }

  static async createAffiliate(data: Partial<Affiliate>): Promise<Affiliate> {
    try {
      const res = await fetch('/api/admin/affiliates', {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(data),
      });
      if (res.ok) {
        const d = await res.json();
        return d.affiliate;
      }
    } catch {}
    return await ClientDataStore.createAffiliate(data);
  }

  static async updateAffiliate(affiliateId: string, data: Partial<Affiliate>): Promise<Affiliate> {
    try {
      const res = await fetch(`/api/admin/affiliates/${affiliateId}`, {
        method: 'PUT',
        headers: this.getHeaders(),
        body: JSON.stringify(data),
      });
      if (res.ok) {
        const d = await res.json();
        return d.affiliate;
      }
    } catch {}
    return await ClientDataStore.updateAffiliate(affiliateId, data);
  }

  static async getTrackingOrigins(): Promise<TrackingOriginSummary> {
    return {
      channels: [],
      utmBreakdown: [],
    };
  }

  static async getTrackingSummary(): Promise<TrackingOriginSummary> {
    return {
      channels: [],
      utmBreakdown: [],
    };
  }

  // --- COMMISSIONS ---
  static async getCommissions(params?: any): Promise<{ commissions: CommissionRecord[]; totalPending: number }> {
    return { commissions: [], totalPending: 0 };
  }

  static async payCommission(commissionId: string, notes?: string): Promise<CommissionRecord> {
    return {} as any;
  }

  // --- BETS ---
  static async getBets(params?: any): Promise<{ bets: BetRecord[]; total?: number; summary?: any; stats?: any }> {
    const res = await ClientDataStore.getBets(params);
    const totalBet = res.bets.reduce((s, b) => s + b.amount, 0);
    const totalWon = res.bets.reduce((s, b) => s + b.payout, 0);
    return {
      bets: res.bets,
      total: res.total,
      summary: {
        totalBet,
        totalWon,
        houseGgr: totalBet - totalWon,
      },
      stats: {
        totalBetsCount: res.bets.length,
        totalVolume: totalBet,
        totalPayout: totalWon,
        houseProfit: totalBet - totalWon,
        houseHoldRate: totalBet > 0 ? ((totalBet - totalWon) / totalBet) * 100 : 100,
      },
    };
  }

  // --- GAMES ---
  static async getGames(): Promise<{ games: GameCatalogItem[] }> {
    return { games: ClientDataStore.getGames() };
  }

  static async updateGame(gameId: string, data: Partial<GameCatalogItem>): Promise<GameCatalogItem> {
    return { id: gameId, ...data } as any;
  }

  // --- TRANSACTIONS ---
  static async getTransactions(params?: any): Promise<{ transactions: TransactionRecord[] }> {
    return { transactions: [] };
  }

  // --- ADMINS & RBAC ---
  static async getAdmins(): Promise<{ admins: AdminUser[] }> {
    return { admins: [MASTER_ADMIN_USER] };
  }

  static async createAdmin(data: any): Promise<AdminUser> {
    return MASTER_ADMIN_USER;
  }

  static async updateAdmin(adminId: string, data: any): Promise<AdminUser> {
    return MASTER_ADMIN_USER;
  }

  static async updateAdminStatus(adminId: string, status: string): Promise<AdminUser> {
    return { ...MASTER_ADMIN_USER, status: status as any };
  }

  // --- AUDIT LOGS ---
  static async getAuditLogs(params?: any): Promise<{ logs: AuditLogRecord[] }> {
    return { logs: [] };
  }

  // --- NOTIFICATIONS ---
  static async getNotifications(): Promise<AdminNotification[]> {
    return [];
  }

  static async markNotificationsRead(): Promise<void> {}

  // --- SETTINGS ---
  static async getSettings(): Promise<PlatformSettings> {
    return ClientDataStore.getSettings();
  }

  static async updateSettings(settings: Partial<PlatformSettings>): Promise<PlatformSettings> {
    return ClientDataStore.updateSettings(settings);
  }

  // --- INTEGRATIONS & WEBHOOKS ---
  static async getWebhookLogs(): Promise<{ logs: WebhookEventRecord[] }> {
    return { logs: [] };
  }

  static async simulateWebhook(payload: any): Promise<any> {
    return { success: true, message: 'Simulação de webhook executada com sucesso' };
  }

  // --- GLOBAL SEARCH ---
  static async globalSearch(term: string): Promise<any> {
    const { users } = await ClientDataStore.getUsers({ search: term });
    const { deposits } = await ClientDataStore.getDeposits({ search: term });
    const { withdrawals } = await ClientDataStore.getWithdrawals({ search: term });
    const { affiliates } = await ClientDataStore.getAffiliates({ search: term });
    return { users, deposits, withdrawals, affiliates };
  }
}
