import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, Pencil, Plus, Scale, Syringe } from 'lucide-react'
import { alterar, excluir, salvar, type Lote, type Pasto } from '../lib/db'
import { fmtNum, KG_UA, num } from '../lib/dominio'
import { useRebanho, type Ficha } from '../lib/painel'
import { useSessao } from '../lib/sessao'
import { Botao, Campo, Entrada, Folha, Indicador, Linha, Lista, Numero, Segmentado, Selecao, Tela, Titulo } from '../ui'
import { LinhaAnimal } from './Rebanho'

function resumo(fichas: Ficha[]) {
  const pesos = fichas.map((f) => f.peso.ultimo?.peso_kg).filter((p): p is number => !!p)
  const total = pesos.reduce((s, p) => s + p, 0)
  return { cabecas: fichas.length, medio: pesos.length ? total / pesos.length : 0, ua: total / KG_UA }
}

const FINALIDADES = [
  { valor: 'corte', rotulo: 'Corte' },
  { valor: 'leite', rotulo: 'Leite' },
  { valor: 'reproducao', rotulo: 'Reprodução' },
]

function FolhaLote({ lote, aberta, fechar, pastos }: { lote?: Lote; aberta: boolean; fechar: () => void; pastos: Pasto[] }) {
  const { fazenda } = useSessao()
  const nav = useNavigate()
  const [nome, setNome] = useState(lote?.nome ?? '')
  const [finalidade, setFinalidade] = useState(lote?.finalidade ?? 'corte')
  const [pasto, setPasto] = useState(lote?.pasto_id ?? '')
  return (
    <Folha titulo={lote ? 'Editar lote' : 'Novo lote'} aberta={aberta} fechar={fechar}>
      <Campo rotulo="Nome do lote">
        <Entrada value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Vacas em lactação" />
      </Campo>
      <Campo rotulo="Finalidade">
        <Segmentado valor={finalidade} onChange={setFinalidade} opcoes={FINALIDADES} />
      </Campo>
      <Campo rotulo="Pasto">
        <Selecao value={pasto} onChange={(e) => setPasto(e.target.value)} vazio="Sem pasto definido" opcoes={pastos.map((p) => ({ valor: p.id, rotulo: p.nome }))} />
      </Campo>
      <Botao
        variante="destaque"
        disabled={!nome.trim()}
        onClick={async () => {
          await salvar('lotes', { ...lote, fazenda_id: fazenda!.id, nome: nome.trim(), finalidade, pasto_id: pasto || null })
          if (!lote) setNome('')
          fechar()
        }}
      >
        <Check size={24} strokeWidth={3} /> Salvar lote
      </Botao>
      {lote && (
        <Botao
          variante="perigo"
          onClick={async () => {
            await excluir('lotes', lote.id)
            nav('/lotes', { replace: true })
          }}
        >
          Excluir lote (os animais ficam sem lote)
        </Botao>
      )}
    </Folha>
  )
}

function FolhaPasto({ pasto, aberta, fechar }: { pasto?: Pasto; aberta: boolean; fechar: () => void }) {
  const { fazenda } = useSessao()
  const [nome, setNome] = useState(pasto?.nome ?? '')
  const [area, setArea] = useState(pasto?.area_ha ? String(pasto.area_ha).replace('.', ',') : '')
  return (
    <Folha titulo={pasto ? 'Editar pasto' : 'Novo pasto'} aberta={aberta} fechar={fechar}>
      <Campo rotulo="Nome do pasto">
        <Entrada value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Piquete 3" />
      </Campo>
      <Campo rotulo="Área" dica="Usada para calcular a lotação (UA por hectare).">
        <Numero value={area} onChange={(e) => setArea(e.target.value)} sufixo="ha" />
      </Campo>
      <Botao
        variante="destaque"
        disabled={!nome.trim()}
        onClick={async () => {
          await salvar('pastos', { ...pasto, fazenda_id: fazenda!.id, nome: nome.trim(), area_ha: num(area) })
          if (!pasto) {
            setNome('')
            setArea('')
          }
          fechar()
        }}
      >
        <Check size={24} strokeWidth={3} /> Salvar pasto
      </Botao>
      {pasto && (
        <Botao variante="perigo" onClick={async () => { await excluir('pastos', pasto.id); fechar() }}>
          Excluir pasto
        </Botao>
      )}
    </Folha>
  )
}

