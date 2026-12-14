import Dexie, { type Table } from 'dexie'

// Tudo é gravado primeiro no aparelho (IndexedDB) e entra numa fila de
// pendentes; a sincronização envia para o Supabase quando houver sinal.

type Comum = { id: string; fazenda_id: string; atualizado_em: string; excluido_em?: string | null }

export type Fazenda = {
  id: string
  nome: string
  municipio?: string | null
  uf?: string | null
  area_ha?: number | null
  atualizado_em: string
  excluido_em?: string | null
}
export type Pasto = Comum & { nome: string; area_ha?: number | null; obs?: string | null }
export type Lote = Comum & { nome: string; finalidade?: string | null; pasto_id?: string | null; obs?: string | null }
export type Sexo = 'M' | 'F'
export type Animal = Comum & {
  brinco: string
  nome?: string | null
  sexo: Sexo
  categoria?: string | null
  raca?: string | null
  finalidade?: 'corte' | 'leite' | 'reproducao' | null
  data_nascimento?: string | null
  origem?: 'nascido' | 'comprado' | null
  mae_id?: string | null
  pai_id?: string | null
  pai_nome?: string | null
  lote_id?: string | null
  status: 'ativo' | 'vendido' | 'morto' | 'descartado'
  data_saida?: string | null
  obs?: string | null
  /** número do chip (RFID, 15 dígitos) lido pelo bastão */
  brinco_eletronico?: string | null
  foto_path?: string | null
}
export type Pesagem = Comum & { animal_id: string; data: string; peso_kg: number; obs?: string | null }
export type TipoSanidade = 'vacina' | 'vermifugo' | 'tratamento' | 'exame'
export type Sanidade = Comum & {
  animal_id: string
  tipo: TipoSanidade
  produto: string
  dose?: string | null
  data: string
  proxima_data?: string | null
  carencia_leite_dias?: number | null
  carencia_abate_dias?: number | null
  responsavel?: string | null
  obs?: string | null
}
export type TipoRepro = 'cio' | 'inseminacao' | 'monta' | 'diagnostico' | 'parto' | 'aborto' | 'secagem'
export type Reproducao = Comum & {
  animal_id: string
  tipo: TipoRepro
  data: string
  touro_id?: string | null
  semen?: string | null
  inseminador?: string | null
  resultado?: 'prenhe' | 'vazia' | null
  cria_id?: string | null
  obs?: string | null
}
export type Leite = Comum & {
  animal_id?: string | null
  data: string
  turno: 'manha' | 'tarde' | 'noite'
  litros: number
  obs?: string | null
}
export type Financeiro = Comum & {
  tipo: 'receita' | 'despesa'
  categoria: string
  data: string
  valor: number
  descricao?: string | null
  animal_id?: string | null
  lote_id?: string | null
}

export type Etapa = { dia: number; titulo: string; descricao: string; tipo: 'manejo' | 'ia'; feito_em?: string | null }
export type Protocolo = Comum & {
  nome: string
  data_inicio: string
  etapas: Etapa[]
  animal_ids: string[]
  status: 'ativo' | 'concluido' | 'cancelado'
  obs?: string | null
}
export type ItemEstoque = Comum & {
  produto: string
  tipo: TipoSanidade
  fabricante?: string | null
  principio_ativo?: string | null
  lote_fabricacao?: string | null
  validade?: string | null
  unidade: string
  minimo?: number | null
  dose_padrao?: string | null
  carencia_leite_dias?: number | null
  carencia_abate_dias?: number | null
  obs?: string | null
}
/** quantidade positiva = entrada, negativa = saída */
export type MovEstoque = Comum & { item_id: string; data: string; quantidade: number; motivo?: string | null }
/** peso_kg é a estimativa bruta da IA, antes da calibração com a balança */
export type Estimativa = Comum & {
  animal_id?: string | null
  data: string
  peso_kg: number
  peso_min?: number | null
  peso_max?: number | null
  confianca?: 'baixa' | 'media' | 'alta' | null
  escore_corporal?: number | null
  obs?: string | null
}
export type FotoLocal = { id: string; fazenda_id: string; blob: Blob; path: string; pendente: 0 | 1 }

export type Tipos = {
  pastos: Pasto
  lotes: Lote
  animais: Animal
  pesagens: Pesagem
  sanidade: Sanidade
  reproducao: Reproducao
  leite: Leite
  financeiro: Financeiro
  protocolos: Protocolo
  estoque: ItemEstoque
  estoque_mov: MovEstoque
  estimativas: Estimativa
}
export type NomeTabela = keyof Tipos
export const TABELAS: NomeTabela[] = ['pastos', 'lotes', 'animais', 'pesagens', 'sanidade', 'reproducao', 'leite', 'financeiro', 'protocolos', 'estoque', 'estoque_mov', 'estimativas']

