import { useEffect, useId, useSyncExternalStore, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ArrowLeft, Baby, Check, CircleDollarSign, Milk, ChevronRight, CloudOff, CloudUpload, Ellipsis, House, LayoutGrid, Plus, RefreshCw, Smartphone, TriangleAlert, X } from 'lucide-react'
import { usePendentes, useSessao } from '../lib/sessao'
import { sincronizar, useSinc } from '../lib/sync'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ------------------------------------------------------------------ casca
function Sinc() {
  const { estado } = useSinc()
  const pendentes = usePendentes()
  const base = 'flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold'
  if (estado === 'local')
    return (
      <span className={cx(base, 'border border-tinta/25 bg-papel text-tinta')}>
        <Smartphone size={18} /> Local
      </span>
    )
  if (estado === 'sincronizando')
    return (
      <span className={cx(base, 'bg-mata text-white')}>
        <RefreshCw size={18} className="animate-spin" /> Enviando
      </span>
    )
  if (estado === 'erro')
    return (
      <button onClick={() => void sincronizar()} className={cx(base, 'bg-sangue text-white')}>
        <TriangleAlert size={18} /> Erro ao enviar
      </button>
    )
  if (estado === 'offline' || pendentes > 0)
    return (
      <button onClick={() => void sincronizar()} className={cx(base, 'border-2 border-tinta bg-sol text-tinta')}>
        {estado === 'offline' ? <CloudOff size={18} /> : <CloudUpload size={18} />}
        {pendentes > 0 ? `${pendentes} a enviar` : 'Sem sinal'}
      </button>
    )
  return (
    <span className={cx(base, 'bg-lima text-mata-escura')}>
      <Check size={18} strokeWidth={3} /> Em dia
    </span>
  )
}

export function Tela({ titulo, voltar, children, semNav, larga }: { titulo: string; voltar?: boolean | string; children: ReactNode; semNav?: boolean; larga?: boolean }) {
  const nav = useNavigate()
  const { fazenda } = useSessao()
  return (
    <div className="min-h-dvh lg:pl-32">
      <Trilho />
      <div className={cx('mx-auto flex min-h-dvh max-w-2xl flex-col', larga ? 'lg:max-w-7xl' : 'lg:max-w-3xl')}>
        <header className="sticky top-0 z-20 flex h-20 items-center gap-3 bg-palha/95 px-4 backdrop-blur lg:h-24">
          {voltar ? (
            <button
              aria-label="Voltar"
              onClick={() => (typeof voltar === 'string' ? nav(voltar) : nav(-1))}
              className="grid h-13 w-13 shrink-0 place-items-center rounded-full border border-tinta/25 bg-papel active:bg-lima"
            >
              <ArrowLeft size={26} strokeWidth={2.5} />
            </button>
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-papel shadow-[var(--sombra)] lg:hidden">
              <img src={`${import.meta.env.BASE_URL}marca.png`} alt="" className="h-10 w-10" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl leading-tight font-bold lg:text-3xl">{titulo}</h1>
            {!voltar && fazenda && <p className="truncate leading-tight font-bold text-mata">{fazenda.nome}</p>}
          </div>
          <Sinc />
        </header>
        <main className={cx('flex-1 space-y-4 px-4 pt-1', semNav ? 'pb-8' : 'pb-32 lg:pb-10')}>{children}</main>
      </div>
      {!semNav && <Navegacao />}
    </div>
  )
}

/** Celular: barra flutuante escura; o item ativo abre mostrando o nome. */
function Navegacao() {
  const Item = ({ to, rotulo, icone }: { to: string; rotulo: string; icone: ReactNode }) => (
    <NavLink
      to={to}
      end={to === '/'}
      aria-label={rotulo}
      className={({ isActive }) =>
        cx('flex h-14 items-center justify-center gap-1.5 rounded-full font-bold', isActive ? 'bg-papel px-4 text-tinta' : 'w-14 text-white active:bg-white/20')
      }
    >
      {({ isActive }) => (
        <>
          {icone}
          {isActive && <span>{rotulo}</span>}
        </>
      )}
    </NavLink>
  )
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
      <div className="mx-auto flex h-18 max-w-md items-center justify-between rounded-full bg-tinta px-2 shadow-[0_10px_30px_-8px_rgba(8,21,15,0.6)]">
        <Item to="/" rotulo="Hoje" icone={<House size={26} strokeWidth={2.4} />} />
        <Item to="/rebanho" rotulo="Rebanho" icone={<Cabeca size={26} />} />
        <Link to="/lancar" aria-label="Lançar" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-lima text-mata-escura active:scale-95">
          <Plus size={34} strokeWidth={3} />
        </Link>
        <Item to="/lotes" rotulo="Lotes" icone={<LayoutGrid size={26} strokeWidth={2.4} />} />
        <Item to="/mais" rotulo="Mais" icone={<Ellipsis size={26} strokeWidth={2.4} />} />
      </div>
    </nav>
  )
}

/** Computador: trilho lateral verde. */
function Trilho() {
  const { podeGerir } = useSessao()
  const Item = ({ to, rotulo, icone }: { to: string; rotulo: string; icone: ReactNode }) => (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cx('flex w-20 flex-col items-center gap-1 rounded-2xl py-2.5 text-xs font-bold', isActive ? 'bg-lima text-mata-escura' : 'text-white hover:bg-white/15')
      }
    >
      {icone}
      {rotulo}
    </NavLink>
  )
  return (
    <aside className="fixed top-4 bottom-4 left-4 z-30 hidden w-24 flex-col items-center gap-1 overflow-y-auto rounded-[2rem] bg-mata py-4 shadow-[var(--sombra)] lg:flex">
      <span className="mb-3 grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-papel">
        <img src={`${import.meta.env.BASE_URL}marca.png`} alt="Gadeiro" className="h-11 w-11" />
      </span>
      <Item to="/" rotulo="Hoje" icone={<House size={26} />} />
      <Item to="/rebanho" rotulo="Rebanho" icone={<Cabeca size={26} />} />
      <Item to="/lancar" rotulo="Lançar" icone={<Plus size={26} strokeWidth={3} />} />
      <Item to="/lotes" rotulo="Lotes" icone={<LayoutGrid size={26} />} />
      <Item to="/reproducao" rotulo="Reprodução" icone={<Baby size={26} />} />
      <Item to="/leite" rotulo="Leite" icone={<Milk size={26} />} />
      {podeGerir && <Item to="/financeiro" rotulo="Financeiro" icone={<CircleDollarSign size={26} />} />}
      <span className="flex-1" />
      <Item to="/mais" rotulo="Mais" icone={<Ellipsis size={26} />} />
    </aside>
  )
}

