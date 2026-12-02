import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  addTeamMember,
  getMyTeam,
  removeTeamMember,
  updateTeam,
  type TeamMember,
} from '../api/team';
import { PREFERRED_FORMATS } from '../constants/formats';
import { PLAYER_ROLES, roleLabels, type PlayerRole } from '../constants/roles';
import { colors, radius, spacing, typography } from '../theme';

export default function TeamManagement() {
  const [team, setTeam] = useState<any>(null);
  const [name, setName] = useState('');
  const [homeGround, setHomeGround] = useState('');
  const [city, setCity] = useState('');
  const [format, setFormat] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [addMode, setAddMode] = useState<'email' | 'name'>('email');
  const [newPlayer, setNewPlayer] = useState('');
  const [newRole, setNewRole] = useState<PlayerRole | ''>('');
  const [adding, setAdding] = useState(false);

  const loadTeam = useCallback(async () => {
    try {
      const data = await getMyTeam();
      setTeam(data);
      setName(data?.name ?? '');
      setHomeGround(data?.homeGround ?? '');
      setCity(data?.city ?? '');
      setFormat(data?.preferredFormat ?? '');
      setMembers(data?.members ?? []);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to load your team');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const task = setTimeout(() => {
      void loadTeam();
    }, 0);
    return () => clearTimeout(task);
  }, [loadTeam]);

  const handleSave = async () => {
    if (!team) return;
    if (!name.trim()) {
      Alert.alert('Missing name', 'Team name is required.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateTeam(team.id, {
        name: name.trim(),
        homeGround: homeGround.trim() || undefined,
        city: city.trim() || undefined,
        preferredFormat: format || undefined,
      });
      setTeam((prev: any) => ({ ...prev, ...updated }));
      Alert.alert('Saved', 'Your team details have been updated.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update your team');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPlayer = async () => {
    if (!team) return;
    const value = newPlayer.trim();
    if (!value) {
      Alert.alert('Missing details', addMode === 'email' ? 'Enter the player\'s email.' : 'Enter the player\'s name.');
      return;
    }
    setAdding(true);
    try {
      const member = await addTeamMember(team.id, {
        ...(addMode === 'email' ? { email: value } : { name: value }),
        role: newRole || undefined,
      });
      setMembers((prev) => [...prev, member]);
      setNewPlayer('');
      setNewRole('');
    } catch (error: any) {
      Alert.alert('Could not add player', error.message || 'Something went wrong');
    } finally {
      setAdding(false);
    }
  };

  const handleRemovePlayer = (member: TeamMember) => {
    Alert.alert('Remove player', `Remove ${member.name} from ${team?.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeTeamMember(team.id, member.id);
            setMembers((prev) => prev.filter((m) => m.id !== member.id));
          } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to remove player');
          }
        },
      },
    ]);
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  if (!team) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyTitle}>You do not have a team yet.</Text>
        <TouchableOpacity style={styles.button} onPress={() => router.replace('/create-team')}>
          <Text style={styles.buttonText}>Create Team</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <TouchableOpacity onPress={() => router.back()}><Text style={styles.back}>← Back</Text></TouchableOpacity>
      <Text style={styles.title}>Manage Your Team</Text>
      <Text style={styles.subtitle}>Update the details opponents see.</Text>

      <Text style={styles.label}>Team Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />
      <Text style={styles.label}>Home Ground</Text>
      <TextInput style={styles.input} value={homeGround} onChangeText={setHomeGround} placeholder="Optional" placeholderTextColor={colors.textMuted} />
      <Text style={styles.label}>City</Text>
      <TextInput style={styles.input} value={city} onChangeText={setCity} placeholder="Optional" placeholderTextColor={colors.textMuted} />
      <Text style={styles.label}>Preferred Format</Text>
      <View style={styles.options}>
        {PREFERRED_FORMATS.map((item) => (
          <TouchableOpacity key={item} style={[styles.option, format === item && styles.optionActive]} onPress={() => setFormat(item)}>
            <Text style={[styles.optionText, format === item && styles.optionTextActive]}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity style={[styles.button, saving && styles.disabled]} onPress={handleSave} disabled={saving}>
        <Text style={styles.buttonText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
      </TouchableOpacity>

      <Text style={[styles.title, styles.sectionTitle]}>Squad ({members.length})</Text>
      <Text style={styles.subtitle}>Players available for scoring in your matches.</Text>

      {members.map((member) => {
        const isCaptain = member.userId === team.captainId;
        return (
          <View key={member.id} style={styles.memberRow}>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>
                {member.name}
                {isCaptain ? '  (C)' : ''}
              </Text>
              <Text style={styles.memberMeta}>
                {member.role ? roleLabels[member.role as PlayerRole] : 'Role not set'}
                {member.userId ? '' : ' · Not registered'}
              </Text>
            </View>
            {!isCaptain && (
              <TouchableOpacity onPress={() => handleRemovePlayer(member)} hitSlop={8}>
                <Text style={styles.removeText}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}

      <Text style={styles.label}>Add Player</Text>
      <View style={styles.options}>
        {(['email', 'name'] as const).map((mode) => (
          <TouchableOpacity
            key={mode}
            style={[styles.option, addMode === mode && styles.optionActive]}
            onPress={() => {
              setAddMode(mode);
              setNewPlayer('');
            }}
          >
            <Text style={[styles.optionText, addMode === mode && styles.optionTextActive]}>
              {mode === 'email' ? 'Registered (email)' : 'Unregistered (name)'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput
        style={[styles.input, styles.addInput]}
        value={newPlayer}
        onChangeText={setNewPlayer}
        placeholder={addMode === 'email' ? 'player@email.com' : 'Player name'}
        placeholderTextColor={colors.textMuted}
        autoCapitalize={addMode === 'email' ? 'none' : 'words'}
        keyboardType={addMode === 'email' ? 'email-address' : 'default'}
      />
      <View style={[styles.options, styles.wrap]}>
        {PLAYER_ROLES.map((item) => (
          <TouchableOpacity
            key={item}
            style={[styles.option, styles.roleOption, newRole === item && styles.optionActive]}
            onPress={() => setNewRole(newRole === item ? '' : item)}
          >
            <Text style={[styles.optionText, newRole === item && styles.optionTextActive]}>{roleLabels[item]}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity style={[styles.button, adding && styles.disabled]} onPress={handleAddPlayer} disabled={adding}>
        <Text style={styles.buttonText}>{adding ? 'Adding...' : 'Add to Squad'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.sm, paddingBottom: spacing.xl, backgroundColor: colors.screenBg, flexGrow: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, backgroundColor: colors.screenBg },
  back: { color: colors.primary, fontWeight: '700', marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 28, color: colors.textDark },
  subtitle: { ...typography.subtitle, color: colors.textMuted, marginBottom: spacing.md },
  label: { ...typography.label, color: colors.textDark, marginTop: spacing.sm, marginBottom: spacing.xs },
  input: { height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.default, paddingHorizontal: spacing.sm, color: colors.textDark, backgroundColor: colors.background },
  options: { flexDirection: 'row', gap: spacing.xs },
  option: { flex: 1, paddingVertical: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, alignItems: 'center' },
  optionActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  optionText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  optionTextActive: { color: colors.primaryDark, fontWeight: '800' },
  button: { marginTop: spacing.lg, height: 54, borderRadius: radius.default, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.6 },
  buttonText: { ...typography.button, color: colors.background },
  sectionTitle: { fontSize: 22, marginTop: spacing.xl },
  memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: spacing.sm, marginBottom: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.default, backgroundColor: colors.background },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 15, fontWeight: '700', color: colors.textDark },
  memberMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  removeText: { color: colors.error, fontWeight: '700', fontSize: 13 },
  addInput: { marginTop: spacing.xs, marginBottom: spacing.xs },
  wrap: { flexWrap: 'wrap' },
  roleOption: { flex: 0, flexBasis: '48%', flexGrow: 1 },
  emptyTitle: { ...typography.body, color: colors.textDark },
});
