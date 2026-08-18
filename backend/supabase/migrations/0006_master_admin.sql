-- AutPro — admin master
-- Rodar manualmente no SQL Editor do Supabase, depois de 0005_valor_pacote.sql.
--
-- Regras:
--   * pedro.diniz@connectvending.com.br é o admin master: único papel que
--     pode alterar o papel de qualquer outro usuário e excluir acessos.
--   * Admin master tem, no mínimo, todas as permissões de admin — is_admin()
--     passa a considerar 'master_admin' como admin também, então nenhuma
--     policy de insumo/codigo/marca/vinculo precisa mudar.
--   * Só existe 1 admin master, fixo por e-mail — não é um papel atribuível
--     pela tela de Usuários.

-- ---------------------------------------------------------------------------
-- Novo valor de role. Recriar a constraint (Postgres não tem "alter check").
-- ---------------------------------------------------------------------------
alter table profile drop constraint if exists profile_role_check;
alter table profile add constraint profile_role_check
  check (role in ('admin', 'usuario', 'master_admin'));

-- ---------------------------------------------------------------------------
-- Promove o admin master pelo e-mail (idempotente).
-- ---------------------------------------------------------------------------
update profile set role = 'master_admin'
where email = 'pedro.diniz@connectvending.com.br';

-- ---------------------------------------------------------------------------
-- handle_new_user: se o e-mail cadastrado for o do admin master, entra
-- direto como master_admin (mesmo que não seja o primeiro usuário e mesmo
-- que a conta seja recriada no futuro). Preserva a regra de primeiro
-- usuário = admin para os demais casos.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profile (id, email, role)
  values (
    new.id,
    new.email,
    case
      when new.email = 'pedro.diniz@connectvending.com.br' then 'master_admin'
      when not exists (select 1 from public.profile) then 'admin'
      else 'usuario'
    end
  );
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- is_admin(): master_admin conta como admin em toda RLS existente
-- (profile_select_own_or_admin, insumo/codigo/vinculo/marca_admin_all).
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profile where id = auth.uid() and role in ('admin', 'master_admin')
  );
$$;

-- ---------------------------------------------------------------------------
-- Helper próprio para o que só o admin master pode fazer (gestão de acesso
-- de outros usuários) — usado pelo backend, não por policy de RLS: toda
-- escrita em profile hoje passa pelo backend com a service key.
-- ---------------------------------------------------------------------------
create or replace function public.is_master_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profile where id = auth.uid() and role = 'master_admin'
  );
$$;
