-- AutPro — schema inicial
-- Rodar manualmente no SQL Editor do Supabase (Dashboard > SQL Editor > New query > Run).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- insumo: produto físico de reposição (café, chocolate, leite em pó, copo, etc.)
-- ---------------------------------------------------------------------------
create table if not exists insumo (
  id uuid primary key default gen_random_uuid(),
  produto text not null,
  marca text not null,
  gramatura_pacote numeric not null check (gramatura_pacote > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- codigo: valor exato de good.name retornado pela API de vendas da VMPay
-- ---------------------------------------------------------------------------
create table if not exists codigo (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- codigo_insumo_vinculo: N:N entre codigo e insumo, com gramas consumidas por dose
-- ---------------------------------------------------------------------------
create table if not exists codigo_insumo_vinculo (
  id uuid primary key default gen_random_uuid(),
  codigo_id uuid not null references codigo (id) on delete cascade,
  insumo_id uuid not null references insumo (id) on delete restrict,
  gramas_por_dose numeric not null check (gramas_por_dose > 0),
  created_at timestamptz not null default now(),
  unique (codigo_id, insumo_id)
);

create index if not exists idx_vinculo_codigo_id on codigo_insumo_vinculo (codigo_id);
create index if not exists idx_vinculo_insumo_id on codigo_insumo_vinculo (insumo_id);

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_insumo_updated_at on insumo;
create trigger trg_insumo_updated_at
  before update on insumo
  for each row execute function set_updated_at();

drop trigger if exists trg_codigo_updated_at on codigo;
create trigger trg_codigo_updated_at
  before update on codigo
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- Decisão de v1: o AutPro não tem sistema de login/autenticação de usuário.
-- O front-end acessa estas tabelas diretamente com a publishable key (chave
-- anônima), então RLS é habilitada (exigência de segurança do Supabase quando
-- uma tabela é exposta via chave pública) mas com policy permissiva — não há
-- usuário/role para segmentar acesso. Se o AutPro ganhar autenticação no
-- futuro, trocar estas policies por regras baseadas em auth.uid().
-- ---------------------------------------------------------------------------
alter table insumo enable row level security;
alter table codigo enable row level security;
alter table codigo_insumo_vinculo enable row level security;

drop policy if exists insumo_allow_all on insumo;
create policy insumo_allow_all on insumo
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists codigo_allow_all on codigo;
create policy codigo_allow_all on codigo
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists vinculo_allow_all on codigo_insumo_vinculo;
create policy vinculo_allow_all on codigo_insumo_vinculo
  for all
  to anon, authenticated
  using (true)
  with check (true);
