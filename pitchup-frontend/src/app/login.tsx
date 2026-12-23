import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert, Lock, Mail } from 'lucide-react-native';
import { AppText, Button, Input } from '../components/ui';
import { AuthLayout } from '../components/auth/AuthLayout';
import { login } from '../api/auth';
import { ApiError } from '../api/client';
import { pendingVerification } from '../lib/pendingVerification';
import { SESSION_EXPIRED_MESSAGE } from '../lib/session';
import { saveToken } from '../storage/token';
import { colors, radius, spacing } from '../theme';

export default function Login() {
  // set when we were sent here because the login expired (see lib/session.ts)
  const { expired } = useLocalSearchParams<{ expired?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(expired ? SESSION_EXPIRED_MESSAGE : null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const data = await login(email.trim(), password);
      await saveToken(data.access_token);
      router.replace('/home');
    } catch (err: any) {
      // Right password, but the email was never verified: go enter the code.
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        pendingVerification.set({ email: email.trim().toLowerCase(), password });
        router.push('/verify-email');
        return;
      }
      setError(err?.message || 'Could not log in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to manage your team and matches."
      footer={
        <View style={styles.footerRow}>
          <AppText variant="caption" color={colors.textMuted}>
            New to PitchUp?
          </AppText>
          <Pressable onPress={() => router.push('/signup')} hitSlop={8}>
            <AppText variant="link" color={colors.primary}>
              Create an account
            </AppText>
          </Pressable>
        </View>
      }
    >
      {error ? (
        <View style={styles.error}>
          <CircleAlert size={18} color={colors.error} />
          <AppText variant="caption" color={colors.error} style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}
      <Input
        label="Email"
        icon={Mail}
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Input
        label="Password"
        icon={Lock}
        placeholder="Your password"
        value={password}
        onChangeText={setPassword}
        password
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleLogin}
      />
      <Pressable
        onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim() } })}
        hitSlop={8}
        style={styles.forgot}
      >
        <AppText variant="link" color={colors.primary}>
          Forgot password?
        </AppText>
      </Pressable>
      <Button title="Log in" onPress={handleLogin} loading={loading} style={styles.submit} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: spacing.sm,
  },
  errorText: { flex: 1 },
  forgot: { alignSelf: 'flex-end', marginTop: -spacing.xxs, marginBottom: spacing.sm },
  submit: { marginTop: spacing.xs },
  footerRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
});
