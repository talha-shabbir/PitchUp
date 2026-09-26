import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import { router } from 'expo-router';
import { login } from '../api/auth';
import { saveToken } from '../storage/token';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async () => {
  try {
    console.log('Attempting login...');
    const data = await login(email, password);
    console.log('Login response:', data);
    await saveToken(data.access_token);
    console.log('Token saved, navigating...');
    router.replace('/home');
  } catch (error: any) {
    console.log('Login error:', error.message);
    Alert.alert('Login Failed', error.message);
  }
};

  return (
    <View>
      <Text>Login</Text>

      <TextInput
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <TextInput
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity onPress={handleLogin}>
        <Text>Log In</Text>
      </TouchableOpacity>
    </View>
  );
}