import { useSyncExternalStore } from 'react'
import { db, definirAoGravar, gravarMeta, lerMeta, TABELAS, type NomeTabela, type Pendente } from './db'
import { supabase } from './supabase'

export type EstadoSinc = 'local' | 'ok' | 'sincronizando' | 'offline' | 'erro'
type Situacao = { estado: EstadoSinc; erro?: string; ultima?: string }

let situacao: Situacao = { estado: supabase ? 'ok' : 'local' }
const ouvintes = new Set<() => void>()
function mudar(s: Situacao) {
  situacao = s
  ouvintes.forEach((f) => f())
}
export function useSinc() {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => situacao,
  )
}

let fazendaAtual: string | null = null
export function definirFazendaSinc(id: string | null) {
  fazendaAtual = id
}

const LOTE = 200
const SOBREPOSICAO_MS = 30_000

// Campos que só o servidor define.
function limpar(reg: Record<string, unknown>) {
  const { criado_por: _a, criado_em: _b, atualizado_em: _c, ...resto } = reg
  return resto
}

async function enviar() {
  const fila = await db.pendentes.orderBy('seq').toArray()
  if (!fila.length) return
  const ordem: Pendente['tabela'][] = ['fazendas', ...TABELAS]
  for (const tabela of ordem) {
    const itens = fila.filter((p) => p.tabela === tabela)
    if (!itens.length) continue
    const ids = [...new Set(itens.map((p) => p.id))]
    const regs = (await db.table(tabela).bulkGet(ids)).filter(Boolean) as Record<string, unknown>[]
    for (let i = 0; i < regs.length; i += LOTE) {
      const { error } = await supabase!.from(tabela).upsert(regs.slice(i, i + LOTE).map(limpar))
      if (error) throw new Error(`${tabela}: ${error.message}`)
    }
    await db.pendentes.bulkDelete(itens.map((p) => p.seq!))
  }
}

async function enviarFotos() {
  const fila = await db.fotos.where('pendente').equals(1).toArray()
  for (const f of fila) {
    const { error } = await supabase!.storage.from('fotos').upload(f.path, f.blob, { upsert: true, contentType: 'image/jpeg' })
    if (error) throw new Error(`foto: ${error.message}`)
    await db.fotos.update(f.id, { pendente: 0 })
  }
}

async function receberFazendas() {
  const { data, error } = await supabase!.from('fazendas').select('*').is('excluido_em', null)
  if (error) throw new Error(`fazendas: ${error.message}`)
  const pendentes = new Set((await db.pendentes.where('tabela').equals('fazendas').toArray()).map((p) => p.id))
  await db.fazendas.bulkPut((data ?? []).filter((f) => !pendentes.has(f.id)))
  // Fazendas das quais a pessoa saiu deixam de aparecer no aparelho.
  const validas = new Set((data ?? []).map((f) => f.id))
  const locais = await db.fazendas.toArray()
  await db.fazendas.bulkDelete(locais.filter((f) => !validas.has(f.id) && !pendentes.has(f.id)).map((f) => f.id))
}

async function receber(tabela: NomeTabela, fazenda: string) {
  const chave = `cursor:${fazenda}:${tabela}`
  let cursor = (await lerMeta(chave)) ?? '1970-01-01T00:00:00Z'
  const pendentes = new Set((await db.pendentes.where('tabela').equals(tabela).toArray()).map((p) => p.id))
  const desde = new Date(Math.max(0, Date.parse(cursor) - SOBREPOSICAO_MS)).toISOString()
  for (let pagina = 0; ; pagina++) {
    const { data, error } = await supabase!
      .from(tabela)
      .select('*')
      .eq('fazenda_id', fazenda)
      .gt('atualizado_em', desde)
      .order('atualizado_em')
      .order('id')
      .range(pagina * 1000, pagina * 1000 + 999)
    if (error) throw new Error(`${tabela}: ${error.message}`)
    if (!data?.length) break
    const novos = data.filter((r) => !pendentes.has(r.id))
    await db.table(tabela).bulkPut(novos.filter((r) => !r.excluido_em))
    await db.table(tabela).bulkDelete(novos.filter((r) => r.excluido_em).map((r) => r.id))
    cursor = data[data.length - 1].atualizado_em
    if (data.length < 1000) break
  }
  await gravarMeta(chave, cursor)
}

let rodando: Promise<void> | null = null
let denovo = false

export function sincronizar(): Promise<void> {
  if (!supabase) return Promise.resolve()
  if (rodando) {
    denovo = true
    return rodando
  }
  rodando = (async () => {
    try {
      const { data } = await supabase.auth.getSession()
      if (!data.session) return
      if (!navigator.onLine) return mudar({ ...situacao, estado: 'offline' })
      mudar({ ...situacao, estado: 'sincronizando' })
      await enviar()
      await enviarFotos()
      await receberFazendas()
      if (fazendaAtual) for (const t of TABELAS) await receber(t, fazendaAtual)
      mudar({ estado: 'ok', ultima: new Date().toISOString() })
    } catch (e) {
      const semRede = !navigator.onLine || (e instanceof TypeError && /fetch/i.test(e.message))
      mudar({ ...situacao, estado: semRede ? 'offline' : 'erro', erro: semRede ? undefined : (e as Error).message })
    } finally {
      rodando = null
      if (denovo) {
        denovo = false
        void sincronizar()
      }
    }
  })()
  return rodando
}

let espera: ReturnType<typeof setTimeout> | undefined
function agendar() {
  clearTimeout(espera)
  espera = setTimeout(() => void sincronizar(), 1500)
}

if (supabase) {
  definirAoGravar(agendar)
  window.addEventListener('online', () => void sincronizar())
  window.addEventListener('offline', () => mudar({ ...situacao, estado: 'offline' }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sincronizar()
  })
  setInterval(() => {
    if (document.visibilityState === 'visible') void sincronizar()
  }, 60_000)
}
