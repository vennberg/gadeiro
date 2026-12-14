import { useEffect, useState } from 'react'
import { Baby, CalendarClock, Check, CircleDollarSign, LogOut, Milk, Package, Plus, RefreshCw, Trash2, Users } from 'lucide-react'
import { salvarFazenda, type Fazenda } from '../lib/db'
import { num } from '../lib/dominio'
import { ROTULO_PAPEL, usePendentes, useSessao, type Papel } from '../lib/sessao'
import { supabase } from '../lib/supabase'
import { sincronizar, useSinc } from '../lib/sync'
import { Aviso, avisar, Botao, Campo, Cartao, Entrada, Folha, Linha, Lista, Numero, Segmentado, Selecao, Tela, Titulo } from '../ui'

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

function CamposFazenda({ inicial, aoSalvar, rotulo }: { inicial?: Fazenda; aoSalvar: (f: Fazenda) => void; rotulo: string }) {
  const [nome, setNome] = useState(inicial?.nome ?? '')
  const [municipio, setMunicipio] = useState(inicial?.municipio ?? '')
  const [uf, setUf] = useState(inicial?.uf ?? '')
  const [area, setArea] = useState(inicial?.area_ha ? String(inicial.area_ha).replace('.', ',') : '')
  return (
    <>
      <Campo rotulo="Nome da fazenda">
        <Entrada value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Fazenda Boa Esperança" />
      </Campo>
      <div className="grid grid-cols-[1fr_6.5rem] gap-3">
        <Campo rotulo="Município">
          <Entrada value={municipio} onChange={(e) => setMunicipio(e.target.value)} />
        </Campo>
        <Campo rotulo="UF">
          <Selecao value={uf} onChange={(e) => setUf(e.target.value)} vazio="—" opcoes={UFS.map((u) => ({ valor: u, rotulo: u }))} />
        </Campo>
      </div>
      <Campo rotulo="Área total (opcional)">
        <Numero value={area} onChange={(e) => setArea(e.target.value)} sufixo="ha" />
      </Campo>
      <Botao
        variante="destaque"
        disabled={!nome.trim()}
        onClick={async () => aoSalvar(await salvarFazenda({ ...inicial, nome: nome.trim(), municipio: municipio.trim() || null, uf: uf || null, area_ha: num(area) }))}
      >
        <Check size={24} strokeWidth={3} /> {rotulo}
      </Botao>
    </>
  )
}

/** Primeira tela de quem ainda não tem fazenda. */
export function PrimeiraFazenda() {
  const { trocarFazenda, usuario, sair, modo } = useSessao()
  return (
    <div className="mx-auto min-h-dvh max-w-2xl space-y-4 p-4">
      <img src={`${import.meta.env.BASE_URL}logo-gadeiro.png`} alt="Gadeiro — a inteligência de quem vive do gado" className="mx-auto w-64 mix-blend-multiply" />
      <h1 className="text-3xl font-bold">Qual é a sua fazenda?</h1>
      <p className="text-lg">Tudo no Gadeiro fica dentro de uma fazenda. Dá para criar outras depois.</p>
      <CamposFazenda rotulo="Criar fazenda" aoSalvar={(f) => trocarFazenda(f.id)} />
      {modo === 'nuvem' && (
        <>
          <p className="text-tinta-2">Foi convidado para uma fazenda? Ela aparece aqui sozinha quando o convite for para {usuario?.email}.</p>
          <Botao variante="claro" onClick={() => void sincronizar()}><RefreshCw size={22} /> Procurar convites</Botao>
          <Botao variante="claro" onClick={sair}><LogOut size={22} /> Sair</Botao>
        </>
      )}
    </div>
  )
}

