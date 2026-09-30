import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { colors, spacing, radius, typography } from '../theme';
import { createTeam } from '../api/team';
import { PREFERRED_FORMATS } from '../constants/formats';

export default function CreateTeam() {
  const [name, setName] = useState('');
  const [homeGround, setHomeGround] = useState('');
  const [city, setCity] = useState('');
  const [format, setFormat] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert('Missing name', 'Team name is required.');
      return;
    }
    setLoading(true);
    try {
      await createTeam({
        name: name.trim(),
        homeGround: homeGround.trim() || undefined,
        city: city.trim() || undefined,
        preferredFormat: format || undefined,
      });
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create team');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Create Your Team</Text>

      <Text style={styles.label}>Team Name *</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Islamabad Wolves"
        placeholderTextColor={colors.textMuted}
      />

      <Text style={styles.label}>Home Ground</Text>
      <TextInput
        style={styles.input}
        value={homeGround}
        onChangeText={setHomeGround}
        placeholder="e.g. F-9 Park Ground"
        placeholderTextColor={colors.textMuted}
      />

      <Text style={styles.label}>City</Text>
      <TextInput
        style={styles.input}
        value={city}
        onChangeText={setCity}
        placeholder="e.g. Islamabad"
        placeholderTextColor={colors.textMuted}
      />

      <Text style={styles.label}>Preferred Format</Text>
      <View style={styles.formatRow}>
        {PREFERRED_FORMATS.map((fmt) => (
          <TouchableOpacity
            key={fmt}
            style={[styles.formatBtn, format === fmt && styles.formatBtnActive]}
            onPress={() => setFormat(fmt)}
          >
            <Text style={[styles.formatBtnText, format === fmt && styles.formatBtnTextActive]}>
              {fmt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.submitBtnText}>Create Team</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  title: { fontSize: 24, fontWeight: '800', color: colors.textDark, marginBottom: spacing.md },
  label: { fontSize: 13, fontWeight: '700', color: colors.textDark, marginBottom: 4, marginTop: spacing.xs },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default - 4,
    paddingHorizontal: spacing.sm,
    fontSize: 14,
    color: colors.textDark,
  },
  formatRow: { flexDirection: 'row', gap: spacing.xs, marginTop: 4 },
  formatBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  formatBtnActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  formatBtnText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  formatBtnTextActive: { color: colors.primaryDark, fontWeight: '800' },
  submitBtn: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: radius.default - 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  submitBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});