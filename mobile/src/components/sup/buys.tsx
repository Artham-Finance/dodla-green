// Items bought from farmers (prototype sBuys / sBuysMon, 1 Dec): the Material
// and Farmer filters are shared by the summary and the month page, as in the
// web app, and kept while the app is open.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Select } from '@/components/ui';
import type { FarmerRow, Line } from '@/lib/books';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export interface Bought { id: number; date: string; value: number; kg: number; remarks: string | null; farmerId: number; farmer: string; farmerCode: string; lines: Line[] }

let shared = { mat: '', farm: '' };
export function useBuyFilters() {
  const [f, setF] = useState(shared);
  useFocusEffect(useCallback(() => { setF(shared); }, []));
  const set = (p: Partial<typeof shared>) => { shared = { ...shared, ...p }; setF(shared); };
  return { ...f, set };
}

// the part of a purchase that counts under the material filter
export const part = (x: Bought, mat: string, k: 'kg' | 'value') =>
  mat ? x.lines.filter(l => l.materialId === mat).reduce((a, l) => a + ((k === 'kg' ? l.kg : l.value) ?? 0), 0) : x[k];

export function BuyPicks({ mat, farm, set }: { mat: string; farm: string; set: (p: { mat?: string; farm?: string }) => void }) {
  const { t } = useI18n();
  const { data: m } = useLoad<Masters>('/masters');
  const { data: fs } = useLoad<FarmerRow[]>('/farmers');
  return (
    <View style={{ gap: 8 }}>
      <Select value={mat} onChange={v => set({ mat: v })} placeholder={t('Material')}
        options={[{ value: '', label: t('All materials') }, ...(m?.materials ?? []).map(x => ({ value: x.id, label: t(x.en) }))]} />
      <Select value={farm} onChange={v => set({ farm: v })} placeholder={t('Farmer')}
        options={[{ value: '', label: t('All farmers') }, ...(fs ?? []).map(x => ({ value: String(x.id), label: `${x.name} · ${x.code}` }))]} />
    </View>
  );
}
