import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { CircleAlert } from 'lucide-react-native';
import { AppText, Button, useToast } from '../components/ui';
import { AuthLayout } from '../components/auth/AuthLayout';
import { resendCode, verifyEmail } from '../api/auth';
import { saveToken } from '../storage/token';
import { pendingVerification } from '../lib/pendingVerification';
import { CODE_LENGTH, CodeInput } from '../components/auth/CodeInput';
import { colors, radius, spacing } from '../theme';

const RESEND_SECONDS = 60; // matches the backend's resend cooldown

export default function VerifyEmail() {
  const toast = useToast();
  const pending = pendingVerification.get();
  const inputRef = useRef<TextInput>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS); // a code was just sent

  // Count the resend timer down once a second.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // App was restarted and we lost the email/password: logging in fills it again.
  if (!pending) return <Redirect href="/login" />;

  const submit = async (value = code) => {
    if (value.length !== CODE_LENGTH || loading) return;
    setError(null);
    setLoading(true);
    try {
      const data = await verifyEmail(pending.email, value, pending.password);
      await saveToken(data.access_token);
      pendingVerification.clear();
      toast.success('Email verified', 'Welcome to PitchUp!');
      router.replace('/home');
    } catch (err: any) {
      setError(err?.message || 'Could not verify the code.');
      setCode('');
      inputRef.current?.focus();
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      await resendCode(pending.email);
      setCooldown(RESEND_SECONDS);
      toast.success('Code sent', `Check ${pending.email}`);
    } catch (err: any) {
      setError(err?.message || 'Could not send a new code.');
    }
  };

  return (
    <AuthLayout
      title="Check your email"
      subtitle={`Enter the 6-digit code we sent to ${pending.email}. It expires in 10 minutes.`}
      footer={
        <Pressable
          onPress={() => {
            pendingVerification.clear();
            router.replace('/signup');
          }}
          hitSlop={8}
        >
          <AppText variant="link" color={colors.primary}>
            Wrong email? Sign up again
          </AppText>
        </Pressable>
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

      <CodeInput
        value={code}
        onChange={(digits) => {
          setCode(digits);
          setError(null);
        }}
        onComplete={submit} // auto-submit on the 6th digit
        error={!!error}
        disabled={loading}
        autoFocus
        inputRef={inputRef}
      />

      <Button
        title="Verify email"
        onPress={() => submit()}
        loading={loading}
        disabled={code.length !== CODE_LENGTH}
        style={styles.submit}
      />

      <View style={styles.resendRow}>
        <AppText variant="caption" color={colors.textMuted}>
          Didn&apos;t get it? Check spam, or
        </AppText>
        {cooldown > 0 ? (
          <AppText variant="caption" color={colors.textSubtle}>
            resend in {cooldown}s
          </AppText>
        ) : (
          <Pressable onPress={resend} hitSlop={8}>
            <AppText variant="link" color={colors.primary}>
              resend code
            </AppText>
          </Pressable>
        )}
      </View>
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
  submit: { marginTop: spacing.xs },
  resendRow: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: spacing.sm },
});
