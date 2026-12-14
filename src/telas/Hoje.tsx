import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Baby, ClipboardCheck, Milk, Plus, Syringe } from 'lucide-react'
import { useRebanho } from '../lib/painel'
import { useSessao, useTabela } from '../lib/sessao'
import { fmtDiaMes, fmtNum, hoje, somaDias, type Alerta, type Urgencia } from '../lib/dominio'
import { carregarExemplo } from '../lib/exemplo'
import { Botao, Cabeca, Cartao, Indicador, Linha, Lista, Selo, Tela, Titulo } from '../ui'

const SELO: Record<Urgencia, { cor: 'sangue' | 'sol' | 'neutro' | 'lima'; rotulo: string }> = {
  atrasado: { cor: 'sangue', rotulo: 'Atrasado' },
  hoje: { cor: 'sol', rotulo: 'Hoje' },
  breve: { cor: 'neutro', rotulo: 'Em breve' },
  info: { cor: 'lima', rotulo: 'Aviso' },
}

export function LinhaAlerta({ a }: { a: Alerta }) {
  const s = SELO[a.urgencia]
  return (
    <Linha
      to={a.acao ?? (a.animalIds.length === 1 ? `/animal/${a.animalIds[0]}` : undefined)}
      titulo={a.titulo}
      sub={a.detalhe}
      selos={<Selo cor={s.cor}>{s.rotulo}</Selo>}
    />
  )
}

/** Curva clara sobre o cartão verde (produção de leite dos últimos 30 dias). */
function Curva({ pontos }: { pontos: { rotulo: string; valor: number }[] }) {
  const L = 600, A = 150
  const vals = pontos.map((p) => p.valor)
  const max = Math.max(1, ...vals)
  const piso = Math.min(...vals) * 0.8
  const x = (i: number) => (i * L) / (pontos.length - 1)
  const y = (v: number) => 12 + (1 - (v - piso) / (max - piso || 1)) * (A - 36)
  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ')
  const ult = pontos[pontos.length - 1]
  return (
    <figure>
      <svg viewBox={`0 0 ${L} ${A}`} className="w-full" role="img" aria-label={`Leite por dia nos últimos 30 dias; hoje ${ult.valor} litros`}>
        <path d={`${linha} L${L},${A} L0,${A} Z`} fill="var(--color-lima)" opacity={0.18} />
        <path d={linha} fill="none" stroke="var(--color-lima)" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(pontos.length - 1) - 7} cy={y(ult.valor)} r={7} fill="var(--color-papel)" stroke="var(--color-lima)" strokeWidth={4} />
      </svg>
      <figcaption className="flex justify-between text-sm font-bold text-white">
        <span>{pontos[0].rotulo}</span>
        <span>Leite por dia · 30 dias</span>
        <span>{ult.rotulo}</span>
      </figcaption>
    </figure>
  )
}

/** Cartão de painel com ícone saltando no topo e barra de progresso. */
function Progresso({ to, icone, titulo, sub, rotulo, pct, rodape }: { to: string; icone: ReactNode; titulo: string; sub: string; rotulo: string; pct: number; rodape: string }) {
  return (
    <Link to={to} className="relative mt-7 block rounded-[1.75rem] border border-tinta/20 bg-papel p-5 pt-10 text-center shadow-[var(--sombra)] active:scale-[0.98]">
      <span className="absolute -top-7 left-1/2 grid h-14 w-14 -translate-x-1/2 place-items-center rounded-2xl bg-mata text-lima shadow-[var(--sombra)]">{icone}</span>
      <h3 className="text-xl font-bold">{titulo}</h3>
      <p className="text-tinta-2">{sub}</p>
      <div className="mt-3 flex justify-between font-bold">
        <span>{rotulo}</span>
        <span className="num">{fmtNum(pct)}%</span>
      </div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-tinta/15">
        <div className="h-full rounded-full bg-mata" style={{ width: `${Math.min(100, Math.max(pct, 3))}%` }} />
      </div>
      <p className="mt-2 text-left text-sm font-bold text-tinta-2">{rodape}</p>
    </Link>
  )
}