export type Pendente = { seq?: number; tabela: NomeTabela | 'fazendas'; id: string }

class Banco extends Dexie {
  fazendas!: Table<Fazenda, string>
  pastos!: Table<Pasto, string>
  lotes!: Table<Lote, string>
  animais!: Table<Animal, string>
  pesagens!: Table<Pesagem, string>
  sanidade!: Table<Sanidade, string>
  reproducao!: Table<Reproducao, string>
  leite!: Table<Leite, string>
  financeiro!: Table<Financeiro, string>
  protocolos!: Table<Protocolo, string>
  estoque!: Table<ItemEstoque, string>
  estoque_mov!: Table<MovEstoque, string>
  estimativas!: Table<Estimativa, string>
  fotos!: Table<FotoLocal, string>
  pendentes!: Table<Pendente, number>
  meta!: Table<{ chave: string; valor: string }, string>

  constructor() {
    super('gadeiro')
    this.version(1).stores({
      fazendas: 'id',
      pastos: 'id, fazenda_id',
      lotes: 'id, fazenda_id',
      animais: 'id, fazenda_id, lote_id',
      pesagens: 'id, fazenda_id, animal_id',
      sanidade: 'id, fazenda_id, animal_id',
      reproducao: 'id, fazenda_id, animal_id',
      leite: 'id, fazenda_id, animal_id, data',
      financeiro: 'id, fazenda_id',
      pendentes: '++seq, tabela',
      meta: 'chave',
    })
    this.version(2).stores({
      protocolos: 'id, fazenda_id',
      estoque: 'id, fazenda_id',
      estoque_mov: 'id, fazenda_id, item_id',
      estimativas: 'id, fazenda_id, animal_id',
      fotos: 'id, pendente',
    })
  }
}

export const db = new Banco()

export const novoId = () => crypto.randomUUID()
const agora = () => new Date().toISOString()

let aoGravar: () => void = () => {}
export function definirAoGravar(fn: () => void) {
  aoGravar = fn
}

type Novo<T> = Omit<T, 'id' | 'atualizado_em'> & { id?: string }

/** Grava (cria ou atualiza) registros de uma tabela e põe na fila de envio. */
export async function salvar<N extends NomeTabela>(tabela: N, registros: Novo<Tipos[N]> | Novo<Tipos[N]>[]) {
  const lista = (Array.isArray(registros) ? registros : [registros]).map(
    (r) => ({ ...r, id: r.id ?? novoId(), atualizado_em: agora() }) as unknown as Tipos[N],
  )
  if (!lista.length) return lista
  await db.transaction('rw', db.table(tabela), db.pendentes, async () => {
    await db.table(tabela).bulkPut(lista)
    await db.pendentes.bulkAdd(lista.map((r) => ({ tabela, id: r.id })))
  })
  aoGravar()
  return lista
}

/** Atualiza alguns campos de um registro existente. */
export async function alterar<N extends NomeTabela>(tabela: N, id: string, campos: Partial<Tipos[N]>) {
  const atual = (await db.table(tabela).get(id)) as Tipos[N] | undefined
  if (!atual) return
  await salvar(tabela, { ...atual, ...campos } as Novo<Tipos[N]>)
}

/** Exclusão lógica: o registro some das telas e a exclusão é sincronizada. */
export async function excluir(tabela: NomeTabela, id: string) {
  await alterar(tabela, id, { excluido_em: agora() } as Partial<Tipos[NomeTabela]>)
}

export async function salvarFazenda(f: Omit<Fazenda, 'id' | 'atualizado_em'> & { id?: string }) {
  const reg: Fazenda = { ...f, id: f.id ?? novoId(), atualizado_em: agora() }
  await db.transaction('rw', db.fazendas, db.pendentes, async () => {
    await db.fazendas.put(reg)
    await db.pendentes.add({ tabela: 'fazendas', id: reg.id })
  })
  aoGravar()
  return reg
}

export async function lerMeta(chave: string) {
  return (await db.meta.get(chave))?.valor
}
export async function gravarMeta(chave: string, valor: string) {
  await db.meta.put({ chave, valor })
}

export async function limparTudo() {
  await Promise.all(db.tables.map((t) => t.clear()))
}