export default function Mais() {
  const { modo, usuario, fazenda, fazendas, trocarFazenda, papel, podeGerir, sair } = useSessao()
  const sinc = useSinc()
  const pendentes = usePendentes()
  const [folha, setFolha] = useState<'nova' | 'editar' | 'sair' | null>(null)

  return (
    <Tela titulo="Mais">
      <Titulo>Painéis</Titulo>
      <Lista>
        <Linha to="/reproducao" titulo={<span className="flex items-center gap-3"><Baby size={26} /> Reprodução</span>} />
        <Linha to="/protocolos" titulo={<span className="flex items-center gap-3"><CalendarClock size={26} /> IATF</span>} sub="Protocolos com tarefas por dia" />
        <Linha to="/estoque" titulo={<span className="flex items-center gap-3"><Package size={26} /> Estoque de medicamentos</span>} />
        <Linha to="/leite" titulo={<span className="flex items-center gap-3"><Milk size={26} /> Leite</span>} />
        {podeGerir && <Linha to="/financeiro" titulo={<span className="flex items-center gap-3"><CircleDollarSign size={26} /> Financeiro</span>} />}
        {modo === 'nuvem' && <Linha to="/equipe" titulo={<span className="flex items-center gap-3"><Users size={26} /> Equipe</span>} sub={`Você é ${ROTULO_PAPEL[papel].toLowerCase()}`} />}
      </Lista>

      <Titulo>Fazendas</Titulo>
      <Lista>
        {fazendas.map((f) => (
          <Linha
            key={f.id}
            onClick={() => (f.id === fazenda?.id ? podeGerir && setFolha('editar') : trocarFazenda(f.id))}
            titulo={f.nome}
            sub={[f.municipio, f.uf].filter(Boolean).join(' – ') || undefined}
            direita={f.id === fazenda?.id && <span className="grid h-9 w-9 place-items-center rounded-full bg-mata text-lima"><Check size={22} strokeWidth={3.5} /></span>}
          />
        ))}
      </Lista>
      <Botao variante="claro" onClick={() => setFolha('nova')}><Plus size={22} strokeWidth={3} /> Nova fazenda</Botao>

      <Titulo>Sincronização</Titulo>
      <Cartao className="space-y-3">
        {modo === 'local' ? (
          <p>
            <strong>Modo local.</strong> Os dados estão guardados só neste aparelho. Quando o Supabase for conectado, você cria a conta e tudo o que já foi lançado sobe para a nuvem.
          </p>
        ) : (
          <>
            <p className="text-lg font-bold">
              {sinc.estado === 'offline' ? 'Sem sinal. ' : ''}
              {pendentes ? `${pendentes} ${pendentes === 1 ? 'lançamento aguardando' : 'lançamentos aguardando'} envio.` : 'Tudo enviado para a nuvem.'}
            </p>
            <p className="text-tinta-2">Pode lançar sem internet: fica guardado no aparelho e sobe sozinho quando o sinal voltar.</p>
            {sinc.estado === 'erro' && <Aviso cor="sangue">Não foi possível enviar: {sinc.erro}</Aviso>}
            <Botao variante="claro" onClick={() => void sincronizar()} disabled={sinc.estado === 'sincronizando'}>
              <RefreshCw size={22} className={sinc.estado === 'sincronizando' ? 'animate-spin' : ''} /> Sincronizar agora
            </Botao>
          </>
        )}
      </Cartao>

      {modo === 'nuvem' && (
        <>
          <Titulo>Conta</Titulo>
          <Cartao className="space-y-3">
            <p className="truncate font-bold">{usuario?.email}</p>
            <Botao variante="perigo" onClick={() => (pendentes ? setFolha('sair') : void sair())}><LogOut size={22} /> Sair</Botao>
          </Cartao>
        </>
      )}

      <Folha titulo="Nova fazenda" aberta={folha === 'nova'} fechar={() => setFolha(null)}>
        <CamposFazenda rotulo="Criar fazenda" aoSalvar={(f) => { trocarFazenda(f.id); setFolha(null) }} />
      </Folha>
      <Folha titulo="Editar fazenda" aberta={folha === 'editar'} fechar={() => setFolha(null)}>
        {fazenda && <CamposFazenda key={fazenda.id} inicial={fazenda} rotulo="Salvar" aoSalvar={() => setFolha(null)} />}
      </Folha>
      <Folha titulo="Sair sem enviar?" aberta={folha === 'sair'} fechar={() => setFolha(null)}>
        <Aviso cor="sangue">Há {pendentes} lançamentos que ainda não subiram para a nuvem. Se sair agora, eles serão perdidos.</Aviso>
        <Botao variante="destaque" onClick={() => { void sincronizar(); setFolha(null) }}>Tentar enviar primeiro</Botao>
        <Botao variante="perigo" onClick={() => void sair()}>Sair e perder os lançamentos</Botao>
      </Folha>
    </Tela>
  )
}