export default function Lotes() {
  const { ativos, lotes, pastos } = useRebanho()
  const [novoLote, setNovoLote] = useState(false)
  const [pastoAberto, setPastoAberto] = useState<Pasto | 'novo' | null>(null)
  const porLote = useMemo(() => {
    const m = new Map<string, Ficha[]>()
    for (const f of ativos) {
      const k = f.lote?.id ?? 'sem'
      m.set(k, [...(m.get(k) ?? []), f])
    }
    return m
  }, [ativos])
  const semLote = porLote.get('sem') ?? []
  const nomePasto = (id?: string | null) => pastos.find((p) => p.id === id)?.nome

  return (
    <Tela titulo="Lotes">
      <Titulo acao={<button onClick={() => setNovoLote(true)} className="flex min-h-12 items-center gap-1 rounded-full border-2 border-tinta bg-lima px-4 font-bold text-mata-escura"><Plus size={22} strokeWidth={3} /> Lote</button>}>
        Lotes
      </Titulo>
      <Lista vazio="Crie lotes para pesar e vacinar vários animais de uma vez.">
        {[
          ...lotes.map((l) => {
            const r = resumo(porLote.get(l.id) ?? [])
            return (
              <Linha
                key={l.id}
                to={`/lote/${l.id}`}
                titulo={l.nome}
                sub={[nomePasto(l.pasto_id) ?? 'Sem pasto', r.medio ? `média ${fmtNum(r.medio)} kg` : null].filter(Boolean).join(' · ')}
                direita={<span className="num font-display text-2xl font-bold">{r.cabecas}</span>}
              />
            )
          }),
          ...(semLote.length ? [<Linha key="sem" to="/lote/sem" titulo="Sem lote" sub="Animais ainda não agrupados" direita={<span className="num font-display text-2xl font-bold">{semLote.length}</span>} />] : []),
        ]}
      </Lista>

      <Titulo acao={<button onClick={() => setPastoAberto('novo')} className="flex min-h-12 items-center gap-1 rounded-full border-2 border-tinta bg-papel px-4 font-bold"><Plus size={22} strokeWidth={3} /> Pasto</button>}>
        Pastos
      </Titulo>
      <Lista vazio="Cadastre os pastos para acompanhar a lotação.">
        {pastos.map((p) => {
          const dentro = lotes.filter((l) => l.pasto_id === p.id).flatMap((l) => porLote.get(l.id) ?? [])
          const r = resumo(dentro)
          const lotacao = p.area_ha ? r.ua / p.area_ha : null
          return (
            <Linha
              key={p.id}
              onClick={() => setPastoAberto(p)}
              titulo={p.nome}
              sub={`${p.area_ha ? `${fmtNum(p.area_ha, 1)} ha · ` : ''}${r.cabecas} cabeças · ${fmtNum(r.ua, 1)} UA`}
              direita={lotacao !== null && <span className="num text-lg font-bold">{fmtNum(lotacao, 2)} UA/ha</span>}
            />
          )
        })}
      </Lista>

      <FolhaLote aberta={novoLote} fechar={() => setNovoLote(false)} pastos={pastos} />
      <FolhaPasto key={typeof pastoAberto === 'object' ? pastoAberto?.id : 'novo'} pasto={typeof pastoAberto === 'object' && pastoAberto ? pastoAberto : undefined} aberta={!!pastoAberto} fechar={() => setPastoAberto(null)} />
    </Tela>
  )
}

