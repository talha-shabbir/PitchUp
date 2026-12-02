import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { getMyProfile, updateMyProfile } from '../api/user';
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
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to load your profile');
    } finally {
      setLoading(false);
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
      const updated = await updateMyProfile({ role: role || undefined, skillLevel: skillLevel || undefined, preferredFormat: format || undefined, city: city.trim() || undefined });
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
      <TouchableOpacity style={[styles.button, saving && styles.disabled]} onPress={handleSave} disabled={saving}>
        <Text style={styles.buttonText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
      </TouchableOpacity>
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
  buttonText: { ...typography.button, color: colors.background },
});