// ---------------------------------------------------------------- equipe
type Membro = { user_id: string; papel: Papel; email: string | null }
type Convite = { id: string; email: string; papel: Papel }
const PAPEIS_CONVITE: Papel[] = ['gerente', 'peao', 'veterinario']

export function Equipe() {
  const { fazenda, usuario, papel, podeGerir } = useSessao()
  const [membros, setMembros] = useState<Membro[] | null>(null)
  const [convites, setConvites] = useState<Convite[]>([])
  const [erro, setErro] = useState('')
  const [email, setEmail] = useState('')
  const [novoPapel, setNovoPapel] = useState<Papel>('peao')
  const [abrir, setAbrir] = useState(false)

  async function carregar() {
    if (!supabase || !fazenda) return
    const m = await supabase.from('membros').select('user_id, papel, email').eq('fazenda_id', fazenda.id)
    if (m.error) return setErro(navigator.onLine ? m.error.message : 'Sem sinal. A equipe só pode ser vista com internet.')
    setErro('')
    setMembros(m.data as Membro[])
    if (podeGerir) {
      const c = await supabase.from('convites').select('id, email, papel').eq('fazenda_id', fazenda.id)
      setConvites((c.data as Convite[]) ?? [])
    }
  }
  useEffect(() => {
    void carregar()
  }, [fazenda?.id, podeGerir])

  async function convidar() {
    const { error } = await supabase!.from('convites').insert({ fazenda_id: fazenda!.id, email: email.trim().toLowerCase(), papel: novoPapel })
    if (error) return setErro(error.code === '23505' ? 'Essa pessoa já foi convidada.' : error.message)
    avisar('Convite registrado')
    setEmail('')
    setAbrir(false)
    void carregar()
  }

  return (
    <Tela titulo="Equipe" voltar="/mais">
      {erro && <Aviso cor="sangue">{erro}</Aviso>}
      <Titulo>Quem tem acesso a {fazenda?.nome}</Titulo>
      <Lista vazio={membros ? 'Ninguém ainda.' : 'Carregando…'}>
        {(membros ?? []).map((m) => (
          <div key={m.user_id} className="flex min-h-16 items-center gap-3 border-b-2 border-tinta/15 px-4 py-2 last:border-b-0">
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">{m.email ?? 'Sem e-mail'}{m.user_id === usuario?.id && ' (você)'}</div>
              <div className="text-tinta-2">{ROTULO_PAPEL[m.papel]}</div>
            </div>
            {papel === 'dono' && m.user_id !== usuario?.id && (
              <>
                <select
                  aria-label={`Papel de ${m.email}`}
                  value={m.papel}
                  onChange={async (e) => {
                    await supabase!.from('membros').update({ papel: e.target.value }).eq('fazenda_id', fazenda!.id).eq('user_id', m.user_id)
                    void carregar()
                  }}
                  className="h-12 rounded-xl border-2 border-tinta bg-papel px-2 font-bold"
                >
                  {PAPEIS_CONVITE.map((p) => <option key={p} value={p}>{ROTULO_PAPEL[p]}</option>)}
                </select>
                <button
                  aria-label={`Remover ${m.email}`}
                  onClick={async () => {
                    await supabase!.from('membros').delete().eq('fazenda_id', fazenda!.id).eq('user_id', m.user_id)
                    void carregar()
                  }}
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-sangue text-sangue"
                >
                  <Trash2 size={22} />
                </button>
              </>
            )}
          </div>
        ))}
      </Lista>

      {podeGerir && (
        <>
          <Titulo>Convites pendentes</Titulo>
          <Lista vazio="Nenhum convite pendente.">
            {convites.map((c) => (
              <div key={c.id} className="flex min-h-16 items-center gap-3 border-b-2 border-tinta/15 px-4 py-2 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{c.email}</div>
                  <div className="text-tinta-2">{ROTULO_PAPEL[c.papel]}</div>
                </div>
                <button
                  aria-label={`Cancelar convite de ${c.email}`}
                  onClick={async () => {
                    await supabase!.from('convites').delete().eq('id', c.id)
                    void carregar()
                  }}
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-sangue text-sangue"
                >
                  <Trash2 size={22} />
                </button>
              </div>
            ))}
          </Lista>
          <Botao variante="destaque" onClick={() => setAbrir(true)}><Plus size={24} strokeWidth={3} /> Convidar pessoa</Botao>
          <p className="text-tinta-2">A pessoa cria a conta no Gadeiro com esse mesmo e-mail e a fazenda aparece para ela. Peão e veterinário não veem o financeiro.</p>
        </>
      )}

      <Folha titulo="Convidar pessoa" aberta={abrir} fechar={() => setAbrir(false)}>
        <Campo rotulo="E-mail">
          <Entrada type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Campo>
        <Campo rotulo="Papel">
          <Segmentado valor={novoPapel} onChange={setNovoPapel} opcoes={PAPEIS_CONVITE.map((p) => ({ valor: p, rotulo: ROTULO_PAPEL[p] }))} />
        </Campo>
        <Botao variante="destaque" disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} onClick={convidar}>
          <Check size={24} strokeWidth={3} /> Convidar
        </Botao>
      </Folha>
    </Tela>
  )
}

