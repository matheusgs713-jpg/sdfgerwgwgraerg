import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AuthUser } from '../types';

// Storage keys
export const LS_USERS_KEY = 'velha_bet_users_storage_v1';
export const LS_CURRENT_USER = 'velha_bet_active_user';
export const LS_SUPABASE_URL = 'velha_custom_supabase_url';
export const LS_SUPABASE_KEY = 'velha_custom_supabase_key';
export const LS_DEPOSITS_KEY = 'velhabet_local_deposits';
export const LS_WITHDRAWALS_KEY = 'velhabet_local_withdrawals';
export const LS_BETS_KEY = 'velhabet_local_bets';
export const LS_AFFILIATES_KEY = 'velhabet_local_affiliates';

// Default Supabase configuration
const DEFAULT_SUPABASE_URL = 'https://wtkmwddbrntlagxfpprs.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind0a213ZGRicm50bGFneGZwcHJzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY3MTczMTIsImV4cCI6MjEwMjI5MzMxMn0.NZRPnzSFIMQuQoJn0Fc0oJ8K-V8RCvXEzYqA1NHVvHI';

let cachedClient: SupabaseClient | null = null;

export function getClientSupabase(): SupabaseClient | null {
  if (cachedClient) return cachedClient;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const metaEnv = (import.meta as any)?.env || {};

  const url =
    metaEnv.VITE_SUPABASE_URL ||
    localStorage.getItem(LS_SUPABASE_URL) ||
    DEFAULT_SUPABASE_URL;

  const key =
    metaEnv.VITE_SUPABASE_ANON_KEY ||
    localStorage.getItem(LS_SUPABASE_KEY) ||
    DEFAULT_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }

  try {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    return cachedClient;
  } catch (err) {
    console.warn('Erro ao inicializar Supabase no navegador:', err);
    return null;
  }
}

export function saveCustomSupabaseConfig(url: string, key: string) {
  if (url && key) {
    localStorage.setItem(LS_SUPABASE_URL, url.trim());
    localStorage.setItem(LS_SUPABASE_KEY, key.trim());
    cachedClient = null;
  }
}

// Local storage fallback helpers
export interface LocalUserData {
  phone: string;
  passwordHash: string;
  balance: number;
  bonus: number;
  created_at: string;
  id: string;
  name?: string;
  username?: string;
  totalDeposited?: number;
  totalWithdrawn?: number;
  status?: string;
  affiliateRefCode?: string;
  utmSource?: string;
}