/** Cabeça de boi, no espírito da marca. */
export function Cabeca({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3c0 3.5 1.5 5 4 5.5M21 3c0 3.5-1.5 5-4 5.5" />
      <path d="M7 8.5c0-1 1-1.5 5-1.5s5 .5 5 1.5V14c0 4-2 7-5 7s-5-3-5-7z" />
      <path d="M10 17h.01M14 17h.01" />
    </svg>
  )
}

// ---------------------------------------------------------------- botões
type Variante = 'primario' | 'destaque' | 'claro' | 'perigo'
const VARIANTES: Record<Variante, string> = {
  primario: 'bg-mata text-white border-mata',
  destaque: 'bg-lima text-mata-escura border-tinta',
  claro: 'bg-papel text-tinta border-tinta',
  perigo: 'bg-papel text-sangue border-sangue',
}
export function Botao({ variante = 'primario', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 px-4 text-lg font-bold active:scale-[0.98] disabled:opacity-40',
        VARIANTES[variante],
        className,
      )}
    />
  )
}

/** Barra fixa de salvar, sempre ao alcance do polegar. */
export function BarraSalvar({ rotulo = 'Salvar', desabilitado, onClick }: { rotulo?: string; desabilitado?: boolean; onClick: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-palha from-70% to-transparent p-3 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:left-32">
      <div className="mx-auto max-w-2xl lg:max-w-3xl lg:px-4">
        <Botao variante="destaque" disabled={desabilitado} onClick={onClick} className="min-h-16 rounded-full text-xl shadow-[0_10px_30px_-8px_rgba(8,21,15,0.6)]">
          <Check size={26} strokeWidth={3} /> {rotulo}
        </Botao>
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- campos
export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-bold">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-sm text-tinta-2">{dica}</span>}
    </label>
  )
}
const ENTRADA = 'h-14 w-full rounded-xl border-2 border-tinta bg-papel px-3 text-lg font-bold text-tinta placeholder:font-normal placeholder:text-tinta-2/70'