export function LoteTela() {
  const { id } = useParams()
  const { ativos, lotes, pastos } = useRebanho()
  const [editar, setEditar] = useState(false)
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [mover, setMover] = useState(false)
  const [destino, setDestino] = useState('')
  const lote = lotes.find((l) => l.id === id)
  const dentro = ativos.filter((f) => (id === 'sem' ? !f.lote : f.animal.lote_id === id))
  const r = resumo(dentro)
  const pasto = pastos.find((p) => p.id === lote?.pasto_id)
  const alternar = (a: string) =>
    setMarcados((s) => {
      const n = new Set(s)
      if (n.has(a)) n.delete(a)
      else n.add(a)
      return n
    })

  return (
    <Tela titulo={lote?.nome ?? (id === 'sem' ? 'Sem lote' : 'Lote')} voltar="/lotes">
      <div className="grid grid-cols-3 gap-2">
        <Indicador compacto cor="verde" rotulo="Cabeças" valor={r.cabecas} />
        <Indicador compacto rotulo="Peso médio" valor={r.medio ? fmtNum(r.medio) : '—'} sub="kg" />
        <Indicador compacto rotulo="Lotação" valor={fmtNum(r.ua, 1)} sub={pasto?.area_ha ? `${fmtNum(r.ua / pasto.area_ha, 2)} UA/ha` : 'UA'} />
      </div>

      {lote && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Link to={`/lancar/peso?lote=${lote.id}`}><Botao variante="destaque"><Scale size={22} /> Pesar lote</Botao></Link>
            <Link to={`/lancar/sanidade?lote=${lote.id}`}><Botao variante="destaque"><Syringe size={22} /> Vacinar lote</Botao></Link>
          </div>
          <Campo rotulo="Pasto atual">
            <Selecao value={lote.pasto_id ?? ''} onChange={(e) => alterar('lotes', lote.id, { pasto_id: e.target.value || null })} vazio="Sem pasto definido" opcoes={pastos.map((p) => ({ valor: p.id, rotulo: p.nome }))} />
          </Campo>
        </>
      )}

      <Titulo
        acao={lote && (
          <button onClick={() => setEditar(true)} aria-label="Editar lote" className="grid h-12 w-12 place-items-center rounded-full border-2 border-tinta bg-papel">
            <Pencil size={20} />
          </button>
        )}
      >
        Animais
      </Titulo>
      <p className="text-tinta-2">Toque para marcar e mover de lote.</p>
      <Lista vazio="Nenhum animal neste lote.">
        {dentro.map((f) => (
          <LinhaAnimal
            key={f.animal.id}
            f={f}
            onClick={() => alternar(f.animal.id)}
            direita={
              <span className={`grid h-9 w-9 place-items-center rounded-lg border-2 border-tinta ${marcados.has(f.animal.id) ? 'bg-mata text-lima' : 'bg-papel'}`}>
                {marcados.has(f.animal.id) && <Check size={24} strokeWidth={3.5} />}
              </span>
            }
          />
        ))}
      </Lista>
      {lote && (
        <Link to={`/rebanho/novo?lote=${lote.id}`}><Botao variante="claro"><Plus size={22} strokeWidth={3} /> Novo animal neste lote</Botao></Link>
      )}

      {marcados.size > 0 && (
        <div className="fixed inset-x-0 bottom-24 z-30 px-3 lg:bottom-6 lg:left-32">
          <div className="mx-auto max-w-2xl">
            <Botao variante="primario" onClick={() => setMover(true)} className="border-tinta shadow-[0_4px_0_var(--color-tinta)]">
              Mover {marcados.size} {marcados.size === 1 ? 'animal' : 'animais'}
            </Botao>
          </div>
        </div>
      )}

      <Folha titulo="Mover para" aberta={mover} fechar={() => setMover(false)}>
        <Selecao value={destino} onChange={(e) => setDestino(e.target.value)} vazio="Sem lote" opcoes={lotes.filter((l) => l.id !== id).map((l) => ({ valor: l.id, rotulo: l.nome }))} />
        <Botao
          variante="destaque"
          onClick={async () => {
            const alvo = dentro.filter((f) => marcados.has(f.animal.id)).map((f) => ({ ...f.animal, lote_id: destino || null }))
            await salvar('animais', alvo)
            setMarcados(new Set())
            setMover(false)
          }}
        >
          <Check size={24} strokeWidth={3} /> Confirmar
        </Botao>
      </Folha>
      {lote && <FolhaLote key={lote.id + lote.nome} lote={lote} aberta={editar} fechar={() => setEditar(false)} pastos={pastos} />}
    </Tela>
  )
}
