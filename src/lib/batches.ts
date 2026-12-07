import { useMemo } from 'react';
import * as api from './api';
import { useApi } from './useApi';

/** names of the academy's batches (managed by admins under Batches) */
export function useBatchNames(): string[] {
  const s = useApi(api.getBatches);
  return useMemo(() => (s.data ?? []).map(b => b.name), [s.data]);
}

/** staff.batch "Batch A, Saturday Kids" (or old "Batch B, C") -> ["Batch A", "Saturday Kids"] */
export function batchesOf(value?: string): string[] {
  const out: string[] = [];
  for (const raw of (value ?? '').split(',')) {
    const part = raw.trim();
    if (!part) continue;
    const name = /^[A-Z]$/.test(part) ? `Batch ${part}` : part;
    if (!out.some(n => n.toLowerCase() === name.toLowerCase())) out.push(name);
  }
  return out;
}
export const formatBatches = (names: string[]) => names.join(', ');
