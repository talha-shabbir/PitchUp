import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Phone, Save, UserRound } from 'lucide-react-native';
import { Button, Card, ChipField, EmptyState, Input, Screen, ScreenHeader, SkeletonCards, useToast } from '../components/ui';
import { CityField } from '../components/city/CityField';
import { getMyProfile, updateMyProfile } from '../api/user';
import { PREFERRED_FORMATS, formatLabels, type PreferredFormat } from '../constants/formats';
import { PLAYER_ROLES, roleLabels, type PlayerRole } from '../constants/roles';
import { SKILL_LEVELS, skillLabels, type SkillLevel } from '../constants/skills';

export default function EditProfile() {
  const [profile, setProfile] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // loaded once: coming back to this screen must not undo what was typed
  const load = () => {
    getMyProfile()
      .then((p) => {
        setProfile(p);
        setError(null);
      })
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);

  return (
    <Screen>
      <ScreenHeader back title="Edit profile" />
      {profile ? (
        <ProfileForm profile={profile} />
      ) : error ? (
        <EmptyState icon={UserRound} title="Couldn't load your profile" message={error} actionLabel="Try again" onAction={load} />
      ) : (
        <SkeletonCards count={2} />
      )}
    </Screen>
  );
}

function ProfileForm({ profile }: { profile: any }) {
  const toast = useToast();
  const [name, setName] = useState<string>(profile.name ?? '');
  const [role, setRole] = useState<PlayerRole | null>(profile.role ?? null);
  const [skill, setSkill] = useState<SkillLevel | null>(profile.skillLevel ?? null);
  const [format, setFormat] = useState<PreferredFormat | null>(profile.preferredFormat ?? null);
  const [city, setCity] = useState<string>(profile.city ?? '');
  const [phone, setPhone] = useState<string>(profile.phone ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (name.trim().length < 2) {
      setNameError('Enter your name');
      return;
    }
    setSaving(true);
    try {
      await updateMyProfile({
        name: name.trim(),
        role,
        skillLevel: skill,
        preferredFormat: format,
        city: city || null,
        phone: phone.trim() || null,
      });
      toast.success('Profile saved');
      router.back();
    } catch (err: any) {
      if (String(err.message).toLowerCase().includes('phone')) setPhoneError(err.message);
      else toast.error('Could not save', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <Input
        label="Name"
        required
        icon={UserRound}
        value={name}
        onChangeText={(v) => {
          setName(v);
          setNameError(null);
        }}
        maxLength={60}
        autoCapitalize="words"
        error={nameError}
        hint="Finished scorecards keep the name you had then."
      />
      <Input
        label="Phone number"
        icon={Phone}
        value={phone}
        onChangeText={(v) => {
          setPhone(v);
          setPhoneError(null);
        }}
        placeholder="+92 300 1234567"
        keyboardType="phone-pad"
        error={phoneError}
        hint="Shared with the other captain of your matches, and with a captain you offer to play for."
      />
      <CityField value={city} onChange={setCity} clearable />
      <ChipField label="Playing role" options={PLAYER_ROLES} labels={roleLabels} value={role} onChange={setRole} />
      <ChipField label="Skill level" options={SKILL_LEVELS} labels={skillLabels} value={skill} onChange={setSkill} />
      <ChipField label="Preferred format" options={PREFERRED_FORMATS} labels={formatLabels} value={format} onChange={setFormat} />
      <Button title="Save changes" icon={Save} onPress={save} loading={saving} />
    </Card>
  );
}