export default function Hoje() {
  const { fazenda } = useSessao()
  const { ativos, alertas } = useRebanho()
  const leite = useTabela('leite')
  const [carregando, setCarregando] = useState(false)
  const [todos, setTodos] = useState(false)
  const h = hoje()

  const curva = useMemo(() => {
    const porDia = new Map<string, number>()
    for (const l of leite) porDia.set(l.data, (porDia.get(l.data) ?? 0) + l.litros)
    return Array.from({ length: 30 }, (_, i) => somaDias(h, i - 29)).map((d) => ({ rotulo: fmtDiaMes(d), valor: Math.round(porDia.get(d) ?? 0) }))
  }, [leite, h])
  const leiteHoje = curva[curva.length - 1].valor
  const media7 = curva.slice(-7).reduce((s, d) => s + d.valor, 0) / 7
  const temLeite = curva.some((d) => d.valor > 0)

  const matrizes = ativos.filter((f) => f.animal.sexo === 'F' && f.animal.categoria !== 'Bezerra')
  const prenhes = matrizes.filter((f) => f.repro?.estado === 'prenhe').length
  const lactantes = ativos.filter((f) => f.repro?.lactacao).length
  const urgentes = alertas.filter((a) => a.urgencia === 'atrasado' || a.urgencia === 'hoje')
  const sanAtrasada = new Set(alertas.filter((a) => a.grupo === 'Sanidade' && a.urgencia === 'atrasado').flatMap((a) => a.animalIds)).size
  const visiveis = todos ? alertas : alertas.slice(0, 8)

  if (!ativos.length) {
    return (
      <Tela titulo="Hoje">
        <Cartao className="mx-auto max-w-xl space-y-4 text-center">
          <img src={`${import.meta.env.BASE_URL}marca.png`} alt="" className="mx-auto h-24 w-24" />
          <h2 className="text-2xl font-bold">Vamos começar o rebanho</h2>
          <p className="text-lg">Cadastre o primeiro animal de {fazenda?.nome}. Leva menos de um minuto.</p>
          <Link to="/rebanho/novo" className="block">
            <Botao variante="destaque">
              <Plus size={24} strokeWidth={3} /> Cadastrar animal
            </Botao>
          </Link>
          <Botao
            variante="claro"
            disabled={carregando}
            onClick={async () => {
              setCarregando(true)
              await carregarExemplo(fazenda!.id)
            }}
          >
            {carregando ? 'Carregando…' : 'Ver com um rebanho de exemplo'}
          </Botao>
        </Cartao>
      </Tela>
    )
  }

  const trio = [
    { rotulo: 'Animais ativos', valor: fmtNum(ativos.length) },
    { rotulo: 'Prenhes', valor: fmtNum(prenhes) },
    { rotulo: 'Leite hoje', valor: `${fmtNum(leiteHoje)} L` },
  ]

  return (
    <Tela titulo="Hoje" larga>
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            {/* cartão-herói */}
            <section className="relative overflow-hidden rounded-[2rem] bg-mata p-5 text-white shadow-[var(--sombra)] lg:col-span-2 lg:p-6">
              <span className="pointer-events-none absolute -top-6 -right-6 text-white/10 lg:hidden">
                <Cabeca size={170} />
              </span>
              <p className="font-bold text-lima">Visão geral</p>
              <h2 className="mt-1 max-w-[14rem] text-3xl leading-tight font-bold lg:max-w-none">
                {urgentes.length ? `${urgentes.length} ${urgentes.length === 1 ? 'tarefa pede' : 'tarefas pedem'} atenção` : 'Tudo em dia no rebanho'}
              </h2>
              <div className="mt-1 flex items-end justify-between gap-3">
                <p className="text-white">{urgentes.length ? 'Atrasadas ou para hoje.' : 'Nenhuma vacina, diagnóstico ou parto pendente.'}</p>
                <a href="#fazer" aria-label="Ver o que fazer" className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-lima text-mata-escura active:scale-95 lg:hidden">
                  <ArrowRight size={28} strokeWidth={2.6} />
                </a>
              </div>
              <div className="mt-4 hidden lg:block">
                {temLeite && <Curva pontos={curva} />}
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {trio.map((t, i) => (
                    <div key={t.rotulo} className={`rounded-3xl p-4 text-center ${i === 1 ? 'bg-white/20' : 'bg-white/10'}`}>
                      <div className="text-sm font-bold text-lima">{t.rotulo}</div>
                      <div className="num font-display text-3xl font-bold whitespace-nowrap xl:text-4xl">{t.valor}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* blocos ao lado do herói (computador) */}
            <div className="hidden gap-4 lg:grid">
              <Link to="/lancar" className="flex items-center gap-4 rounded-[2rem] border-2 border-tinta bg-lima p-5 text-mata-escura shadow-[var(--sombra)] active:scale-[0.98]">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-mata text-lima">
                  <Plus size={36} strokeWidth={3} />
                </span>
                <span className="font-display text-2xl leading-tight font-bold">Lançar no manejo</span>
              </Link>
              <Indicador
                cor={urgentes.length ? 'sangue' : undefined}
                icone={<ClipboardCheck size={28} />}
                rotulo="Para resolver"
                valor={urgentes.length}
                sub={urgentes.length ? 'atrasado ou hoje' : 'tudo em dia'}
              />
            </div>
          </div>

          {/* blocos (celular) */}
          <div className="grid grid-cols-2 gap-3 lg:hidden">
            <Indicador icone={<Cabeca size={28} />} rotulo="Animais ativos" valor={fmtNum(ativos.length)} to="/rebanho" />
            <Indicador cor={urgentes.length ? 'sangue' : undefined} icone={<ClipboardCheck size={28} />} rotulo="Para resolver" valor={urgentes.length} />
            <Indicador icone={<Baby size={28} />} rotulo="Prenhes" valor={prenhes} to="/reproducao" />
            <Indicador icone={<Milk size={28} />} rotulo="Leite hoje" valor={`${fmtNum(leiteHoje)} L`} to="/leite" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Progresso
              to="/reproducao" icone={<Baby size={30} />} titulo="Reprodução" sub={`${matrizes.length} matrizes`}
              rotulo="Taxa de prenhez" pct={matrizes.length ? (prenhes / matrizes.length) * 100 : 0} rodape={`${prenhes} prenhes`}
            />
            <Progresso
              to="/leite" icone={<Milk size={30} />} titulo="Leite" sub={`${lactantes} em lactação`}
              rotulo="Hoje × média" pct={media7 ? (leiteHoje / media7) * 100 : 0} rodape={`média ${fmtNum(media7)} L/dia`}
            />
            <Progresso
              to="/rebanho" icone={<Syringe size={30} />} titulo="Sanidade" sub={`${ativos.length} animais`}
              rotulo="Vacinas em dia" pct={((ativos.length - sanAtrasada) / ativos.length) * 100} rodape={sanAtrasada ? `${sanAtrasada} com dose atrasada` : 'nenhuma dose atrasada'}
            />
          </div>
        </div>

        {/* painel da direita no computador, lista no celular */}
        <div id="fazer" className="scroll-mt-24 space-y-3 lg:rounded-[2rem] lg:bg-papel lg:p-5 lg:shadow-[var(--sombra)]">
          <Titulo>O que fazer</Titulo>
          <Lista vazio="Nenhuma pendência. Vacinas, diagnósticos e partos aparecem aqui quando estiverem perto.">
            {visiveis.map((a) => (
              <LinhaAlerta key={a.chave} a={a} />
            ))}
          </Lista>
          {alertas.length > 8 && !todos && (
            <Botao variante="claro" onClick={() => setTodos(true)}>
              Ver os {alertas.length} avisos
            </Botao>
          )}
        </div>
      </div>
    </Tela>
  )
}
