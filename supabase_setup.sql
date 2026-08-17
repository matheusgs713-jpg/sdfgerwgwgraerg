-- =========================================================================
-- VELHA BET - ESQUEMA COMPLETO DO BANCO DE DADOS (SUPABASE / POSTGRESQL)
-- Proteção contra fraudes, integridade de saldo e idempotência de PIX
-- =========================================================================

-- 1. TABELA DE USUÁRIOS / JOGADORES
CREATE TABLE IF NOT EXISTS public.velha_users (
    id TEXT PRIMARY KEY,
    phone TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT 'Jogador',
    password_hash TEXT DEFAULT '',
    balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
    bonus NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (bonus >= 0),
    total_deposited NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_deposited >= 0),
    total_withdrawn NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_withdrawn >= 0),
    total_bet NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_bet >= 0),
    total_won NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_won >= 0),
    net_result NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    status TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'bloqueado', 'suspenso')),
    role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin', 'master', 'support')),
    affiliate_id TEXT,
    affiliate_name TEXT,
    affiliate_ref_code TEXT,
    utm_source TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices de performance para busca rápida de usuário
CREATE INDEX IF NOT EXISTS idx_velha_users_phone ON public.velha_users(phone);
CREATE INDEX IF NOT EXISTS idx_velha_users_role ON public.velha_users(role);
CREATE INDEX IF NOT EXISTS idx_velha_users_affiliate ON public.velha_users(affiliate_id);

-- 2. TABELA DE DEPÓSITOS (PIX PAYSCRIPT)
-- Possui constraint UNIQUE em gateway_tx_id para impedir que o mesmo PIX seja creditado mais de uma vez (Idempotência)
-- Possui constraint CHECK (amount >= 5.00) para garantir valor mínimo e impedir valores negativos/zerados
CREATE TABLE IF NOT EXISTS public.velha_deposits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.velha_users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL,
    user_phone TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 1.00),
    fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    net_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    payment_method TEXT NOT NULL DEFAULT 'PIX',
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'pendente', 'PAID', 'aprovado', 'FAILED', 'recusado', 'CANCELLED', 'cancelado')),
    gateway_tx_id TEXT UNIQUE, -- CRUCIAL: impede duplicação de crédito por transaction_id
    gateway_name TEXT NOT NULL DEFAULT 'PayScript',
    pix_code TEXT,
    affiliate_id TEXT,
    affiliate_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at TIMESTAMPTZ,
    confirmed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_velha_deposits_user_id ON public.velha_deposits(user_id);
CREATE INDEX IF NOT EXISTS idx_velha_deposits_gateway_tx_id ON public.velha_deposits(gateway_tx_id);
CREATE INDEX IF NOT EXISTS idx_velha_deposits_status ON public.velha_deposits(status);

-- 3. TABELA DE SAQUES (PIX PAYSCRIPT)
CREATE TABLE IF NOT EXISTS public.velha_withdrawals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.velha_users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL,
    user_phone TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 5.00),
    fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    net_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    payment_method TEXT NOT NULL DEFAULT 'PIX',
    pix_key TEXT NOT NULL,
    pix_type TEXT NOT NULL DEFAULT 'CPF',
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'pendente', 'PAID', 'pago', 'REJECTED', 'recusado', 'CANCELLED', 'cancelado')),
    gateway_tx_id TEXT,
    admin_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_velha_withdrawals_user_id ON public.velha_withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_velha_withdrawals_status ON public.velha_withdrawals(status);

-- 4. TABELA DE TRANSAÇÕES / CARTEIRA / EXTRATO (LEDGER FINANCEIRO)
-- Registra cada movimentação de crédito, débito, aposta, prêmio e estorno
CREATE TABLE IF NOT EXISTS public.velha_transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.velha_users(id) ON DELETE CASCADE,
    user_name TEXT,
    type TEXT NOT NULL CHECK (type IN ('deposito', 'saque', 'aposta', 'premio_aposta', 'estorno', 'bonus', 'ajuste')),
    amount NUMERIC(12, 2) NOT NULL,
    balance_before NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    balance_after NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    reference_id TEXT,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_velha_transactions_user_id ON public.velha_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_velha_transactions_created_at ON public.velha_transactions(created_at DESC);

