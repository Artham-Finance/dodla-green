import { router, Stack, useLocalSearchParams } from 'expo-router';
import { notify } from '@/lib/notify';
import { useState } from 'react';
import {Pressable, Text, View} from 'react-native';

import { DocThumb } from '@/components/doc-thumb';
import { Btn, Card, ErrorBox, Field, H1, KV, Loading, Muted, Screen, StatusBadge, SumRow } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { can } from '@/lib/perm';
import { dateText, dateTimeText, mobileText, type SupplierDetail, type SupplierStatus } from '@/lib/types';
import type { Books, FarmerRow } from '@/lib/books';
import { inr, lakhs } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

// What a decide role may do from each status (backend TRANSITIONS).
const ACTIONS: Record<SupplierStatus, { to: 'Active' | 'Rejected' | 'Suspended'; label: string; kind: 'good' | 'bad'; noteOptional?: boolean }[]> = {
  Pending: [{ to: 'Active', label: 'Approve', kind: 'good', noteOptional: true }, { to: 'Rejected', label: 'Reject', kind: 'bad' }],
  Active: [{ to: 'Suspended', label: 'Put on hold', kind: 'bad' }],
  Suspended: [{ to: 'Active', label: 'Reactivate', kind: 'good' }],
  Rejected: [],
};

export default function SupplierPage() {
  const c = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, token } = useSession();
  const { data: s, error, loading, reload, setData } = useLoad<SupplierDetail>(`/suppliers/${id}`);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [actErr, setActErr] = useState('');
  const [pw, setPw] = useState('');

  if (!s) return <Screen>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;

  async function decide(to: string, noteOptional?: boolean) {
    if (!noteOptional && !note.trim()) { setActErr('Add a note. It is kept in the supplier’s history.'); return; }
    setBusy(to); setActErr('');
    try { setData(await api<SupplierDetail>(`/suppliers/${s!.id}/status`, { body: { status: to, note: note.trim() }, token })); setNote(''); }
    catch (e) { setActErr((e as Error).message); }
    finally { setBusy(''); }
  }
  async function resetPw() {
    setBusy('pw'); setActErr('');
    try {
      await api(`/suppliers/${s!.id}/password`, { body: { password: pw }, token });
      setPw(''); notify('Password reset', `Share the new password with ${s!.contact || s!.name} directly. They are signed out on their other devices.`);
      reload();
    } catch (e) { setActErr((e as Error).message); } finally { setBusy(''); }
  }

  const actions = can(me, 'decide') ? ACTIONS[s.status] : [];
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Stack.Screen options={{ title: s.code }} />
      <View style={{ gap: 6 }}>
        <H1>{s.name}</H1>
        <StatusBadge status={s.status} />
      </View>

      {actions.length ? (
        <Card title="Decision">
          <Field label="Note" hint={s.status === 'Pending' ? 'needed to reject' : 'kept in the history'} value={note} onChangeText={setNote} multiline />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {actions.map(a => <View key={a.to} style={{ flex: 1 }}><Btn label={a.label} kind={a.kind} busy={busy === a.to} disabled={!!busy} onPress={() => decide(a.to, a.noteOptional)} /></View>)}
          </View>
          <ErrorBox>{actErr}</ErrorBox>
        </Card>
      ) : null}

      {s.status === 'Active' || s.status === 'Suspended' ? <SupplierBooks sid={s.id} /> : null}

      <Card title="Business">
        <KV k="Trade name" v={s.tradeName} />
        <KV k="Contact" v={s.contact} />
        <KV k="Mobile" v={mobileText(s.mobile)} />
        <KV k="Address" v={[s.address, s.city, s.district, s.state].filter(Boolean).join(', ')} />
        <KV k="GSTIN" v={s.gstin} />
        <KV k="PAN" v={s.pan} />
        <KV k="Sign-in ID" v={s.login} />
        <KV k="Registered" v={`${dateText(s.joinedAt)} · ${s.selfRegistered ? 'in the app' : 'by Dodla'}`} />
      </Card>

      <Card title="Bank account">
        <KV k="Bank" v={s.bank.name} />
        <KV k="Account" v={s.bank.acctLast4 ? `•••• ${s.bank.acctLast4}` : null} />
        <KV k="IFSC" v={s.bank.ifsc} />
        <KV k="Holder" v={s.bank.holder} />
      </Card>

      <Card title="Documents">
        {s.documents === null ? <Muted>Your role cannot see KYC documents.</Muted>
          : s.documents.length === 0 ? <Muted>No documents yet.</Muted>
          : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{s.documents.map(d => <DocThumb key={d.id} doc={d} />)}</View>}
      </Card>

      <Card title="History">
        {s.history.slice().reverse().map((h, i) => (
          <View key={i} style={{ gap: 2, paddingBottom: 8, borderBottomWidth: i < s.history.length - 1 ? 0.5 : 0, borderColor: c.line }}>
            <Text style={{ color: c.ink, fontWeight: '700' }}>{h.status}<Text style={{ color: c.muted, fontWeight: '400' }}> · {h.by}</Text></Text>
            <Muted small>{dateTimeText(h.at)}</Muted>
            {h.note ? <Text style={{ color: c.ink }}>{h.note}</Text> : null}
          </View>
        ))}
      </Card>

      {can(me, 'master') ? (
        <Card title="Reset password">
          <Muted small>{s.canSignIn ? 'Set a new password and share it with the supplier directly.' : 'This supplier has no password yet. Set one so they can sign in.'}</Muted>
          <Field label="New password" hint="at least 8 characters" value={pw} onChangeText={setPw} autoCapitalize="none" autoCorrect={false} />
          <Btn label="Set password" kind="ghost" onPress={resetPw} busy={busy === 'pw'} disabled={pw.length < 8 || !!busy} />
        </Card>
      ) : null}
    </Screen>
  );
}

