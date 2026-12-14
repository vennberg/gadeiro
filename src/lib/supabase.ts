import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_KEY as string | undefined

/** null = modo local: o app funciona só neste aparelho, sem conta. */
export const supabase = url && chave ? createClient(url, chave) : null