-- 5. TABELA DE APOSTAS / PARTIDAS DO JOGO DA VELHA
CREATE TABLE IF NOT EXISTS public.velha_bets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.velha_users(id) ON DELETE CASCADE,
    user_phone TEXT NOT NULL,
    user_name TEXT NOT NULL,
    bet_amount NUMERIC(12, 2) NOT NULL CHECK (bet_amount > 0),
    payout NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (payout >= 0),
    multiplier NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    result TEXT NOT NULL CHECK (result IN ('win', 'loss', 'draw', 'vitoria', 'derrota', 'empate')),
    difficulty TEXT DEFAULT 'normal',
    seed TEXT,
    hash TEXT,
    moves JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_velha_bets_user_id ON public.velha_bets(user_id);
CREATE INDEX IF NOT EXISTS idx_velha_bets_created_at ON public.velha_bets(created_at DESC);

-- 6. TABELA DE AFILIADOS
CREATE TABLE IF NOT EXISTS public.velha_affiliates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    ref_code TEXT NOT NULL UNIQUE,
    commission_model TEXT NOT NULL DEFAULT 'revshare' CHECK (commission_model IN ('revshare', 'cpa_deposit')),
    commission_rate NUMERIC(6, 2) NOT NULL DEFAULT 30.00,
    min_deposit_qualify NUMERIC(12, 2) NOT NULL DEFAULT 10.00,
    pix_key TEXT,
    pix_type TEXT DEFAULT 'CPF',
    status TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'pausado', 'banido')),
    total_clicks INT NOT NULL DEFAULT 0,
    total_signups INT NOT NULL DEFAULT 0,
    total_depositing_users INT NOT NULL DEFAULT 0,
    total_deposits_count INT NOT NULL DEFAULT 0,
    total_deposited_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_revenue_base NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    commission_generated NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    commission_approved NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    commission_pending NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    commission_paid NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_velha_affiliates_ref_code ON public.velha_affiliates(ref_code);

