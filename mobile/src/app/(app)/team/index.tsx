// My team (client request, 15 Dec 2026): the master supplier's main login adds
// up to three sub-users (accountant, yard manager, store keeper ...). They sign
// in with their own user ID and record into the same books; every entry shows
// who entered it. Only the main login sees this screen.
import { router } from 'expo-router';
import { View } from 'react-native';

import { AddUser, Line, teamStyles as s, UserCard } from '@/components/team-cards';
import { Back, ErrorBox, LinkArrow, Loading, Note, PageHead, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { useI18n } from '@/lib/i18n';
import { mobileText, type Team, type TeamUser } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function TeamScreen() {
  const { me } = useSession();
  const { t } = useI18n();
  const owner = me?.kind === 'supplier' && me.owner !== false;
  const { data, error, loading, reload, setData } = useLoad<Team>(owner ? '/me/team' : null);
  if (!owner) return <Screen><Back onPress={() => router.back()} /><Note tone="bad">{t('Only the main login can manage the team.')}</Note></Screen>;
  const active = data?.users.filter(u => u.active).length ?? 0;
  const put = (u: TeamUser) => setData(d => d && { ...d, users: d.users.map(x => (x.id === u.id ? u : x)) });

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data} gap={14}>
      <Back onPress={() => router.back()} />
      <PageHead title={t('My team')} sub={t('Up to {n} more people can sign in for your business. Everything they record shows in your books, with their name.', { n: data?.max ?? 3 })} />
      <ErrorBox>{error}</ErrorBox>
      {!data ? <Loading /> : (
        <>
          {data.owner ? (
            <View style={s.card}>
              <T size={16} w={700} style={s.name}>{data.owner.name}  <T size={13} color={C.muted}>({t('Main login')})</T></T>
              <Line k={t('User ID')}><T mono size={14}>{data.owner.login}</T></Line>
              <Line k={t('Mobile')}><T mono size={14}>{mobileText(data.owner.mobile)}</T></Line>
            </View>
          ) : null}
          {data.users.map(u => <UserCard key={u.id} u={u} base="/me/team" onChange={put} />)}
          {active < data.max ? <AddUser base="/me/team" left={data.max - active} onAdded={u => setData(d => d && { ...d, users: [...d.users, u] })} />
            : <Note>{t('You have {n} sub-users. Switch one off to add someone else.', { n: data.max })}</Note>}
          <LinkArrow label={t('Team activity')} onPress={() => router.push('/team/activity')} />
          <LinkArrow label={t('Audit trail')} onPress={() => router.push('/team/audit')} />
        </>
      )}
    </Screen>
  );
}
