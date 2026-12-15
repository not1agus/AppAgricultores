import { createClient, SupabaseClient } from '@supabase/supabase-js';

import { env } from '@/config/env';

import { almacenSesion } from './almacenSesion';

// Supabase guarda y renueva la sesión solo; le damos dónde guardarla.
// En el móvil va cifrada (ver almacenSesion).
export const supabase: SupabaseClient = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY,
  {
    auth: {
      storage: almacenSesion,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
