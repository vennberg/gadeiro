// Visão por IA para o Gadeiro: lê brinco, lê caixa de medicamento e estima peso.
// Requer o segredo ANTHROPIC_API_KEY no projeto Supabase.
import Anthropic from "npm:@anthropic-ai/sdk";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk/helpers/zod";
import { z } from "npm:zod";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

const Brinco = z.object({
  numeros: z.array(z.string()).describe("Números ou códigos legíveis em brincos de identificação, do mais nítido para o menos nítido"),
  observacao: z.string(),
});
const Medicamento = z.object({
  legivel: z.boolean(),
  produto: z.string().describe("Nome comercial"),
  tipo: z.enum(["vacina", "vermifugo", "tratamento", "exame"]),
  fabricante: z.string(),
  principio_ativo: z.string(),
  lote_fabricacao: z.string().describe("Lote impresso na embalagem; vazio se não aparecer"),
  validade: z.string().describe("AAAA-MM-DD; se só houver mês e ano, último dia do mês; vazio se não aparecer"),
  quantidade: z.number().describe("Conteúdo da embalagem na unidade indicada; 0 se não aparecer"),
  unidade: z.enum(["mL", "doses", "g", "kg", "L", "comprimidos", "unidades"]),
  dose_padrao: z.string().describe("Posologia para bovinos, se estiver impressa; senão vazio"),
  carencia_leite_dias: z.number().describe("Carência de leite em dias se estiver impressa; -1 se não aparecer"),
  carencia_abate_dias: z.number().describe("Carência de abate em dias se estiver impressa; -1 se não aparecer"),
});
const Peso = z.object({
  animal_visivel: z.boolean().describe("Há um bovino suficientemente visível para estimar"),
  peso_kg: z.number(),
  peso_min: z.number(),
  peso_max: z.number(),
  confianca: z.enum(["baixa", "media", "alta"]),
  escore_corporal: z.number().describe("Escore de condição corporal de 1 a 5"),
  observacao: z.string().describe("Uma frase curta em português: o que limitou ou ajudou a estimativa"),
});

const TAREFAS = {
  ler_brinco: {
    formato: Brinco,
    esforco: "low",
    pedido: () =>
      "A foto mostra um bovino ou um brinco de identificação. Transcreva exatamente os números ou códigos impressos nos brincos. Não invente dígitos: se um trecho estiver ilegível, deixe-o de fora e diga isso na observação.",
  },
  ler_medicamento: {
    formato: Medicamento,
    esforco: "low",
    pedido: () =>
      "A foto mostra a embalagem ou o rótulo de um produto veterinário. Extraia os dados impressos. Preencha apenas o que estiver visível; não complete com conhecimento próprio lote, validade ou carências. Se não for um produto veterinário legível, marque legivel como falso.",
  },
  estimar_peso: {
    formato: Peso,
    esforco: "medium",
    pedido: (c: Record<string, unknown>) =>
      `Estime o peso vivo do bovino da foto, em kg, como um avaliador experiente faria a olho: porte, comprimento e profundidade do corpo, musculatura, condição corporal, raça, sexo e idade. Dados do cadastro (podem faltar): ${JSON.stringify(c)}. Dê a estimativa central e uma faixa honesta; use confiança baixa quando o animal estiver parcialmente escondido, de frente, longe ou sem referência de tamanho. Se não houver um bovino visível, marque animal_visivel como falso e use 1 nos campos numéricos.`,
  },
} as const;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!chave) return json({ erro: "A leitura por IA ainda não foi ativada neste projeto (falta a chave da Anthropic)." }, 503);

    const { acao, imagem, fazenda_id, contexto } = await req.json();
    const tarefa = TAREFAS[acao as keyof typeof TAREFAS];
    if (!tarefa || typeof imagem !== "string" || !fazenda_id) return json({ erro: "Pedido inválido." }, 400);
    if (imagem.length > 4_000_000) return json({ erro: "Foto grande demais." }, 413);

    // Só membros da fazenda usam a IA (as regras do banco decidem).
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: fazenda } = await sb.from("fazendas").select("id").eq("id", fazenda_id).maybeSingle();
    if (!fazenda) return json({ erro: "Sem acesso a esta fazenda." }, 403);

    const anthropic = new Anthropic({ apiKey: chave });
    const resposta = await anthropic.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imagem } },
            { type: "text", text: tarefa.pedido(contexto ?? {}) },
          ],
        },
      ],
      output_config: { effort: tarefa.esforco, format: zodOutputFormat(tarefa.formato) },
    });
    if (resposta.stop_reason === "refusal" || !resposta.parsed_output) {
      return json({ erro: "A IA não conseguiu analisar esta foto. Tente outra, mais nítida." }, 422);
    }
    return json(resposta.parsed_output);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ erro: "Muitas leituras seguidas. Tente de novo em instantes." }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ erro: "A chave da Anthropic configurada é inválida." }, 503);
    if (e instanceof Anthropic.APIError) return json({ erro: `Falha na IA (${e.status}).` }, 502);
    console.error(e);
    return json({ erro: "Erro inesperado ao analisar a foto." }, 500);
  }
});
