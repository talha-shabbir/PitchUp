import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BarChart3, Building2, Crown, Mail, MapPin, Save, Trash2, UserPlus, Users } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card, Chip, EmptyState, Input, Screen, ScreenHeader, SectionHeader, useToast } from '../../components/ui';
import { addTeamMember, removeTeamMember, updateTeam, type TeamMember } from '../../api/team';
import { getTeamStats, type TeamStats } from '../../api/stats';
import { LeadersCard, TeamRecordCard } from '../../components/stats';
import { useMyTeam } from '../../data/hooks';
import { statText } from '../../lib/stats';
import { PREFERRED_FORMATS, formatLabels } from '../../constants/formats';
import { SKILL_LEVELS, skillLabels } from '../../constants/skills';
import { PLAYER_ROLES, roleLabels, type PlayerRole } from '../../constants/roles';
import { colors, radius, spacing } from '../../theme';

export default function Team() {
  const team = useMyTeam();

  if (team.loading) {
    return (
      <Screen inTabs>
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  if (!team.data) {
    return (
      <Screen inTabs>
        <ScreenHeader title="Team" subtitle="Your squad and team profile." />
        <EmptyState
          icon={Users}
          title="You don't have a team yet"
          message="Create a team to host matches, challenge opponents and build your squad."
          actionLabel="Create team"
          onAction={() => router.push('/create-team')}
        />
      </Screen>
    );
  }

  // keyed by team id so the form starts from the loaded team's values
  return <TeamEditor key={team.data.id} team={team.data} refreshing={team.refreshing} onRefresh={team.refresh} onSaved={team.reload} />;
}

function TeamEditor({
  team: t,
  refreshing,
  onRefresh,
  onSaved,
}: {
  team: any;
  refreshing: boolean;
  onRefresh: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [name, setName] = useState<string>(t.name ?? '');
  const [homeGround, setHomeGround] = useState<string>(t.homeGround ?? '');
  const [city, setCity] = useState<string>(t.city ?? '');
  const [format, setFormat] = useState<string>(t.preferredFormat ?? '');
  const [skill, setSkill] = useState<string>(t.skillLevel ?? '');
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  // straight from the loaded team, so roles changed on a profile show up here
  const members: TeamMember[] = t.members ?? [];
  const [addMode, setAddMode] = useState<'email' | 'name'>('email');
  const [newPlayer, setNewPlayer] = useState('');
  const [newRole, setNewRole] = useState<PlayerRole | ''>('');
  const [adding, setAdding] = useState(false);
  const [stats, setStats] = useState<TeamStats | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setStats(await getTeamStats(t.id));
    } catch {
      setStats(null); // stats are extra; the squad screen still works without them
    }
  }, [t.id]);

  useFocusEffect(
    useCallback(() => {
      void loadStats();
    }, [loadStats]),
  );

  const refreshAll = () => {
    onRefresh();
    void loadStats();
  };

  const save = async () => {
    if (!name.trim()) {
      setNameError('Team name is required');
      return;
    }
    setSaving(true);
    try {
      await updateTeam(t.id, {
        name: name.trim(),
        homeGround: homeGround.trim() || undefined,
        city: city.trim() || undefined,
        preferredFormat: format || undefined,
        skillLevel: skill || undefined,
      });
      toast.success('Team details saved');
      onSaved();
    } catch (err: any) {
      toast.error('Could not save', err.message);
    } finally {
      setSaving(false);
    }
  };

  const addPlayer = async () => {
    const value = newPlayer.trim();
    if (!value) {
      toast.error(addMode === 'email' ? 'Enter an email' : 'Enter a name');
      return;
    }
    setAdding(true);
    try {
      const member = await addTeamMember(t.id, {
        ...(addMode === 'email' ? { email: value } : { name: value }),
        role: newRole || undefined,
      });
      await onSaved();
      setNewPlayer('');
      setNewRole('');
      toast.success('Player added', `${member.name} joined the squad.`);
    } catch (err: any) {
      toast.error('Could not add player', err.message);
    } finally {
      setAdding(false);
    }
  };

  const removePlayer = (member: TeamMember) => {
    Alert.alert('Remove player?', `${member.name} will be removed from ${t.name}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeTeamMember(t.id, member.id);
            await onSaved();
            toast.show('Player removed');
          } catch (err: any) {
            toast.error('Could not remove player', err.message);
          }
        },
      },
    ]);
  };

  return (
    <Screen inTabs refreshing={refreshing} onRefresh={refreshAll}>
      <View style={styles.identity}>
        <Avatar name={t.name} size={64} />
        <View style={styles.identityText}>
          <AppText variant="display" numberOfLines={2}>
            {t.name}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {[t.city, t.preferredFormat ? formatLabels[t.preferredFormat as keyof typeof formatLabels] : null, `${members.length} players`]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        </View>
      </View>

      {/* Record and leaders (module 6.6) */}
      {stats ? (
        <>
          <SectionHeader title="Team record" />
          {stats.record.played === 0 ? (
            <EmptyState icon={BarChart3} title="No completed matches yet" message="Results, totals and top performers appear here after your first finished match." />
          ) : (
            <>
              <TeamRecordCard record={stats.record} />
              {stats.topRunScorers.length ? (
                <LeadersCard
                  title="Top run scorers"
                  unit="runs"
                  leaders={stats.topRunScorers.map((r) => ({
                    ...r,
                    value: String(r.runs),
                    detail: `${r.innings} innings · SR ${statText(r.balls ? (r.runs / r.balls) * 100 : null, 0)}`,
                  }))}
                />
              ) : null}
              {stats.topWicketTakers.length ? (
                <LeadersCard
                  title="Top wicket takers"
                  unit="wkts"
                  leaders={stats.topWicketTakers.map((r) => ({
                    ...r,
                    value: String(r.wickets),
                    detail: `${r.runs} runs · econ ${statText(r.balls ? r.runs / (r.balls / 6) : null)}`,
                  }))}
                />
              ) : null}
            </>
          )}
        </>
      ) : null}

      {/* Squad */}
      <SectionHeader title="Squad" meta={`${members.length} ${members.length === 1 ? 'player' : 'players'}`} />
      <Card padded={false}>
        {members.map((m, i) => {
          const isCaptain = m.userId === t.captainId;
          return (
            <Pressable
              key={m.id}
              // registered players open their career stats; guests have no profile
              disabled={!m.userId}
              onPress={() => m.userId && router.push({ pathname: '/player/[userId]', params: { userId: m.userId } })}
              style={({ pressed }) => [styles.member, i > 0 && styles.memberBorder, pressed && styles.memberPressed]}
            >
              <Avatar name={m.name} photo={m.photo} size={38} />
              <View style={styles.memberInfo}>
                <View style={styles.memberNameRow}>
                  <AppText variant="subheading" numberOfLines={1} style={styles.flexShrink}>
                    {m.name}
                  </AppText>
                  {isCaptain ? <Crown size={14} color={colors.warningText} /> : null}
                </View>
                <AppText variant="caption" color={colors.textMuted}>
                  {m.role ? roleLabels[m.role as PlayerRole] : 'Role not set'}
                </AppText>
              </View>
              {!m.userId ? <Badge label="Guest" /> : null}
              {!isCaptain ? (
                <Pressable onPress={() => removePlayer(m)} hitSlop={10} accessibilityLabel={`Remove ${m.name}`} style={styles.remove}>
                  <Trash2 size={17} color={colors.textSubtle} />
                </Pressable>
              ) : null}
            </Pressable>
          );
        })}
      </Card>

      <Card style={styles.addCard}>
        <AppText variant="subheading">Add a player</AppText>
        <View style={styles.segment}>
          {(['email', 'name'] as const).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => {
                setAddMode(mode);
                setNewPlayer('');
              }}
              style={[styles.segmentItem, addMode === mode && styles.segmentActive]}
            >
              <AppText variant="label" color={addMode === mode ? colors.textDark : colors.textMuted}>
                {mode === 'email' ? 'Registered player' : 'Guest player'}
              </AppText>
            </Pressable>
          ))}
        </View>
        <Input
          icon={addMode === 'email' ? Mail : UserPlus}
          placeholder={addMode === 'email' ? 'player@email.com' : 'Player name'}
          value={newPlayer}
          onChangeText={setNewPlayer}
          autoCapitalize={addMode === 'email' ? 'none' : 'words'}
          keyboardType={addMode === 'email' ? 'email-address' : 'default'}
          hint={addMode === 'email' ? 'Their stats will be tracked on their own profile.' : 'For players without a PitchUp account.'}
        />
        <View style={styles.chips}>
          {PLAYER_ROLES.map((r) => (
            <Chip key={r} label={roleLabels[r]} selected={newRole === r} onPress={() => setNewRole(newRole === r ? '' : r)} />
          ))}
        </View>
        <Button title="Add to squad" icon={UserPlus} onPress={addPlayer} loading={adding} />
      </Card>

      {/* Details */}
      <SectionHeader title="Team details" />
      <Card>
        <Input
          label="Team name"
          required
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (nameError) setNameError(null);
          }}
          error={nameError}
        />
        <Input label="Home ground" icon={MapPin} value={homeGround} onChangeText={setHomeGround} placeholder="Optional" />
        <Input label="City" icon={Building2} value={city} onChangeText={setCity} placeholder="Optional" />
        <AppText variant="label" color={colors.text} style={styles.label}>
          Preferred format
        </AppText>
        <View style={styles.chips}>
          {PREFERRED_FORMATS.map((f) => (
            <Chip key={f} label={formatLabels[f]} selected={format === f} onPress={() => setFormat(f)} />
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
        <Button title="Save changes" icon={Save} onPress={save} loading={saving} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  identityText: { flex: 1, gap: 4 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.sm, paddingVertical: 12 },
  memberBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  memberPressed: { backgroundColor: colors.surface },
  memberInfo: { flex: 1 },
  memberNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flexShrink: { flexShrink: 1 },
  remove: { padding: 4 },
  addCard: { marginTop: spacing.sm - 4 },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.tabTrackBg,
    borderRadius: radius.md,
    padding: 4,
    marginVertical: spacing.sm - 4,
  },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.background },
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
});
