import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Baby, Camera, Milk, Pencil, Scale, Syringe, Trash2 } from 'lucide-react'
import { guardarFoto, prepararFoto, useFoto } from '../lib/ia'
import { alterar, excluir, salvar, type NomeTabela } from '../lib/db'
import { arrobas, calibrar, fmtData, fmtDiaMes, fmtNum, hoje, idade, nomeAnimal, num, ROTULO_EVENTO_REPRO, ROTULO_REPRO, ROTULO_SANIDADE, somaDias } from '../lib/dominio'
import { useRebanho } from '../lib/painel'
import { useSessao, useTabela } from '../lib/sessao'
import { avisar, BotaoFoto, Aviso, Botao, Campo, Cartao, Entrada, Folha, GraficoLinha, Linha, Lista, Numero, Segmentado, Tela, Titulo } from '../ui'
import { LinhaAnimal, SelosAnimal } from './Rebanho'

type Detalhe = { tabela: NomeTabela; id: string; titulo: string; linhas: [string, string][] }

export default function AnimalTela() {
  const { id } = useParams()
  const { fazenda, podeGerir } = useSessao()
  const { fichas } = useRebanho()
  const leite = useTabela('leite')
  const estimativas = useTabela('estimativas')
  const todasPesagens = useTabela('pesagens')
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null)
  const [baixa, setBaixa] = useState(false)
  const [motivo, setMotivo] = useState<'vendido' | 'morto' | 'descartado'>('vendido')
  const [dataBaixa, setDataBaixa] = useState(hoje())
  const [valor, setValor] = useState('')

  const f = id ? fichas.get(id) : undefined
  const foto = useFoto(f?.animal)
  const cal = useMemo(() => calibrar(estimativas, todasPesagens), [estimativas, todasPesagens])
  const estimativa = useMemo(() => estimativas.filter((e) => e.animal_id === id).sort((x, y) => (x.data < y.data ? 1 : -1))[0], [estimativas, id])
  const leiteAnimal = useMemo(() => leite.filter((l) => l.animal_id === id), [leite, id])
  const crias = useMemo(() => [...fichas.values()].filter((x) => x.animal.mae_id === id || x.animal.pai_id === id), [fichas, id])

  if (!f) return <Tela titulo="Animal" voltar="/rebanho">{fichas.size > 0 && <Aviso>Animal não encontrado.</Aviso>}</Tela>
  const a = f.animal
  const femea = a.sexo === 'F'
  const pesagens = [...f.pesagens].sort((x, y) => (x.data < y.data ? 1 : -1))
  const sanidade = [...f.sanidade].sort((x, y) => (x.data < y.data ? 1 : -1))
  const repro = [...f.eventosRepro].sort((x, y) => (x.data < y.data ? 1 : -1))
  const semana = somaDias(hoje(), -6)
  const leite7 = leiteAnimal.filter((l) => l.data >= semana).reduce((s, l) => s + l.litros, 0) / 7
  const mae = a.mae_id ? fichas.get(a.mae_id)?.animal : undefined

  const acoes = [
    { to: `/lancar/peso?animais=${a.id}`, rotulo: 'Pesar', icone: <Scale size={26} /> },
    { to: `/lancar/sanidade?animais=${a.id}`, rotulo: 'Sanidade', icone: <Syringe size={26} /> },
    ...(femea
      ? [
          { to: `/lancar/reproducao?animais=${a.id}`, rotulo: 'Reprodução', icone: <Baby size={26} /> },
          { to: `/lancar/leite?animais=${a.id}`, rotulo: 'Leite', icone: <Milk size={26} /> },
        ]
      : []),
  ]

  async function darBaixa() {
    await alterar('animais', a.id, { status: motivo, data_saida: dataBaixa })
    const v = num(valor)
    if (motivo === 'vendido' && v && podeGerir) {
      await salvar('financeiro', { fazenda_id: fazenda!.id, tipo: 'receita', categoria: 'Venda de animais', data: dataBaixa, valor: v, descricao: `Venda ${nomeAnimal(a)}`, animal_id: a.id })
    }
    setBaixa(false)
  }

  return (
    <Tela titulo={`Animal ${a.brinco}`} voltar>
      <Cartao className="space-y-3">
        {foto && <img src={foto} alt={`Foto de ${a.brinco}`} className="-mx-1 -mt-1 h-52 w-[calc(100%+0.5rem)] max-w-none rounded-[1.25rem] object-cover" />}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="num font-display text-5xl leading-none font-bold">{a.brinco}</div>
            {a.nome && <div className="mt-1 truncate text-2xl font-bold">{a.nome}</div>}
          </div>
          <BotaoFoto
            rotulo={foto ? 'Trocar foto' : 'Tirar foto'}
            aoEscolher={async (arquivo) => {
              try {
                await guardarFoto(a, (await prepararFoto(arquivo, 1000)).blob)
                avisar('Foto salva')
              } catch (e) {
                avisar((e as Error).message, true)
              }
            }}
            className="h-12 w-12 shrink-0 rounded-full border-2 border-tinta"
          >
            <Camera size={22} />
          </BotaoFoto>
          <Link to={`/animal/${a.id}/editar`} aria-label="Editar" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-tinta">
            <Pencil size={22} />
          </Link>
        </div>
        <p className="text-lg">
          {[a.sexo === 'F' ? 'Fêmea' : 'Macho', a.categoria, a.raca, idade(a.data_nascimento)].filter(Boolean).join(' · ')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <SelosAnimal f={f} />
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t-2 border-tinta/15 pt-3">
          {(
            [
              ['Lote', f.lote?.nome ?? 'Sem lote'],
              ['Nascimento', fmtData(a.data_nascimento)],
              ['Finalidade', a.finalidade === 'reproducao' ? 'Reprodução' : a.finalidade === 'leite' ? 'Leite' : 'Corte'],
              ['Origem', a.origem === 'comprado' ? 'Comprado' : 'Nascido aqui'],
              ...(mae ? [['Mãe', nomeAnimal(mae)]] : []),
              ...(a.pai_nome ? [['Pai / sêmen', a.pai_nome]] : []),
              ...(a.brinco_eletronico ? [['Brinco eletrônico', a.brinco_eletronico]] : []),
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm font-bold text-tinta-2">{k}</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        {a.obs && <p className="border-t-2 border-tinta/15 pt-3">{a.obs}</p>}
      </Cartao>

      {(f.carencia.leite || f.carencia.abate) && (
        <Aviso cor="sangue">
          Em carência.
          {f.carencia.leite && ` Leite bloqueado até ${fmtData(f.carencia.leite)}.`}
          {f.carencia.abate && ` Abate bloqueado até ${fmtData(f.carencia.abate)}.`}
        </Aviso>
      )}

      {a.status === 'ativo' && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {acoes.map((x) => (
            <Link key={x.rotulo} to={x.to} className="flex min-h-16 items-center justify-center gap-2 rounded-full border-2 border-tinta bg-lima text-lg font-bold text-mata-escura active:scale-[0.98]">
              {x.icone}
              {x.rotulo}
            </Link>
          ))}
        </div>
      )}

      <Titulo>Peso</Titulo>
      <Cartao className="space-y-3">
        {f.peso.ultimo ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <div className="text-sm font-bold text-tinta-2">Último</div>
                <div className="num font-display text-3xl font-bold">{fmtNum(f.peso.ultimo.peso_kg)}<span className="text-lg"> kg</span></div>
                <div className="text-sm">{fmtData(f.peso.ultimo.data)}</div>
              </div>
              <div>
                <div className="text-sm font-bold text-tinta-2">Arrobas</div>
                <div className="num font-display text-3xl font-bold">{fmtNum(arrobas(f.peso.ultimo.peso_kg), 1)}<span className="text-lg"> @</span></div>
              </div>
              <div>
                <div className="text-sm font-bold text-tinta-2">Ganho/dia</div>
                <div className={`num font-display text-3xl font-bold ${f.peso.gmd !== undefined && f.peso.gmd < 0 ? 'text-sangue' : ''}`}>
                  {f.peso.gmd !== undefined ? fmtNum(f.peso.gmd, 2) : '—'}<span className="text-lg"> kg</span>
                </div>
              </div>
            </div>
            {pesagens.length > 1 && <GraficoLinha unidade="kg" pontos={[...pesagens].reverse().map((p) => ({ rotulo: fmtDiaMes(p.data), valor: p.peso_kg }))} />}
          </>
        ) : (
          <p className="text-tinta-2">Sem pesagens ainda.</p>
        )}
        {estimativa && (
          <p className="border-t-2 border-tinta/15 pt-3 font-bold">
            Pela câmera em {fmtData(estimativa.data)}: ≈ {fmtNum(estimativa.peso_kg * cal.fator)} kg ({fmtNum(arrobas(estimativa.peso_kg * cal.fator), 1)} @)
          </p>
        )}
        {a.status === 'ativo' && (
          <Link to={`/lancar/estimar?animais=${a.id}`} className="block">
            <Botao variante="claro"><Camera size={22} /> Estimar peso pela câmera</Botao>
          </Link>
        )}
      </Cartao>
      {pesagens.length > 0 && (
        <Lista>
          {pesagens.slice(0, 6).map((p) => (
            <Linha
              key={p.id}
              titulo={`${fmtNum(p.peso_kg, p.peso_kg % 1 ? 1 : 0)} kg`}
              sub={fmtData(p.data)}
              onClick={() => setDetalhe({ tabela: 'pesagens', id: p.id, titulo: 'Pesagem', linhas: [['Data', fmtData(p.data)], ['Peso', `${fmtNum(p.peso_kg, 1)} kg`], ['Obs.', p.obs ?? '—']] })}
            />
          ))}
        </Lista>
      )}

      {femea && (
        <>
          <Titulo>Reprodução</Titulo>
          <Cartao>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-sm font-bold text-tinta-2">Situação</div>
                <div className="font-display text-2xl font-bold">{ROTULO_REPRO[f.repro!.estado]}</div>
              </div>
              <div>
                <div className="text-sm font-bold text-tinta-2">{f.repro!.previsaoParto ? 'Parto previsto' : 'Partos'}</div>
                <div className="num font-display text-2xl font-bold">{f.repro!.previsaoParto ? fmtData(f.repro!.previsaoParto) : f.repro!.partos}</div>
              </div>
            </div>
          </Cartao>
          <Lista vazio="Sem eventos reprodutivos.">
            {repro.map((e) => (
              <Linha
                key={e.id}
                titulo={`${ROTULO_EVENTO_REPRO[e.tipo]}${e.resultado ? ` — ${e.resultado}` : ''}`}
                sub={[fmtData(e.data), e.semen, e.touro_id && `Touro ${nomeAnimal(fichas.get(e.touro_id)?.animal)}`].filter(Boolean).join(' · ')}
                onClick={() =>
                  setDetalhe({
                    tabela: 'reproducao', id: e.id, titulo: ROTULO_EVENTO_REPRO[e.tipo],
                    linhas: [['Data', fmtData(e.data)], ['Resultado', e.resultado ?? '—'], ['Sêmen', e.semen ?? '—'], ['Inseminador', e.inseminador ?? '—'], ['Obs.', e.obs ?? '—']],
                  })
                }
              />
            ))}
          </Lista>
          {leiteAnimal.length > 0 && (
            <Cartao>
              <div className="text-sm font-bold text-tinta-2">Leite — média dos últimos 7 dias</div>
              <div className="num font-display text-3xl font-bold">{fmtNum(leite7, 1)} L/dia</div>
            </Cartao>
          )}
        </>
      )}

      <Titulo>Sanidade</Titulo>
      <Lista vazio="Sem vacinas ou tratamentos registrados.">
        {sanidade.map((e) => (
          <Linha
            key={e.id}
            titulo={e.produto}
            sub={`${ROTULO_SANIDADE[e.tipo]} · ${fmtData(e.data)}${e.proxima_data ? ` · reforço ${fmtData(e.proxima_data)}` : ''}`}
            onClick={() =>
              setDetalhe({
                tabela: 'sanidade', id: e.id, titulo: e.produto,
                linhas: [
                  ['Tipo', ROTULO_SANIDADE[e.tipo]], ['Data', fmtData(e.data)], ['Dose', e.dose ?? '—'], ['Reforço', fmtData(e.proxima_data)],
                  ['Carência leite', e.carencia_leite_dias ? `${e.carencia_leite_dias} dias` : '—'], ['Carência abate', e.carencia_abate_dias ? `${e.carencia_abate_dias} dias` : '—'],
                  ['Responsável', e.responsavel ?? '—'], ['Obs.', e.obs ?? '—'],
                ],
              })
            }
          />
        ))}
      </Lista>

      {crias.length > 0 && (
        <>
          <Titulo>Crias</Titulo>
          <Lista>
            {crias.map((c) => (
              <LinhaAnimal key={c.animal.id} f={c} />
            ))}
          </Lista>
        </>
      )}

      {a.status === 'ativo' ? (
        <Botao variante="perigo" onClick={() => setBaixa(true)}>
          Dar baixa (venda, morte, descarte)
        </Botao>
      ) : (
        <Botao variante="claro" onClick={() => alterar('animais', a.id, { status: 'ativo', data_saida: null })}>
          Reativar animal
        </Botao>
      )}

      <Folha titulo={detalhe?.titulo ?? ''} aberta={!!detalhe} fechar={() => setDetalhe(null)}>
        <dl className="space-y-2">
          {detalhe?.linhas.filter(([, v]) => v !== '—').map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b-2 border-tinta/15 pb-2">
              <dt className="font-bold text-tinta-2">{k}</dt>
              <dd className="text-right font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <Botao
          variante="perigo"
          onClick={async () => {
            await excluir(detalhe!.tabela, detalhe!.id)
            setDetalhe(null)
          }}
        >
          <Trash2 size={22} /> Excluir lançamento
        </Botao>
      </Folha>

      <Folha titulo={`Baixa de ${a.brinco}`} aberta={baixa} fechar={() => setBaixa(false)}>
        <Campo rotulo="Motivo">
          <Segmentado valor={motivo} onChange={setMotivo} opcoes={[{ valor: 'vendido', rotulo: 'Venda' }, { valor: 'morto', rotulo: 'Morte' }, { valor: 'descartado', rotulo: 'Descarte' }]} />
        </Campo>
        <Campo rotulo="Data">
          <Entrada type="date" max={hoje()} value={dataBaixa} onChange={(e) => setDataBaixa(e.target.value)} />
        </Campo>
        {motivo === 'vendido' && podeGerir && (
          <Campo rotulo="Valor da venda (opcional)" dica="Entra como receita no financeiro.">
            <Numero value={valor} onChange={(e) => setValor(e.target.value)} sufixo="R$" />
          </Campo>
        )}
        {(f.carencia.abate && motivo === 'vendido') && <Aviso cor="sangue">Atenção: carência de abate até {fmtData(f.carencia.abate)}.</Aviso>}
        <Botao variante="primario" onClick={darBaixa} disabled={!dataBaixa}>
          Confirmar baixa
        </Botao>
      </Folha>
    </Tela>
  )
}
