import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Building2, Mail, MapPin, Save, UserPlus, Users } from 'lucide-react-native';
import { AppText, Button, Card, Chip, EmptyState, Input, Screen, ScreenHeader, SectionHeader, useConfirm, useToast } from '../../components/ui';
import { TeamOverview } from '../../components/team/TeamOverview';
import { addTeamMember, removeTeamMember, updateTeam, type Team, type TeamMember } from '../../api/team';
import { useMyTeam, useTeamsPlayingIn, useTeamStats } from '../../data/hooks';
import { PREFERRED_FORMATS, formatLabels } from '../../constants/formats';
import { SKILL_LEVELS, skillLabels } from '../../constants/skills';
import { PLAYER_ROLES, roleLabels, type PlayerRole } from '../../constants/roles';
import { colors, radius, spacing } from '../../theme';

export default function TeamTab() {
  const own = useMyTeam();
  const playingIn = useTeamsPlayingIn();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (own.loading || playingIn.loading) {
    return (
      <Screen inTabs>
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  const reload = async () => {
    await Promise.all([own.reload(), playingIn.reload()]);
  };
  const refresh = () => {
    void own.refresh();
    void playingIn.refresh();
  };
  const refreshing = own.refreshing || playingIn.refreshing;

  // the team they captain comes first
  const teams: Team[] = own.data ? [own.data, ...playingIn.data] : playingIn.data;
  const selected = teams.find((t) => t.id === selectedId) ?? teams[0];
  const error = (own.data ? null : own.error) ?? (teams.length ? null : playingIn.error);

  // a failed request must not look like "you have no team"
  if (error) {
    return (
      <Screen inTabs refreshing={refreshing} onRefresh={refresh}>
        <ScreenHeader title="Team" subtitle="Your squad and team profile." />
        <EmptyState icon={Users} title="Couldn't load your team" message={error} actionLabel="Try again" onAction={reload} />
      </Screen>
    );
  }

  if (!selected) {
    return (
      <Screen inTabs refreshing={refreshing} onRefresh={refresh}>
        <ScreenHeader title="Team" subtitle="Your squad and team profile." />
        <EmptyState
          icon={Users}
          title="You don't have a team yet"
          message="Create a team to host matches and challenge opponents, or ask your captain to add you with your email."
          actionLabel="Create team"
          onAction={() => router.push('/create-team')}
        />
      </Screen>
    );
  }

  const switcher =
    teams.length > 1 ? (
      <View style={styles.switcher}>
        {teams.map((t) => (
          <Chip key={t.id} label={t.name} selected={t.id === selected.id} onPress={() => setSelectedId(t.id)} />
        ))}
      </View>
    ) : null;

  // keyed by team id so each team starts with its own form values and stats
  return selected.id === own.data?.id ? (
    <TeamEditor key={selected.id} team={selected} switcher={switcher} refreshing={refreshing} onRefresh={refresh} onSaved={reload} />
  ) : (
    <PlayerTeam
      key={selected.id}
      team={selected}
      switcher={switcher}
      canCreateTeam={!own.data}
      refreshing={refreshing}
      onRefresh={refresh}
    />
  );
}

// What a player sees: the same team, with nothing to edit.
function PlayerTeam({
  team,
  switcher,
  canCreateTeam,
  refreshing,
  onRefresh,
}: {
  team: Team;
  switcher: React.ReactNode;
  canCreateTeam: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const stats = useTeamStats(team.id);

  const refreshAll = () => {
    onRefresh();
    void stats.reload();
  };

  return (
    <Screen inTabs refreshing={refreshing} onRefresh={refreshAll}>
      {switcher}
      <TeamOverview team={team} stats={stats.data} />
      {canCreateTeam ? (
        <Button title="Create your own team" icon={Users} variant="outline" onPress={() => router.push('/create-team')} style={styles.createOwn} />
      ) : null}
    </Screen>
  );
}

function TeamEditor({
  team: t,
  switcher,
  refreshing,
  onRefresh,
  onSaved,
}: {
  team: Team;
  switcher: React.ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [name, setName] = useState<string>(t.name ?? '');
  const [homeGround, setHomeGround] = useState<string>(t.homeGround ?? '');
  const [city, setCity] = useState<string>(t.city ?? '');
  const [format, setFormat] = useState<string>(t.preferredFormat ?? '');
  const [skill, setSkill] = useState<string>(t.skillLevel ?? '');
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [addMode, setAddMode] = useState<'email' | 'name'>('email');
  const [newPlayer, setNewPlayer] = useState('');
  const [newRole, setNewRole] = useState<PlayerRole | ''>('');
  const [adding, setAdding] = useState(false);
  const stats = useTeamStats(t.id);

  const refreshAll = () => {
    onRefresh();
    void stats.reload();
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

  const removePlayer = async (member: TeamMember) => {
    const yes = await confirm({
      title: 'Remove player?',
      message: `${member.name} will be removed from ${t.name}.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!yes) return;
    try {
      await removeTeamMember(t.id, member.id);
      await onSaved();
      toast.show('Player removed');
    } catch (err: any) {
      toast.error('Could not remove player', err.message);
    }
  };

  return (
    <Screen inTabs refreshing={refreshing} onRefresh={refreshAll}>
      {switcher}
      <TeamOverview team={t} stats={stats.data} onRemovePlayer={removePlayer} />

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
  switcher: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  createOwn: { marginTop: spacing.md },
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
