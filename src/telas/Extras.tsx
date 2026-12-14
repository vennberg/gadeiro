import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Camera, Check, Plus, ScanLine, Trash2 } from 'lucide-react'
import { alterar, excluir, salvar, type Etapa, type ItemEstoque, type TipoSanidade } from '../lib/db'
import { arrobas, calibrar, fmtData, fmtDiaMes, fmtNum, hoje, idade, MODELOS_IATF, num, ROTULO_SANIDADE, saldosEstoque, somaDias } from '../lib/dominio'
import { pedirIA, prepararFoto, type LeituraPeso } from '../lib/ia'
import { useRebanho } from '../lib/painel'
import { useSessao, useTabela } from '../lib/sessao'
import { Aviso, avisar, BarraSalvar, Botao, BotaoFoto, Campo, Cartao, Entrada, Folha, Linha, Lista, Numero, Segmentado, Selecao, Selo, Tela, Texto, Titulo } from '../ui'
import { EscolherAnimais, femea, useAtivos, useSelecao } from './Lancar'

const TIPOS: TipoSanidade[] = ['vacina', 'vermifugo', 'tratamento', 'exame']
const UNIDADES = ['mL', 'doses', 'L', 'g', 'kg', 'comprimidos', 'unidades']

// ---------------------------------------------------------------- estoque
function FolhaItem({ item, fechar }: { item?: ItemEstoque; fechar: () => void }) {
  const { fazenda } = useSessao()
  const [f, setF] = useState<Partial<ItemEstoque>>(item ?? { tipo: 'vacina', unidade: 'mL' })
  const [quantidade, setQuantidade] = useState('')
  const [minimo, setMinimo] = useState(item?.minimo != null ? String(item.minimo).replace('.', ',') : '')
  const [lendo, setLendo] = useState(false)
  const m = <K extends keyof ItemEstoque>(k: K, v: ItemEstoque[K]) => setF((x) => ({ ...x, [k]: v }))
  const dias = (v: string) => (num(v) ?? null) as number | null

  async function lerCaixa(arquivo: File) {
    setLendo(true)
    try {
      const foto = await prepararFoto(arquivo, 1400)
      const r = await pedirIA('ler_medicamento', foto.base64, fazenda!.id)
      if (!r.legivel) return avisar('Não consegui ler a embalagem. Tente mais perto e sem reflexo.', true)
      setF((x) => ({
        ...x,
        produto: r.produto || x.produto,
        tipo: r.tipo,
        fabricante: r.fabricante || x.fabricante,
        principio_ativo: r.principio_ativo || x.principio_ativo,
        lote_fabricacao: r.lote_fabricacao || x.lote_fabricacao,
        validade: /^\d{4}-\d{2}-\d{2}$/.test(r.validade) ? r.validade : x.validade,
        unidade: UNIDADES.includes(r.unidade) ? r.unidade : x.unidade,
        dose_padrao: r.dose_padrao || x.dose_padrao,
        carencia_leite_dias: r.carencia_leite_dias >= 0 ? r.carencia_leite_dias : x.carencia_leite_dias,
        carencia_abate_dias: r.carencia_abate_dias >= 0 ? r.carencia_abate_dias : x.carencia_abate_dias,
      }))
      if (r.quantidade > 0 && !item) setQuantidade(String(r.quantidade).replace('.', ','))
      avisar('Embalagem lida. Confira os campos antes de salvar.')
    } catch (e) {
      avisar((e as Error).message, true)
    } finally {
      setLendo(false)
    }
  }

  async function gravar() {
    const [salvo] = await salvar('estoque', {
      ...(f as ItemEstoque),
      fazenda_id: fazenda!.id,
      produto: f.produto!.trim(),
      tipo: f.tipo ?? 'vacina',
      unidade: f.unidade ?? 'mL',
      minimo: num(minimo),
    })
    const q = num(quantidade)
    if (!item && q) await salvar('estoque_mov', { fazenda_id: fazenda!.id, item_id: salvo.id, data: hoje(), quantidade: q, motivo: 'Entrada inicial' })
    fechar()
  }

  return (
    <>
      <BotaoFoto aoEscolher={lerCaixa} ocupado={lendo} className="min-h-16 w-full rounded-2xl border-2 border-tinta bg-lima text-lg text-mata-escura">
        <ScanLine size={26} /> Ler a caixa com a câmera
      </BotaoFoto>
      <Campo rotulo="Produto">
        <Entrada value={f.produto ?? ''} onChange={(e) => m('produto', e.target.value)} />
      </Campo>
      <Campo rotulo="Tipo">
        <Segmentado valor={f.tipo} onChange={(v) => m('tipo', v)} colunas={2} opcoes={TIPOS.map((t) => ({ valor: t, rotulo: ROTULO_SANIDADE[t] }))} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        {!item && (
          <Campo rotulo="Quantidade">
            <Numero value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
          </Campo>
        )}
        <Campo rotulo="Unidade">
          <Selecao value={f.unidade ?? 'mL'} onChange={(e) => m('unidade', e.target.value)} opcoes={UNIDADES.map((u) => ({ valor: u, rotulo: u }))} />
        </Campo>
        <Campo rotulo="Lote">
          <Entrada value={f.lote_fabricacao ?? ''} onChange={(e) => m('lote_fabricacao', e.target.value)} />
        </Campo>
        <Campo rotulo="Validade">
          <Entrada type="date" value={f.validade ?? ''} onChange={(e) => m('validade', e.target.value || null)} />
        </Campo>
        <Campo rotulo="Carência leite">
          <Numero value={f.carencia_leite_dias ?? ''} onChange={(e) => m('carencia_leite_dias', dias(e.target.value))} sufixo="dias" />
        </Campo>
        <Campo rotulo="Carência abate">
          <Numero value={f.carencia_abate_dias ?? ''} onChange={(e) => m('carencia_abate_dias', dias(e.target.value))} sufixo="dias" />
        </Campo>
      </div>
      <Campo rotulo="Dose padrão">
        <Entrada value={f.dose_padrao ?? ''} onChange={(e) => m('dose_padrao', e.target.value)} placeholder="Ex.: 1 mL para cada 50 kg" />
      </Campo>
      <Campo rotulo="Avisar quando restar menos de">
        <Numero value={minimo} onChange={(e) => setMinimo(e.target.value)} sufixo={f.unidade ?? 'mL'} />
      </Campo>
      <Campo rotulo="Fabricante">
        <Entrada value={f.fabricante ?? ''} onChange={(e) => m('fabricante', e.target.value)} />
      </Campo>
      <Campo rotulo="Princípio ativo">
        <Entrada value={f.principio_ativo ?? ''} onChange={(e) => m('principio_ativo', e.target.value)} />
      </Campo>
      <Botao variante="destaque" disabled={!f.produto?.trim()} onClick={gravar}>
        <Check size={24} strokeWidth={3} /> Salvar
      </Botao>
    </>
  )
}

