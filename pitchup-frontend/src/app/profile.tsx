import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { getMyProfile, updateMyProfile } from '../api/user';
import { getMatchHistory, type MatchHistoryItem } from '../api/match';
import { STATUS_BADGE, STATUS_LABEL } from '../constants/matchStatus';
import { PREFERRED_FORMATS } from '../constants/formats';
import { colors, radius, spacing, typography } from '../theme';

const ROLES = ['BATSMAN', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER'];
const SKILL_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'PROFESSIONAL'];

export default function Profile() {
  const [profile, setProfile] = useState<any>(null);
  const [role, setRole] = useState('');
  const [skillLevel, setSkillLevel] = useState('');
  const [format, setFormat] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const data = await getMyProfile();
      setProfile(data);
      setRole(data?.role ?? '');
      setSkillLevel(data?.skillLevel ?? '');
      setFormat(data?.preferredFormat ?? '');
      setCity(data?.city ?? '');
      setPhone(data?.phone ?? '');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to load your profile');
    } finally {
      setLoading(false);
    }
    try {
      setHistory(await getMatchHistory());
      setHistoryError(null);
    } catch (error: any) {
      setHistoryError(error.message || 'Failed to load match history');
    }
  }, []);

  useEffect(() => {
    const task = setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => clearTimeout(task);
  }, [loadProfile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateMyProfile({ role: role || undefined, skillLevel: skillLevel || undefined, preferredFormat: format || undefined, city: city.trim() || undefined, phone: phone.trim() || undefined });
      setProfile({ ...profile, ...updated });
      Alert.alert('Saved', 'Your profile has been updated.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update your profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /></View>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <TouchableOpacity onPress={() => router.back()}><Text style={styles.back}>← Back</Text></TouchableOpacity>
      <Text style={styles.title}>Your Profile</Text>
      <Text style={styles.identity}>{profile?.name} · {profile?.email}</Text>
      <Text style={styles.label}>Role</Text>
      <View style={styles.options}>{ROLES.map((item) => <Choice key={item} value={item} selected={role === item} onPress={setRole} />)}</View>
      <Text style={styles.label}>Skill Level</Text>
      <View style={styles.options}>{SKILL_LEVELS.map((item) => <Choice key={item} value={item} selected={skillLevel === item} onPress={setSkillLevel} />)}</View>
      <Text style={styles.label}>Preferred Format</Text>
      <View style={styles.options}>{PREFERRED_FORMATS.map((item) => <Choice key={item} value={item} selected={format === item} onPress={setFormat} />)}</View>
      <Text style={styles.label}>City</Text>
      <TextInput style={styles.input} value={city} onChangeText={setCity} placeholder="Optional" placeholderTextColor={colors.textMuted} />
      <Text style={styles.label}>Phone Number</Text>
      <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="+92 300 1234567" placeholderTextColor={colors.textMuted} keyboardType="phone-pad" />
      <Text style={styles.hint}>Shared with the opposing captain once a match is arranged.</Text>
      <TouchableOpacity style={[styles.button, saving && styles.disabled]} onPress={handleSave} disabled={saving}>
        <Text style={styles.buttonText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
      </TouchableOpacity>

      <Text style={[styles.title, styles.sectionTitle]}>Match History</Text>
      {historyError ? (
        <Text style={styles.hint}>{historyError}</Text>
      ) : history.length === 0 ? (
        <Text style={styles.hint}>No matches yet. Matches you play for any of your teams will show up here.</Text>
      ) : (
        history.map((m) => (
          <View key={m.id} style={styles.historyRow}>
            <View style={styles.historyInfo}>
              <Text style={styles.historyTeams}>{m.myTeam.name} vs {m.opponent.name}</Text>
              <Text style={styles.historyMeta}>
                {new Date(m.matchDateTime).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                {' · '}{m.ground}{m.format ? ` · ${m.format === 'TAPE_BALL' ? 'Tape Ball' : m.format}` : ''}
              </Text>
            </View>
            <Text style={[styles.badge, { backgroundColor: STATUS_BADGE[m.status].bg, color: STATUS_BADGE[m.status].text }]}>
              {STATUS_LABEL[m.status]}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function Choice({ value, selected, onPress }: { value: string; selected: boolean; onPress: (value: string) => void }) {
  return <TouchableOpacity style={[styles.option, selected && styles.optionActive]} onPress={() => onPress(value)}><Text style={[styles.optionText, selected && styles.optionTextActive]}>{value}</Text></TouchableOpacity>;
}

const styles = StyleSheet.create({
  container: { padding: spacing.sm, paddingBottom: spacing.xl, backgroundColor: colors.screenBg, flexGrow: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.screenBg },
  back: { color: colors.primary, fontWeight: '700', marginBottom: spacing.md },
  title: { ...typography.title, fontSize: 28, color: colors.textDark },
  identity: { color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.sm },
  label: { ...typography.label, color: colors.textDark, marginTop: spacing.sm, marginBottom: spacing.xs },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  option: { paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.background },
  optionActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  optionText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  optionTextActive: { color: colors.primaryDark, fontWeight: '800' },
  input: { height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.default, paddingHorizontal: spacing.sm, color: colors.textDark, backgroundColor: colors.background },
  button: { marginTop: spacing.lg, height: 54, borderRadius: radius.default, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.6 },
  hint: { color: colors.textMuted, fontSize: 12, marginTop: spacing.xs },
  sectionTitle: { fontSize: 22, marginTop: spacing.xl, marginBottom: spacing.xs },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm, marginBottom: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.default, backgroundColor: colors.background },
  historyInfo: { flex: 1 },
  historyTeams: { fontSize: 15, fontWeight: '700', color: colors.textDark },
  historyMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  badge: { borderRadius: 6, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 3, fontSize: 10, fontWeight: '800' },
  buttonText: { ...typography.button, color: colors.background },
});
