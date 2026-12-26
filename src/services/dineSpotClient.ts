import { SupabaseClient } from '@supabase/supabase-js';
import {
  createDineSpotSupabaseClient,
  isSupabaseConfigured,
  SupabaseEnvConfig,
} from '../config/supabase';
import {
  DineSpotRepository,
  DineSpotStorageAdapter,
} from '../data/DineSpotRepository';
import { InMemoryDineSpotRepository } from '../data/InMemoryDineSpotRepository';
import { SupabaseDineSpotRepository } from '../data/SupabaseDineSpotRepository';

export type DineSpotBackendMode = 'supabase' | 'in-memory';

/**
 * Instance database singleton DineSpot (single source of truth).
 * Menggunakan Supabase secara otomatis bila SUPABASE_URL & SUPABASE_ANON_KEY
 * sudah dikonfigurasi, atau fallback ke InMemoryDineSpotRepository saat offline/pengujian.
 */
export function getActiveBackendMode(
  overrides?: Partial<SupabaseEnvConfig>,
): DineSpotBackendMode {
  return isSupabaseConfigured(overrides) ? 'supabase' : 'in-memory';
}

export const dineSpotRepo: DineSpotRepository = isSupabaseConfigured()
  ? new SupabaseDineSpotRepository()
  : new InMemoryDineSpotRepository();

export function createDineSpotRepo(options?: {
  baseDate?: Date;
  storageAdapter?: DineSpotStorageAdapter;
}): InMemoryDineSpotRepository {
  return new InMemoryDineSpotRepository(options);
}

export function createSupabaseDineSpotRepo(options?: {
  client?: SupabaseClient;
  env?: Partial<SupabaseEnvConfig>;
  enableRealtime?: boolean;
}): SupabaseDineSpotRepository {
  const client =
    options?.client ?? createDineSpotSupabaseClient(options?.env);
  return new SupabaseDineSpotRepository({
    client,
    enableRealtime: options?.enableRealtime,
  });
}
