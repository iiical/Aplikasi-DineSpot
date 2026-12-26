import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { GENERATED_SUPABASE_ENV } from './generatedEnv';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
}

export function normalizeSupabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/(rest|auth|storage|functions)\/v1\/?.*$/i, '').replace(/\/+$/, '');
  }
}

export function getSupabaseConfig(
  overrides?: Partial<SupabaseEnvConfig>,
): SupabaseEnvConfig {
  const procEnv = (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env;

  const rawUrl = (
    overrides?.url ??
    procEnv?.SUPABASE_URL ??
    procEnv?.EXPO_PUBLIC_SUPABASE_URL ??
    GENERATED_SUPABASE_ENV.SUPABASE_URL ??
    ''
  ).trim();

  const url = normalizeSupabaseUrl(rawUrl);

  const anonKey = (
    overrides?.anonKey ??
    procEnv?.SUPABASE_ANON_KEY ??
    procEnv?.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
    GENERATED_SUPABASE_ENV.SUPABASE_ANON_KEY ??
    ''
  ).trim();

  return { url, anonKey };
}

export function isSupabaseConfigured(
  overrides?: Partial<SupabaseEnvConfig>,
): boolean {
  const { url, anonKey } = getSupabaseConfig(overrides);
  if (!url || !anonKey) {
    return false;
  }
  if (
    url.includes('your-project-ref') ||
    anonKey.includes('your-supabase-anon-key')
  ) {
    return false;
  }
  return /^https?:\/\/.+/i.test(url);
}

export function createDineSpotSupabaseClient(
  overrides?: Partial<SupabaseEnvConfig>,
): SupabaseClient {
  const { url, anonKey } = getSupabaseConfig(overrides);
  if (!url || !anonKey) {
    throw new Error(
      'Konfigurasi Supabase belum lengkap. Isi SUPABASE_URL dan SUPABASE_ANON_KEY di .env lalu jalankan scripts/generate-supabase-env.js.',
    );
  }

  return createClient(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}