export function getLocalUsers(): Record<string, LocalUserData> {
  try {
    const raw = localStorage.getItem(LS_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalUsers(users: Record<string, any>) {
  try {
    localStorage.setItem(LS_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

// Simple hash for local security
export function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return 'vh_' + Math.abs(hash).toString(36);
}

/**
 * Get stored or URL affiliate referral code reliably
 */
export function getStoredAffiliateCode(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const fromLocal = localStorage.getItem('affiliate_ref_code');
    if (fromLocal && fromLocal.trim()) return fromLocal.trim().toUpperCase();

    const fromSession = sessionStorage.getItem('affiliate_ref_code');
    if (fromSession && fromSession.trim()) return fromSession.trim().toUpperCase();

    const searchParams = new URLSearchParams(window.location.search);
    let hashQuery = '';
    if (window.location.hash && window.location.hash.includes('?')) {
      hashQuery = window.location.hash.split('?')[1] || '';
    }
    const hashParams = new URLSearchParams(hashQuery);

    const fromUrl =
      searchParams.get('ref') ||
      searchParams.get('r') ||
      searchParams.get('aff') ||
      searchParams.get('afiliado') ||
      searchParams.get('invite') ||
      searchParams.get('code') ||
      hashParams.get('ref') ||
      hashParams.get('r') ||
      hashParams.get('aff') ||
      hashParams.get('afiliado') ||
      hashParams.get('invite') ||
      hashParams.get('code');

    if (fromUrl && fromUrl.trim()) {
      const clean = fromUrl.trim().toUpperCase();
      localStorage.setItem('affiliate_ref_code', clean);
      sessionStorage.setItem('affiliate_ref_code', clean);
      return clean;
    }
  } catch {}
  return undefined;
}

/**
 * Register User - syncs to Supabase velha_users AND local storage
 */
export async function registerAuthUser(phone: string, password: string, username?: string): Promise<{ user: AuthUser; message: string }> {
  const cleanPhone = phone.replace(/\D/g, '');
  const formattedPhone = phone.trim();
  const chosenName = (username || '').trim() || 'Jogador Velha Bet';
  const refCode = getStoredAffiliateCode();
  const utmSource = localStorage.getItem('utm_source') || undefined;
  const utmMedium = localStorage.getItem('utm_medium') || undefined;
  const utmCampaign = localStorage.getItem('utm_campaign') || undefined;
  const utmContent = localStorage.getItem('utm_content') || undefined;

  // 1. Try server endpoint first if available
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        password,
        name: chosenName,
        username: chosenName,
        refCode,
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent,
      }),
    });

    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Erro no cadastro.');
      }
      localStorage.setItem(LS_CURRENT_USER, JSON.stringify(data.user));
      localStorage.setItem('velhabet_user_session', JSON.stringify(data.user));
      const localUsers = getLocalUsers();
      localUsers[cleanPhone] = {
        id: data.user.id,
        phone: cleanPhone,
        name: data.user.name || chosenName,
        username: data.user.name || chosenName,
        passwordHash: simpleHash(password),
        balance: data.user.balance,
        bonus: data.user.bonus,
        created_at: data.user.created_at || new Date().toISOString(),
        status: 'ativo',
        totalDeposited: 0,
        totalWithdrawn: 0,
        affiliateRefCode: refCode || undefined,
        utmSource: utmSource || undefined,
      };
      saveLocalUsers(localUsers);

      // Increment local and supabase affiliate registers
      if (refCode) {
        try {
          const rawAffs = localStorage.getItem('velhabet_admin_affiliates');
          if (rawAffs) {
            const affList = JSON.parse(rawAffs);
            const target = affList.find(
              (a: any) => a.refCode?.toUpperCase() === refCode.trim().toUpperCase()
            );
            if (target) {
              target.totalRegisters = (target.totalRegisters || 0) + 1;
              target.totalActiveUsers = (target.totalActiveUsers || 0) + 1;
              localStorage.setItem('velhabet_admin_affiliates', JSON.stringify(affList));
            }
          }
        } catch {}
      }

      return { user: data.user, message: data.message || 'Cadastro realizado com sucesso!' };
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg && !msg.includes('Failed to fetch') && !msg.includes('NetworkError') && !msg.includes('Unexpected token')) {
      throw err;
    }
  }

  // 2. Client-side Supabase integration
  const supabase = getClientSupabase();
  const passwordHash = simpleHash(password);
  const initialBalance = 0.0;
  const initialBonus = 0.0;
  const userId = 'usr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = new Date().toISOString();

  if (supabase) {
    try {
      const { data: existing } = await supabase
        .from('velha_users')
        .select('id, phone, name')
        .or(`phone.eq.${cleanPhone},phone.eq.${formattedPhone}`)
        .maybeSingle();

      if (existing) {
        throw new Error('Este número de telefone já está cadastrado. Faça login na sua conta!');
      }

      if (cleanPhone.length >= 8) {
        const last8 = cleanPhone.slice(-8);
        const { data: similarMatches } = await supabase
          .from('velha_users')
          .select('id, phone')
          .ilike('phone', `%${last8}%`)
          .limit(1);

        if (similarMatches && similarMatches.length > 0) {
          throw new Error('Este número de telefone já está cadastrado. Faça login na sua conta!');
        }
      }

      if (chosenName) {
        const { data: nameExisting } = await supabase
          .from('velha_users')
          .select('id, name')
          .ilike('name', chosenName)
          .maybeSingle();

        if (nameExisting) {
          throw new Error('Este nome de usuário já está em uso. Por favor, escolha outro.');
        }
      }

      const { data: inserted, error: insertError } = await supabase
        .from('velha_users')
        .insert([
          {
            id: userId,
            phone: cleanPhone,
            password_hash: passwordHash,
            name: chosenName,
            balance: initialBalance,
            bonus: initialBonus,
            status: 'ativo',
            affiliate_ref: refCode || null,
            utm_source: utmSource || null,
            created_at: now,
          },
        ])
        .select()
        .single();

      if (insertError) {
        console.warn('Supabase direct insert warning:', insertError);
      } else if (inserted) {
        const user: AuthUser = {
          id: inserted.id || userId,
          phone: cleanPhone,
          name: inserted.name || chosenName,
          username: inserted.name || chosenName,
          balance: Number(inserted.balance ?? initialBalance),
          bonus: Number(inserted.bonus ?? initialBonus),
          created_at: inserted.created_at || now,
          isLoggedIn: true,
        };
        localStorage.setItem(LS_CURRENT_USER, JSON.stringify(user));
        localStorage.setItem('velhabet_user_session', JSON.stringify(user));
        
        const localUsers = getLocalUsers();
        localUsers[cleanPhone] = {
          id: user.id,
          phone: cleanPhone,
          name: user.name,
          username: user.name,
          passwordHash,
          balance: user.balance,
          bonus: user.bonus,
          created_at: user.created_at,
          status: 'ativo',
          totalDeposited: 0,
          totalWithdrawn: 0,
          affiliateRefCode: refCode || undefined,
          utmSource: utmSource || undefined,
        };
        saveLocalUsers(localUsers);

        // Update affiliate register counter in Supabase & LocalStorage
        if (refCode) {
          try {
            const { data: aff } = await supabase
              .from('velha_affiliates')
              .select('*')
              .ilike('ref_code', refCode.trim())
              .maybeSingle();

            if (aff) {
              await supabase
                .from('velha_affiliates')
                .update({
                  total_registers: Number(aff.total_registers ?? 0) + 1,
                  total_active_users: Number(aff.total_active_users ?? 0) + 1,
                })
                .eq('id', aff.id);
            }
          } catch (affErr) {
            console.warn('Error incrementing affiliate register in Supabase:', affErr);
          }

          try {
            const rawAffs = localStorage.getItem('velhabet_admin_affiliates');
            if (rawAffs) {
              const affList = JSON.parse(rawAffs);
              const target = affList.find(
                (a: any) => a.refCode?.toUpperCase() === refCode.trim().toUpperCase()
              );
              if (target) {
                target.totalRegisters = (target.totalRegisters || 0) + 1;
                target.totalActiveUsers = (target.totalActiveUsers || 0) + 1;
                localStorage.setItem('velhabet_admin_affiliates', JSON.stringify(affList));
              }
            }
          } catch {
            // ignore
          }
        }

        return { user, message: 'Cadastro realizado com sucesso!' };
      }
    } catch (sbErr: unknown) {
      const msg = sbErr instanceof Error ? sbErr.message : '';
      if (msg.includes('já está cadastrado')) {
        throw sbErr;
      }
      console.warn('Supabase fallback to local:', sbErr);
    }
  }

  // 3. Resilient Local Database
  const localUsers = getLocalUsers();
  if (localUsers[cleanPhone] || (cleanPhone.length >= 8 && Object.keys(localUsers).some(k => k.includes(cleanPhone.slice(-8))))) {
    throw new Error('Este número de telefone já está cadastrado. Faça login na sua conta!');
  }

  if (chosenName && Object.values(localUsers).some(u => u.name?.toLowerCase() === chosenName.toLowerCase() || u.username?.toLowerCase() === chosenName.toLowerCase())) {
    throw new Error('Este nome de usuário já está em uso. Por favor, escolha outro.');
  }

  const newLocalUser = {
    id: userId,
    phone: cleanPhone,
    name: chosenName,
    username: chosenName,
    passwordHash,
    balance: initialBalance,
    bonus: initialBonus,
    created_at: now,
    status: 'ativo',
    totalDeposited: 0,
    totalWithdrawn: 0,
    affiliateRefCode: refCode || undefined,
    utmSource: utmSource || undefined,
  };

  localUsers[cleanPhone] = newLocalUser;
  saveLocalUsers(localUsers);

  // Update affiliate register counter in local storage
  if (refCode) {
    try {
      const rawAffs = localStorage.getItem('velhabet_admin_affiliates');
      if (rawAffs) {
        const affList = JSON.parse(rawAffs);
        const target = affList.find(
          (a: any) => a.refCode?.toUpperCase() === refCode.trim().toUpperCase()
        );
        if (target) {
          target.totalRegisters = (target.totalRegisters || 0) + 1;
          target.totalActiveUsers = (target.totalActiveUsers || 0) + 1;
          localStorage.setItem('velhabet_admin_affiliates', JSON.stringify(affList));
        }
      }
    } catch {
      // ignore
    }
  }

  const authUser: AuthUser = {
    id: userId,
    phone: cleanPhone,
    name: chosenName,
    username: chosenName,
    balance: initialBalance,
    bonus: initialBonus,
    created_at: now,
    isLoggedIn: true,
  };

  localStorage.setItem(LS_CURRENT_USER, JSON.stringify(authUser));
  localStorage.setItem('velhabet_user_session', JSON.stringify(authUser));
  return { user: authUser, message: 'Cadastro realizado com sucesso!' };
}

