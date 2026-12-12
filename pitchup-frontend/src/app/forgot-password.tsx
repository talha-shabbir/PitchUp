import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert, Lock, Mail } from 'lucide-react-native';
import { AppText, Button, Input, useToast } from '../components/ui';
import { AuthLayout } from '../components/auth/AuthLayout';
import { CODE_LENGTH, CodeInput } from '../components/auth/CodeInput';
import { forgotPassword, resetPassword } from '../api/auth';
import { saveToken } from '../storage/token';
import { colors, radius, spacing } from '../theme';

const RESEND_SECONDS = 60; // matches the backend's resend cooldown

type Field = 'email' | 'code' | 'password' | 'confirm';

/**
 * Two steps on one screen:
 *  1. "email": type your email, we send a reset code
 *  2. "reset": type the code and a new password; on success you're logged in
 */
export default function ForgotPassword() {
  const toast = useToast();
  // The login screen passes along whatever email was already typed there.
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({});
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const cleanEmail = email.trim().toLowerCase();

  const sendCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setFieldErrors({ email: 'Enter a valid email address' });
      return;
    }
    setError(null);
    setFieldErrors({});
    setLoading(true);
    try {
      await forgotPassword(cleanEmail);
      setStep('reset');
      setCooldown(RESEND_SECONDS);
      // The backend gives the same reply whether or not the account exists,
      // so we word this as "if", not "we sent".
      toast.success('Check your email', 'If that account exists, a code is on its way.');
    } catch (err: any) {
      setError(err?.message || 'Could not send the code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      await forgotPassword(cleanEmail);
      setCooldown(RESEND_SECONDS);
      toast.success('Code sent', `Check ${cleanEmail}`);
    } catch (err: any) {
      setError(err?.message || 'Could not send a new code.');
    }
  };

  const submitReset = async () => {
    const next: Partial<Record<Field, string>> = {};
    if (code.length !== CODE_LENGTH) next.code = 'Enter the 6-digit code';
    if (password.length < 8) next.password = 'Use at least 8 characters';
    if (confirm !== password) next.confirm = 'Passwords do not match';
    setFieldErrors(next);
    if (Object.keys(next).length > 0) return;

    setError(null);
    setLoading(true);
    try {
      const data = await resetPassword(cleanEmail, code, password);
      await saveToken(data.access_token);
      toast.success('Password changed', 'You are now logged in.');
      router.replace('/home');
    } catch (err: any) {
      // The code was wrong or expired: clear it and let them type it again.
      setError(err?.message || 'Could not reset your password.');
      setCode('');
      codeRef.current?.focus();
    } finally {
      setLoading(false);
    }
  };

  const clearField = (f: Field) => fieldErrors[f] && setFieldErrors((e) => ({ ...e, [f]: undefined }));

  return (
    <AuthLayout
      title={step === 'email' ? 'Forgot password?' : 'Reset your password'}
      subtitle={
        step === 'email'
          ? "Enter your account's email and we'll send you a code to reset your password."
          : `Enter the 6-digit code sent to ${cleanEmail} and choose a new password.`
      }
      footer={
        <Pressable onPress={() => router.replace('/login')} hitSlop={8}>
          <AppText variant="link" color={colors.primary}>
            Back to log in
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

      {step === 'email' ? (
        <>
          <Input
            label="Email"
            icon={Mail}
            placeholder="you@example.com"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clearField('email');
            }}
            error={fieldErrors.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={sendCode}
            autoFocus={!params.email}
          />
          <Button title="Send reset code" onPress={sendCode} loading={loading} style={styles.submit} />
        </>
      ) : (
        <>
          <AppText variant="label" color={colors.text} style={styles.codeLabel}>
            Code
          </AppText>
          <CodeInput
            value={code}
            onChange={(digits) => {
              setCode(digits);
              setError(null);
              clearField('code');
            }}
            onComplete={() => passwordRef.current?.focus()} // jump to the password
            error={!!error || !!fieldErrors.code}
            disabled={loading}
            autoFocus
            inputRef={codeRef}
          />
          {fieldErrors.code ? (
            <AppText variant="caption" color={colors.error} style={styles.codeError}>
              {fieldErrors.code}
            </AppText>
          ) : null}

          <Input
            ref={passwordRef}
            label="New password"
            icon={Lock}
            placeholder="At least 8 characters"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clearField('password');
            }}
            error={fieldErrors.password}
            password
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <Input
            label="Confirm new password"
            icon={Lock}
            placeholder="Repeat your new password"
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              clearField('confirm');
            }}
            error={fieldErrors.confirm}
            password
            returnKeyType="go"
            onSubmitEditing={submitReset}
          />
          <Button title="Reset password" onPress={submitReset} loading={loading} style={styles.submit} />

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
          <Pressable
            onPress={() => {
              setStep('email');
              setCode('');
              setError(null);
              setFieldErrors({});
            }}
            hitSlop={8}
            style={styles.changeEmail}
          >
            <AppText variant="caption" color={colors.primary}>
              Use a different email
            </AppText>
          </Pressable>
        </>
      )}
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
  codeLabel: { marginBottom: 6 },
  codeError: { marginTop: -8, marginBottom: spacing.sm },
  submit: { marginTop: spacing.xs },
  resendRow: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: spacing.sm },
  changeEmail: { alignSelf: 'center', marginTop: spacing.xs },
});
