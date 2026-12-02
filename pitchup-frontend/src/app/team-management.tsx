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
import { getMyTeam, updateTeam } from '../api/team';
import { PREFERRED_FORMATS } from '../constants/formats';
import { colors, radius, spacing, typography } from '../theme';

export default function TeamManagement() {
  const [team, setTeam] = useState<any>(null);
  const [name, setName] = useState('');
  const [homeGround, setHomeGround] = useState('');
  const [city, setCity] = useState('');
  const [format, setFormat] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadTeam = useCallback(async () => {
    try {
      const data = await getMyTeam();
      setTeam(data);
      setName(data?.name ?? '');
      setHomeGround(data?.homeGround ?? '');
      setCity(data?.city ?? '');
      setFormat(data?.preferredFormat ?? '');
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
      setTeam(updated);
      Alert.alert('Saved', 'Your team details have been updated.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update your team');
    } finally {
      setSaving(false);
    }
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
  emptyTitle: { ...typography.body, color: colors.textDark },
});
