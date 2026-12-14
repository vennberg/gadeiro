import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, gravarMeta, lerMeta, limparTudo, type Fazenda, type NomeTabela, type Tipos } from './db'
import { supabase } from './supabase'
import { definirFazendaSinc, sincronizar } from './sync'

export type Papel = 'dono' | 'gerente' | 'peao' | 'veterinario'
export const ROTULO_PAPEL: Record<Papel, string> = { dono: 'Dono', gerente: 'Gerente', peao: 'Peão', veterinario: 'Veterinário' }

type Usuario = { id: string; email: string }
type Sessao = {
  modo: 'local' | 'nuvem'
  pronto: boolean
  usuario: Usuario | null
  fazendas: Fazenda[]
  fazenda: Fazenda | null
  trocarFazenda: (id: string) => void
  papel: Papel
  podeGerir: boolean
  sair: () => Promise<void>
}

const Ctx = createContext<Sessao | null>(null)
export const useSessao = () => useContext(Ctx)!

const VAZIO: never[] = []

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [pronto, setPronto] = useState(!supabase)
  const [fazendaId, setFazendaId] = useState(() => localStorage.getItem('gadeiro:fazenda'))
  const [papel, setPapel] = useState<Papel>('dono')
  const fazendasBrutas = useLiveQuery(() => db.fazendas.toArray(), [])
  const fazendas = useMemo(() => (fazendasBrutas ?? VAZIO).filter((f) => !f.excluido_em), [fazendasBrutas])
  const fazenda = fazendas.find((f) => f.id === fazendaId) ?? fazendas[0] ?? null

  useEffect(() => {
    if (!supabase) return
    let vivo = true
    const entrar = async (u: Usuario | null) => {
      if (u) {
        // Outro usuário no mesmo aparelho: não misturar os dados.
        const anterior = await lerMeta('usuario')
        if (anterior && anterior !== u.id) await limparTudo()
        await gravarMeta('usuario', u.id)
        if (navigator.onLine) await supabase!.rpc('aceitar_convites').then(() => {}, () => {})
      }
      if (!vivo) return
      setUsuario(u)
      setPronto(true)
      if (u) void sincronizar()
    }
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'INITIAL_SESSION' || evento === 'SIGNED_IN' || evento === 'SIGNED_OUT') {
        // fora do callback: chamadas ao Supabase aqui dentro travam a sessão
        setTimeout(() => void entrar(s?.user ? { id: s.user.id, email: s.user.email ?? '' } : null), 0)
      }
    })
    return () => {
      vivo = false
      data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    definirFazendaSinc(fazenda?.id ?? null)
    if (fazenda && usuario) void sincronizar()
  }, [fazenda?.id, usuario?.id])

  // Papel na fazenda atual (guardado para funcionar sem sinal).
  useEffect(() => {
    if (!supabase || !usuario || !fazenda) return setPapel('dono')
    const chave = `gadeiro:papel:${fazenda.id}:${usuario.id}`
    setPapel((localStorage.getItem(chave) as Papel) ?? 'dono')
    supabase
      .from('membros')
      .select('papel')
      .eq('fazenda_id', fazenda.id)
      .eq('user_id', usuario.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.papel) {
          localStorage.setItem(chave, data.papel)
          setPapel(data.papel)
        }
      })
  }, [fazenda?.id, usuario?.id])

  const trocarFazenda = useCallback((id: string) => {
    localStorage.setItem('gadeiro:fazenda', id)
    setFazendaId(id)
  }, [])

  const sair = useCallback(async () => {
    await supabase?.auth.signOut()
    await limparTudo()
    localStorage.removeItem('gadeiro:fazenda')
  }, [])

  const valor: Sessao = {
    modo: supabase ? 'nuvem' : 'local',
    pronto: pronto && fazendasBrutas !== undefined,
    usuario,
    fazendas,
    fazenda,
    trocarFazenda,
    papel,
    podeGerir: papel === 'dono' || papel === 'gerente',
    sair,
  }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

/** Registros de uma tabela na fazenda atual, sempre atualizados. */
export function useTabela<N extends NomeTabela>(tabela: N): Tipos[N][] {
  const { fazenda } = useSessao()
  const id = fazenda?.id
  const linhas = useLiveQuery(
    async () => (id ? ((await db.table(tabela).where('fazenda_id').equals(id).toArray()) as Tipos[N][]) : []),
    [id, tabela],
  )
  return useMemo(() => (linhas ?? VAZIO).filter((r) => !r.excluido_em), [linhas])
}

export function usePendentes() {
  return useLiveQuery(() => db.pendentes.count(), []) ?? 0
}
