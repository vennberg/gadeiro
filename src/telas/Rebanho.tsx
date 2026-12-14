import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { db, novoId, salvar, type Animal } from '../lib/db'
import { CATEGORIAS, categoriaPorIdade, fmtDiaMes, fmtNum, hoje, idade, num, RACAS } from '../lib/dominio'
import { useRebanho, type Ficha } from '../lib/painel'
import { useSessao, useTabela } from '../lib/sessao'
import { casaBusca, LerBrinco } from './LerBrinco'
import { Aviso, BarraSalvar, Botao, Campo, Entrada, Linha, Lista, Numero, Segmentado, Selecao, Selo, Tela, Texto } from '../ui'

export function SelosAnimal({ f }: { f: Ficha }) {
  return (
    <>
      {f.repro?.estado === 'prenhe' && <Selo cor="verde">Prenhe{f.repro.previsaoParto ? ` · parto ${fmtDiaMes(f.repro.previsaoParto)}` : ''}</Selo>}
      {f.repro?.estado === 'coberta' && <Selo cor="sol">Coberta</Selo>}
      {f.repro?.lactacao && <Selo cor="lima">Em lactação</Selo>}
      {(f.carencia.leite || f.carencia.abate) && <Selo cor="sangue">Carência</Selo>}
      {f.animal.status !== 'ativo' && <Selo>{f.animal.status}</Selo>}
    </>
  )
}

export function LinhaAnimal({ f, direita, onClick }: { f: Ficha; direita?: React.ReactNode; onClick?: () => void }) {
  const a = f.animal
  return (
    <Linha
      to={onClick ? undefined : `/animal/${a.id}`}
      onClick={onClick}
      titulo={
        <>
          <span className="num font-display text-xl">{a.brinco}</span>
          {a.nome && <span className="font-normal"> · {a.nome}</span>}
        </>
      }
      sub={[a.categoria, a.raca, idade(a.data_nascimento), f.lote?.nome].filter(Boolean).join(' · ')}
      selos={(f.repro && f.repro.estado !== 'vazia') || f.repro?.lactacao || f.carencia.leite || f.carencia.abate ? <SelosAnimal f={f} /> : undefined}
      direita={direita ?? (f.peso.ultimo && <span className="num text-lg font-bold">{fmtNum(f.peso.ultimo.peso_kg)} kg</span>)}
    />
  )
}

type Filtro = 'todos' | 'femeas' | 'machos' | 'prenhes' | 'lactacao' | 'carencia' | 'baixados'
const FILTROS: { valor: Filtro; rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'femeas', rotulo: 'Fêmeas' },
  { valor: 'machos', rotulo: 'Machos' },
  { valor: 'prenhes', rotulo: 'Prenhes' },
  { valor: 'lactacao', rotulo: 'Em lactação' },
  { valor: 'carencia', rotulo: 'Carência' },
  { valor: 'baixados', rotulo: 'Baixados' },
]

export default function Rebanho() {
  const nav = useNavigate()
  const { ativos, fichas } = useRebanho()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [limite, setLimite] = useState(60)

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const base = filtro === 'baixados' ? [...fichas.values()].filter((f) => f.animal.status !== 'ativo') : ativos
    return base.filter((f) => {
      const a = f.animal
      if (q && !casaBusca(a, q)) return false
      if (filtro === 'femeas') return a.sexo === 'F'
      if (filtro === 'machos') return a.sexo === 'M'
      if (filtro === 'prenhes') return f.repro?.estado === 'prenhe'
      if (filtro === 'lactacao') return !!f.repro?.lactacao
      if (filtro === 'carencia') return !!(f.carencia.leite || f.carencia.abate)
      return true
    })
  }, [ativos, fichas, busca, filtro])

  return (
    <Tela titulo="Rebanho">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" size={24} />
          <Entrada
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              // o bastão de brinco eletrônico digita o número e aperta Enter
              if (e.key === 'Enter' && lista.length === 1) nav(`/animal/${lista[0].animal.id}`)
            }}
            placeholder="Brinco, nome ou chip"
            inputMode="search"
            className="pl-11"
            aria-label="Buscar animal"
          />
        </div>
        <LerBrinco aoLer={setBusca} />
      </div>
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            aria-pressed={filtro === f.valor}
            onClick={() => setFiltro(f.valor)}
            className={`min-h-12 shrink-0 rounded-full border-2 px-4 font-bold ${filtro === f.valor ? 'border-mata bg-mata text-white' : 'border-tinta bg-papel'}`}
          >
            {f.rotulo}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <p className="text-lg font-bold">{lista.length} {lista.length === 1 ? 'animal' : 'animais'}</p>
        <Link to="/rebanho/novo" className="flex min-h-12 items-center gap-1 rounded-full border-2 border-tinta bg-lima px-4 font-bold text-mata-escura">
          <Plus size={22} strokeWidth={3} /> Novo animal
        </Link>
      </div>
      <Lista vazio="Nenhum animal encontrado.">
        {lista.slice(0, limite).map((f) => (
          <LinhaAnimal key={f.animal.id} f={f} />
        ))}
      </Lista>
      {lista.length > limite && (
        <Botao variante="claro" onClick={() => setLimite(limite + 100)}>
          Mostrar mais
        </Botao>
      )}
    </Tela>
  )
}

