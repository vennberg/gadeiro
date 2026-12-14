import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Baby, Camera, CircleDollarSign, Milk, Plus, Scale, Search, Syringe, X } from 'lucide-react'
import { alterar, novoId, salvar, type Reproducao, type Sanidade, type TipoRepro, type TipoSanidade } from '../lib/db'
import { saldosEstoque, fmtData, fmtNum, hoje, nomeAnimal, num, PRODUTOS, RACAS, ROTULO_EVENTO_REPRO, ROTULO_SANIDADE, somaDias, GESTACAO_DIAS } from '../lib/dominio'
import { useRebanho, type Ficha } from '../lib/painel'
import { useSessao, useTabela } from '../lib/sessao'
import { casaBusca, LerBrinco } from './LerBrinco'
import { Aviso, avisar, BarraSalvar, Botao, Campo, Entrada, Lista, Numero, Segmentado, Selecao, Tela, Texto, Titulo } from '../ui'

export default function Lancar() {
  const { podeGerir } = useSessao()
  const itens = [
    { to: '/lancar/peso', rotulo: 'Pesagem', icone: <Scale size={40} strokeWidth={2} /> },
    { to: '/lancar/estimar', rotulo: 'Peso pela câmera', icone: <Camera size={40} strokeWidth={2} /> },
    { to: '/lancar/sanidade', rotulo: 'Vacina e sanidade', icone: <Syringe size={40} strokeWidth={2} /> },
    { to: '/lancar/reproducao', rotulo: 'Reprodução', icone: <Baby size={40} strokeWidth={2} /> },
    { to: '/lancar/leite', rotulo: 'Leite', icone: <Milk size={40} strokeWidth={2} /> },
    { to: '/rebanho/novo', rotulo: 'Novo animal', icone: <Plus size={40} strokeWidth={2.5} /> },
    ...(podeGerir ? [{ to: '/lancar/financeiro', rotulo: 'Receita ou despesa', icone: <CircleDollarSign size={40} strokeWidth={2} /> }] : []),
  ]
  return (
    <Tela titulo="Lançar">
      <div className="grid grid-cols-2 gap-3">
        {itens.map((i) => (
          <Link key={i.to} to={i.to} className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-tinta bg-papel p-3 text-center font-display text-xl leading-tight font-bold active:bg-lima">
            <span className="grid h-18 w-18 place-items-center rounded-full bg-mata text-lima">{i.icone}</span>
            {i.rotulo}
          </Link>
        ))}
      </div>
    </Tela>
  )
}

// -------------------------------------------------- escolha dos animais
export function useSelecao(elegiveis: Ficha[], padrao?: (f: Ficha) => boolean) {
  const [params] = useSearchParams()
  const [ids, setIds] = useState<string[]>(() => params.get('animais')?.split(',').filter(Boolean) ?? [])
  const [lote, setLote] = useState(params.get('lote') ?? '')
  const iniciado = useRef(ids.length > 0)
  useEffect(() => {
    if (iniciado.current || !elegiveis.length) return
    iniciado.current = true
    if (lote) setIds(elegiveis.filter((f) => f.animal.lote_id === lote).map((f) => f.animal.id))
    else if (padrao) setIds(elegiveis.filter(padrao).map((f) => f.animal.id))
  }, [elegiveis, lote, padrao])
  const escolherLote = (l: string) => {
    iniciado.current = true
    setLote(l)
    setIds(l ? elegiveis.filter((f) => f.animal.lote_id === l).map((f) => f.animal.id) : [])
  }
  return { ids, setIds, lote, escolherLote }
}

