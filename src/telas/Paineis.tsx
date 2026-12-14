import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { excluir, type Financeiro } from '../lib/db'
import { difDias, fmtData, fmtDiaMes, fmtNum, fmtReais, hoje, nomeAnimal, somaDias } from '../lib/dominio'
import { useRebanho } from '../lib/painel'
import { useSessao, useTabela } from '../lib/sessao'
import { Aviso, Botao, Cartao, Folha, GraficoBarras, Indicador, Linha, Lista, Tela, Titulo } from '../ui'
import { LinhaAlerta } from './Hoje'
import { LinhaAnimal } from './Rebanho'

const BotaoLancar = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <Link to={to}>
    <Botao variante="destaque">
      <Plus size={24} strokeWidth={3} /> {children}
    </Botao>
  </Link>
)

// ------------------------------------------------------------ reprodução
export function PainelReproducao() {
  const { ativos, alertas } = useRebanho()
  const matrizes = ativos.filter((f) => f.animal.sexo === 'F' && f.animal.categoria !== 'Bezerra')
  const prenhes = matrizes.filter((f) => f.repro?.estado === 'prenhe').sort((a, b) => (a.repro!.previsaoParto! < b.repro!.previsaoParto! ? -1 : 1))
  const cobertas = matrizes.filter((f) => f.repro?.estado === 'coberta')
  const vazias = matrizes.filter((f) => f.repro?.estado === 'vazia')
  const taxa = matrizes.length ? (prenhes.length / matrizes.length) * 100 : 0
  const pendencias = alertas.filter((a) => a.grupo === 'Reprodução')

  return (
    <Tela titulo="Reprodução" voltar="/">
      <BotaoLancar to="/lancar/reproducao">Lançar inseminação, diagnóstico, parto…</BotaoLancar>
      <Link to="/protocolos" className="block"><Botao variante="claro">Protocolos de IATF</Botao></Link>
      <div className="grid grid-cols-2 gap-3">
        <Indicador cor="verde" rotulo="Taxa de prenhez" valor={`${fmtNum(taxa)}%`} sub={`${prenhes.length} de ${matrizes.length} matrizes`} />
        <Indicador rotulo="Prenhes" valor={prenhes.length} />
        <Indicador rotulo="Aguardando diagnóstico" valor={cobertas.length} />
        <Indicador rotulo="Vazias" valor={vazias.length} />
      </div>

      <Titulo>Pendências</Titulo>
      <Lista vazio="Nada pendente na reprodução.">
        {pendencias.map((a) => (
          <LinhaAlerta key={a.chave} a={a} />
        ))}
      </Lista>

      <Titulo>Próximos partos</Titulo>
      <Lista vazio="Nenhuma fêmea com prenhez confirmada.">
        {prenhes.map((f) => (
          <LinhaAnimal
            key={f.animal.id}
            f={f}
            direita={
              <>
                <div className="num text-lg font-bold">{fmtDiaMes(f.repro!.previsaoParto!)}</div>
                <div className="text-sm text-tinta-2">{difDias(f.repro!.previsaoParto!, hoje())} dias</div>
              </>
            }
          />
        ))}
      </Lista>

      <Titulo>Cobertas, sem diagnóstico</Titulo>
      <Lista vazio="Nenhuma.">
        {cobertas.map((f) => (
          <LinhaAnimal key={f.animal.id} f={f} direita={<div className="text-sm font-bold">há {difDias(hoje(), f.repro!.cobertura!.data)} dias</div>} />
        ))}
      </Lista>
    </Tela>
  )
}

