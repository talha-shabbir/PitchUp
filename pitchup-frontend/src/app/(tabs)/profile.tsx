import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { History, LogOut, Phone, Save } from 'lucide-react-native';
import { AppText, Badge, Button, Card, Chip, EmptyState, Input, Screen, SectionHeader, useConfirm, useToast } from '../../components/ui';
import { getMyProfile, updateMyProfile } from '../../api/user';
import { getMatchHistory, type MatchHistoryItem } from '../../api/match';
import { getMyStats, type PlayerStats } from '../../api/stats';
import { CityField } from '../../components/city/CityField';
import { CareerStats } from '../../components/stats';
import { ProfilePhoto } from '../../components/profile/ProfilePhoto';
import { clearToken } from '../../storage/token';
import { STATUS_LABEL, STATUS_TONE } from '../../constants/matchStatus';
import { PREFERRED_FORMATS, formatLabels } from '../../constants/formats';
import { SKILL_LEVELS, skillLabels } from '../../constants/skills';
import { PLAYER_ROLES, roleLabels } from '../../constants/roles';
import { formatDate, formatName } from '../../lib/format';
import { colors, spacing } from '../../theme';

export default function Profile() {
  const toast = useToast();
  const confirm = useConfirm();
  const [profile, setProfile] = useState<any>(null);
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [role, setRole] = useState('');
  const [skill, setSkill] = useState('');
  const [format, setFormat] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, h, st] = await Promise.all([
        getMyProfile(),
        getMatchHistory().catch(() => []),
        getMyStats().catch(() => null),
      ]);
      setProfile(p);
      setHistory(h);
      setStats(st);
      setRole(p?.role ?? '');
      setSkill(p?.skillLevel ?? '');
      setFormat(p?.preferredFormat ?? '');
      setCity(p?.city ?? '');
      setPhone(p?.phone ?? '');
    } catch (err: any) {
      toast.error('Could not load profile', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const save = async () => {
    setSaving(true);
    setPhoneError(null);
    try {
      const updated = await updateMyProfile({
        role: role || undefined,
        skillLevel: skill || undefined,
        preferredFormat: format || undefined,
        city: city || undefined,
        phone: phone.trim() || undefined,
      });
      setProfile((p: any) => ({ ...p, ...updated }));
      setCity(updated.city ?? '');
      toast.success('Profile saved');
    } catch (err: any) {
      if (String(err.message).toLowerCase().includes('phone')) setPhoneError(err.message);
      else toast.error('Could not save', err.message);
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    const yes = await confirm({
      title: 'Log out?',
      message: 'You will need to sign in again to use PitchUp.',
      confirmLabel: 'Log out',
      danger: true,
    });
    if (!yes) return;
    await clearToken();
    router.replace('/login');
  };

  if (loading) {
    return (
      <Screen inTabs>
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  const summary = [profile?.role ? roleLabels[profile.role as keyof typeof roleLabels] : null, profile?.city].filter(Boolean).join(' · ');

  return (
    <Screen
      inTabs
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
    >
      <View style={styles.identity}>
        <ProfilePhoto
          name={profile?.name ?? '?'}
          photo={profile?.photo ?? null}
          onChange={(photo) => setProfile((p: any) => ({ ...p, photo }))}
        />
        <View style={styles.identityText}>
          <AppText variant="display" numberOfLines={1}>
            {profile?.name}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            {summary || profile?.email}
          </AppText>
        </View>
      </View>

      <View style={styles.stats}>
        <MiniStat value={stats?.matches ?? 0} label="Matches" />
        <MiniStat value={stats?.batting.runs ?? 0} label="Runs" />
        <MiniStat value={stats?.bowling.wickets ?? 0} label="Wickets" />
        <MiniStat value={profile?.skillLevel ? skillLabels[profile.skillLevel as keyof typeof skillLabels] : '—'} label="Level" />
      </View>

      {stats ? <CareerStats stats={stats} emptyMessage="Your batting and bowling stats appear here after your first completed match." /> : null}

      <SectionHeader title="Match history" meta={history.length ? `${history.length} total` : undefined} />
      {history.length === 0 ? (
        <EmptyState icon={History} title="No matches yet" message="Matches you play for any of your teams will appear here." />
      ) : (
        <Card padded={false}>
          {history.map((m, i) => (
            <Pressable
              key={m.id}
              // finished matches open their scorecard
              disabled={m.status !== 'COMPLETED'}
              onPress={() => router.push({ pathname: '/match/[id]/scorecard', params: { id: m.id } })}
              style={({ pressed }) => [styles.historyRow, i > 0 && styles.border, pressed && styles.pressed]}
            >
              <View style={styles.flex}>
                <AppText variant="subheading" numberOfLines={1}>
                  vs {m.opponent.name}
                </AppText>
                <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
                  {formatDate(m.matchDateTime)} · {formatName(m.format)} · for {m.myTeam.name}
                </AppText>
              </View>
              <Badge label={STATUS_LABEL[m.status]} tone={STATUS_TONE[m.status]} />
            </Pressable>
          ))}
        </Card>
      )}

      <SectionHeader title="Player details" />
      <Card>
        <AppText variant="label" color={colors.text} style={styles.label}>
          Playing role
        </AppText>
        <View style={styles.chips}>
          {PLAYER_ROLES.map((r) => (
            <Chip key={r} label={roleLabels[r]} selected={role === r} onPress={() => setRole(r)} />
          ))}
        </View>
        <AppText variant="label" color={colors.text} style={styles.label}>
          Skill level
        </AppText>
        <View style={styles.chips}>
          {SKILL_LEVELS.map((s) => (
            <Chip key={s} label={skillLabels[s]} selected={skill === s} onPress={() => setSkill(s)} />
          ))}
        </View>
        <AppText variant="label" color={colors.text} style={styles.label}>
          Preferred format
        </AppText>
        <View style={styles.chips}>
          {PREFERRED_FORMATS.map((f) => (
            <Chip key={f} label={formatLabels[f]} selected={format === f} onPress={() => setFormat(f)} />
          ))}
        </View>
        <CityField value={city} onChange={setCity} />
        <Input
          label="Phone number"
          icon={Phone}
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            if (phoneError) setPhoneError(null);
          }}
          placeholder="+92 300 1234567"
          keyboardType="phone-pad"
          error={phoneError}
          hint="Shared with the opposing captain once a match is arranged."
        />
        <Button title="Save changes" icon={Save} onPress={save} loading={saving} />
      </Card>

      <View style={styles.account}>
        <AppText variant="caption" color={colors.textMuted} align="center">
          Signed in as {profile?.email}
        </AppText>
        <Button title="Log out" icon={LogOut} variant="danger" onPress={logout} />
      </View>
    </Screen>
  );
}

function MiniStat({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={styles.stat}>
      <AppText variant="heading" numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  identityText: { flex: 1, gap: 4 },
  stats: {
    flexDirection: 'row',
    marginTop: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.sm, paddingVertical: 12 },
  border: { borderTopWidth: 1, borderTopColor: colors.divider },
  pressed: { backgroundColor: colors.surface },
  flex: { flex: 1 },
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  account: { marginTop: spacing.md, gap: spacing.sm - 4 },
});