export function EscolherAnimais({ elegiveis, sel, unico, semEtiquetas }: { elegiveis: Ficha[]; sel: ReturnType<typeof useSelecao>; unico?: boolean; semEtiquetas?: boolean }) {
  const { lotes } = useRebanho()
  const [busca, setBusca] = useState('')
  const q = busca.trim().toLowerCase()
  const achados = q
    ? elegiveis.filter((f) => !sel.ids.includes(f.animal.id) && casaBusca(f.animal, q)).slice(0, 6)
    : []
  const escolhidos = sel.ids.map((id) => elegiveis.find((f) => f.animal.id === id)).filter((f): f is Ficha => !!f)
  return (
    <div className="space-y-3">
      <Titulo>{unico ? 'Animal' : `Animais${sel.ids.length ? ` (${sel.ids.length})` : ''}`}</Titulo>
      {!unico && lotes.length > 0 && (
        <Selecao value={sel.lote} onChange={(e) => sel.escolherLote(e.target.value)} vazio="Escolher um lote inteiro…" opcoes={lotes.map((l) => ({ valor: l.id, rotulo: l.nome }))} aria-label="Lote" />
      )}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" size={24} />
          <Entrada
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || achados.length !== 1) return
              sel.setIds(unico ? [achados[0].animal.id] : [...sel.ids, achados[0].animal.id])
              setBusca('')
            }}
            placeholder={unico ? 'Brinco, nome ou chip' : 'Adicionar por brinco ou chip'}
            className="pl-11"
            aria-label="Buscar animal"
          />
        </div>
        <LerBrinco aoLer={setBusca} />
      </div>
      {achados.length > 0 && (
        <Lista>
          {achados.map((f) => (
            <button
              key={f.animal.id}
              type="button"
              onClick={() => {
                sel.setIds(unico ? [f.animal.id] : [...sel.ids, f.animal.id])
                setBusca('')
              }}
              className="flex min-h-14 w-full items-center justify-between gap-2 border-b-2 border-tinta/15 px-4 text-left text-lg font-bold last:border-b-0 active:bg-lima"
            >
              <span>{nomeAnimal(f.animal)}</span>
              <span className="text-base font-normal text-tinta-2">{f.animal.categoria}</span>
            </button>
          ))}
        </Lista>
      )}
      {q && !achados.length && <p className="text-tinta-2">Nenhum animal encontrado com “{busca}”.</p>}
      {escolhidos.length > 0 && !semEtiquetas && (
        <div className="flex flex-wrap gap-2">
          {escolhidos.map((f) => (
            <button
              key={f.animal.id}
              type="button"
              onClick={() => sel.setIds(sel.ids.filter((i) => i !== f.animal.id))}
              aria-label={`Remover ${f.animal.brinco}`}
              className="num flex min-h-11 items-center gap-1 rounded-full border-2 border-mata bg-mata pr-2 pl-3 font-bold text-white"
            >
              {f.animal.brinco} <X size={18} strokeWidth={3} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function useAtivos(filtro?: (f: Ficha) => boolean) {
  const { ativos } = useRebanho()
  return useMemo(() => (filtro ? ativos.filter(filtro) : ativos), [ativos, filtro])
}
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
export const femea = (f: Ficha) => f.animal.sexo === 'F'

/** Linhas com um campo numérico por animal (peso, litros). */
function ValoresPorAnimal({ fichas, valores, setValores, sufixo, dica }: {
  fichas: Ficha[]
  valores: Record<string, string>
  setValores: (v: Record<string, string>) => void
  sufixo: string
  dica: (f: Ficha) => string | undefined
}) {
  return (
    <Lista>
      {fichas.map((f, i) => (
        <label key={f.animal.id} className="flex items-center gap-3 border-b-2 border-tinta/15 px-4 py-2 last:border-b-0">
          <span className="min-w-0 flex-1">
            <span className="num block truncate font-display text-xl font-bold">{f.animal.brinco}{f.animal.nome && <span className="font-sans text-base font-normal"> · {f.animal.nome}</span>}</span>
            <span className="block truncate text-sm text-tinta-2">{dica(f) ?? ' '}</span>
          </span>
          <span className="w-32 shrink-0">
            <Numero
              value={valores[f.animal.id] ?? ''}
              onChange={(e) => setValores({ ...valores, [f.animal.id]: e.target.value })}
              sufixo={sufixo}
              enterKeyHint={i < fichas.length - 1 ? 'next' : 'done'}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                const campos = [...document.querySelectorAll<HTMLInputElement>('[data-valor]')]
                campos[campos.indexOf(e.currentTarget) + 1]?.focus()
              }}
              data-valor
              aria-label={`${sufixo} de ${f.animal.brinco}`}
            />
          </span>
        </label>
      ))}
    </Lista>
  )
}

// ------------------------------------------------------------------ peso
export function LancarPeso() {
  const nav = useNavigate()
  const { fazenda } = useSessao()
  const elegiveis = useAtivos()
  const sel = useSelecao(elegiveis)
  const [data, setData] = useState(hoje())
  const [pesos, setPesos] = useState<Record<string, string>>({})
  const fichas = sel.ids.map((id) => elegiveis.find((f) => f.animal.id === id)).filter((f): f is Ficha => !!f)
  const validos = fichas.map((f) => ({ id: f.animal.id, kg: num(pesos[f.animal.id]) })).filter((p): p is { id: string; kg: number } => !!p.kg && p.kg > 0)

  return (
    <Tela titulo="Pesagem" voltar semNav>
      <div className="space-y-4 pb-24">
        <Campo rotulo="Data">
          <Entrada type="date" max={hoje()} value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <EscolherAnimais elegiveis={elegiveis} sel={sel} semEtiquetas />
        {fichas.length > 0 && (
          <ValoresPorAnimal
            fichas={fichas}
            valores={pesos}
            setValores={setPesos}
            sufixo="kg"
            dica={(f) => (f.peso.ultimo ? `último ${fmtNum(f.peso.ultimo.peso_kg)} kg · ${fmtData(f.peso.ultimo.data).slice(0, 5)}` : 'primeira pesagem')}
          />
        )}
      </div>
      <BarraSalvar
        rotulo={validos.length ? `Salvar ${plural(validos.length, 'pesagem', 'pesagens')}` : 'Salvar'}
        desabilitado={!validos.length || !data}
        onClick={async () => {
          await salvar('pesagens', validos.map((p) => ({ fazenda_id: fazenda!.id, animal_id: p.id, data, peso_kg: p.kg })))
          avisar(`${plural(validos.length, 'pesagem salva', 'pesagens salvas')}`)
          nav(-1)
        }}
      />
    </Tela>
  )
}

// -------------------------------------------------------------- sanidade
const REFORCOS = [
  { valor: '', rotulo: 'Sem reforço' },
  { valor: '21', rotulo: '21 dias' },
  { valor: '30', rotulo: '30 dias' },
  { valor: '180', rotulo: '6 meses' },
  { valor: '365', rotulo: '1 ano' },
]
export function LancarSanidade() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { fazenda } = useSessao()
  const elegiveis = useAtivos()
  const sel = useSelecao(elegiveis)
  const [tipo, setTipo] = useState<TipoSanidade>((params.get('tipo') as TipoSanidade) ?? 'vacina')
  const [produto, setProduto] = useState(params.get('produto') ?? '')
  const [dose, setDose] = useState('')
  const [data, setData] = useState(hoje())
  const [reforco, setReforco] = useState('')
  const [proxima, setProxima] = useState('')
  const [carLeite, setCarLeite] = useState('')
  const [carAbate, setCarAbate] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [obs, setObs] = useState('')
  const estoque = useTabela('estoque')
  const movimentos = useTabela('estoque_mov')
  const saldos = useMemo(() => saldosEstoque(movimentos), [movimentos])
  const [itemId, setItemId] = useState('')
  const [usado, setUsado] = useState('')
  const item = estoque.find((i) => i.id === itemId)
  const escolherItem = (id: string) => {
    setItemId(id)
    const i = estoque.find((x) => x.id === id)
    if (!i) return
    setTipo(i.tipo)
    setProduto(i.produto)
    if (i.dose_padrao) setDose(i.dose_padrao)
    setCarLeite(i.carencia_leite_dias ? String(i.carencia_leite_dias) : '')
    setCarAbate(i.carencia_abate_dias ? String(i.carencia_abate_dias) : '')
  }
  const comCarencia = tipo === 'vermifugo' || tipo === 'tratamento'
  const dataReforco = proxima || (reforco ? somaDias(data, Number(reforco)) : '')

  return (
    <Tela titulo="Vacina e sanidade" voltar semNav>
      <div className="space-y-4 pb-24">
        {estoque.length > 0 && (
          <Campo rotulo="Usar do estoque" dica={item ? `Em estoque: ${fmtNum(saldos.get(item.id) ?? 0, 1)} ${item.unidade}${item.lote_fabricacao ? ` · lote ${item.lote_fabricacao}` : ''}` : 'Escolha o frasco para preencher os dados e dar baixa.'}>
            <Selecao value={itemId} onChange={(e) => escolherItem(e.target.value)} vazio="Não usar o estoque" opcoes={estoque.map((i) => ({ valor: i.id, rotulo: `${i.produto} (${fmtNum(saldos.get(i.id) ?? 0, 1)} ${i.unidade})` }))} />
          </Campo>
        )}
        {item?.validade && item.validade < hoje() && <Aviso cor="sangue">Atenção: este produto venceu em {fmtData(item.validade)}.</Aviso>}
        {item && (
          <Campo rotulo="Quantidade usada no total" dica="Sai do estoque ao salvar. Deixe em branco para não dar baixa.">
            <Numero value={usado} onChange={(e) => setUsado(e.target.value)} sufixo={item.unidade} />
          </Campo>
        )}
        <Segmentado valor={tipo} onChange={setTipo} colunas={2} opcoes={(Object.keys(ROTULO_SANIDADE) as TipoSanidade[]).map((t) => ({ valor: t, rotulo: ROTULO_SANIDADE[t] }))} />
        <Campo rotulo={tipo === 'vacina' ? 'Vacina' : 'Produto ou motivo'}>
          <Entrada value={produto} onChange={(e) => setProduto(e.target.value)} sugestoes={PRODUTOS[tipo]} placeholder={PRODUTOS[tipo][0]} />
        </Campo>
        <div className="flex flex-wrap gap-2">
          {PRODUTOS[tipo].slice(0, 5).map((p) => (
            <button key={p} type="button" onClick={() => setProduto(p)} className={`min-h-11 rounded-full border-2 px-3 font-bold ${produto === p ? 'border-mata bg-mata text-white' : 'border-tinta bg-papel'}`}>
              {p}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Data">
            <Entrada type="date" max={hoje()} value={data} onChange={(e) => setData(e.target.value)} />
          </Campo>
          <Campo rotulo="Dose">
            <Entrada value={dose} onChange={(e) => setDose(e.target.value)} placeholder="2 mL" />
          </Campo>
        </div>
        {tipo !== 'exame' && (
          <Campo rotulo="Reforço / próxima dose" dica={dataReforco ? `Aviso em ${fmtData(dataReforco)}` : 'O Gadeiro avisa quando estiver perto.'}>
            <Segmentado valor={proxima ? null : reforco} onChange={(v) => { setReforco(v); setProxima('') }} colunas={3} opcoes={REFORCOS} />
            <Entrada type="date" min={data} value={proxima} onChange={(e) => setProxima(e.target.value)} className="mt-2" aria-label="Outra data de reforço" />
          </Campo>
        )}
        {comCarencia && (
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Carência leite">
              <Numero value={carLeite} onChange={(e) => setCarLeite(e.target.value)} sufixo="dias" />
            </Campo>
            <Campo rotulo="Carência abate">
              <Numero value={carAbate} onChange={(e) => setCarAbate(e.target.value)} sufixo="dias" />
            </Campo>
          </div>
        )}
        <EscolherAnimais elegiveis={elegiveis} sel={sel} />
        <Campo rotulo="Responsável (opcional)">
          <Entrada value={responsavel} onChange={(e) => setResponsavel(e.target.value)} />
        </Campo>
        <Campo rotulo="Observações">
          <Texto value={obs} onChange={(e) => setObs(e.target.value)} />
        </Campo>
      </div>
      <BarraSalvar
        rotulo={sel.ids.length ? `Salvar para ${plural(sel.ids.length, 'animal', 'animais')}` : 'Salvar'}
        desabilitado={!produto.trim() || !sel.ids.length || !data}
        onClick={async () => {
          const base: Omit<Sanidade, 'id' | 'atualizado_em' | 'animal_id'> = {
            fazenda_id: fazenda!.id, tipo, produto: produto.trim(), dose: dose.trim() || null, data,
            proxima_data: tipo !== 'exame' && dataReforco ? dataReforco : null,
            carencia_leite_dias: comCarencia ? num(carLeite) : null,
            carencia_abate_dias: comCarencia ? num(carAbate) : null,
            responsavel: responsavel.trim() || null, obs: obs.trim() || null,
          }
          await salvar('sanidade', sel.ids.map((animal_id) => ({ ...base, animal_id })))
          const qtd = num(usado)
          if (item && qtd) {
            await salvar('estoque_mov', { fazenda_id: fazenda!.id, item_id: item.id, data, quantidade: -qtd, motivo: `Aplicado em ${plural(sel.ids.length, 'animal', 'animais')}` })
          }
          avisar(`${produto.trim()}: ${plural(sel.ids.length, 'animal', 'animais')}`)
          nav(-1)
        }}
      />
    </Tela>
  )
}

// ------------------------------------------------------------ reprodução
const TIPOS_REPRO: TipoRepro[] = ['inseminacao', 'monta', 'diagnostico', 'parto', 'cio', 'secagem', 'aborto']
export function LancarReproducao() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { fazenda } = useSessao()
  const { ativos } = useRebanho()
  const elegiveis = useAtivos(femea)
  const sel = useSelecao(elegiveis)
  const [tipo, setTipo] = useState<TipoRepro>((params.get('tipo') as TipoRepro) ?? 'inseminacao')
  const [data, setData] = useState(hoje())
  const [semen, setSemen] = useState('')
  const [inseminador, setInseminador] = useState('')
  const [touro, setTouro] = useState('')
  const [resultado, setResultado] = useState<'prenhe' | 'vazia' | null>(null)
  const [obs, setObs] = useState('')
  const [criaViva, setCriaViva] = useState<'sim' | 'nao'>('sim')
  const [criaSexo, setCriaSexo] = useState<'F' | 'M'>('F')
  const [criaBrinco, setCriaBrinco] = useState('')
  const [criaPeso, setCriaPeso] = useState('')
  const [criaRaca, setCriaRaca] = useState('')
  const touros = ativos.filter((f) => f.animal.sexo === 'M' && f.animal.categoria === 'Touro')
  const umSo = tipo === 'parto'
  const ids = umSo ? sel.ids.slice(0, 1) : sel.ids
  const mae = umSo ? elegiveis.find((f) => f.animal.id === ids[0]) : undefined
  const falta =
    !ids.length || !data ||
    (tipo === 'diagnostico' && !resultado) ||
    (tipo === 'parto' && criaViva === 'sim' && !criaBrinco.trim())

  async function gravar() {
    const base: Omit<Reproducao, 'id' | 'atualizado_em' | 'animal_id'> = {
      fazenda_id: fazenda!.id, tipo, data, obs: obs.trim() || null,
      semen: tipo === 'inseminacao' ? semen.trim() || null : null,
      inseminador: tipo === 'inseminacao' ? inseminador.trim() || null : null,
      touro_id: tipo === 'monta' ? touro || null : null,
      resultado: tipo === 'diagnostico' ? resultado : null,
    }
    if (tipo === 'parto' && mae) {
      let cria_id: string | null = null
      if (criaViva === 'sim') {
        cria_id = novoId()
        const cob = mae.repro?.cobertura
        await salvar('animais', {
          id: cria_id, fazenda_id: fazenda!.id, brinco: criaBrinco.trim(), sexo: criaSexo,
          categoria: criaSexo === 'F' ? 'Bezerra' : 'Bezerro', raca: criaRaca.trim() || mae.animal.raca || null,
          finalidade: mae.animal.finalidade ?? 'corte', data_nascimento: data, origem: 'nascido', status: 'ativo',
          mae_id: mae.animal.id, pai_id: cob?.touro_id ?? null, pai_nome: cob?.semen ?? null, lote_id: mae.animal.lote_id ?? null,
        })
        const kg = num(criaPeso)
        if (kg) await salvar('pesagens', { fazenda_id: fazenda!.id, animal_id: cria_id, data, peso_kg: kg, obs: 'Peso ao nascer' })
      }
      await salvar('reproducao', { ...base, animal_id: mae.animal.id, cria_id })
      if (mae.animal.categoria !== 'Vaca') await alterar('animais', mae.animal.id, { categoria: 'Vaca' })
    } else {
      await salvar('reproducao', ids.map((animal_id) => ({ ...base, animal_id })))
    }
    avisar(`${ROTULO_EVENTO_REPRO[tipo]}: ${plural(ids.length, 'animal', 'animais')}`)
    nav(-1)
  }

  return (
    <Tela titulo="Reprodução" voltar semNav>
      <div className="space-y-4 pb-24">
        <Segmentado valor={tipo} onChange={setTipo} colunas={2} opcoes={TIPOS_REPRO.map((t) => ({ valor: t, rotulo: ROTULO_EVENTO_REPRO[t] }))} />
        <Campo rotulo="Data">
          <Entrada type="date" max={hoje()} value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <EscolherAnimais elegiveis={elegiveis} sel={umSo ? { ...sel, ids } : sel} unico={umSo} />

        {tipo === 'inseminacao' && (
          <>
            <Campo rotulo="Sêmen (touro / partida)">
              <Entrada value={semen} onChange={(e) => setSemen(e.target.value)} placeholder="Ex.: Gir Leiteiro — Jaguar TE" />
            </Campo>
            <Campo rotulo="Inseminador">
              <Entrada value={inseminador} onChange={(e) => setInseminador(e.target.value)} />
            </Campo>
          </>
        )}
        {tipo === 'monta' && (
          <Campo rotulo="Touro" dica={touros.length ? undefined : 'Cadastre um macho na categoria Touro para escolher aqui.'}>
            <Selecao value={touro} onChange={(e) => setTouro(e.target.value)} vazio="Não informado" opcoes={touros.map((t) => ({ valor: t.animal.id, rotulo: nomeAnimal(t.animal) }))} />
          </Campo>
        )}
        {(tipo === 'inseminacao' || tipo === 'monta') && data && (
          <Aviso cor="lima">Se emprenhar, parto previsto para {fmtData(somaDias(data, GESTACAO_DIAS))}. O Gadeiro lembra do diagnóstico em 30 dias.</Aviso>
        )}
        {tipo === 'diagnostico' && (
          <Campo rotulo="Resultado">
            <Segmentado valor={resultado} onChange={setResultado} opcoes={[{ valor: 'prenhe', rotulo: 'Prenhe' }, { valor: 'vazia', rotulo: 'Vazia' }]} />
          </Campo>
        )}
        {tipo === 'parto' && (
          <>
            <Titulo>Cria</Titulo>
            <Segmentado valor={criaViva} onChange={setCriaViva} opcoes={[{ valor: 'sim', rotulo: 'Nasceu viva' }, { valor: 'nao', rotulo: 'Natimorto' }]} />
            {criaViva === 'sim' && (
              <>
                <Campo rotulo="Sexo da cria">
                  <Segmentado valor={criaSexo} onChange={setCriaSexo} opcoes={[{ valor: 'F', rotulo: 'Fêmea' }, { valor: 'M', rotulo: 'Macho' }]} />
                </Campo>
                <div className="grid grid-cols-2 gap-3">
                  <Campo rotulo="Brinco da cria">
                    <Entrada value={criaBrinco} onChange={(e) => setCriaBrinco(e.target.value)} className="num" />
                  </Campo>
                  <Campo rotulo="Peso ao nascer">
                    <Numero value={criaPeso} onChange={(e) => setCriaPeso(e.target.value)} sufixo="kg" />
                  </Campo>
                </div>
                <Campo rotulo="Raça da cria" dica="Em branco, usa a raça da mãe.">
                  <Entrada value={criaRaca} onChange={(e) => setCriaRaca(e.target.value)} sugestoes={RACAS} />
                </Campo>
                <Aviso cor="lima">A cria entra no rebanho já ligada à mãe, e a vaca passa a constar em lactação.</Aviso>
              </>
            )}
          </>
        )}
        <Campo rotulo="Observações">
          <Texto value={obs} onChange={(e) => setObs(e.target.value)} />
        </Campo>
      </div>
      <BarraSalvar rotulo={`Salvar ${ROTULO_EVENTO_REPRO[tipo].toLowerCase()}`} desabilitado={!!falta} onClick={gravar} />
    </Tela>
  )
}

// ----------------------------------------------------------------- leite
const emLactacao = (f: Ficha) => !!f.repro?.lactacao
export function LancarLeite() {
  const nav = useNavigate()
  const { fazenda } = useSessao()
  const elegiveis = useAtivos(femea)
  const sel = useSelecao(elegiveis, emLactacao)
  const [modo, setModo] = useState<'vaca' | 'tanque'>('vaca')
  const [data, setData] = useState(hoje())
  const [turno, setTurno] = useState<'manha' | 'tarde' | 'noite'>(new Date().getHours() < 12 ? 'manha' : 'tarde')
  const [litros, setLitros] = useState<Record<string, string>>({})
  const [tanque, setTanque] = useState('')
  const fichas = sel.ids.map((id) => elegiveis.find((f) => f.animal.id === id)).filter((f): f is Ficha => !!f)
  const validos = fichas.map((f) => ({ id: f.animal.id, l: num(litros[f.animal.id]) })).filter((p): p is { id: string; l: number } => p.l !== null && p.l > 0)
  const total = modo === 'vaca' ? validos.reduce((s, v) => s + v.l, 0) : (num(tanque) ?? 0)
  const bloqueadas = fichas.filter((f) => f.carencia.leite)

  return (
    <Tela titulo="Leite" voltar semNav>
      <div className="space-y-4 pb-24">
        <Segmentado valor={modo} onChange={setModo} opcoes={[{ valor: 'vaca', rotulo: 'Por vaca' }, { valor: 'tanque', rotulo: 'Total do tanque' }]} />
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Data">
            <Entrada type="date" max={hoje()} value={data} onChange={(e) => setData(e.target.value)} />
          </Campo>
          <Campo rotulo="Ordenha">
            <Selecao value={turno} onChange={(e) => setTurno(e.target.value as typeof turno)} opcoes={[{ valor: 'manha', rotulo: 'Manhã' }, { valor: 'tarde', rotulo: 'Tarde' }, { valor: 'noite', rotulo: 'Noite' }]} />
          </Campo>
        </div>
        {modo === 'tanque' ? (
          <Campo rotulo="Litros no tanque">
            <Numero value={tanque} onChange={(e) => setTanque(e.target.value)} sufixo="L" className="h-20 text-4xl" autoFocus />
          </Campo>
        ) : (
          <>
            <EscolherAnimais elegiveis={elegiveis} sel={sel} semEtiquetas />
            {bloqueadas.length > 0 && (
              <Aviso cor="sangue">Em carência de leite: {bloqueadas.map((f) => f.animal.brinco).join(', ')}. Não misturar no tanque.</Aviso>
            )}
            {fichas.length > 0 ? (
              <ValoresPorAnimal fichas={fichas} valores={litros} setValores={setLitros} sufixo="L" dica={(f) => (f.carencia.leite ? `carência até ${fmtData(f.carencia.leite)}` : f.lote?.nome)} />
            ) : (
              <p className="text-tinta-2">Nenhuma vaca em lactação. Busque pelo brinco, ou registre o parto para ela entrar aqui sozinha.</p>
            )}
          </>
        )}
      </div>
      <BarraSalvar
        rotulo={total ? `Salvar ${fmtNum(total, 1)} L` : 'Salvar'}
        desabilitado={!total || !data}
        onClick={async () => {
          const base = { fazenda_id: fazenda!.id, data, turno }
          if (modo === 'tanque') await salvar('leite', { ...base, animal_id: null, litros: total })
          else await salvar('leite', validos.map((v) => ({ ...base, animal_id: v.id, litros: v.l })))
          avisar(`${fmtNum(total, 1)} L de leite lançados`)
          nav(-1)
        }}
      />
    </Tela>
  )
}

// ------------------------------------------------------------ financeiro
export const CATEGORIAS_FIN = {
  receita: ['Venda de animais', 'Venda de leite', 'Outras receitas'],
  despesa: ['Compra de animais', 'Ração e sal', 'Medicamentos', 'Sêmen e inseminação', 'Mão de obra', 'Pasto e cercas', 'Combustível', 'Outras despesas'],
}
export function LancarFinanceiro() {
  const nav = useNavigate()
  const { fazenda } = useSessao()
  const [tipo, setTipo] = useState<'receita' | 'despesa'>('despesa')
  const [categoria, setCategoria] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hoje())
  const [descricao, setDescricao] = useState('')
  const v = num(valor)
  return (
    <Tela titulo="Receita ou despesa" voltar semNav>
      <div className="space-y-4 pb-24">
        <Segmentado valor={tipo} onChange={(t) => { setTipo(t); setCategoria('') }} opcoes={[{ valor: 'despesa', rotulo: 'Despesa' }, { valor: 'receita', rotulo: 'Receita' }]} />
        <Campo rotulo="Valor">
          <Numero value={valor} onChange={(e) => setValor(e.target.value)} sufixo="R$" className="h-20 text-4xl" autoFocus />
        </Campo>
        <Campo rotulo="Categoria">
          <Segmentado valor={categoria} onChange={setCategoria} colunas={2} opcoes={CATEGORIAS_FIN[tipo].map((c) => ({ valor: c, rotulo: c }))} />
        </Campo>
        <Campo rotulo="Data">
          <Entrada type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Descrição (opcional)">
          <Entrada value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </Campo>
      </div>
      <BarraSalvar
        desabilitado={!v || !categoria || !data}
        onClick={async () => {
          await salvar('financeiro', { fazenda_id: fazenda!.id, tipo, categoria, valor: v!, data, descricao: descricao.trim() || null })
          avisar(`${tipo === 'receita' ? 'Receita' : 'Despesa'} lançada`)
          nav(-1)
        }}
      />
    </Tela>
  )
}