// ----------------------------------------------------------- cadastro
export function AnimalForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { fazenda } = useSessao()
  const lotes = useTabela('lotes')
  const animais = useTabela('animais')
  const [f, setF] = useState<Partial<Animal>>({ sexo: 'F', finalidade: 'corte', origem: 'nascido', lote_id: params.get('lote') })
  const [categoriaManual, setCategoriaManual] = useState(false)
  const [peso, setPeso] = useState('')
  const [pronto, setPronto] = useState(!id)
  const m = <K extends keyof Animal>(k: K, v: Animal[K]) => setF((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    if (!id) return
    void db.animais.get(id).then((a) => {
      if (a) {
        setF(a)
        setCategoriaManual(true)
      }
      setPronto(true)
    })
  }, [id])

  const categoria = categoriaManual && f.categoria ? f.categoria : categoriaPorIdade(f.sexo ?? 'F', f.data_nascimento)
  const brinco = (f.brinco ?? '').trim()
  const repetido = !!brinco && animais.some((a) => a.id !== id && a.status === 'ativo' && a.brinco.trim().toLowerCase() === brinco.toLowerCase())

  async function gravar() {
    const novo = id ?? novoId()
    await salvar('animais', {
      ...(f as Animal),
      id: novo,
      fazenda_id: fazenda!.id,
      brinco,
      nome: f.nome?.trim() || null,
      brinco_eletronico: f.brinco_eletronico || null,
      sexo: f.sexo ?? 'F',
      categoria,
      status: f.status ?? 'ativo',
      lote_id: f.lote_id || null,
    })
    const kg = num(peso)
    if (!id && kg) await salvar('pesagens', { fazenda_id: fazenda!.id, animal_id: novo, data: hoje(), peso_kg: kg })
    if (id) nav(-1)
    else nav(`/animal/${novo}`, { replace: true })
  }

  if (!pronto) return <Tela titulo="Animal" voltar semNav>{null}</Tela>
  return (
    <Tela titulo={id ? 'Editar animal' : 'Novo animal'} voltar semNav>
      <div className="space-y-4 pb-24">
        <Campo rotulo="Brinco ou número">
          <Entrada value={f.brinco ?? ''} onChange={(e) => m('brinco', e.target.value)} autoFocus={!id} autoCapitalize="characters" className="num h-16 text-2xl" />
        </Campo>
        {repetido && <Aviso>Já existe um animal ativo com o brinco {brinco}.</Aviso>}
        <Campo rotulo="Nome (opcional)">
          <Entrada value={f.nome ?? ''} onChange={(e) => m('nome', e.target.value)} />
        </Campo>
        <Campo rotulo="Brinco eletrônico (opcional)" dica="Número do chip, 15 dígitos. Com o bastão leitor ligado ao celular, toque aqui e passe o bastão no brinco.">
          <Entrada value={f.brinco_eletronico ?? ''} onChange={(e) => m('brinco_eletronico', e.target.value.replace(/\D/g, ''))} inputMode="numeric" className="num" />
        </Campo>
        <Campo rotulo="Sexo">
          <Segmentado
            valor={f.sexo}
            onChange={(v) => {
              m('sexo', v)
              setCategoriaManual(false)
            }}
            opcoes={[{ valor: 'F', rotulo: 'Fêmea' }, { valor: 'M', rotulo: 'Macho' }]}
          />
        </Campo>
        <Campo rotulo="Nascimento" dica={f.data_nascimento ? idade(f.data_nascimento) : 'Pode ser aproximado.'}>
          <Entrada type="date" max={hoje()} value={f.data_nascimento ?? ''} onChange={(e) => m('data_nascimento', e.target.value || null)} />
        </Campo>
        <Campo rotulo="Categoria">
          <Segmentado
            valor={categoria}
            onChange={(v) => {
              m('categoria', v)
              setCategoriaManual(true)
            }}
            opcoes={CATEGORIAS[f.sexo ?? 'F'].map((c) => ({ valor: c, rotulo: c }))}
          />
        </Campo>
        <Campo rotulo="Finalidade">
          <Segmentado
            valor={f.finalidade}
            onChange={(v) => m('finalidade', v)}
            opcoes={[{ valor: 'corte', rotulo: 'Corte' }, { valor: 'leite', rotulo: 'Leite' }, { valor: 'reproducao', rotulo: 'Reprodução' }]}
          />
        </Campo>
        <Campo rotulo="Raça">
          <Entrada value={f.raca ?? ''} onChange={(e) => m('raca', e.target.value)} sugestoes={RACAS} />
        </Campo>
        <Campo rotulo="Lote">
          <Selecao value={f.lote_id ?? ''} onChange={(e) => m('lote_id', e.target.value || null)} vazio="Sem lote" opcoes={lotes.map((l) => ({ valor: l.id, rotulo: l.nome }))} />
        </Campo>
        <Campo rotulo="Origem">
          <Segmentado valor={f.origem} onChange={(v) => m('origem', v)} opcoes={[{ valor: 'nascido', rotulo: 'Nascido aqui' }, { valor: 'comprado', rotulo: 'Comprado' }]} />
        </Campo>
        {!id && (
          <Campo rotulo="Peso hoje (opcional)">
            <Numero value={peso} onChange={(e) => setPeso(e.target.value)} sufixo="kg" />
          </Campo>
        )}
        <Campo rotulo="Pai / sêmen (opcional)">
          <Entrada value={f.pai_nome ?? ''} onChange={(e) => m('pai_nome', e.target.value)} />
        </Campo>
        <Campo rotulo="Observações">
          <Texto value={f.obs ?? ''} onChange={(e) => m('obs', e.target.value)} />
        </Campo>
      </div>
      <BarraSalvar desabilitado={!brinco} onClick={gravar} rotulo={id ? 'Salvar alterações' : 'Cadastrar animal'} />
    </Tela>
  )
}
