import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Lock, Mail, UserRound } from 'lucide-react-native';
import { AppText, Button, Input, useToast } from '../components/ui';
import { AuthLayout } from '../components/auth/AuthLayout';
import { signup } from '../api/auth';
import { pendingVerification } from '../lib/pendingVerification';
import { colors, spacing } from '../theme';

type Field = 'name' | 'email' | 'password' | 'confirm' | 'form';

export default function Signup() {
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  const validate = () => {
    const next: Partial<Record<Field, string>> = {};
    if (!name.trim()) next.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (password.length < 8) next.password = 'Use at least 8 characters';
    if (confirm !== password) next.confirm = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSignup = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      await signup(name.trim(), cleanEmail, password);
      // Remember these in memory so the code screen can finish the job.
      pendingVerification.set({ email: cleanEmail, password });
      toast.success('Check your email', 'We sent you a 6-digit code.');
      router.replace('/verify-email');
    } catch (err: any) {
      setErrors({ form: err?.message || 'Could not create your account.' });
    } finally {
      setLoading(false);
    }
  };

  const clear = (f: Field) => errors[f] && setErrors((e) => ({ ...e, [f]: undefined }));

  return (
    <AuthLayout
      title="Create account"
      subtitle="Join PitchUp to organise matches with other teams."
      footer={
        <View style={styles.footerRow}>
          <AppText variant="caption" color={colors.textMuted}>
            Already have an account?
          </AppText>
          <Pressable onPress={() => router.replace('/login')} hitSlop={8}>
            <AppText variant="link" color={colors.primary}>
              Log in
            </AppText>
          </Pressable>
        </View>
      }
    >
      <Input label="Full name" icon={UserRound} placeholder="e.g. Ali Khan" value={name} onChangeText={(v) => { setName(v); clear('name'); }} error={errors.name} autoComplete="name" />
      <Input label="Email" icon={Mail} placeholder="you@example.com" value={email} onChangeText={(v) => { setEmail(v); clear('email'); }} error={errors.email} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Input label="Password" icon={Lock} placeholder="At least 8 characters" value={password} onChangeText={(v) => { setPassword(v); clear('password'); }} error={errors.password} password autoComplete="new-password" />
      <Input label="Confirm password" icon={Lock} placeholder="Repeat your password" value={confirm} onChangeText={(v) => { setConfirm(v); clear('confirm'); }} error={errors.confirm} password returnKeyType="go" onSubmitEditing={handleSignup} />
      {errors.form ? (
        <AppText variant="caption" color={colors.error} style={styles.formError}>
          {errors.form}
        </AppText>
      ) : null}
      <Button title="Create account" onPress={handleSignup} loading={loading} style={styles.submit} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  submit: { marginTop: spacing.xs },
  formError: { marginBottom: spacing.xs },
  footerRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
});
