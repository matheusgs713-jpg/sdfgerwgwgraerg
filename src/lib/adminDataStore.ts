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
import { getClientSupabase, getLocalUsers, saveLocalUsers } from './supabaseClient';

// Unified Single Admin Account Credentials
export const MASTER_ADMIN_EMAIL = 'beleensematheus350@gmail.com';
export const MASTER_ADMIN_PASS = '4321Ruim';

const STORAGE_USERS_KEY = 'velhabet_local_users';
const STORAGE_DEPOSITS_KEY = 'velhabet_local_deposits';
const STORAGE_WITHDRAWALS_KEY = 'velhabet_local_withdrawals';
const STORAGE_BETS_KEY = 'velhabet_local_bets';
const STORAGE_AFFILIATES_KEY = 'velhabet_local_affiliates';
const STORAGE_SETTINGS_KEY = 'velhabet_local_settings';

export const MASTER_ADMIN_USER: AdminUser = {
  id: 'adm_master_principal',
  name: 'Matheus (Super Admin Master)',
  email: MASTER_ADMIN_EMAIL,
  role: 'SUPER_ADMIN',
  status: 'ativo',
  createdAt: new Date().toISOString(),
  lastLoginAt: new Date().toISOString(),
  lastLoginIp: '127.0.0.1',
};

function getStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function setStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error('Storage error', e);
  }
}

// Clean any old mock data from previous sessions if they exist
function cleanupOldMockData() {
  try {
    const storedUsers = getStorage<any[]>(STORAGE_USERS_KEY, []);
    const hasMock = storedUsers.some((u) => u.id === 'usr_carlos_01' || u.name === 'Carlos Alberto Silva');
    if (hasMock) {
      localStorage.removeItem(STORAGE_USERS_KEY);
      localStorage.removeItem(STORAGE_DEPOSITS_KEY);
      localStorage.removeItem(STORAGE_WITHDRAWALS_KEY);
      localStorage.removeItem(STORAGE_AFFILIATES_KEY);
    }
  } catch {
    // ignore
  }
}

cleanupOldMockData();

export class ClientDataStore {
  static async getRealUsersList(): Promise<PlatformUser[]> {
    const localMap = getLocalUsers();
    const userList: PlatformUser[] = [];
    const seenPhones = new Set<string>();

    const supabase = getClientSupabase();
    if (supabase) {
      try {
        const { data: sbUsers } = await supabase.from('velha_users').select('*');
        if (sbUsers && Array.isArray(sbUsers)) {
          for (const u of sbUsers) {
            const cleanPhone = String(u.phone || '').replace(/\D/g, '');
            if (cleanPhone) seenPhones.add(cleanPhone);
            userList.push({
              id: u.id || 'usr_' + cleanPhone,
              name: u.name || 'Jogador ' + cleanPhone,
              phone: u.phone,
              email: u.email || undefined,
              document: u.document || undefined,
              status: (u.status as any) || 'ativo',
              balance: Number(u.balance ?? 0),
              bonus: Number(u.bonus ?? 0),
              totalDeposited: Number(u.total_deposited ?? 0),
              totalWithdrawn: Number(u.total_withdrawn ?? 0),
              totalBet: Number(u.total_bet ?? 0),
              totalWon: Number(u.total_won ?? 0),
              netResult: Number((u.total_bet ?? 0) - (u.total_won ?? 0)),
              affiliateRefCode: u.affiliate_ref || undefined,
              createdAt: u.created_at || new Date().toISOString(),
              lastLoginAt: u.last_login_at || u.created_at || new Date().toISOString(),
              lastLoginIp: u.last_login_ip || '127.0.0.1',
            });
          }
        }
      } catch (e) {
        console.warn('Supabase getRealUsersList error:', e);
      }
    }

    for (const [phoneKey, loc] of Object.entries(localMap)) {
      const cleanPhone = phoneKey.replace(/\D/g, '');
      if (!seenPhones.has(cleanPhone)) {
        seenPhones.add(cleanPhone);
        userList.push({
          id: loc.id || 'usr_' + cleanPhone,
          name: loc.name || 'Jogador ' + cleanPhone,
          phone: loc.phone || cleanPhone,
          status: (loc.status as any) || 'ativo',
          balance: Number(loc.balance ?? 0),
          bonus: Number(loc.bonus ?? 0),
          totalDeposited: Number(loc.totalDeposited ?? 0),
          totalWithdrawn: Number(loc.totalWithdrawn ?? 0),
          totalBet: 0,
          totalWon: 0,
          netResult: 0,
          affiliateRefCode: loc.affiliateRefCode || undefined,
          tracking: {
            refCode: loc.affiliateRefCode || undefined,
            utmSource: loc.utmSource || undefined,
            firstAccessAt: loc.created_at || new Date().toISOString(),
            registeredAt: loc.created_at || new Date().toISOString(),
          },
          createdAt: loc.created_at || new Date().toISOString(),
          lastLoginAt: loc.created_at || new Date().toISOString(),
          lastLoginIp: '127.0.0.1',
        });
      }
    }

    return userList;
  }