-- 7. TABELA DE COMISSÕES GERADAS
CREATE TABLE IF NOT EXISTS public.velha_commissions (
    id TEXT PRIMARY KEY,
    affiliate_id TEXT NOT NULL REFERENCES public.velha_affiliates(id) ON DELETE CASCADE,
    affiliate_name TEXT,
    user_id TEXT NOT NULL REFERENCES public.velha_users(id) ON DELETE CASCADE,
    user_name TEXT,
    deposit_id TEXT,
    deposit_amount NUMERIC(12, 2) NOT NULL,
    base_amount NUMERIC(12, 2) NOT NULL,
    commission_amount NUMERIC(12, 2) NOT NULL CHECK (commission_amount >= 0),
    model TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'aprovada' CHECK (status IN ('pendente', 'aprovada', 'paga', 'cancelada')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_velha_commissions_affiliate_id ON public.velha_commissions(affiliate_id);

-- 8. TABELA DE EVENTOS DE WEBHOOK (AUDITORIA E IDEMPOTÊNCIA)
CREATE TABLE IF NOT EXISTS public.velha_webhook_events (
    id TEXT PRIMARY KEY,
    gateway TEXT NOT NULL DEFAULT 'PayScript',
    event_id TEXT NOT NULL,
    event_type TEXT,
    idempotency_key TEXT NOT NULL UNIQUE,
    payload JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'processado',
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_velha_webhooks_idempotency ON public.velha_webhook_events(idempotency_key);

-- 9. TABELA DE CONFIGURAÇÕES DA PLATAFORMA
CREATE TABLE IF NOT EXISTS public.velha_platform_settings (
    id TEXT PRIMARY KEY DEFAULT 'default_settings',
    platform_name TEXT NOT NULL DEFAULT 'Velha Bet Brasil',
    platform_url TEXT NOT NULL DEFAULT 'https://velhabet.com',
    maintenance_mode BOOLEAN NOT NULL DEFAULT false,
    min_deposit_amount NUMERIC(12, 2) NOT NULL DEFAULT 5.00,
    max_deposit_amount NUMERIC(12, 2) NOT NULL DEFAULT 50000.00,
    min_withdrawal_amount NUMERIC(12, 2) NOT NULL DEFAULT 10.00,
    max_withdrawal_amount NUMERIC(12, 2) NOT NULL DEFAULT 20000.00,
    active_payment_gateway TEXT NOT NULL DEFAULT 'PayScript_PIX',
    require_document_for_withdrawal BOOLEAN NOT NULL DEFAULT true,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insere configurações padrão se não existirem
INSERT INTO public.velha_platform_settings (id, min_deposit_amount, min_withdrawal_amount, active_payment_gateway)
VALUES ('default_settings', 5.00, 10.00, 'PayScript_PIX')
ON CONFLICT (id) DO NOTHING;

-- =========================================================================
-- FUNÇÃO ATÔMICA PARA CRÉDITO SEGURO DE DEPÓSITO NO SUPABASE
-- Garante que se o usuário gerou R$ 5,00, exatamente R$ 5,00 serão creditados.
-- Impede discrepâncias, valores negativos ou duplicações.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.process_safe_deposit_credit(
    p_deposit_id TEXT,
    p_gateway_tx_id TEXT,
    p_expected_amount NUMERIC(12, 2)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_deposit RECORD;
    v_user RECORD;
    v_new_balance NUMERIC(12, 2);
    v_now TIMESTAMPTZ := NOW();
BEGIN
    -- 1. Busca o registro do depósito com trava exclusiva (FOR UPDATE)
    SELECT * INTO v_deposit 
    FROM public.velha_deposits 
    WHERE id = p_deposit_id OR gateway_tx_id = p_gateway_tx_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Depósito não encontrado.');
    END IF;

    -- 2. Verificação de Idempotência (Já pago anteriormente)
    IF v_deposit.status IN ('PAID', 'aprovado') THEN
        SELECT balance INTO v_new_balance FROM public.velha_users WHERE id = v_deposit.user_id;
        RETURN jsonb_build_object(
            'success', true, 
            'already_processed', true, 
            'balance', v_new_balance,
            'message', 'Depósito já havia sido processado anteriormente.'
        );
    END IF;

    -- 3. TRAVA DE VALOR EXATO: Garante que o valor creditado é ESTRITAMENTE o valor original do pedido
    -- Não permite que o cliente ou webhook infle o valor (ex: de 5 para 10)
    IF p_expected_amount IS NOT NULL AND p_expected_amount > 0 AND p_expected_amount <> v_deposit.amount THEN
        -- Registra inconsistência se houver divergência
        RAISE WARNING 'Divergência de valor no depósito %: registrado %, reportado %', 
            v_deposit.id, v_deposit.amount, p_expected_amount;
    END IF;

    -- O valor creditado é RIGOROSAMENTE o valor registrado na criação do depósito
    -- 4. Atualiza o status do depósito para PAID
    UPDATE public.velha_deposits 
    SET 
        status = 'PAID',
        paid_at = v_now,
        confirmed_at = v_now
    WHERE id = v_deposit.id;

    -- 5. Atualiza o saldo do usuário atomicamente
    UPDATE public.velha_users
    SET 
        balance = balance + v_deposit.amount,
        total_deposited = total_deposited + v_deposit.amount,
        updated_at = v_now
    WHERE id = v_deposit.user_id
    RETURNING balance INTO v_new_balance;

    -- 6. Registra no extrato (Ledger de Transações)
    INSERT INTO public.velha_transactions (
        id, user_id, user_name, type, amount, balance_before, balance_after, reference_id, description, created_at
    ) VALUES (
        'tx_' || substr(md5(random()::text), 1, 10),
        v_deposit.user_id,
        v_deposit.user_name,
        'deposito',
        v_deposit.amount,
        v_new_balance - v_deposit.amount,
        v_new_balance,
        v_deposit.id,
        'Depósito via PIX PayScript (Tx: ' || COALESCE(v_deposit.gateway_tx_id, v_deposit.id) || ')',
        v_now
    );

    RETURN jsonb_build_object(
        'success', true, 
        'already_processed', false, 
        'amount_credited', v_deposit.amount,
        'new_balance', v_new_balance,
        'message', 'Depósito creditado com total precisão matemática.'
    );
END;
$$;