export function Entrada({ sugestoes, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { sugestoes?: string[] }) {
  const id = useId()
  return (
    <>
      <input {...p} list={sugestoes ? id : undefined} className={cx(ENTRADA, className)} />
      {sugestoes && (
        <datalist id={id}>
          {sugestoes.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </>
  )
}
/** Campo numérico com teclado de números e vírgula. */
export function Numero({ sufixo, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { sufixo?: string }) {
  return (
    <div className="relative">
      <input {...p} type="text" inputMode="decimal" autoComplete="off" className={cx(ENTRADA, 'num', sufixo && 'pr-14', className)} />
      {sufixo && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-bold text-tinta-2">{sufixo}</span>}
    </div>
  )
}
export function Selecao({ opcoes, vazio, ...p }: React.SelectHTMLAttributes<HTMLSelectElement> & { opcoes: { valor: string; rotulo: string }[]; vazio?: string }) {
  return (
    <select {...p} className={ENTRADA}>
      {vazio !== undefined && <option value="">{vazio}</option>}
      {opcoes.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.rotulo}
        </option>
      ))}
    </select>
  )
}
export function Texto(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={2} {...p} className={cx(ENTRADA, 'h-auto py-3 font-normal')} />
}

/** Escolha entre poucas opções com botões grandes (melhor que lista suspensa no sol). */
export function Segmentado<T extends string>({ opcoes, valor, onChange, colunas }: {
  opcoes: { valor: T; rotulo: string }[]
  valor: T | null | undefined
  onChange: (v: T) => void
  colunas?: number
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${colunas ?? Math.min(opcoes.length, 4)}, minmax(0, 1fr))` }}>
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={valor === o.valor}
          onClick={() => onChange(o.valor)}
          className={cx(
            'min-h-14 rounded-xl border-2 px-1 text-base leading-tight font-bold',
            valor === o.valor ? 'border-mata bg-mata text-white' : 'border-tinta bg-papel text-tinta',
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------- superfícies
export function Cartao({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-[1.75rem] border border-tinta/20 bg-papel p-5 shadow-[var(--sombra)]', className)}>{children}</section>
}
export function Titulo({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 pt-2">
      <h2 className="text-xl font-bold">{children}</h2>
      {acao}
    </div>
  )
}

type Cor = 'verde' | 'lima' | 'sol' | 'sangue' | 'neutro'
const CORES: Record<Cor, string> = {
  verde: 'bg-mata text-white border-mata',
  lima: 'bg-lima text-mata-escura border-tinta',
  sol: 'bg-sol text-tinta border-tinta',
  sangue: 'bg-sangue text-white border-sangue',
  neutro: 'bg-papel text-tinta border-tinta',
}
export function Selo({ cor = 'neutro', children }: { cor?: Cor; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-sm font-bold whitespace-nowrap', CORES[cor])}>{children}</span>
}

/** Linha de lista tocável. */
export function Linha({ to, onClick, titulo, sub, direita, selos }: {
  to?: string
  onClick?: () => void
  titulo: ReactNode
  sub?: ReactNode
  direita?: ReactNode
  selos?: ReactNode
}) {
  const miolo = (
    <>
      <div className="min-w-0 flex-1">
        <div className="text-lg leading-snug font-bold [overflow-wrap:anywhere]">{titulo}</div>
        {sub && <div className="leading-snug text-tinta-2">{sub}</div>}
        {selos && <div className="mt-1.5 flex flex-wrap gap-1.5">{selos}</div>}
      </div>
      {direita && <div className="shrink-0 text-right">{direita}</div>}
      {(to || onClick) && <ChevronRight size={24} className="shrink-0 text-tinta-2" />}
    </>
  )
  const classe = 'flex min-h-16 w-full items-center gap-3 border-b border-tinta/15 px-5 py-3 text-left last:border-b-0 active:bg-palha'
  if (to) return <Link to={to} className={classe}>{miolo}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={classe}>{miolo}</button>
  return <div className={classe}>{miolo}</div>
}
export function Lista({ children, vazio }: { children: ReactNode[] | ReactNode; vazio?: string }) {
  const tem = Array.isArray(children) ? children.length > 0 : !!children
  return (
    <section className="overflow-hidden rounded-[1.75rem] border border-tinta/20 bg-papel shadow-[var(--sombra)]">
      {tem ? children : <p className="p-4 text-tinta-2">{vazio ?? 'Nada por aqui ainda.'}</p>}
    </section>
  )
}

export function Indicador({ rotulo, valor, sub, to, cor, icone, compacto }: { compacto?: boolean; rotulo: string; valor: ReactNode; sub?: ReactNode; to?: string; cor?: 'verde' | 'sangue' | 'lima'; icone?: ReactNode }) {
  const escuro = cor === 'verde'
  const miolo = (
    <>
      <div className="flex min-h-12 items-center gap-2">
        {icone && (
          <span className={cx('-mt-4 -ml-4 grid h-14 w-14 shrink-0 place-items-center rounded-br-[1.5rem]', escuro ? 'bg-lima text-mata-escura' : cor === 'sangue' ? 'bg-sangue text-white' : 'bg-mata text-lima')}>
            {icone}
          </span>
        )}
        <span className={cx('text-sm leading-tight font-bold', escuro ? 'text-lima' : 'text-tinta-2')}>{rotulo}</span>
      </div>
      <div className={cx('num font-display leading-none font-bold whitespace-nowrap', compacto ? 'text-3xl' : 'text-4xl', cor === 'sangue' && 'text-sangue')}>{valor}</div>
      {sub && <div className={cx('mt-1 text-sm leading-tight font-bold', escuro ? 'text-white' : 'text-tinta-2')}>{sub}</div>}
    </>
  )
  const classe = cx(
    'block overflow-hidden rounded-[1.75rem] border-2 shadow-[var(--sombra)]', compacto ? 'p-3' : 'p-4',
    escuro ? 'border-mata bg-mata text-white' : cor === 'lima' ? 'border-tinta bg-lima' : cor === 'sangue' ? 'border-sangue bg-papel' : 'border-mata/40 bg-papel',
    to && 'active:scale-[0.98]',
  )
  return to ? <Link to={to} className={classe}>{miolo}</Link> : <div className={classe}>{miolo}</div>
}

export function Folha({ titulo, aberta, fechar, children }: { titulo: string; aberta: boolean; fechar: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!aberta) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    document.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = ''
    }
  }, [aberta, fechar])
  if (!aberta) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-tinta/70" onClick={fechar}>
      <div
        role="dialog"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border-2 border-b-0 border-tinta bg-papel p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-2xl font-bold">{titulo}</h2>
          <button aria-label="Fechar" onClick={fechar} className="grid h-12 w-12 place-items-center rounded-full border-2 border-tinta">
            <X size={24} strokeWidth={2.5} />
          </button>
        </div>
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  )
}

export function Aviso({ children, cor = 'sol' }: { children: ReactNode; cor?: 'sol' | 'sangue' | 'lima' }) {
  return <div className={cx('rounded-2xl border-2 p-3 font-bold', CORES[cor])}>{children}</div>
}

// ---------------------------------------------------------------- gráficos
/** Linha simples, traço grosso, com o último valor em destaque. */
export function GraficoLinha({ pontos, unidade }: { pontos: { rotulo: string; valor: number }[]; unidade: string }) {
  if (pontos.length < 2) return <p className="text-tinta-2">São necessários ao menos dois registros para desenhar o gráfico.</p>
  const L = 320, A = 150, mx = 8, topo = 14, base = 24
  const vals = pontos.map((p) => p.valor)
  const min = Math.min(...vals), max = Math.max(...vals)
  const faixa = max - min || 1
  const x = (i: number) => mx + (i * (L - 2 * mx)) / (pontos.length - 1)
  const y = (v: number) => topo + (1 - (v - min) / faixa) * (A - topo - base)
  const caminho = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ')
  const ult = pontos[pontos.length - 1]
  return (
    <figure>
      <svg viewBox={`0 0 ${L} ${A}`} className="w-full" role="img" aria-label={`Evolução de ${pontos[0].valor} para ${ult.valor} ${unidade}`}>
        <line x1={mx} x2={L - mx} y1={A - base} y2={A - base} stroke="var(--color-tinta)" strokeWidth={2} />
        <path d={caminho} fill="none" stroke="var(--color-mata)" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
        {pontos.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.valor)} r={i === pontos.length - 1 ? 7 : 4} fill={i === pontos.length - 1 ? 'var(--color-lima)' : 'var(--color-mata)'} stroke="var(--color-tinta)" strokeWidth={i === pontos.length - 1 ? 3 : 0} />
        ))}
        <text x={mx} y={A - 6} fontSize={13} fontWeight={700} fill="var(--color-tinta)">{pontos[0].rotulo}</text>
        <text x={L - mx} y={A - 6} fontSize={13} fontWeight={700} textAnchor="end" fill="var(--color-tinta)">{ult.rotulo}</text>
      </svg>
      <figcaption className="flex justify-between text-sm font-bold text-tinta-2">
        <span>mín. {min.toLocaleString('pt-BR')} {unidade}</span>
        <span>máx. {max.toLocaleString('pt-BR')} {unidade}</span>
      </figcaption>
    </figure>
  )
}

export function GraficoBarras({ pontos, unidade }: { pontos: { rotulo: string; valor: number }[]; unidade: string }) {
  const max = Math.max(1, ...pontos.map((p) => p.valor))
  const L = 320, A = 140, base = 22, larg = (L - 4) / pontos.length
  return (
    <figure>
      <svg viewBox={`0 0 ${L} ${A}`} className="w-full" role="img" aria-label={`Produção por dia, máximo ${max} ${unidade}`}>
        {pontos.map((p, i) => {
          const h = (p.valor / max) * (A - base - 6)
          return <rect key={i} x={2 + i * larg + 1} y={A - base - h} width={Math.max(2, larg - 2)} height={h} rx={2} fill={i === pontos.length - 1 ? 'var(--color-mata-escura)' : 'var(--color-mata)'} />
        })}
        <line x1={2} x2={L - 2} y1={A - base} y2={A - base} stroke="var(--color-tinta)" strokeWidth={2} />
        <text x={2} y={A - 5} fontSize={13} fontWeight={700} fill="var(--color-tinta)">{pontos[0]?.rotulo}</text>
        <text x={L - 2} y={A - 5} fontSize={13} fontWeight={700} textAnchor="end" fill="var(--color-tinta)">{pontos[pontos.length - 1]?.rotulo}</text>
      </svg>
      <figcaption className="text-sm font-bold text-tinta-2">maior dia: {max.toLocaleString('pt-BR')} {unidade}</figcaption>
    </figure>
  )
}

// ------------------------------------------------------------ confirmação
let recado = ''
let recadoErro = false
const ouvintesRecado = new Set<() => void>()
/** Faixa de confirmação grande, visível mesmo com reflexo na tela. */
export function avisar(texto: string, erro = false) {
  recado = texto
  recadoErro = erro
  ouvintesRecado.forEach((f) => f())
  setTimeout(() => {
    if (recado === texto) {
      recado = ''
      ouvintesRecado.forEach((f) => f())
    }
  }, erro ? 6000 : 3500)
}
export function Recado() {
  const texto = useSyncExternalStore(
    (f) => {
      ouvintesRecado.add(f)
      return () => ouvintesRecado.delete(f)
    },
    () => recado,
  )
  if (!texto) return null
  return (
    <div role="status" className="fixed inset-x-0 top-18 z-50 px-3">
      <div className={cx('mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border-2 border-tinta p-4 text-lg font-bold shadow-[0_4px_0_var(--color-tinta)]', recadoErro ? 'bg-sangue text-white' : 'bg-lima text-mata-escura')}>
        {recadoErro ? <TriangleAlert size={26} className="shrink-0" /> : <Check size={26} strokeWidth={3.5} className="shrink-0" />} {texto}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ câmera
/** Botão que abre a câmera traseira do celular (ou o seletor de arquivo no computador). */
export function BotaoFoto({ aoEscolher, children, className, ocupado, rotulo }: { aoEscolher: (arquivo: File) => void; children: ReactNode; className?: string; ocupado?: boolean; rotulo?: string }) {
  return (
    <label aria-label={rotulo} className={cx('flex cursor-pointer items-center justify-center gap-2 font-bold active:scale-[0.98]', ocupado && 'pointer-events-none opacity-60', className)}>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        disabled={ocupado}
        onChange={(e) => {
          const arquivo = e.target.files?.[0]
          e.target.value = ''
          if (arquivo) aoEscolher(arquivo)
        }}
      />
      {ocupado ? <RefreshCw size={24} className="animate-spin" /> : children}
    </label>
  )
}