// ----------------------------------------------------------------- leite
export function PainelLeite() {
  const leite = useTabela('leite')
  const { ativos, fichas } = useRebanho()
  const h = hoje()
  const { dias, porVaca, hojeTotal, media7 } = useMemo(() => {
    const porDia = new Map<string, number>()
    const vaca = new Map<string, number>()
    const semana = somaDias(h, -6)
    for (const l of leite) {
      porDia.set(l.data, (porDia.get(l.data) ?? 0) + l.litros)
      if (l.animal_id && l.data >= semana) vaca.set(l.animal_id, (vaca.get(l.animal_id) ?? 0) + l.litros)
    }
    const dias = Array.from({ length: 30 }, (_, i) => somaDias(h, i - 29)).map((d) => ({ rotulo: fmtDiaMes(d), valor: Math.round((porDia.get(d) ?? 0) * 10) / 10 }))
    const ult7 = dias.slice(-7).reduce((s, d) => s + d.valor, 0) / 7
    return {
      dias,
      hojeTotal: porDia.get(h) ?? 0,
      media7: ult7,
      porVaca: [...vaca.entries()].map(([id, total]) => ({ id, media: total / 7 })).sort((a, b) => b.media - a.media),
    }
  }, [leite, h])
  const lactantes = ativos.filter((f) => f.repro?.lactacao).length
  const bloqueadas = ativos.filter((f) => f.carencia.leite)

  return (
    <Tela titulo="Leite" voltar="/">
      <BotaoLancar to="/lancar/leite">Lançar ordenha</BotaoLancar>
      {bloqueadas.length > 0 && (
        <Aviso cor="sangue">Em carência de leite: {bloqueadas.map((f) => `${f.animal.brinco} (até ${fmtDiaMes(f.carencia.leite!)})`).join(', ')}.</Aviso>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Indicador cor="verde" rotulo="Hoje" valor={`${fmtNum(hojeTotal)} L`} />
        <Indicador rotulo="Média 7 dias" valor={`${fmtNum(media7)} L`} sub="por dia" />
        <Indicador rotulo="Vacas em lactação" valor={lactantes} />
        <Indicador rotulo="Média por vaca" valor={lactantes ? `${fmtNum(media7 / lactantes, 1)} L` : '—'} sub="por dia" />
      </div>
      <Titulo>Últimos 30 dias</Titulo>
      <Cartao>{leite.length ? <GraficoBarras pontos={dias} unidade="L" /> : <p className="text-tinta-2">Sem ordenhas lançadas ainda.</p>}</Cartao>
      <Titulo>Produção por vaca (7 dias)</Titulo>
      <Lista vazio="Lance o leite por vaca para ver quem produz mais.">
        {porVaca.map((v, i) => {
          const f = fichas.get(v.id)
          return <Linha key={v.id} to={`/animal/${v.id}`} titulo={`${i + 1}º · ${nomeAnimal(f?.animal)}`} sub={f?.lote?.nome} direita={<span className="num text-lg font-bold">{fmtNum(v.media, 1)} L/dia</span>} />
        })}
      </Lista>
    </Tela>
  )
}

// ------------------------------------------------------------ financeiro
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export function PainelFinanceiro() {
  const { podeGerir } = useSessao()
  const lancamentos = useTabela('financeiro')
  const [mes, setMes] = useState(hoje().slice(0, 7))
  const [aberto, setAberto] = useState<Financeiro | null>(null)
  const doMes = useMemo(() => lancamentos.filter((l) => l.data.startsWith(mes)).sort((a, b) => (a.data < b.data ? 1 : -1)), [lancamentos, mes])
  const receitas = doMes.filter((l) => l.tipo === 'receita').reduce((s, l) => s + l.valor, 0)
  const despesas = doMes.filter((l) => l.tipo === 'despesa').reduce((s, l) => s + l.valor, 0)
  const porCategoria = useMemo(() => {
    const m = new Map<string, number>()
    for (const l of doMes) if (l.tipo === 'despesa') m.set(l.categoria, (m.get(l.categoria) ?? 0) + l.valor)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [doMes])
  const mudar = (n: number) => {
    const d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1)
    setMes(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  if (!podeGerir) return <Tela titulo="Financeiro" voltar="/"><Aviso>O financeiro é visível apenas para dono e gerente.</Aviso></Tela>
  const saldo = receitas - despesas

  return (
    <Tela titulo="Financeiro" voltar="/">
      <BotaoLancar to="/lancar/financeiro">Lançar receita ou despesa</BotaoLancar>
      <div className="flex items-center justify-between rounded-2xl border-2 border-tinta bg-papel p-1">
        <button aria-label="Mês anterior" onClick={() => mudar(-1)} className="grid h-12 w-12 place-items-center rounded-xl active:bg-palha"><ChevronLeft size={28} /></button>
        <span className="font-display text-xl font-bold">{MESES[Number(mes.slice(5, 7)) - 1]} {mes.slice(0, 4)}</span>
        <button aria-label="Próximo mês" onClick={() => mudar(1)} className="grid h-12 w-12 place-items-center rounded-xl active:bg-palha"><ChevronRight size={28} /></button>
      </div>
      <Indicador cor={saldo >= 0 ? 'verde' : 'sangue'} rotulo="Resultado do mês" valor={fmtReais(saldo)} />
      <div className="grid grid-cols-2 gap-3">
        <Cartao>
          <div className="text-sm font-bold text-tinta-2">Receitas</div>
          <div className="num font-display text-2xl font-bold">{fmtReais(receitas)}</div>
        </Cartao>
        <Cartao>
          <div className="text-sm font-bold text-tinta-2">Despesas</div>
          <div className="num font-display text-2xl font-bold">{fmtReais(despesas)}</div>
        </Cartao>
      </div>
      {porCategoria.length > 0 && (
        <>
          <Titulo>Para onde foi o dinheiro</Titulo>
          <Cartao className="space-y-3">
            {porCategoria.map(([cat, v]) => (
              <div key={cat}>
                <div className="flex justify-between gap-2 font-bold">
                  <span className="truncate">{cat}</span>
                  <span className="num shrink-0">{fmtReais(v)}</span>
                </div>
                <div className="mt-1 h-4 rounded-full border-2 border-tinta bg-papel">
                  <div className="h-full rounded-full bg-mata" style={{ width: `${Math.max(4, (v / despesas) * 100)}%` }} />
                </div>
              </div>
            ))}
          </Cartao>
        </>
      )}
      <Titulo>Lançamentos</Titulo>
      <Lista vazio="Nenhum lançamento neste mês.">
        {doMes.map((l) => (
          <Linha
            key={l.id}
            onClick={() => setAberto(l)}
            titulo={l.descricao || l.categoria}
            sub={`${fmtData(l.data)} · ${l.categoria}`}
            direita={<span className={`num text-lg font-bold ${l.tipo === 'despesa' ? 'text-sangue' : 'text-mata'}`}>{l.tipo === 'despesa' ? '−' : '+'} {fmtReais(l.valor)}</span>}
          />
        ))}
      </Lista>
      <Folha titulo={aberto?.descricao || aberto?.categoria || ''} aberta={!!aberto} fechar={() => setAberto(null)}>
        <p className="text-lg">
          {aberto?.tipo === 'despesa' ? 'Despesa' : 'Receita'} de <strong>{fmtReais(aberto?.valor ?? 0)}</strong> em {fmtData(aberto?.data)} · {aberto?.categoria}
        </p>
        <Botao variante="perigo" onClick={async () => { await excluir('financeiro', aberto!.id); setAberto(null) }}>
          <Trash2 size={22} /> Excluir lançamento
        </Botao>
      </Folha>
    </Tela>
  )
}
