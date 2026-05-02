import React from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TextInputProps,
} from 'react-native';

interface Props extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
}

export function PhoneInput({ value, onChangeText, ...rest }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.prefix}>
        <Text style={styles.prefixText}>+91</Text>
      </View>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={(text) => onChangeText(text.replace(/\D/g, '').slice(0, 10))}
        keyboardType="phone-pad"
        maxLength={10}
        placeholder="10-digit mobile number"
        placeholderTextColor="#9ca3af"
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  prefix: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: '#d1d5db',
  },
  prefixText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '600',
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: '#111827',
  },
});
