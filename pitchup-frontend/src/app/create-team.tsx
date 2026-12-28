import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Shield } from 'lucide-react-native';
import { AppText, Button, Card, Chip, Input, Screen, ScreenHeader, useToast } from '../components/ui';
import { PlaceFields } from '../components/location/PlaceFields';
import { checkPlace, tidyPlace, type Place, type PlaceErrors } from '../lib/location';
import { createTeam } from '../api/team';
import { PREFERRED_FORMATS, formatLabels } from '../constants/formats';
import { SKILL_LEVELS, skillLabels } from '../constants/skills';
import { goBack } from '../lib/goBack';
import { colors, spacing } from '../theme';

export default function CreateTeam() {
  const toast = useToast();
  const [name, setName] = useState('');
  const [home, setHome] = useState<Place>({ ground: '', area: '', city: '', mapsLink: '' });
  const [homeErrors, setHomeErrors] = useState<PlaceErrors | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [skill, setSkill] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setNameError('Team name is required');
      return;
    }
    const place = tidyPlace(home);
    const problems = checkPlace(place, false);
    setHomeErrors(problems);
    if (problems) return;
    setLoading(true);
    try {
      await createTeam({
        name: name.trim(),
        homeGround: place.ground || undefined,
        homeArea: place.area || undefined,
        homeMapsLink: place.mapsLink || undefined,
        city: place.city || undefined,
        preferredFormat: format || undefined,
        skillLevel: skill || undefined,
      });
      toast.success('Team created', 'Add your players from the Team tab.');
      goBack();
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
          maxLength={40}
          onChangeText={(v) => {
            setName(v);
            if (nameError) setNameError(null);
          }}
          error={nameError}
        />
        <PlaceFields groundLabel="Home ground" value={home} onChange={setHome} errors={homeErrors} cityClearable />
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
