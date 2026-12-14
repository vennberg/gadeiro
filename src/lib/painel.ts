import { useMemo } from 'react'
import type { Animal, Lote, Pesagem, Reproducao, Sanidade } from './db'
import { agrupar, carencia, montarAlertas, resumoPeso, situacaoRepro, type Alerta, type Carencia, type Repro, type ResumoPeso } from './dominio'
import { useTabela } from './sessao'

export type Ficha = {
  animal: Animal
  peso: ResumoPeso
  pesagens: Pesagem[]
  repro?: Repro
  eventosRepro: Reproducao[]
  sanidade: Sanidade[]
  carencia: Carencia
  lote?: Lote
}

/** Visão consolidada do rebanho da fazenda atual: uma ficha por animal + alertas. */
export function useRebanho() {
  const animais = useTabela('animais')
  const pesagens = useTabela('pesagens')
  const sanidade = useTabela('sanidade')
  const reproducao = useTabela('reproducao')
  const lotes = useTabela('lotes')
  const pastos = useTabela('pastos')
  const protocolos = useTabela('protocolos')
  const estoque = useTabela('estoque')
  const movimentos = useTabela('estoque_mov')

  return useMemo(() => {
    const pesoPor = agrupar(pesagens, (p) => p.animal_id)
    const sanPor = agrupar(sanidade, (s) => s.animal_id)
    const reproPor = agrupar(reproducao, (r) => r.animal_id)
    const lotePor = new Map(lotes.map((l) => [l.id, l]))
    const fichas = new Map<string, Ficha>()
    for (const animal of animais) {
      const ps = pesoPor.get(animal.id) ?? []
      const ss = sanPor.get(animal.id) ?? []
      const rs = reproPor.get(animal.id) ?? []
      fichas.set(animal.id, {
        animal,
        pesagens: ps,
        peso: resumoPeso(ps),
        eventosRepro: rs,
        repro: animal.sexo === 'F' ? situacaoRepro(rs) : undefined,
        sanidade: ss,
        carencia: carencia(ss),
        lote: animal.lote_id ? lotePor.get(animal.lote_id) : undefined,
      })
    }
    const ativos = [...fichas.values()]
      .filter((f) => f.animal.status === 'ativo')
      .sort((a, b) => a.animal.brinco.localeCompare(b.animal.brinco, 'pt-BR', { numeric: true }))
    const alertas: Alerta[] = montarAlertas({ animais, sanidade, reproducao, protocolos, estoque, movimentos })
    return { fichas, ativos, lotes, pastos, alertas }
  }, [animais, pesagens, sanidade, reproducao, lotes, pastos, protocolos, estoque, movimentos])
}