// The supplier's books for Dodla (web app supplier sheet): fund position,
// the settlement position, farmers; and the money actions by role.
function SupplierBooks({ sid }: { sid: number }) {
  const c = usePalette();
  const { me } = useSession();
  const { data: b } = useLoad<Books>(`/suppliers/${sid}/books`);
  const { data: farmers } = useLoad<FarmerRow[]>(`/farmers?supplierId=${sid}`);
  if (!b) return <Loading />;
  const f = b.fundsInHand, net = b.account.net;
  return (
    <>
      <Card title="Fund position">
        <SumRow k="Funds disbursed" v={f.received} />
        <SumRow sign="−" k="Distributed to farmers" v={f.givenToFarmers} />
        {f.ownExpenses ? <SumRow sign="−" k="Own expenses" v={f.ownExpenses} /> : null}
        <SumRow k="Available balance" v={f.available} strong />
      </Card>
      <Card title="Settlement">
        <SumRow k="Accepted supply" v={b.account.accepted} />
        <SumRow sign="−" k="Funds and settlements paid" v={b.account.funds + b.account.paid} />
        {b.account.repd ? <SumRow sign="+" k="Repaid to Dodla" v={b.account.repd} /> : null}
        {b.account.adjCr || b.account.adjDr ? <SumRow sign="±" k="Adjustments" v={b.account.adjCr - b.account.adjDr} /> : null}
        <Text style={{ color: net > 0 ? c.amber : c.ink, fontWeight: '800', fontSize: 16, paddingTop: 4 }}>{b.account.position}</Text>
        {b.account.pendN ? <Muted small>{b.account.pendN} invoice(s) waiting · {inr(b.account.pendVal)}</Muted> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {can(me, 'pay') ? <Btn small label="Send funds" onPress={() => router.push({ pathname: '/suppliers/fund', params: { sid: String(sid), kind: 'advance' } })} /> : null}
          {can(me, 'pay') && net > 0 ? <Btn small kind="ghost" label="Pay settlement" onPress={() => router.push({ pathname: '/suppliers/fund', params: { sid: String(sid), kind: 'settlement' } })} /> : null}
          {can(me, 'decide') ? <Btn small kind="ghost" label="Adjustment" onPress={() => router.push({ pathname: '/suppliers/adjust', params: { sid: String(sid) } })} /> : null}
        </View>
      </Card>
      <Card title={`Farmers · ${b.farmers.count}`}>
        <Muted small>Advances outstanding {lakhs(b.farmers.advanceOutstanding)} · payable to farmers {lakhs(b.farmers.payableToFarmers)}</Muted>
        {(farmers ?? []).map(x => (
          <Pressable key={x.id} onPress={() => router.push(`/suppliers/farmer/${x.id}`)} accessibilityRole="button"
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
            <Text style={{ color: c.ink }}>{x.name} <Text style={{ color: c.muted }}>· {x.code}</Text></Text>
            <Text style={{ color: x.payable ? c.amber : c.ink }}>{x.outstanding ? inr(x.outstanding) : x.payable ? inr(x.payable) + ' payable' : '₹0'} ›</Text>
          </Pressable>
        ))}
      </Card>
    </>
  );
}
