-- Gadeiro — esquema inicial
-- Várias fazendas por conta, equipe com papéis, e tabelas preparadas para
-- sincronização offline (id gerado no aparelho, atualizado_em, excluido_em).

create schema if not exists privado;

create type public.papel_membro as enum ('dono', 'gerente', 'peao', 'veterinario');

-- ---------------------------------------------------------------- fazendas
create table public.fazendas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  municipio text,
  uf text,
  area_ha numeric,
  criado_por uuid not null default auth.uid() references auth.users (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

create table public.membros (
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  papel public.papel_membro not null default 'peao',
  email text,
  criado_em timestamptz not null default now(),
  primary key (fazenda_id, user_id)
);
create index membros_user_idx on public.membros (user_id);

create table public.convites (
  id uuid primary key default gen_random_uuid(),
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  email text not null check (email = lower(email)),
  papel public.papel_membro not null default 'peao',
  criado_por uuid not null default auth.uid() references auth.users (id),
  criado_em timestamptz not null default now(),
  unique (fazenda_id, email)
);

-- ------------------------------------------------------- funções de acesso
create function privado.eh_membro(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m where m.fazenda_id = f and m.user_id = (select auth.uid()));
$$;

create function privado.gere(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membros m
    where m.fazenda_id = f and m.user_id = (select auth.uid()) and m.papel in ('dono', 'gerente')
  );
$$;

create function privado.eh_dono(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membros m
    where m.fazenda_id = f and m.user_id = (select auth.uid()) and m.papel = 'dono'
  );
$$;

grant usage on schema privado to authenticated;
revoke all on all functions in schema privado from public;
grant execute on function privado.eh_membro(uuid), privado.gere(uuid), privado.eh_dono(uuid) to authenticated;

create function privado.carimbar() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- Quem cria a fazenda vira dono dela.
create function privado.fazenda_criada() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.membros (fazenda_id, user_id, papel, email)
  values (new.id, new.criado_por, 'dono', (select u.email from auth.users u where u.id = new.criado_por))
  on conflict do nothing;
  return new;
end $$;

create trigger fazendas_carimbo before insert or update on public.fazendas
  for each row execute function privado.carimbar();
create trigger fazendas_dono after insert on public.fazendas
  for each row execute function privado.fazenda_criada();

-- Aceita os convites pendentes para o e-mail de quem está logado.
create function public.aceitar_convites() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  meu_email text := lower(auth.jwt() ->> 'email');
  n integer;
begin
  if auth.uid() is null or meu_email is null then
    return 0;
  end if;
  insert into public.membros (fazenda_id, user_id, papel, email)
  select c.fazenda_id, auth.uid(), c.papel, meu_email from public.convites c where c.email = meu_email
  on conflict do nothing;
  get diagnostics n = row_count;
  delete from public.convites c where c.email = meu_email;
  return n;
end $$;
revoke all on function public.aceitar_convites() from public, anon;
grant execute on function public.aceitar_convites() to authenticated;

alter table public.fazendas enable row level security;
alter table public.membros enable row level security;
alter table public.convites enable row level security;

create policy fazendas_ver on public.fazendas for select to authenticated
  using (privado.eh_membro(id) or criado_por = (select auth.uid()));
create policy fazendas_criar on public.fazendas for insert to authenticated
  with check (criado_por = (select auth.uid()));
create policy fazendas_editar on public.fazendas for update to authenticated
  using (privado.gere(id)) with check (privado.gere(id));

create policy membros_ver on public.membros for select to authenticated
  using (privado.eh_membro(fazenda_id));
create policy membros_editar on public.membros for update to authenticated
  using (privado.eh_dono(fazenda_id) and user_id <> (select auth.uid()))
  with check (privado.eh_dono(fazenda_id));
create policy membros_remover on public.membros for delete to authenticated
  using (
    (privado.eh_dono(fazenda_id) and user_id <> (select auth.uid()))
    or (user_id = (select auth.uid()) and papel <> 'dono')
  );

create policy convites_ver on public.convites for select to authenticated
  using (privado.gere(fazenda_id));
create policy convites_criar on public.convites for insert to authenticated
  with check (privado.gere(fazenda_id) and (papel <> 'dono'));
create policy convites_remover on public.convites for delete to authenticated
  using (privado.gere(fazenda_id));

-- ------------------------------------------------------------------ manejo
create table public.pastos (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  nome text not null,
  area_ha numeric,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

create table public.lotes (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  nome text not null,
  finalidade text,
  pasto_id uuid,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

create table public.animais (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  brinco text not null,
  nome text,
  sexo text not null check (sexo in ('M', 'F')),
  categoria text,
  raca text,
  finalidade text check (finalidade in ('corte', 'leite', 'reproducao')),
  data_nascimento date,
  origem text check (origem in ('nascido', 'comprado')),
  mae_id uuid,
  pai_id uuid,
  pai_nome text,
  lote_id uuid,
  status text not null default 'ativo' check (status in ('ativo', 'vendido', 'morto', 'descartado')),
  data_saida date,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

create table public.pesagens (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  animal_id uuid not null,
  data date not null,
  peso_kg numeric(7, 2) not null check (peso_kg > 0),
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

-- vacinas, vermífugos, tratamentos e exames
create table public.sanidade (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  animal_id uuid not null,
  tipo text not null check (tipo in ('vacina', 'vermifugo', 'tratamento', 'exame')),
  produto text not null,
  dose text,
  data date not null,
  proxima_data date,
  carencia_leite_dias integer,
  carencia_abate_dias integer,
  responsavel text,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

create table public.reproducao (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  animal_id uuid not null,
  tipo text not null check (tipo in ('cio', 'inseminacao', 'monta', 'diagnostico', 'parto', 'aborto', 'secagem')),
  data date not null,
  touro_id uuid,
  semen text,
  inseminador text,
  resultado text check (resultado in ('prenhe', 'vazia')),
  cria_id uuid,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

-- animal_id nulo = total do tanque
create table public.leite (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  animal_id uuid,
  data date not null,
  turno text not null default 'manha' check (turno in ('manha', 'tarde', 'noite')),
  litros numeric(8, 2) not null check (litros >= 0),
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

create table public.financeiro (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  tipo text not null check (tipo in ('receita', 'despesa')),
  categoria text not null,
  data date not null,
  valor numeric(12, 2) not null check (valor >= 0),
  descricao text,
  animal_id uuid,
  lote_id uuid,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

-- Gatilho de data, índice de sincronização e políticas para cada tabela.
-- Financeiro fica restrito a dono e gerente; o resto é de toda a equipe.
do $$
declare
  t text;
  regra text;
begin
  foreach t in array array['pastos', 'lotes', 'animais', 'pesagens', 'sanidade', 'reproducao', 'leite', 'financeiro'] loop
    regra := case when t = 'financeiro' then 'privado.gere(fazenda_id)' else 'privado.eh_membro(fazenda_id)' end;
    execute format('create trigger %I before insert or update on public.%I for each row execute function privado.carimbar()', t || '_carimbo', t);
    execute format('create index %I on public.%I (fazenda_id, atualizado_em)', t || '_sinc_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (%s)', t || '_ver', t, regra);
    execute format('create policy %I on public.%I for insert to authenticated with check (%s)', t || '_criar', t, regra);
    execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', t || '_editar', t, regra, regra);
  end loop;
end $$;

create index pesagens_animal_idx on public.pesagens (animal_id, data);
create index sanidade_animal_idx on public.sanidade (animal_id, data);
create index reproducao_animal_idx on public.reproducao (animal_id, data);
create index leite_animal_idx on public.leite (animal_id, data);
create index animais_lote_idx on public.animais (lote_id);
