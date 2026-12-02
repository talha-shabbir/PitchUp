import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Building2, MapPin, Shield } from 'lucide-react-native';
import { AppText, Button, Card, Chip, Input, Screen, ScreenHeader, useToast } from '../components/ui';
import { createTeam } from '../api/team';
import { PREFERRED_FORMATS, formatLabels } from '../constants/formats';
import { SKILL_LEVELS, skillLabels } from '../constants/skills';
import { colors, spacing } from '../theme';

export default function CreateTeam() {
  const toast = useToast();
  const [name, setName] = useState('');
  const [homeGround, setHomeGround] = useState('');
  const [city, setCity] = useState('');
  const [format, setFormat] = useState<string | null>(null);
  const [skill, setSkill] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setNameError('Team name is required');
      return;
    }
    setLoading(true);
    try {
      await createTeam({
        name: name.trim(),
        homeGround: homeGround.trim() || undefined,
        city: city.trim() || undefined,
        preferredFormat: format || undefined,
        skillLevel: skill || undefined,
      });
      toast.success('Team created', 'Add your players from the Team tab.');
      router.back();
    } catch (err: any) {
      toast.error('Could not create team', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader back title="Create your team" subtitle="You'll be the captain. You can add players afterwards." />
      <Card>
        <Input
          label="Team name"
          required
          icon={Shield}
          placeholder="e.g. Islamabad Wolves"
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (nameError) setNameError(null);
          }}
          error={nameError}
        />
        <Input label="Home ground" icon={MapPin} placeholder="e.g. F-9 Park Ground" value={homeGround} onChangeText={setHomeGround} />
        <Input label="City" icon={Building2} placeholder="e.g. Islamabad" value={city} onChangeText={setCity} />
        <AppText variant="label" color={colors.text} style={styles.label}>
          Preferred format
        </AppText>
        <View style={styles.chips}>
          {PREFERRED_FORMATS.map((f) => (
            <Chip key={f} label={formatLabels[f]} selected={format === f} onPress={() => setFormat(format === f ? null : f)} />
          ))}
        </View>
        <AppText variant="label" color={colors.text} style={styles.label}>
          Skill level
        </AppText>
        <View style={styles.chips}>
          {SKILL_LEVELS.map((s) => (
            <Chip key={s} label={skillLabels[s]} selected={skill === s} onPress={() => setSkill(skill === s ? null : s)} />
          ))}
        </View>
        <Button title="Create team" onPress={submit} loading={loading} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
});
