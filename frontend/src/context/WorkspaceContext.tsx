import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getErrorMessage } from '../lib/api';
import type { Bucket, DashboardStats, HealthInfo } from '../types';
import { useAuth } from './AuthContext';

interface WorkspaceContextValue {
  buckets: Bucket[];
  stats: DashboardStats | null;
  health: HealthInfo | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getHealth()
      .then((info) => {
        if (active) setHealth(info);
      })
      .catch(() => {
        /* health hanya informasi tambahan */
      });
    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!user) {
      setBuckets([]);
      setStats(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [bucketResponse, statsResponse] = await Promise.all([
        api.get<{ items: Bucket[] }>('/buckets'),
        api.get<DashboardStats>('/stats'),
      ]);
      setBuckets(bucketResponse.items);
      setStats(statsResponse);
      setError(null);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ buckets, stats, health, loading, error, refresh }),
    [buckets, stats, health, loading, error, refresh],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace harus dipakai di dalam WorkspaceProvider.');
  return context;
}
