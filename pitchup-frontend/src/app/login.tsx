import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { login } from '../api/auth';
import { saveToken } from '../storage/token';
import { colors, spacing, typography, radius, shadow } from '../theme';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing information', 'Please enter your email and password.');
      return;
    }

    try {
      setLoading(true);
      const data = await login(email.trim(), password);
      await saveToken(data.access_token);
      router.replace('/home');
    } catch (error: any) {
      Alert.alert('Login Failed', error?.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Branding */}
        <View style={styles.brandContainer}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>P</Text>
          </View>
          <View>
            <Text style={styles.brandName}>PitchUp</Text>
            <Text style={styles.tagline}>Play • Connect • Compete</Text>
          </View>
        </View>

        {/* Heading */}
        <View style={styles.header}>
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Log in to continue your cricket journey with PitchUp.</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              editable={!loading}
            />
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!loading}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.6}
              >
                <Text style={styles.showPassword}>{showPassword ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* <TouchableOpacity
            style={styles.forgotPassword}
            onPress={() => router.push('/forgot-password')}
            activeOpacity={0.6}
          >
            <Text style={styles.forgotPasswordText}>Forgot password?</Text>
          </TouchableOpacity> */}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>{loading ? 'Logging in...' : 'Log In  →'}</Text>
          </TouchableOpacity>
        </View>

        {/* Sign up */}
        <View style={styles.signupContainer}>
          <Text style={styles.signupText}>Don&apos;t have an account?</Text>
          <TouchableOpacity onPress={() => router.push('/signup')} activeOpacity={0.6}>
            <Text style={styles.signupLink}>Sign Up →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.default,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  logoText: {
    color: colors.background,
    fontSize: 28,
    fontWeight: '800',
  },
  brandName: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.primary,
  },
  tagline: {
    ...typography.muted,
    color: colors.textMuted,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  header: {
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.title,
    color: colors.textDark,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.subtitle,
    color: colors.textMuted,
    maxWidth: 320,
  },
  form: {
    gap: spacing.sm + 4,
  },
  inputWrapper: {
    gap: spacing.xs,
  },
  inputLabel: {
    ...typography.label,
    color: colors.textDark,
  },
  input: {
    height: 56,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingHorizontal: spacing.sm,
    ...typography.body,
    color: colors.textDark,
    backgroundColor: colors.surface,
  },
  passwordContainer: {
    height: 56,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs + 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  passwordInput: {
    flex: 1,
    ...typography.body,
    color: colors.textDark,
  },
  showPassword: {
    ...typography.link,
    color: colors.primary,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginTop: -spacing.xs,
  },
  forgotPasswordText: {
    ...typography.link,
    color: colors.primary,
  },
  button: {
    height: 58,
    borderRadius: radius.default,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    ...shadow.default,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    ...typography.button,
    color: colors.background,
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
  },
  signupText: {
    ...typography.muted,
    color: colors.textMuted,
  },
  signupLink: {
    ...typography.link,
    color: colors.primary,
    marginLeft: 6,
  },
});