/**
 * Login User
 */
export async function loginAuthUser(phoneOrUsername: string, password: string): Promise<{ user: AuthUser; message: string }> {
  const cleanPhone = phoneOrUsername.replace(/\D/g, '');
  const rawInput = phoneOrUsername.trim();

  // 1. Try server endpoint first
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: cleanPhone, identifier: rawInput, password }),
    });

    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        // Sync to local storage
        const localUsers = getLocalUsers();
        if (localUsers[data.user.phone]) {
          localUsers[data.user.phone].balance = data.user.balance;
          saveLocalUsers(localUsers);
        }
        localStorage.setItem(LS_CURRENT_USER, JSON.stringify(data.user));
        localStorage.setItem('velhabet_user_session', JSON.stringify(data.user));
        return { user: data.user, message: data.message || 'Login efetuado com sucesso!' };
      } else if (!res.ok && data.error) {
        throw new Error(data.error);
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg && !msg.includes('Failed to fetch') && !msg.includes('NetworkError')) {
      throw err;
    }
  }

  // 2. Client-side Supabase Login
  const supabase = getClientSupabase();
  const passwordHash = simpleHash(password);

  if (supabase) {
    try {
      let dbUser = null;

      if (cleanPhone && cleanPhone.length >= 8) {
        const { data: exactPhoneMatch } = await supabase
          .from('velha_users')
          .select('*')
          .eq('phone', cleanPhone)
          .maybeSingle();

        if (exactPhoneMatch) {
          dbUser = exactPhoneMatch;
        } else {
          const last8 = cleanPhone.slice(-8);
          const { data: similarMatches } = await supabase
            .from('velha_users')
            .select('*')
            .ilike('phone', `%${last8}%`)
            .limit(1);

          if (similarMatches && similarMatches.length > 0) {
            dbUser = similarMatches[0];
          }
        }
      }

      if (!dbUser && rawInput) {
        const { data: usernameMatch } = await supabase
          .from('velha_users')
          .select('*')
          .ilike('name', rawInput)
          .maybeSingle();

        if (usernameMatch) {
          dbUser = usernameMatch;
        }
      }

      if (dbUser) {
        const storedHash = String(dbUser.password_hash || '');
        const isMatch =
          storedHash === passwordHash ||
          storedHash === password ||
          storedHash === simpleHash(password) ||
          storedHash.toLowerCase() === password.toLowerCase();

        if (!isMatch) {
          throw new Error('Senha incorreta para esta conta.');
        }

        const user: AuthUser = {
          id: dbUser.id,
          phone: dbUser.phone || cleanPhone,
          name: dbUser.name || 'Jogador Velha Bet',
          username: dbUser.name || 'Jogador Velha Bet',
          balance: Number(dbUser.balance ?? 50),
          bonus: Number(dbUser.bonus ?? 50),
          created_at: dbUser.created_at || new Date().toISOString(),
          isLoggedIn: true,
        };

        // Sync to local database
        const localUsers = getLocalUsers();
        const userPhoneKey = user.phone || cleanPhone || user.id;
        localUsers[userPhoneKey] = {
          id: user.id,
          phone: userPhoneKey,
          name: user.name,
          username: user.name,
          passwordHash: storedHash || passwordHash,
          balance: user.balance,
          bonus: user.bonus,
          created_at: user.created_at,
          status: 'ativo',
        };
        saveLocalUsers(localUsers);

        localStorage.setItem(LS_CURRENT_USER, JSON.stringify(user));
        localStorage.setItem('velhabet_user_session', JSON.stringify(user));

        // Sync back to server in background
        fetch('/api/auth/balance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: user.phone, balance: user.balance }),
        }).catch(() => {});

        return { user, message: 'Login realizado com sucesso!' };
      }
    } catch (sbErr: unknown) {
      const msg = sbErr instanceof Error ? sbErr.message : '';
      if (msg.includes('Senha incorreta')) {
        throw sbErr;
      }
      console.warn('Supabase login check:', sbErr);
    }
  }

  // 3. Local database check
  const localUsers = getLocalUsers();
  let localUser = cleanPhone ? localUsers[cleanPhone] : undefined;

  if (!localUser && cleanPhone && cleanPhone.length >= 8) {
    const last8 = cleanPhone.slice(-8);
    const foundKey = Object.keys(localUsers).find((k) => k.replace(/\D/g, '').endsWith(last8));
    if (foundKey) {
      localUser = localUsers[foundKey];
    }
  }

  if (!localUser && rawInput) {
    const foundUser = Object.values(localUsers).find(
      (u) => (u.name && u.name.toLowerCase() === rawInput.toLowerCase()) ||
             (u.username && u.username.toLowerCase() === rawInput.toLowerCase()) ||
             u.phone === rawInput
    );
    if (foundUser) {
      localUser = foundUser;
    }
  }

  if (!localUser) {
    throw new Error('Nenhuma conta encontrada com este telefone/usuário. Clique em Criar Conta para se cadastrar!');
  }

  const isLocalMatch =
    localUser.passwordHash === passwordHash ||
    localUser.passwordHash === password ||
    localUser.passwordHash === simpleHash(password);

  if (!isLocalMatch) {
    throw new Error('Senha incorreta para esta conta.');
  }

  const authUser: AuthUser = {
    id: localUser.id,
    phone: localUser.phone,
    name: localUser.name || 'Jogador Velha Bet',
    username: localUser.username || localUser.name || 'Jogador Velha Bet',
    balance: localUser.balance,
    bonus: localUser.bonus,
    created_at: localUser.created_at,
    isLoggedIn: true,
  };

  localStorage.setItem(LS_CURRENT_USER, JSON.stringify(authUser));
  localStorage.setItem('velhabet_user_session', JSON.stringify(authUser));
  return { user: authUser, message: 'Login realizado com sucesso!' };
}