  static async getRealDepositsList(): Promise<DepositRecord[]> {
    const localDeps = getStorage<DepositRecord[]>(STORAGE_DEPOSITS_KEY, []);
    const depositList: DepositRecord[] = [...localDeps];
    const seenIds = new Set<string>(depositList.map((d) => d.id));

    const supabase = getClientSupabase();
    if (supabase) {
      try {
        const { data: sbDeps } = await supabase.from('velha_deposits').select('*').order('created_at', { ascending: false });
        if (sbDeps && Array.isArray(sbDeps)) {
          for (const d of sbDeps) {
            if (!seenIds.has(d.id)) {
              seenIds.add(d.id);
              depositList.push({
                id: d.id,
                userId: d.user_id,
                userName: d.user_name || 'Jogador ' + d.user_phone,
                userPhone: d.user_phone,
                amount: Number(d.amount ?? 0),
                fee: 0,
                netAmount: Number(d.amount ?? 0),
                paymentMethod: 'PIX',
                status: (d.status as any) || 'aprovado',
                gatewayTxId: d.gateway_tx_id || 'pix_' + d.id,
                gatewayName: 'PIX_GATEWAY',
                createdAt: d.created_at || new Date().toISOString(),
                confirmedAt: d.confirmed_at || d.created_at || new Date().toISOString(),
              });
            }
          }
        }
      } catch (e) {
        console.warn('Supabase getRealDepositsList error:', e);
      }
    }

    return depositList;
  }

  static async getRealWithdrawalsList(): Promise<WithdrawalRecord[]> {
    const localWds = getStorage<WithdrawalRecord[]>(STORAGE_WITHDRAWALS_KEY, []);
    const withdrawalList: WithdrawalRecord[] = [...localWds];
    const seenIds = new Set<string>(withdrawalList.map((w) => w.id));

    const supabase = getClientSupabase();
    if (supabase) {
      try {
        const { data: sbWds } = await supabase.from('velha_withdrawals').select('*').order('created_at', { ascending: false });
        if (sbWds && Array.isArray(sbWds)) {
          for (const w of sbWds) {
            if (!seenIds.has(w.id)) {
              seenIds.add(w.id);
              withdrawalList.push({
                id: w.id,
                userId: w.user_id,
                userName: w.user_name || 'Jogador ' + w.user_phone,
                userPhone: w.user_phone,
                amount: Number(w.amount ?? 0),
                fee: 0,
                netAmount: Number(w.amount ?? 0),
                paymentMethod: 'PIX',
                pixKey: w.pix_key || 'Chave PIX',
                pixType: (w.pix_type as any) || 'CPF',
                status: (w.status as any) || 'pendente',
                adminNotes: w.admin_notes || 'Aguardando liberação',
                processedByAdminName: w.processed_by,
                createdAt: w.created_at || new Date().toISOString(),
                updatedAt: w.updated_at || w.created_at || new Date().toISOString(),
              });
            }
          }
        }
      } catch (e) {
        console.warn('Supabase getRealWithdrawalsList error:', e);
      }
    }

    return withdrawalList;
  }