export function Estoque() {
  const { fazenda } = useSessao()
  const itens = useTabela('estoque')
  const movimentos = useTabela('estoque_mov')
  const saldos = useMemo(() => saldosEstoque(movimentos), [movimentos])
  const [novo, setNovo] = useState(false)
  const [abertoId, setAbertoId] = useState<string | null>(null)
  const [editar, setEditar] = useState(false)
  const [sentido, setSentido] = useState<'entrada' | 'saida'>('entrada')
  const [qtd, setQtd] = useState('')
  const [motivo, setMotivo] = useState('')
  const aberto = itens.find((i) => i.id === abertoId)
  const historico = movimentos.filter((mv) => mv.item_id === abertoId).sort((a, b) => (a.atualizado_em < b.atualizado_em ? 1 : -1)).slice(0, 6)
  const h = hoje()
  const fechar = () => {
    setAbertoId(null)
    setEditar(false)
    setQtd('')
    setMotivo('')
  }

  return (
    <Tela titulo="Estoque" voltar="/mais">
      <Botao variante="destaque" onClick={() => setNovo(true)}>
        <Plus size={24} strokeWidth={3} /> Adicionar medicamento
      </Botao>
      <Lista vazio="Nenhum medicamento no estoque. Adicione fotografando a caixa.">
        {[...itens]
          .sort((a, b) => a.produto.localeCompare(b.produto, 'pt-BR'))
          .map((i) => {
            const saldo = saldos.get(i.id) ?? 0
            const vencido = !!i.validade && i.validade < h
            const vencendo = !!i.validade && !vencido && i.validade <= somaDias(h, 30)
            const baixo = i.minimo != null && saldo <= i.minimo
            return (
              <Linha
                key={i.id}
                onClick={() => setAbertoId(i.id)}
                titulo={i.produto}
                sub={[ROTULO_SANIDADE[i.tipo], i.lote_fabricacao && `lote ${i.lote_fabricacao}`, i.validade && `val. ${fmtData(i.validade)}`].filter(Boolean).join(' · ')}
                direita={<span className="num text-lg font-bold">{fmtNum(saldo, 1)} {i.unidade}</span>}
                selos={
                  vencido || vencendo || baixo ? (
                    <>
                      {vencido && <Selo cor="sangue">Vencido</Selo>}
                      {vencendo && <Selo cor="sol">Vence em breve</Selo>}
                      {baixo && <Selo cor="sol">Estoque baixo</Selo>}
                    </>
                  ) : undefined
                }
              />
            )
          })}
      </Lista>

      <Folha titulo="Novo medicamento" aberta={novo} fechar={() => setNovo(false)}>
        {novo && <FolhaItem fechar={() => setNovo(false)} />}
      </Folha>

      <Folha titulo={aberto?.produto ?? ''} aberta={!!aberto} fechar={fechar}>
        {aberto && editar && <FolhaItem item={aberto} fechar={fechar} />}
        {aberto && !editar && (
          <>
            <div className="num font-display text-4xl font-bold">
              {fmtNum(saldos.get(aberto.id) ?? 0, 1)} {aberto.unidade}
            </div>
            <Segmentado valor={sentido} onChange={setSentido} opcoes={[{ valor: 'entrada', rotulo: 'Entrada (compra)' }, { valor: 'saida', rotulo: 'Saída (uso, perda)' }]} />
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Quantidade">
                <Numero value={qtd} onChange={(e) => setQtd(e.target.value)} sufixo={aberto.unidade} />
              </Campo>
              <Campo rotulo="Motivo (opcional)">
                <Entrada value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              </Campo>
            </div>
            <Botao
              variante="destaque"
              disabled={!num(qtd)}
              onClick={async () => {
                const q = num(qtd)!
                await salvar('estoque_mov', { fazenda_id: fazenda!.id, item_id: aberto.id, data: hoje(), quantidade: sentido === 'entrada' ? q : -q, motivo: motivo.trim() || (sentido === 'entrada' ? 'Entrada' : 'Saída') })
                setQtd('')
                setMotivo('')
              }}
            >
              <Check size={24} strokeWidth={3} /> Lançar {sentido === 'entrada' ? 'entrada' : 'saída'}
            </Botao>
            {historico.length > 0 && (
              <Lista>
                {historico.map((mv) => (
                  <Linha key={mv.id} titulo={`${mv.quantidade > 0 ? '+' : '−'} ${fmtNum(Math.abs(mv.quantidade), 1)} ${aberto.unidade}`} sub={`${fmtData(mv.data)}${mv.motivo ? ` · ${mv.motivo}` : ''}`} />
                ))}
              </Lista>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Botao variante="claro" onClick={() => setEditar(true)}>Editar dados</Botao>
              <Botao variante="perigo" onClick={async () => { await excluir('estoque', aberto.id); fechar() }}>
                <Trash2 size={22} /> Excluir
              </Botao>
            </div>
          </>
        )}
      </Folha>
    </Tela>
  )
}

// ------------------------------------------------------------------- IATF
export function Protocolos() {
  const protocolos = useTabela('protocolos')
  const ordenados = [...protocolos].sort((a, b) => (a.data_inicio < b.data_inicio ? 1 : -1))
  return (
    <Tela titulo="IATF" voltar="/mais">
      <Link to="/protocolos/novo" className="block">
        <Botao variante="destaque"><Plus size={24} strokeWidth={3} /> Novo protocolo</Botao>
      </Link>
      <Lista vazio="Nenhum protocolo. Crie um para o Gadeiro lembrar de cada manejo no dia certo.">
        {ordenados.map((p) => {
          const feitas = p.etapas.filter((e) => e.feito_em).length
          const proxima = p.etapas.find((e) => !e.feito_em)
          return (
            <Linha
              key={p.id}
              to={`/protocolo/${p.id}`}
              titulo={p.nome}
              sub={`${p.animal_ids.length} fêmeas · início ${fmtData(p.data_inicio)}${proxima && p.status === 'ativo' ? ` · próximo: ${proxima.titulo} em ${fmtDiaMes(somaDias(p.data_inicio, proxima.dia))}` : ''}`}
              selos={<Selo cor={p.status === 'ativo' ? 'lima' : 'neutro'}>{p.status === 'ativo' ? `${feitas} de ${p.etapas.length} etapas` : p.status === 'concluido' ? 'Concluído' : 'Cancelado'}</Selo>}
            />
          )
        })}
      </Lista>
    </Tela>
  )
}

export function NovoProtocolo() {
  const nav = useNavigate()
  const { fazenda } = useSessao()
  const elegiveis = useAtivos(femea)
  const sel = useSelecao(elegiveis)
  const [modelo, setModelo] = useState('0')
  const [nome, setNome] = useState('')
  const [inicio, setInicio] = useState(hoje())
  const [etapas, setEtapas] = useState(MODELOS_IATF[0].etapas)
  const mudar = (i: number, campo: 'dia' | 'descricao', v: string) =>
    setEtapas((es) => es.map((e, j) => (j === i ? { ...e, [campo]: campo === 'dia' ? Math.max(0, Math.round(num(v) ?? 0)) : v } : e)))

  return (
    <Tela titulo="Novo IATF" voltar semNav>
      <div className="space-y-4 pb-24">
        <Campo rotulo="Nome">
          <Entrada value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: IATF novilhas — dezembro" />
        </Campo>
        <Campo rotulo="Modelo">
          <Segmentado
            valor={modelo}
            onChange={(v) => {
              setModelo(v)
              setEtapas(MODELOS_IATF[Number(v)].etapas)
            }}
            colunas={1}
            opcoes={MODELOS_IATF.map((m, i) => ({ valor: String(i), rotulo: m.nome }))}
          />
        </Campo>
        <Campo rotulo="Dia zero (D0)">
          <Entrada type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </Campo>
        <Titulo>Etapas</Titulo>
        <Aviso>Hormônios e doses são um ponto de partida. Ajuste os dias e os textos ao protocolo do seu veterinário.</Aviso>
        {etapas.map((e, i) => (
          <Cartao key={i} className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="w-24 shrink-0">
                <Numero value={String(e.dia)} onChange={(ev) => mudar(i, 'dia', ev.target.value)} aria-label="Dia" className="pl-9" />
              </span>
              <span className="font-bold">{inicio ? fmtData(somaDias(inicio, e.dia)) : ''}{e.tipo === 'ia' && ' · inseminação'}</span>
            </div>
            <Texto value={e.descricao} onChange={(ev) => mudar(i, 'descricao', ev.target.value)} aria-label={`Descrição do dia ${e.dia}`} />
          </Cartao>
        ))}
        <EscolherAnimais elegiveis={elegiveis} sel={sel} />
      </div>
      <BarraSalvar
        rotulo={sel.ids.length ? `Criar para ${sel.ids.length} ${sel.ids.length === 1 ? 'fêmea' : 'fêmeas'}` : 'Criar protocolo'}
        desabilitado={!nome.trim() || !inicio || !sel.ids.length}
        onClick={async () => {
          const lista: Etapa[] = [...etapas].sort((a, b) => a.dia - b.dia).map((e) => ({ ...e, titulo: `D${e.dia}`, feito_em: null }))
          const [p] = await salvar('protocolos', { fazenda_id: fazenda!.id, nome: nome.trim(), data_inicio: inicio, etapas: lista, animal_ids: sel.ids, status: 'ativo' })
          avisar('Protocolo criado. As etapas aparecem em Hoje no dia certo.')
          nav(`/protocolo/${p.id}`, { replace: true })
        }}
      />
    </Tela>
  )
}

export function ProtocoloTela() {
  const { id } = useParams()
  const nav = useNavigate()
  const protocolos = useTabela('protocolos')
  const { fichas } = useRebanho()
  const p = protocolos.find((x) => x.id === id)
  if (!p) return <Tela titulo="IATF" voltar="/protocolos">{null}</Tela>
  const h = hoje()
  const proxima = p.etapas.findIndex((e) => !e.feito_em)

  async function marcar(i: number, feito: boolean) {
    const etapas = p!.etapas.map((e, j) => (j === i ? { ...e, feito_em: feito ? hoje() : null } : e))
    await alterar('protocolos', p!.id, { etapas, status: etapas.every((e) => e.feito_em) ? 'concluido' : 'ativo' })
  }

  return (
    <Tela titulo={p.nome} voltar="/protocolos">
      <Cartao>
        <p className="text-lg font-bold">{p.animal_ids.length} fêmeas · D0 em {fmtData(p.data_inicio)}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {p.animal_ids.map((a) => (
            <Link key={a} to={`/animal/${a}`}><Selo>{fichas.get(a)?.animal.brinco ?? '?'}</Selo></Link>
          ))}
        </div>
      </Cartao>
      {p.status === 'concluido' && <Aviso cor="lima">Protocolo concluído. O Gadeiro lembra do diagnóstico de prenhez 30 dias após a inseminação.</Aviso>}
      {p.etapas.map((e, i) => {
        const quando = somaDias(p.data_inicio, e.dia)
        const atual = i === proxima && p.status === 'ativo'
        return (
          <Cartao key={i} className={`space-y-3 ${atual ? 'border-2 border-mata' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-2xl font-bold whitespace-nowrap">{e.titulo} · {fmtDiaMes(quando)}</h2>
              {e.feito_em ? <Selo cor="verde">Feito</Selo> : quando < h ? <Selo cor="sangue">Atrasado</Selo> : quando === h ? <Selo cor="sol">Hoje</Selo> : <Selo>Pendente</Selo>}
            </div>
            <p className="text-lg">{e.descricao}</p>
            {e.tipo === 'ia' && !e.feito_em && (
              <Link to={`/lancar/reproducao?tipo=inseminacao&animais=${p.animal_ids.join(',')}`} className="block">
                <Botao variante="claro">Lançar as inseminações</Botao>
              </Link>
            )}
            {e.feito_em ? (
              <Botao variante="claro" onClick={() => marcar(i, false)}>Desfazer</Botao>
            ) : (
              <Botao variante={atual ? 'destaque' : 'claro'} onClick={() => marcar(i, true)}>
                <Check size={24} strokeWidth={3} /> Marcar como feito
              </Botao>
            )}
          </Cartao>
        )
      })}
      <Botao variante="perigo" onClick={async () => { await excluir('protocolos', p.id); nav('/protocolos', { replace: true }) }}>
        <Trash2 size={22} /> Excluir protocolo
      </Botao>
    </Tela>
  )
}

// ------------------------------------------------------- peso pela câmera
const ROTULO_CONFIANCA = { baixa: 'Confiança baixa', media: 'Confiança média', alta: 'Confiança alta' }
export function EstimarPeso() {
  const nav = useNavigate()
  const { fazenda } = useSessao()
  const elegiveis = useAtivos()
  const sel = useSelecao(elegiveis)
  const estimativas = useTabela('estimativas')
  const pesagens = useTabela('pesagens')
  const cal = useMemo(() => calibrar(estimativas, pesagens), [estimativas, pesagens])
  const [previa, setPrevia] = useState<string>()
  const [ocupado, setOcupado] = useState(false)
  const [r, setR] = useState<LeituraPeso | null>(null)
  const ficha = elegiveis.find((f) => f.animal.id === sel.ids[0])

  async function fotografar(arquivo: File) {
    setOcupado(true)
    setR(null)
    try {
      const foto = await prepararFoto(arquivo, 1400)
      setPrevia(URL.createObjectURL(foto.blob))
      const a = ficha?.animal
      const res = await pedirIA('estimar_peso', foto.base64, fazenda!.id, a ? { raca: a.raca, sexo: a.sexo === 'F' ? 'fêmea' : 'macho', categoria: a.categoria, idade: idade(a.data_nascimento) } : {})
      if (!res.animal_visivel) return avisar('Não encontrei um bovino nítido na foto. Fotografe de lado, com o corpo inteiro.', true)
      setR(res)
    } catch (e) {
      avisar((e as Error).message, true)
    } finally {
      setOcupado(false)
    }
  }
  const ajustado = r ? r.peso_kg * cal.fator : 0

  return (
    <Tela titulo="Estimar peso" voltar semNav>
      <div className="space-y-4 pb-24">
        <Aviso>
          É uma estimativa visual, não substitui a balança. Serve para acompanhar entre uma pesagem e outra.
        </Aviso>
        <EscolherAnimais elegiveis={elegiveis} sel={{ ...sel, ids: sel.ids.slice(0, 1) }} unico />
        {previa && <img src={previa} alt="Foto do animal" className="max-h-80 w-full rounded-[1.75rem] border-2 border-tinta object-cover" />}
        <BotaoFoto aoEscolher={fotografar} ocupado={ocupado} className="min-h-20 w-full rounded-full border-2 border-tinta bg-mata text-xl text-white">
          <Camera size={30} /> {previa ? 'Fotografar de novo' : 'Fotografar o animal'}
        </BotaoFoto>
        {ocupado && <p className="text-center text-lg font-bold">Analisando a foto…</p>}
        {!r && !ocupado && (
          <Cartao>
            <h2 className="text-xl font-bold">Para a estimativa sair melhor</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-lg">
              <li>De lado, com o corpo inteiro na foto.</li>
              <li>A uns 3 a 5 metros, na altura do animal.</li>
              <li>Um animal por foto, parado e em pé.</li>
            </ul>
          </Cartao>
        )}
        {r && (
          <Cartao className="space-y-3 border-2 border-mata">
            <div className="text-sm font-bold text-tinta-2">Peso estimado</div>
            <div className="num font-display text-6xl leading-none font-bold">≈ {fmtNum(ajustado)}<span className="text-3xl"> kg</span></div>
            <div className="num text-2xl font-bold">{fmtNum(arrobas(ajustado), 1)} @ · faixa {fmtNum(r.peso_min * cal.fator)} a {fmtNum(r.peso_max * cal.fator)} kg</div>
            <div className="flex flex-wrap gap-1.5">
              <Selo cor={r.confianca === 'alta' ? 'verde' : r.confianca === 'media' ? 'lima' : 'sol'}>{ROTULO_CONFIANCA[r.confianca]}</Selo>
              <Selo>Escore corporal {fmtNum(r.escore_corporal, 1)}</Selo>
            </div>
            <p>{r.observacao}</p>
            {ficha?.peso.ultimo && <p className="font-bold">Última pesagem na balança: {fmtNum(ficha.peso.ultimo.peso_kg)} kg em {fmtData(ficha.peso.ultimo.data)}.</p>}
          </Cartao>
        )}
        <Cartao>
          <h2 className="text-xl font-bold">Calibração com a balança</h2>
          {cal.comparacoes ? (
            <p className="mt-1 text-lg">
              {cal.comparacoes} {cal.comparacoes === 1 ? 'comparação' : 'comparações'} com pesagens reais · erro médio de {fmtNum(cal.erroMedio ?? 0, 1)}%
              {cal.fator !== 1 ? ` · correção aplicada de ${cal.fator > 1 ? '+' : ''}${fmtNum((cal.fator - 1) * 100, 1)}%` : ' · a correção começa com 3 comparações'}.
            </p>
          ) : (
            <p className="mt-1 text-lg">Ainda sem comparações. Sempre que você pesar na balança um animal estimado nos 10 dias anteriores ou seguintes, o Gadeiro compara e passa a corrigir as próximas estimativas.</p>
          )}
        </Cartao>
      </div>
      <BarraSalvar
        rotulo={ficha ? `Salvar estimativa de ${ficha.animal.brinco}` : 'Salvar estimativa'}
        desabilitado={!r}
        onClick={async () => {
          await salvar('estimativas', {
            fazenda_id: fazenda!.id, animal_id: ficha?.animal.id ?? null, data: hoje(), peso_kg: r!.peso_kg, peso_min: r!.peso_min, peso_max: r!.peso_max,
            confianca: r!.confianca, escore_corporal: r!.escore_corporal, obs: r!.observacao,
          })
          avisar('Estimativa salva')
          nav(-1)
        }}
      />
    </Tela>
  )
}
