import { useEffect, useState } from 'react';
import { Save, Shield } from 'lucide-react-native';
import { Button, Card, ChipField, EmptyState, Input, Screen, ScreenHeader, SkeletonCards, useToast } from '../components/ui';
import { PlaceFields } from '../components/location/PlaceFields';
import { getMyTeam, updateTeam, type Team } from '../api/team';
import { PREFERRED_FORMATS, formatLabels, type PreferredFormat } from '../constants/formats';
import { SKILL_LEVELS, skillLabels, type SkillLevel } from '../constants/skills';
import { checkPlace, tidyPlace, type Place, type PlaceErrors } from '../lib/location';
import { goBack } from '../lib/goBack';

export default function EditTeam() {
  // undefined = still loading, null = captains no team
  const [team, setTeam] = useState<Team | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  // loaded once: coming back to this screen must not undo what was typed
  const load = () => {
    getMyTeam()
      .then((t) => {
        setTeam(t);
        setError(null);
      })
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);

  return (
    <Screen>
      <ScreenHeader back title="Edit team" />
      {team ? (
        <TeamForm team={team} />
      ) : error ? (
        <EmptyState icon={Shield} title="Couldn't load your team" message={error} actionLabel="Try again" onAction={load} />
      ) : team === null ? (
        <EmptyState icon={Shield} title="Only captains can edit a team" />
      ) : (
        <SkeletonCards count={2} />
      )}
    </Screen>
  );
}

function TeamForm({ team: t }: { team: Team }) {
  const toast = useToast();
  const [name, setName] = useState(t.name);
  const [home, setHome] = useState<Place>({
    ground: t.homeGround ?? '',
    area: t.homeArea ?? '',
    city: t.city ?? '',
    mapsLink: t.homeMapsLink ?? '',
  });
  const [format, setFormat] = useState(t.preferredFormat as PreferredFormat | null);
  const [skill, setSkill] = useState(t.skillLevel as SkillLevel | null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [homeErrors, setHomeErrors] = useState<PlaceErrors | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) {
      setNameError('Team name is required');
      return;
    }
    const place = tidyPlace(home);
    const problems = checkPlace(place, false);
    setHomeErrors(problems);
    if (problems) return;
    setSaving(true);
    try {
      await updateTeam(t.id, {
        name: name.trim(),
        homeGround: place.ground || null,
        homeArea: place.area || null,
        homeMapsLink: place.mapsLink || null,
        city: place.city || null,
        preferredFormat: format,
        skillLevel: skill,
      });
      toast.success('Team details saved');
      goBack();
    } catch (err: any) {
      toast.error('Could not save', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <Input
        label="Team name"
        required
        icon={Shield}
        value={name}
        maxLength={40}
        onChangeText={(v) => {
          setName(v);
          setNameError(null);
        }}
        error={nameError}
      />
      <PlaceFields groundLabel="Home ground" value={home} onChange={setHome} errors={homeErrors} cityClearable />
      <ChipField label="Preferred format" options={PREFERRED_FORMATS} labels={formatLabels} value={format} onChange={setFormat} />
      <ChipField label="Skill level" options={SKILL_LEVELS} labels={skillLabels} value={skill} onChange={setSkill} />
      <Button title="Save changes" icon={Save} onPress={save} loading={saving} />
    </Card>
  );
}
