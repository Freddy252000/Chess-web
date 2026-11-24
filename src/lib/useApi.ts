import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';

export interface ApiState<T> { data: T | undefined; error: string | null; loading: boolean; reload: () => void; setData: (d: T) => void }

/** load data on mount (and when deps change); ignores responses from stale requests */
export function useApi<T>(fn: () => Promise<T>, deps: DependencyList = []): ApiState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => {
    const n = ++seq.current;
    setLoading(true);
    setError(null);
    fn().then(d => { if (n === seq.current) setData(d); })
      .catch(e => { if (n === seq.current) setError(e?.message ?? 'Something went wrong'); })
      .finally(() => { if (n === seq.current) setLoading(false); });
  }, deps);

  useEffect(load, [load]);
  return { data, error, loading, reload: load, setData };
}
