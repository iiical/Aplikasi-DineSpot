import { DineSpotStorageAdapter } from '../data/DineSpotRepository';
import { InMemoryDineSpotRepository } from '../data/InMemoryDineSpotRepository';

/**
 * Instance database singleton DineSpot (single source of truth).
 * Seluruh layar Person 2 (Pelanggan) & Person 3 (Mitra) memakai instance ini
 * atau hook useDineSpot() dari src/context/DineSpotContext.tsx.
 */
export const dineSpotRepo = new InMemoryDineSpotRepository();

export function createDineSpotRepo(options?: {
  baseDate?: Date;
  storageAdapter?: DineSpotStorageAdapter;
}): InMemoryDineSpotRepository {
  return new InMemoryDineSpotRepository(options);
}
