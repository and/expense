import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';

export default function OtpScreen() {
  const { phone, verificationId } = useLocalSearchParams<{
    phone: string;
    verificationId: string;
  }>();

  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [isNewUser, setIsNewUser] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const nameRef = useRef<TextInput>(null);

  async function handleVerify() {
    if (otp.length !== 6) {
      Alert.alert('Invalid OTP', 'Please enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    try {
      const credential = auth.PhoneAuthProvider.credential(verificationId, otp);
      const result = await auth().signInWithCredential(credential);

      const userDoc = await firestore().collection('users').doc(result.user.uid).get();

      if (!userDoc.exists) {
        // First time — need to collect name
        setIsNewUser(true);
        setLoading(false);
        setTimeout(() => nameRef.current?.focus(), 300);
        return;
      }

      router.replace('/(tabs)/transactions');
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Verification failed';
      Alert.alert('Error', message);
      setLoading(false);
    }
  }

  async function handleSaveName() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter your display name.');
      return;
    }

    setLoading(true);
    try {
      const uid = auth().currentUser?.uid;
      if (!uid) throw new Error('Not signed in');

      await firestore().collection('users').doc(uid).set({
        name: name.trim(),
        phone,
        createdAt: firestore.FieldValue.serverTimestamp(),
      });

      router.replace('/(tabs)/transactions');
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Error saving name';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }

  if (isNewUser) {
    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          <Text style={styles.title}>What's your name?</Text>
          <Text style={styles.subtitle}>This is how others will see you in splits.</Text>

          <TextInput
            ref={nameRef}
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder="Display name"
            placeholderTextColor="#9ca3af"
            returnKeyType="done"
            onSubmitEditing={handleSaveName}
          />

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleSaveName}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Continue</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <Text style={styles.title}>Enter OTP</Text>
        <Text style={styles.subtitle}>Sent to {phone}</Text>

        <TextInput
          style={styles.otpInput}
          value={otp}
          onChangeText={(t) => setOtp(t.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          placeholder="------"
          placeholderTextColor="#9ca3af"
          letterSpacing={8}
        />

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleVerify}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Verify</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f9fafb' },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#111827',
  },
  subtitle: {
    fontSize: 15,
    color: '#6b7280',
    marginBottom: 8,
  },
  otpInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    backgroundColor: '#fff',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 16,
    color: '#111827',
    letterSpacing: 8,
  },
  nameInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    backgroundColor: '#fff',
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#111827',
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});