  static async getRealBetsList(): Promise<BetRecord[]> {
    const localBets = getStorage<BetRecord[]>(STORAGE_BETS_KEY, []);
    const betList: BetRecord[] = [...localBets];
    const seenIds = new Set<string>(betList.map((b) => b.id));

    const supabase = getClientSupabase();
    if (supabase) {
      try {
        const { data: sbMatches } = await supabase.from('tictactoe_matches').select('*').order('created_at', { ascending: false });
        if (sbMatches && Array.isArray(sbMatches)) {
          for (const m of sbMatches) {
            const mId = m.id ? String(m.id) : 'bet_' + Math.random().toString(36).slice(2, 8);
            if (!seenIds.has(mId)) {
              seenIds.add(mId);
              const betAmt = Number(m.bet_amount ?? 10);
              const payoutAmt = Number(m.payout ?? 0);
              betList.push({
                id: mId,
                userId: m.user_phone ? 'usr_' + m.user_phone : 'usr_anom',
                userName: m.user_phone ? 'Jogador ' + m.user_phone : 'Visitante',
                userPhone: m.user_phone || '',
                gameId: 'game_velha_invencivel',
                gameName: 'Jogo da Velha Imbatível',
                amount: betAmt,
                multiplier: payoutAmt > 0 ? payoutAmt / (betAmt || 1) : 0,
                potentialPayout: betAmt * 2.5,
                payout: payoutAmt,
                result: payoutAmt > 0 ? 'vitoria_jogador' : 'vitoria_casa',
                status: 'finalizada',
                createdAt: m.created_at || new Date().toISOString(),
              });
            }
          }
        }
      } catch (e) {
        console.warn('Supabase getRealBetsList error:', e);
      }
    }

    return betList;
  }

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
  ): Promise<{ success: boolean; valid?: boolean }> {
    const cleanCode = String(refCode || '').trim().toUpperCase();
    if (!cleanCode) return { success: true };

    const sessionKey = 'aff_click_recorded_' + cleanCode;
    const alreadyClickedInSession = sessionStorage.getItem(sessionKey);

    const affiliates = getStorage<Affiliate[]>(STORAGE_AFFILIATES_KEY, []);
    const localAff = affiliates.find((a) => a.refCode.toUpperCase() === cleanCode);
    if (localAff && !alreadyClickedInSession) {
      localAff.totalClicks = (localAff.totalClicks || 0) + 1;
      setStorage(STORAGE_AFFILIATES_KEY, affiliates);
      sessionStorage.setItem(sessionKey, 'true');
    }

    const supabase = getClientSupabase();
    if (supabase && !alreadyClickedInSession) {
      try {
        const { data: aff } = await supabase
          .from('velha_affiliates')
          .select('*')
          .ilike('ref_code', cleanCode)
          .maybeSingle();

        if (aff) {
          await supabase
            .from('velha_affiliates')
            .update({
              total_clicks: Number(aff.total_clicks ?? 0) + 1,
            })
            .eq('id', aff.id);
        }
      } catch (e) {
        console.warn('Supabase recordAffiliateClick error:', e);
      }
    }

    return { success: true, valid: true };
  }

  static async getRealAffiliatesList(): Promise<Affiliate[]> {
    const localAffs = getStorage<Affiliate[]>(STORAGE_AFFILIATES_KEY, []);
    const affList: Affiliate[] = [...localAffs];
    const seenCodes = new Set<string>(affList.map((a) => a.refCode.toUpperCase()));

    const supabase = getClientSupabase();
    if (supabase) {
      try {
        const { data: sbAffs } = await supabase.from('velha_affiliates').select('*');
        if (sbAffs && Array.isArray(sbAffs)) {
          for (const a of sbAffs) {
            const code = (a.ref_code || a.refCode || '').toUpperCase();
            if (code && !seenCodes.has(code)) {
              seenCodes.add(code);
              affList.push({
                id: a.id || 'aff_' + code,
                name: a.name || 'Divulgador ' + code,
                email: a.email || '',
                whatsapp: a.whatsapp || '',
                refCode: code,
                status: (a.status as any) || 'ativo',
                commissionModel: (a.commission_model as any) || 'revshare',
                commissionRate: Number(a.commission_rate ?? 40),
                totalClicks: Number(a.total_clicks ?? 0),
                totalRegisters: Number(a.total_registers ?? 0),
                totalActiveUsers: Number(a.total_active_users ?? 0),
                totalDepositingUsers: Number(a.total_depositing_users ?? 0),
                totalDepositsCount: Number(a.total_deposits_count ?? 0),
                totalDepositedAmount: Number(a.total_deposited_amount ?? 0),
                totalWithdrawnAmount: Number(a.total_withdrawn_amount ?? 0),
                totalRevenueBase: Number(a.total_revenue_base ?? 0),
                commissionGenerated: Number(a.commission_generated ?? 0),
                commissionApproved: Number(a.commission_approved ?? 0),
                commissionPaid: Number(a.commission_paid ?? 0),
                commissionPending: Number(a.commission_pending ?? 0),
                createdAt: a.created_at || new Date().toISOString(),
              });
            }
          }
        }
      } catch (e) {
        console.warn('Supabase getRealAffiliatesList error:', e);
      }
    }

    // Dynamic Live Aggregation: recalculate stats from real users & deposits
    try {
      const allUsers = await this.getRealUsersList();
      const allDeposits = await this.getRealDepositsList();

      for (const aff of affList) {
        const targetCode = aff.refCode.toUpperCase().trim();
        const referredUsers = allUsers.filter(
          (u) =>
            (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
            (u.affiliateId && u.affiliateId === aff.id) ||
            (u.tracking?.utmSource && u.tracking.utmSource.toUpperCase().trim() === targetCode)
        );

        const refUserPhones = new Set(referredUsers.map((u) => u.phone.replace(/\D/g, '')));
        const refUserIds = new Set(referredUsers.map((u) => u.id));

        const refDeposits = allDeposits.filter(
          (d) =>
            d.status === 'aprovado' &&
            (refUserPhones.has(d.userPhone?.replace(/\D/g, '') || '') || refUserIds.has(d.userId))
        );

        const depositingUserPhones = new Set(
          refDeposits.map((d) => d.userPhone?.replace(/\D/g, '') || d.userId)
        );

        const sumDeposits = refDeposits.reduce((acc, d) => acc + d.amount, 0);
        const countDeposits = refDeposits.length;
        const rate = aff.commissionRate || 40;

        let genCommission = 0;
        if (aff.commissionModel === 'revshare') {
          genCommission = Number(((sumDeposits * rate) / 100).toFixed(2));
        } else if (aff.commissionModel === 'cpa_deposit') {
          genCommission = depositingUserPhones.size * rate;
        } else {
          genCommission = referredUsers.length * rate;
        }

        aff.totalRegisters = Math.max(aff.totalRegisters, referredUsers.length);
        aff.totalActiveUsers = Math.max(
          aff.totalActiveUsers,
          referredUsers.filter((u) => u.status === 'ativo').length
        );
        aff.totalDepositingUsers = Math.max(aff.totalDepositingUsers, depositingUserPhones.size);
        aff.totalDepositsCount = Math.max(aff.totalDepositsCount, countDeposits);
        aff.totalDepositedAmount = Math.max(aff.totalDepositedAmount, sumDeposits);
        aff.commissionGenerated = Math.max(aff.commissionGenerated, genCommission);
        aff.commissionPending = Math.max(0, aff.commissionGenerated - (aff.commissionPaid || 0));
      }
    } catch (err) {
      console.warn('Error in live affiliate aggregation:', err);
    }

    return affList;
  }

  static async getMetrics(period: DatePeriodFilter = '7dias'): Promise<DashboardMetrics> {
    const users = await this.getRealUsersList();
    const deposits = await this.getRealDepositsList();
    const withdrawals = await this.getRealWithdrawalsList();
    const bets = await this.getRealBetsList();

    const totalDeposited = deposits
      .filter((d) => d.status === 'aprovado')
      .reduce((acc, d) => acc + d.amount, 0);

    const totalWithdrawn = withdrawals
      .filter((w) => w.status === 'pago')
      .reduce((acc, w) => acc + w.amount, 0);

    const pendingWithdrawals = withdrawals.filter((w) => w.status === 'pendente' || w.status === 'em_analise');
    const pendingWithdrawalsAmount = pendingWithdrawals.reduce((acc, w) => acc + w.amount, 0);

    const totalBetsAmount = bets.reduce((acc, b) => acc + b.amount, 0);
    const totalWonAmount = bets.reduce((acc, b) => acc + b.payout, 0);
    const ggrRevenue = Number((totalBetsAmount - totalWonAmount).toFixed(2));

    const now = new Date();
    const isToday = (dStr: string) => new Date(dStr).toDateString() === now.toDateString();
    const is7Days = (dStr: string) => now.getTime() - new Date(dStr).getTime() <= 7 * 86400000;

    const newUsersToday = users.filter((u) => isToday(u.createdAt)).length;
    const newUsers7Days = users.filter((u) => is7Days(u.createdAt)).length;
    const depositsToday = deposits
      .filter((d) => d.status === 'aprovado' && isToday(d.createdAt))
      .reduce((acc, d) => acc + d.amount, 0);

    const chartDepositsVsWithdrawals: { date: string; deposits: number; withdrawals: number }[] = [];
    const chartNewUsersByDay: { date: string; users: number }[] = [];
    const chartBettingVolumeByDay: { date: string; volume: number; houseProfit: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const dayDate = new Date(now.getTime() - i * 86400000);
      const dayStr = dayDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      const dayDateOnly = dayDate.toDateString();

      const dayDeps = deposits
        .filter((d) => d.status === 'aprovado' && new Date(d.createdAt).toDateString() === dayDateOnly)
        .reduce((s, d) => s + d.amount, 0);

      const dayWds = withdrawals
        .filter((w) => w.status === 'pago' && new Date(w.createdAt).toDateString() === dayDateOnly)
        .reduce((s, w) => s + w.amount, 0);

      const dayUsers = users.filter((u) => new Date(u.createdAt).toDateString() === dayDateOnly).length;
      const dayBets = bets.filter((b) => new Date(b.createdAt).toDateString() === dayDateOnly);
      const dayVol = dayBets.reduce((s, b) => s + b.amount, 0);
      const dayProfit = dayVol - dayBets.reduce((s, b) => s + b.payout, 0);

      chartDepositsVsWithdrawals.push({ date: dayStr, deposits: dayDeps, withdrawals: dayWds });
      chartNewUsersByDay.push({ date: dayStr, users: dayUsers });
      chartBettingVolumeByDay.push({ date: dayStr, volume: dayVol, houseProfit: dayProfit });
    }

    return {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.status === 'ativo').length,
      onlineUsers: users.length > 0 ? 1 : 0,
      newUsersToday,
      newUsers7Days,
      totalDeposited,
      depositsToday,
      totalWithdrawn,
      pendingWithdrawalsCount: pendingWithdrawals.length,
      pendingWithdrawalsAmount,
      approvedWithdrawalsAmount: totalWithdrawn,
      rejectedWithdrawalsCount: withdrawals.filter((w) => w.status === 'recusado').length,
      totalMovedVolume: totalDeposited + totalWithdrawn,
      ggrRevenue,
      chartDepositsVsWithdrawals,
      chartNewUsersByDay,
      chartBettingVolumeByDay,
      chartUsersByOrigin: [],
    };
  }

  static async getUsers(params?: { search?: string; status?: string; affiliateId?: string }): Promise<{ users: PlatformUser[]; total: number }> {
    let users = await this.getRealUsersList();

    if (params?.search) {
      const q = params.search.toLowerCase();
      users = users.filter((u) => (u.name && u.name.toLowerCase().includes(q)) || (u.phone && u.phone.includes(q)) || (u.email && u.email.toLowerCase().includes(q)));
    }
    if (params?.status && params.status !== 'todos') {
      users = users.filter((u) => u.status === params.status);
    }
    if (params?.affiliateId) {
      users = users.filter((u) => u.affiliateId === params.affiliateId || u.affiliateRefCode === params.affiliateId);
    }

    return { users, total: users.length };
  }

  static async updateUserStatus(userId: string, status: string): Promise<PlatformUser> {
    const users = await this.getRealUsersList();
    const user = users.find((u) => u.id === userId);
    if (user) {
      user.status = status as any;
      const cleanPhone = user.phone.replace(/\D/g, '');
      const localUsers = getLocalUsers();
      if (localUsers[cleanPhone]) {
        localUsers[cleanPhone].status = status;
        saveLocalUsers(localUsers);
      }
      const supabase = getClientSupabase();
      if (supabase) {
        try {
          await supabase.from('velha_users').update({ status }).eq('phone', cleanPhone);
        } catch {
          // ignore
        }
      }
      return user;
    }
    return {
      id: userId,
      name: 'Jogador',
      phone: '',
      status: status as any,
      balance: 0,
      bonus: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      totalBet: 0,
      totalWon: 0,
      netResult: 0,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      lastLoginIp: '127.0.0.1',
    };
  }

  static async adjustUserBalance(userId: string, amount: number, type: 'credit' | 'debit', reason: string): Promise<PlatformUser> {
    const users = await this.getRealUsersList();
    const user = users.find((u) => u.id === userId);
    if (user) {
      if (type === 'credit') {
        user.balance += amount;
      } else {
        user.balance = Math.max(0, user.balance - amount);
      }
      const cleanPhone = user.phone.replace(/\D/g, '');
      const localUsers = getLocalUsers();
      if (localUsers[cleanPhone]) {
        localUsers[cleanPhone].balance = user.balance;
        saveLocalUsers(localUsers);
      }
      const supabase = getClientSupabase();
      if (supabase) {
        try {
          await supabase.from('velha_users').update({ balance: user.balance }).eq('phone', cleanPhone);
        } catch {
          // ignore
        }
      }
      return user;
    }
    throw new Error('Usuário não encontrado');
  }

  static async getDeposits(params?: { search?: string; status?: string }): Promise<{ deposits: DepositRecord[]; summary: any }> {
    let deposits = await this.getRealDepositsList();

    if (params?.search) {
      const q = params.search.toLowerCase();
      deposits = deposits.filter((d) => (d.userName && d.userName.toLowerCase().includes(q)) || (d.userPhone && d.userPhone.includes(q)) || (d.id && d.id.includes(q)));
    }
    if (params?.status && params.status !== 'todos') {
      deposits = deposits.filter((d) => d.status === params.status);
    }

    const totalApproved = deposits.filter((d) => d.status === 'aprovado').reduce((acc, d) => acc + d.amount, 0);
    const totalPending = deposits.filter((d) => d.status === 'pendente').reduce((acc, d) => acc + d.amount, 0);

    return {
      deposits,
      summary: {
        totalAmount: totalApproved,
        totalCount: deposits.length,
        approvedAmount: totalApproved,
        approvedCount: deposits.filter((d) => d.status === 'aprovado').length,
        pendingAmount: totalPending,
        pendingCount: deposits.filter((d) => d.status === 'pendente').length,
      },
    };
  }

  static async approveDeposit(depositId: string): Promise<DepositRecord> {
    const deposits = getStorage<DepositRecord[]>(STORAGE_DEPOSITS_KEY, []);
    const dep = deposits.find((d) => d.id === depositId);
    if (dep) {
      dep.status = 'aprovado';
      dep.confirmedAt = new Date().toISOString();
      setStorage(STORAGE_DEPOSITS_KEY, deposits);

      const supabase = getClientSupabase();
      if (supabase) {
        try {
          await supabase.from('velha_deposits').update({ status: 'aprovado' }).eq('id', depositId);
        } catch {
          // ignore
        }
      }
      return dep;
    }
    throw new Error('Depósito não encontrado');
  }

  static async getWithdrawals(params?: { search?: string; status?: string }): Promise<{ withdrawals: WithdrawalRecord[]; pendingCount: number; pendingTotal: number }> {
    let withdrawals = await this.getRealWithdrawalsList();

    if (params?.search) {
      const q = params.search.toLowerCase();
      withdrawals = withdrawals.filter((w) => (w.userName && w.userName.toLowerCase().includes(q)) || (w.userPhone && w.userPhone.includes(q)) || (w.pixKey && w.pixKey.includes(q)));
    }
    if (params?.status && params.status !== 'todos') {
      withdrawals = withdrawals.filter((w) => w.status === params.status);
    }

    const pending = withdrawals.filter((w) => w.status === 'pendente' || w.status === 'em_analise');
    const pendingTotal = pending.reduce((acc, w) => acc + w.amount, 0);

    return { withdrawals, pendingCount: pending.length, pendingTotal };
  }

  static async processWithdrawal(withdrawalId: string, action: 'aprovar' | 'recusar' | 'em_analise', notes?: string): Promise<WithdrawalRecord> {
    const withdrawals = getStorage<WithdrawalRecord[]>(STORAGE_WITHDRAWALS_KEY, []);
    const wd = withdrawals.find((w) => w.id === withdrawalId);
    const newStatus = action === 'aprovar' ? 'pago' : action === 'recusar' ? 'recusado' : 'em_analise';

    if (wd) {
      wd.status = newStatus;
      wd.adminNotes = notes || (action === 'aprovar' ? 'Aprovado pelo Super Admin Master' : 'Recusado pelo Super Admin Master');
      wd.processedByAdminName = 'Matheus (Super Admin Master)';
      wd.updatedAt = new Date().toISOString();
      setStorage(STORAGE_WITHDRAWALS_KEY, withdrawals);
    }

    const supabase = getClientSupabase();
    if (supabase) {
      try {
        await supabase.from('velha_withdrawals').update({
          status: newStatus,
          admin_notes: notes || (action === 'aprovar' ? 'Aprovado pelo Super Admin Master' : 'Recusado pelo Super Admin Master'),
          processed_by: 'Matheus (Super Admin Master)',
          updated_at: new Date().toISOString(),
        }).eq('id', withdrawalId);
      } catch {
        // ignore
      }
    }

    if (wd) return wd;

    return {
      id: withdrawalId,
      userId: 'usr_unknown',
      userName: 'Jogador',
      userPhone: '',
      amount: 50,
      fee: 0,
      netAmount: 50,
      paymentMethod: 'PIX',
      pixKey: 'Chave PIX',
      pixType: 'CPF',
      status: newStatus,
      adminNotes: notes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  static async getBets(params?: { search?: string; outcome?: string }): Promise<{ bets: BetRecord[]; total: number }> {
    let bets = await this.getRealBetsList();

    if (params?.search) {
      const q = params.search.toLowerCase();
      bets = bets.filter((b) => (b.userName && b.userName.toLowerCase().includes(q)) || (b.userPhone && b.userPhone.includes(q)));
    }

    return { bets, total: bets.length };
  }

  static async getAffiliates(params?: { search?: string; status?: string }): Promise<{ affiliates: Affiliate[]; summary: any }> {
    let affiliates = await this.getRealAffiliatesList();

    if (params?.search) {
      const q = params.search.toLowerCase();
      affiliates = affiliates.filter((a) => a.name.toLowerCase().includes(q) || a.refCode.toLowerCase().includes(q));
    }
    if (params?.status && params.status !== 'todos') {
      affiliates = affiliates.filter((a) => a.status === params.status);
    }

    const totalCommissions = affiliates.reduce((acc, a) => acc + a.commissionGenerated, 0);
    const totalPending = affiliates.reduce((acc, a) => acc + a.commissionPending, 0);

    return {
      affiliates,
      summary: {
        totalAffiliates: affiliates.length,
        activeAffiliates: affiliates.filter((a) => a.status === 'ativo').length,
        totalCommissionsGenerated: totalCommissions,
        totalCommissionsPaid: affiliates.reduce((acc, a) => acc + a.commissionPaid, 0),
        totalCommissionsPending: totalPending,
      },
    };
  }

  static async getAffiliateUsers(
    affiliateId: string
  ): Promise<{ users: PlatformUser[]; commissions: CommissionRecord[] }> {
    const affiliates = await this.getRealAffiliatesList();
    const aff = affiliates.find(
      (a) => a.id === affiliateId || a.refCode.toUpperCase() === affiliateId.toUpperCase()
    );
    const targetCode = aff ? aff.refCode.toUpperCase().trim() : affiliateId.toUpperCase().trim();

    const allUsers = await this.getRealUsersList();
    const allDeposits = await this.getRealDepositsList();

    const matchedUsers = allUsers.filter(
      (u) =>
        (u.affiliateRefCode && u.affiliateRefCode.toUpperCase().trim() === targetCode) ||
        (u.affiliateId && (u.affiliateId === affiliateId || (aff && u.affiliateId === aff.id))) ||
        (u.tracking?.utmSource && u.tracking.utmSource.toUpperCase().trim() === targetCode)
    );

    // Calculate real live deposits for each referred user
    for (const u of matchedUsers) {
      const cleanPhone = u.phone.replace(/\D/g, '');
      const userDeps = allDeposits.filter(
        (d) =>
          d.status === 'aprovado' &&
          (d.userPhone?.replace(/\D/g, '') === cleanPhone || d.userId === u.id)
      );
      u.totalDeposited = userDeps.reduce((sum, d) => sum + d.amount, 0);
    }

    return { users: matchedUsers, commissions: [] };
  }

  static async getAffiliateDeposits(
    affiliateId: string
  ): Promise<{ deposits: DepositRecord[]; totalAmount: number; totalCount: number }> {
    const { users } = await this.getAffiliateUsers(affiliateId);
    const userPhones = new Set(users.map((u) => u.phone.replace(/\D/g, '')));
    const userIds = new Set(users.map((u) => u.id));

    const allDeposits = await this.getRealDepositsList();
    const matchedDeposits = allDeposits.filter(
      (d) =>
        (d.userPhone && userPhones.has(d.userPhone.replace(/\D/g, ''))) ||
        (d.userId && userIds.has(d.userId))
    );

    const approved = matchedDeposits.filter((d) => d.status === 'aprovado');
    const totalAmount = approved.reduce((sum, d) => sum + d.amount, 0);

    return {
      deposits: matchedDeposits,
      totalAmount,
      totalCount: matchedDeposits.length,
    };
  }

  static async getAffiliateWithdrawals(
    affiliateId?: string
  ): Promise<{ withdrawals: any[] }> {
    const withdrawals = getStorage<any[]>('velha_influencer_withdrawals_store', []);
    if (affiliateId && affiliateId !== 'todos') {
      return { withdrawals: withdrawals.filter((w) => w.affiliateId === affiliateId) };
    }
    return { withdrawals };
  }

  static async processAffiliateWithdrawal(
    withdrawalId: string,
    action: 'aprovar' | 'recusar',
    notes?: string
  ): Promise<any> {
    const withdrawals = getStorage<any[]>('velha_influencer_withdrawals_store', []);
    const idx = withdrawals.findIndex((w) => w.id === withdrawalId);
    if (idx === -1) throw new Error('Saque de afiliado não encontrado');

    const item = withdrawals[idx];
    const prevStatus = item.status;
    item.status = action === 'aprovar' ? 'pago' : 'recusado';
    item.adminNotes = notes || (action === 'aprovar' ? 'Aprovado pelo Admin' : 'Recusado pelo Admin');
    item.processedAt = new Date().toISOString();
    withdrawals[idx] = item;
    setStorage('velha_influencer_withdrawals_store', withdrawals);

    // Update affiliate balance if refused (refund available balance)
    const affiliates = getStorage<Affiliate[]>(STORAGE_AFFILIATES_KEY, []);
    const affIdx = affiliates.findIndex((a) => a.id === item.affiliateId);
    if (affIdx !== -1) {
      if (action === 'aprovar' && prevStatus !== 'pago') {
        affiliates[affIdx].commissionPaid = (affiliates[affIdx].commissionPaid || 0) + item.amount;
      } else if (action === 'recusar' && prevStatus !== 'recusado') {
        affiliates[affIdx].availableBalance = (affiliates[affIdx].availableBalance || 0) + item.amount;
      }
      setStorage(STORAGE_AFFILIATES_KEY, affiliates);
    }

    return item;
  }

  static async updateAffiliateStatus(
    affiliateId: string,
    status: 'ativo' | 'pausado' | 'bloqueado'
  ): Promise<Affiliate> {
    const affiliates = getStorage<Affiliate[]>(STORAGE_AFFILIATES_KEY, []);
    const idx = affiliates.findIndex((a) => a.id === affiliateId);
    if (idx === -1) throw new Error('Afiliado não encontrado');
    affiliates[idx].status = status;
    setStorage(STORAGE_AFFILIATES_KEY, affiliates);
    return affiliates[idx];
  }

  static async updateAffiliate(
    affiliateId: string,
    data: Partial<Affiliate>
  ): Promise<Affiliate> {
    const affiliates = getStorage<Affiliate[]>(STORAGE_AFFILIATES_KEY, []);
    const idx = affiliates.findIndex((a) => a.id === affiliateId);
    if (idx === -1) throw new Error('Afiliado não encontrado');
    affiliates[idx] = { ...affiliates[idx], ...data };
    setStorage(STORAGE_AFFILIATES_KEY, affiliates);
    return affiliates[idx];
  }

  static async createAffiliate(data: Partial<Affiliate>): Promise<Affiliate> {
    const affiliates = getStorage<Affiliate[]>(STORAGE_AFFILIATES_KEY, []);
    const newAff: Affiliate = {
      id: 'aff_' + Date.now().toString(36),
      name: data.name || 'Novo Divulgador',
      email: data.email || '',
      whatsapp: data.whatsapp || '',
      refCode: (data.refCode || 'AFF' + Math.floor(100 + Math.random() * 900)).toUpperCase(),
      status: 'ativo',
      commissionModel: data.commissionModel || 'revshare',
      commissionRate: data.commissionRate || 40,
      totalClicks: 0,
      totalRegisters: 0,
      totalActiveUsers: 0,
      totalDepositingUsers: 0,
      totalDepositsCount: 0,
      totalDepositedAmount: 0,
      totalWithdrawnAmount: 0,
      totalRevenueBase: 0,
      commissionGenerated: 0,
      commissionApproved: 0,
      commissionPaid: 0,
      commissionPending: 0,
      createdAt: new Date().toISOString(),
    };

    affiliates.unshift(newAff);
    setStorage(STORAGE_AFFILIATES_KEY, affiliates);

    const supabase = getClientSupabase();
    if (supabase) {
      try {
        await supabase.from('velha_affiliates').insert([
          {
            id: newAff.id,
            name: newAff.name,
            email: newAff.email,
            whatsapp: newAff.whatsapp,
            ref_code: newAff.refCode,
            status: newAff.status,
            commission_model: newAff.commissionModel,
            commission_rate: newAff.commissionRate,
            created_at: newAff.createdAt,
          },
        ]);
      } catch {
        // ignore
      }
    }

    return newAff;
  }

  static getSettings(): PlatformSettings {
    const defaultSettings: PlatformSettings = {
      platformName: 'Velha Bet Oficial',
      platformUrl: 'https://velhabet.com',
      maintenanceMode: false,
      minDepositAmount: 5.0,
      maxDepositAmount: 10000.0,
      minWithdrawalAmount: 10.0,
      maxWithdrawalAmount: 5000.0,
      welcomeBonusAmount: 0,
      autoApproveWithdrawalLimit: 0,
      defaultAffiliateRevShare: 40.0,
      defaultAffiliateCPA: 30.0,
      activePaymentGateway: 'MERCADO_PAGO_PIX',
      requireDocumentForWithdrawal: false,
      webhookSecretSet: true,
      updatedAt: new Date().toISOString(),
    };
    return getStorage<PlatformSettings>(STORAGE_SETTINGS_KEY, defaultSettings);
  }

  static updateSettings(settings: Partial<PlatformSettings>): PlatformSettings {
    const current = this.getSettings();
    const updated = { ...current, ...settings, updatedAt: new Date().toISOString() };
    setStorage(STORAGE_SETTINGS_KEY, updated);
    return updated;
  }

  static getGames(): GameCatalogItem[] {
    return [
      {
        id: 'game_velha_invencivel',
        name: 'Jogo da Velha Imbatível',
        slug: 'jogo-da-velha',
        category: 'Tabuleiro',
        status: 'ativo',
        rtpPercentage: 94.5,
        minBet: 1.0,
        maxBet: 500.0,
        totalBetsCount: 1,
        totalVolume: 10.0,
        houseProfit: 10.0,
        createdAt: new Date().toISOString(),
      },
    ];
  }
}
