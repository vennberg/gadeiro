-- Brinco eletrônico e foto no animal; protocolos de IATF; estoque de
-- medicamentos com movimentações; estimativas de peso pela câmera.

alter table public.animais
  add column brinco_eletronico text,
  add column foto_path text;
create index animais_eletronico_idx on public.animais (fazenda_id, brinco_eletronico);

-- etapas: [{ "dia": 0, "titulo": "D0", "descricao": "...", "tipo": "manejo" | "ia", "feito_em": null }]
create table public.protocolos (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  nome text not null,
  data_inicio date not null,
  etapas jsonb not null default '[]',
  animal_ids uuid[] not null default '{}',
  status text not null default 'ativo' check (status in ('ativo', 'concluido', 'cancelado')),
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

create table public.estoque (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  produto text not null,
  tipo text not null default 'vacina' check (tipo in ('vacina', 'vermifugo', 'tratamento', 'exame')),
  fabricante text,
  principio_ativo text,
  lote_fabricacao text,
  validade date,
  unidade text not null default 'mL',
  minimo numeric,
  dose_padrao text,
  carencia_leite_dias integer,
  carencia_abate_dias integer,
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);

-- quantidade positiva = entrada, negativa = saída; o saldo é a soma.
create table public.estoque_mov (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  item_id uuid not null,
  data date not null,
  quantidade numeric not null,
  motivo text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index estoque_mov_item_idx on public.estoque_mov (item_id);

-- peso_kg é a estimativa bruta da IA; a calibração com a balança é feita no app.
create table public.estimativas (
  id uuid primary key,
  fazenda_id uuid not null references public.fazendas (id) on delete cascade,
  animal_id uuid,
  data date not null,
  peso_kg numeric(7, 2) not null check (peso_kg > 0),
  peso_min numeric(7, 2),
  peso_max numeric(7, 2),
  confianca text check (confianca in ('baixa', 'media', 'alta')),
  escore_corporal numeric(3, 1),
  obs text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index estimativas_animal_idx on public.estimativas (animal_id, data);

do $$
declare
  t text;
begin
  foreach t in array array['protocolos', 'estoque', 'estoque_mov', 'estimativas'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function privado.carimbar()', t || '_carimbo', t);
    execute format('create index %I on public.%I (fazenda_id, atualizado_em)', t || '_sinc_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (privado.eh_membro(fazenda_id))', t || '_ver', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (privado.eh_membro(fazenda_id))', t || '_criar', t);
    execute format('create policy %I on public.%I for update to authenticated using (privado.eh_membro(fazenda_id)) with check (privado.eh_membro(fazenda_id))', t || '_editar', t);
  end loop;
end $$;

-- Fotos dos animais: bucket privado, pasta = id da fazenda.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create function privado.pasta_fazenda(nome text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return split_part(nome, '/', 1)::uuid;
exception when others then
  return null;
end $$;
grant execute on function privado.pasta_fazenda(text) to authenticated;

create policy fotos_ver on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and privado.eh_membro(privado.pasta_fazenda(name)));
create policy fotos_criar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and privado.eh_membro(privado.pasta_fazenda(name)));
create policy fotos_editar on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and privado.eh_membro(privado.pasta_fazenda(name)))
  with check (bucket_id = 'fotos' and privado.eh_membro(privado.pasta_fazenda(name)));