/**
 * Fetch latest user profile & balance across devices in real-time
 */
export async function fetchLatestUserProfile(phone: string): Promise<AuthUser | null> {
  const cleanPhone = phone.replace(/\D/g, '');
  if (!cleanPhone) return null;

  // 1. Try server profile route
  try {
    const res = await fetch(`/api/auth/profile?phone=${encodeURIComponent(cleanPhone)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.user) {
        localStorage.setItem(LS_CURRENT_USER, JSON.stringify(data.user));
        localStorage.setItem('velhabet_user_session', JSON.stringify(data.user));
        const localUsers = getLocalUsers();
        if (localUsers[cleanPhone]) {
          localUsers[cleanPhone].balance = data.user.balance;
          saveLocalUsers(localUsers);
        }
        return data.user;
      }
    }
  } catch {
    // proceed to supabase
  }

  // 2. Direct Supabase query
  const supabase = getClientSupabase();
  if (supabase) {
    try {
      let dbUser = null;
      const { data } = await supabase
        .from('velha_users')
        .select('*')
        .or(`phone.eq.${cleanPhone},phone.eq.${phone}`)
        .maybeSingle();

      if (data) {
        dbUser = data;
      } else if (cleanPhone.length >= 8) {
        const last8 = cleanPhone.slice(-8);
        const { data: list } = await supabase
          .from('velha_users')
          .select('*')
          .ilike('phone', `%${last8}%`)
          .limit(1);
        if (list && list.length > 0) dbUser = list[0];
      }

      if (dbUser) {
        const user: AuthUser = {
          id: dbUser.id,
          phone: cleanPhone,
          name: dbUser.name || 'Jogador Velha Bet',
          balance: Number(dbUser.balance ?? 50),
          bonus: Number(dbUser.bonus ?? 50),
          created_at: dbUser.created_at || new Date().toISOString(),
          isLoggedIn: true,
        };
        localStorage.setItem(LS_CURRENT_USER, JSON.stringify(user));
        localStorage.setItem('velhabet_user_session', JSON.stringify(user));
        const localUsers = getLocalUsers();
        if (localUsers[cleanPhone]) {
          localUsers[cleanPhone].balance = user.balance;
          saveLocalUsers(localUsers);
        }
        return user;
      }
    } catch {
      // ignore
    }
  }

  // 3. Local storage fallback
  const localUsers = getLocalUsers();
  const localUser = localUsers[cleanPhone];
  if (localUser) {
    const user: AuthUser = {
      id: localUser.id,
      phone: localUser.phone,
      name: localUser.name || 'Jogador Velha Bet',
      balance: localUser.balance,
      bonus: localUser.bonus,
      created_at: localUser.created_at,
      isLoggedIn: true,
    };
    return user;
  }

  return null;
}

/**
 * Update user balance anywhere
 */
export async function syncUserBalance(phone: string, balance: number): Promise<void> {
  const cleanPhone = phone.replace(/\D/g, '');

  const localUsers = getLocalUsers();
  if (localUsers[cleanPhone]) {
    localUsers[cleanPhone].balance = balance;
    saveLocalUsers(localUsers);
  }

  fetch('/api/auth/balance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: cleanPhone, balance }),
  }).catch(() => {});

  const supabase = getClientSupabase();
  if (supabase) {
    try {
      await supabase.from('velha_users').update({ balance }).eq('phone', cleanPhone);
    } catch {
      // ignore
    }
  }
}

/**
 * Record a real deposit
 */
export async function recordRealDeposit(params: {
  userId?: string;
  userName?: string;
  userPhone: string;
  amount: number;
}): Promise<{ success: boolean; newBalance: number; depositId: string }> {
  const cleanPhone = params.userPhone.replace(/\D/g, '');
  const depId = 'dep_pix_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = new Date().toISOString();

  // Update local user balance
  const localUsers = getLocalUsers();
  let newBalance = params.amount;
  if (localUsers[cleanPhone]) {
    localUsers[cleanPhone].balance += params.amount;
    localUsers[cleanPhone].totalDeposited = (localUsers[cleanPhone].totalDeposited || 0) + params.amount;
    newBalance = localUsers[cleanPhone].balance;
    saveLocalUsers(localUsers);
  }

  const depositRecord = {
    id: depId,
    userId: params.userId || localUsers[cleanPhone]?.id || 'usr_' + cleanPhone,
    userName: params.userName || localUsers[cleanPhone]?.name || 'Jogador ' + cleanPhone,
    userPhone: cleanPhone,
    amount: params.amount,
    fee: 0,
    netAmount: params.amount,
    paymentMethod: 'PIX',
    status: 'aprovado',
    gatewayTxId: 'ps_real_' + Date.now(),
    gatewayName: 'PayScript',
    createdAt: now,
    confirmedAt: now,
  };

  try {
    const rawDeps = localStorage.getItem(LS_DEPOSITS_KEY);
    const deps = rawDeps ? JSON.parse(rawDeps) : [];
    deps.unshift(depositRecord);
    localStorage.setItem(LS_DEPOSITS_KEY, JSON.stringify(deps));
  } catch (e) {
    console.error(e);
  }

  // Also call backend PayScript deposit endpoint for complete consistency
  try {
    const bRes = await fetch('/api/payscript/deposit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        amount: params.amount,
        name: params.userName,
      }),
    });
    const bData = await bRes.json();
    if (bData && bData.depositId) {
      // confirm deposit in backend as well
      await fetch(`/api/payscript/status/${bData.depositId}`);
    }
  } catch {}

  // Sync to Supabase
  const supabase = getClientSupabase();
  if (supabase) {
    try {
      await supabase.from('velha_deposits').insert([
        {
          id: depId,
          user_id: depositRecord.userId,
          user_name: depositRecord.userName,
          user_phone: cleanPhone,
          amount: params.amount,
          status: 'aprovado',
          created_at: now,
        },
      ]);
      const { data: usr } = await supabase.from('velha_users').select('*').eq('phone', cleanPhone).maybeSingle();
      const currentDep = Number(usr?.total_deposited ?? 0) + params.amount;
      await supabase.from('velha_users').update({ balance: newBalance, total_deposited: currentDep }).eq('phone', cleanPhone);

      const refCode = usr?.affiliate_ref;
      if (refCode) {
        const { data: aff } = await supabase.from('velha_affiliates').select('*').ilike('ref_code', refCode.trim()).maybeSingle();
        if (aff) {
          const rate = Number(aff.commission_rate ?? 40);
          const addedCommission = Number(((params.amount * rate) / 100).toFixed(2));
          await supabase.from('velha_affiliates').update({
            total_deposited_amount: Number(aff.total_deposited_amount ?? 0) + params.amount,
            total_deposits_count: Number(aff.total_deposits_count ?? 0) + 1,
            commission_generated: Number(aff.commission_generated ?? 0) + addedCommission,
            commission_pending: Number(aff.commission_pending ?? 0) + addedCommission,
          }).eq('id', aff.id);
        }
      }
    } catch (e) {
      console.warn('Supabase recordRealDeposit sync error:', e);
    }
  }

  return { success: true, newBalance, depositId: depId };
}

/**
 * Request a real PIX withdrawal
 */
export async function requestWithdrawal(params: {
  userId?: string;
  userName?: string;
  userPhone: string;
  amount: number;
  pixKey: string;
  pixType: string;
}): Promise<{ success: boolean; withdrawalId?: string; error?: string }> {
  const cleanPhone = params.userPhone.replace(/\D/g, '');
  const wdId = 'wd_req_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = new Date().toISOString();

  // Deduct from local user
  const localUsers = getLocalUsers();
  if (localUsers[cleanPhone]) {
    if (localUsers[cleanPhone].balance < params.amount) {
      return { success: false, error: 'Saldo insuficiente para saque.' };
    }
    localUsers[cleanPhone].balance -= params.amount;
    localUsers[cleanPhone].totalWithdrawn = (localUsers[cleanPhone].totalWithdrawn || 0) + params.amount;
    saveLocalUsers(localUsers);
  }

  const withdrawalRecord = {
    id: wdId,
    userId: params.userId || localUsers[cleanPhone]?.id || 'usr_' + cleanPhone,
    userName: params.userName || localUsers[cleanPhone]?.name || 'Jogador ' + cleanPhone,
    userPhone: cleanPhone,
    amount: params.amount,
    fee: 0,
    netAmount: params.amount,
    paymentMethod: 'PIX',
    pixKey: params.pixKey,
    pixType: params.pixType,
    status: 'pendente',
    adminNotes: 'Aguardando liberação no Painel Master',
    createdAt: now,
    updatedAt: now,
  };

  try {
    const rawWds = localStorage.getItem(LS_WITHDRAWALS_KEY);
    const wds = rawWds ? JSON.parse(rawWds) : [];
    wds.unshift(withdrawalRecord);
    localStorage.setItem(LS_WITHDRAWALS_KEY, JSON.stringify(wds));
  } catch (e) {
    console.error(e);
  }

  // Call backend PayScript withdrawal endpoint
  try {
    const bRes = await fetch('/api/payscript/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        amount: params.amount,
        pixKey: params.pixKey,
        pixType: params.pixType,
        name: params.userName,
      }),
    });
    const bData = await bRes.json();
    if (!bData.success && bData.error) {
      return { success: false, error: bData.error };
    }
  } catch {}

  // Sync to Supabase
  const supabase = getClientSupabase();
  if (supabase) {
    try {
      await supabase.from('velha_withdrawals').insert([
        {
          id: wdId,
          user_id: withdrawalRecord.userId,
          user_name: withdrawalRecord.userName,
          user_phone: cleanPhone,
          amount: params.amount,
          pix_key: params.pixKey,
          pix_type: params.pixType,
          status: 'pendente',
          created_at: now,
        },
      ]);
    } catch {
      // ignore
    }
  }

  return { success: true, withdrawalId: wdId };
}

/**
 * Place a bet with complete fallback (Server + Supabase + LocalStorage)
 */
export async function placeBetUnified(
  phone: string,
  amount: number
): Promise<{ success: boolean; balance: number; roundId: string; error?: string; canDeposit?: boolean }> {
  const cleanPhone = phone.replace(/\D/g, '');
  const roundId = 'rnd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = new Date().toISOString();

  // 1. Check & Deduct from local database and active session
  const localUsers = getLocalUsers();
  let currentBalance = 50;

  // Retrieve balance from active session or local users
  const rawSession = localStorage.getItem('velhabet_user_session') || localStorage.getItem(LS_CURRENT_USER);
  let parsedSession: any = null;
  if (rawSession) {
    try {
      parsedSession = JSON.parse(rawSession);
      if (typeof parsedSession.balance === 'number') {
        currentBalance = parsedSession.balance;
      }
    } catch {}
  }

  // Find user in local database if available
  const userKey = localUsers[cleanPhone]
    ? cleanPhone
    : Object.keys(localUsers).find((k) => k.endsWith(cleanPhone) || cleanPhone.endsWith(k) || (k.length >= 8 && cleanPhone.includes(k.slice(-8)))) || cleanPhone;

  if (localUsers[userKey] && typeof localUsers[userKey].balance === 'number') {
    currentBalance = Number(localUsers[userKey].balance);
  }

  if (currentBalance < amount) {
    return { success: false, balance: currentBalance, roundId: '', error: 'Saldo insuficiente para esta aposta.', canDeposit: true };
  }

  // Deduct bet amount immediately (e.g. 50 - 10 = 40)
  currentBalance = Number((currentBalance - amount).toFixed(2));

  // Save updated balance to local database
  if (!localUsers[userKey]) {
    localUsers[userKey] = {
      id: parsedSession?.id || 'usr_' + Date.now(),
      phone: cleanPhone,
      name: parsedSession?.name || 'Jogador Velha Bet',
      passwordHash: '',
      balance: currentBalance,
      bonus: 50,
      created_at: now,
      status: 'ativo',
    };
  } else {
    localUsers[userKey].balance = currentBalance;
  }
  saveLocalUsers(localUsers);

  // Update session immediately
  try {
    const sessionObj = parsedSession || { phone: cleanPhone, isLoggedIn: true, name: 'Jogador Velha Bet' };
    sessionObj.balance = currentBalance;
    localStorage.setItem('velhabet_user_session', JSON.stringify(sessionObj));
    localStorage.setItem(LS_CURRENT_USER, JSON.stringify(sessionObj));
  } catch {}

  // 2. Try Server API if running with Node Express
  try {
    const res = await fetch('/api/game/bet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: cleanPhone, amount }),
    });
    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const data = await res.json();
      if (data.success && typeof data.balance === 'number') {
        currentBalance = data.balance;
        // Sync back to local users and session
        localUsers[userKey].balance = currentBalance;
        saveLocalUsers(localUsers);
        if (parsedSession) {
          parsedSession.balance = currentBalance;
          localStorage.setItem('velhabet_user_session', JSON.stringify(parsedSession));
          localStorage.setItem(LS_CURRENT_USER, JSON.stringify(parsedSession));
        }
      }
    }
  } catch {
    // Netlify static fallback - proceed with local & supabase
  }

  // 3. Sync to Supabase
  const supabase = getClientSupabase();
  if (supabase) {
    try {
      await supabase.from('velha_users').update({ balance: currentBalance }).or(`phone.eq.${cleanPhone},phone.eq.${phone}`);
      if (cleanPhone.length >= 8) {
        const last8 = cleanPhone.slice(-8);
        await supabase.from('velha_users').update({ balance: currentBalance }).ilike('phone', `%${last8}%`);
      }
      await supabase.from('velha_bets').insert([
        {
          id: roundId,
          user_phone: cleanPhone,
          amount: amount,
          potential_payout: Number((amount * 2.0).toFixed(2)),
          status: 'em_aberto',
          result: 'em_andamento',
          created_at: now,
        },
      ]);
    } catch (sbErr) {
      console.warn('Supabase bet record warning:', sbErr);
    }
  }

  return { success: true, balance: currentBalance, roundId };
}

/**
 * Settle a bet with complete fallback and persistent state across reloads & sessions
 */
export async function settleBetUnified(params: {
  phone: string;
  roundId: string;
  outcome: 'player' | 'ai' | 'draw';
  amount: number;
  turnsCount?: number;
}): Promise<{ success: boolean; balance: number; payout: number; multiplier: number }> {
  const cleanPhone = params.phone.replace(/\D/g, '');
  const now = new Date().toISOString();

  let multiplier = 0;
  let payout = 0;
  let resultLabel = 'derrota';

  if (params.outcome === 'player') {
    multiplier = 2.0;
    payout = Number((params.amount * 2.0).toFixed(2));
    resultLabel = 'vitoria_jogador';
  } else if (params.outcome === 'draw') {
    // 90% return for draw (0.9x)
    multiplier = 0.9;
    payout = Number((params.amount * 0.9).toFixed(2));
    resultLabel = 'empate';
  } else {
    multiplier = 0;
    payout = 0;
    resultLabel = 'derrota';
  }

  // 1. Update local user balance & save
  const localUsers = getLocalUsers();
  const rawSession = localStorage.getItem('velhabet_user_session') || localStorage.getItem(LS_CURRENT_USER);
  let parsedSession: any = null;
  let currentBalance = 50;

  if (rawSession) {
    try {
      parsedSession = JSON.parse(rawSession);
      if (typeof parsedSession.balance === 'number') {
        currentBalance = parsedSession.balance;
      }
    } catch {}
  }

  const userKey = localUsers[cleanPhone]
    ? cleanPhone
    : Object.keys(localUsers).find((k) => k.endsWith(cleanPhone) || cleanPhone.endsWith(k) || (k.length >= 8 && cleanPhone.includes(k.slice(-8)))) || cleanPhone;

  if (localUsers[userKey] && typeof localUsers[userKey].balance === 'number') {
    currentBalance = Number(localUsers[userKey].balance);
  }

  let finalBalance = currentBalance;
  if (payout > 0) {
    finalBalance = Number((currentBalance + payout).toFixed(2));
  }

  if (localUsers[userKey]) {
    localUsers[userKey].balance = finalBalance;
    saveLocalUsers(localUsers);
  }

  // Update session
  try {
    const sessionObj = parsedSession || { phone: cleanPhone, isLoggedIn: true, name: 'Jogador Velha Bet' };
    sessionObj.balance = finalBalance;
    localStorage.setItem('velhabet_user_session', JSON.stringify(sessionObj));
    localStorage.setItem(LS_CURRENT_USER, JSON.stringify(sessionObj));
  } catch {}

  // 2. Save history locally
  const historyKey = `velhabet_game_history_${cleanPhone}`;
  const record = {
    id: params.roundId,
    phone: cleanPhone,
    amount: params.amount,
    outcome: params.outcome,
    payout,
    multiplier,
    turnsCount: params.turnsCount || 5,
    timestamp: now,
    resultLabel,
  };

  try {
    const rawHist = localStorage.getItem(historyKey) || localStorage.getItem('velhabet_user_history_global');
    const hist = rawHist ? JSON.parse(rawHist) : [];
    hist.unshift(record);
    localStorage.setItem(historyKey, JSON.stringify(hist.slice(0, 50)));
    localStorage.setItem('velhabet_user_history_global', JSON.stringify(hist.slice(0, 50)));
  } catch {}

  // 3. Try Server Settle if available
  try {
    const res = await fetch('/api/game/settle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        roundId: params.roundId,
        outcome: params.outcome,
        turnsCount: params.turnsCount,
      }),
    });
    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const data = await res.json();
      if (data.success && typeof data.balance === 'number') {
        finalBalance = data.balance;
        if (localUsers[userKey]) {
          localUsers[userKey].balance = finalBalance;
          saveLocalUsers(localUsers);
        }
        if (parsedSession) {
          parsedSession.balance = finalBalance;
          localStorage.setItem('velhabet_user_session', JSON.stringify(parsedSession));
          localStorage.setItem(LS_CURRENT_USER, JSON.stringify(parsedSession));
        }
      }
    }
  } catch {
    // Netlify static fallback
  }

  // 4. Sync to Supabase
  const supabase = getClientSupabase();
  if (supabase) {
    try {
      await supabase.from('velha_users').update({ balance: finalBalance }).or(`phone.eq.${cleanPhone},phone.eq.${params.phone}`);
      if (cleanPhone.length >= 8) {
        const last8 = cleanPhone.slice(-8);
        await supabase.from('velha_users').update({ balance: finalBalance }).ilike('phone', `%${last8}%`);
      }
      await supabase.from('velha_bets').upsert({
        id: params.roundId,
        user_phone: cleanPhone,
        amount: params.amount,
        payout: payout,
        multiplier: multiplier,
        result: resultLabel,
        status: 'finalizada',
        settled_at: now,
      });
    } catch (sbErr) {
      console.warn('Supabase settle record warning:', sbErr);
    }
  }

  return { success: true, balance: finalBalance, payout, multiplier };
}

/**
 * Fetch user history with complete fallback
 */
export async function getUserHistoryUnified(phone: string): Promise<any[]> {
  const cleanPhone = phone.replace(/\D/g, '');
  const historyKey = `velhabet_game_history_${cleanPhone}`;

  // 1. Try server first
  try {
    const res = await fetch(`/api/game/history?phone=${encodeURIComponent(cleanPhone)}`);
    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const data = await res.json();
      if (data.history && Array.isArray(data.history) && data.history.length > 0) {
        localStorage.setItem(historyKey, JSON.stringify(data.history));
        return data.history;
      }
    }
  } catch {}

  // 2. Try Supabase
  const supabase = getClientSupabase();
  if (supabase) {
    try {
      const { data: sbHistory } = await supabase
        .from('velha_bets')
        .select('*')
        .eq('user_phone', cleanPhone)
        .order('created_at', { ascending: false })
        .limit(30);

      if (sbHistory && sbHistory.length > 0) {
        const formatted = sbHistory.map((item) => ({
          id: item.id,
          phone: item.user_phone,
          amount: Number(item.amount || 0),
          outcome: item.result === 'vitoria_jogador' ? 'player' : item.result === 'empate' ? 'draw' : 'ai',
          payout: Number(item.payout || 0),
          multiplier: Number(item.multiplier || 0),
          timestamp: item.settled_at || item.created_at,
          resultLabel: item.result,
        }));
        localStorage.setItem(historyKey, JSON.stringify(formatted));
        return formatted;
      }
    } catch {}
  }

  // 3. Fallback to LocalStorage
  try {
    const raw = localStorage.getItem(historyKey) || localStorage.getItem('velhabet_user_history_global');
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}

  return [];
}
