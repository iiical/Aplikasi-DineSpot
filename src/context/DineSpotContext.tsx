import React, { createContext, useContext, useEffect, useState } from 'react';
import { DineSpotRepository } from '../data/DineSpotRepository';
import { DineSpotSnapshot } from '../data/models';
import { dineSpotRepo } from '../services/dineSpotClient';

interface DineSpotContextValue {
  repo: DineSpotRepository;
  snapshot: DineSpotSnapshot;
}

const DineSpotContext = createContext<DineSpotContextValue | null>(null);

export interface DineSpotProviderProps {
  repository?: DineSpotRepository;
  children: React.ReactNode;
}

export function DineSpotProvider({
  repository = dineSpotRepo,
  children,
}: DineSpotProviderProps): React.JSX.Element {
  const [snapshot, setSnapshot] = useState<DineSpotSnapshot>(() =>
    repository.getSnapshot(),
  );

  useEffect(() => {
    setSnapshot(repository.getSnapshot());
    const unsubscribe = repository.subscribe(nextSnapshot => {
      setSnapshot(nextSnapshot);
    });
    return unsubscribe;
  }, [repository]);

  return (
    <DineSpotContext.Provider value={{ repo: repository, snapshot }}>
      {children}
    </DineSpotContext.Provider>
  );
}

export function useDineSpot(): DineSpotContextValue {
  const context = useContext(DineSpotContext);
  if (!context) {
    throw new Error(
      'useDineSpot harus digunakan di dalam <DineSpotProvider>.',
    );
  }
  return context;
}

export function useDineSpotSnapshot(): DineSpotSnapshot {
  return useDineSpot().snapshot;
}