// ----------------------------------------------------------------- login
const ERROS: Record<string, string> = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'Email not confirmed': 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  'User already registered': 'Já existe uma conta com esse e-mail. Use Entrar.',
}
export function Login() {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState<{ texto: string; ok?: boolean } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function enviar() {
    setOcupado(true)
    setMsg(null)
    const cred = { email: email.trim(), password: senha }
    const r = modo === 'entrar' ? await supabase!.auth.signInWithPassword(cred) : await supabase!.auth.signUp({ ...cred, options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL } })
    setOcupado(false)
    if (r.error) {
      const curta = r.error.message.includes('at least') ? 'A senha precisa ter pelo menos 6 caracteres.' : undefined
      return setMsg({ texto: ERROS[r.error.message] ?? curta ?? (navigator.onLine ? r.error.message : 'Sem sinal. É preciso internet para entrar pela primeira vez.') })
    }
    if (modo === 'criar' && !r.data.session) setMsg({ ok: true, texto: 'Conta criada. Abra o link que enviamos para o seu e-mail e depois entre.' })
  }
  async function recuperar() {
    const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + import.meta.env.BASE_URL })
    setMsg(error ? { texto: error.message } : { ok: true, texto: 'Enviamos um link para redefinir a senha.' })
  }

  return (
    <form
      className="mx-auto min-h-dvh max-w-md space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        void enviar()
      }}
    >
      <img src={`${import.meta.env.BASE_URL}logo-gadeiro.png`} alt="Gadeiro — a inteligência de quem vive do gado" className="mx-auto w-72 mix-blend-multiply" />
      <Segmentado valor={modo} onChange={(m) => { setModo(m); setMsg(null) }} opcoes={[{ valor: 'entrar', rotulo: 'Entrar' }, { valor: 'criar', rotulo: 'Criar conta' }]} />
      <Campo rotulo="E-mail">
        <Entrada type="email" inputMode="email" autoCapitalize="none" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Campo>
      <Campo rotulo="Senha" dica={modo === 'criar' ? 'Pelo menos 6 caracteres.' : undefined}>
        <Entrada type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={senha} onChange={(e) => setSenha(e.target.value)} />
      </Campo>
      {msg && <Aviso cor={msg.ok ? 'lima' : 'sangue'}>{msg.texto}</Aviso>}
      <Botao type="submit" variante="destaque" disabled={ocupado || !email.trim() || senha.length < 6} className="min-h-16 text-xl">
        {ocupado ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
      </Botao>
      {modo === 'entrar' && (
        <Botao variante="claro" disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} onClick={recuperar}>
          Esqueci a senha
        </Botao>
      )}
    </form>
  )
}
