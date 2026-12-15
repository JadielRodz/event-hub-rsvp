import { createContext, useContext, type ReactNode } from 'react';
import { getApi, type DataApi } from './index';

const ApiContext = createContext<DataApi | null>(null);

export function ApiProvider({ api, children }: { api?: DataApi; children: ReactNode }) {
  return <ApiContext.Provider value={api ?? getApi()}>{children}</ApiContext.Provider>;
}

export function useApi(): DataApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useApi must be used within ApiProvider');
  return api;
}
