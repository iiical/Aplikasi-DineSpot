import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { FONTS } from '../../theme/tokens';

interface FormSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  testID?: string;
}

/**
 * Bottom sheet generik untuk form Mitra (tambah/ubah meja, tambah slot).
 * Gaya mengikuti AccountModal milik layar Pelanggan agar konsisten.
 */
export function FormSheet({
  visible,
  title,
  onClose,
  children,
  testID,
}: FormSheetProps): React.JSX.Element {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet} testID={testID}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity
              testID={testID ? `${testID}-tutup` : undefined}
              onPress={onClose}
              style={styles.closeBtn}>
              <Text style={styles.closeText}>Tutup</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
}

export function Field({ label, hint, ...inputProps }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholderTextColor="#A8A29E"
        {...inputProps}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

interface ChipOption<T extends string> {
  key: T;
  label: string;
}

interface ChipGroupProps<T extends string> {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testIDPrefix?: string;
}

export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
}: ChipGroupProps<T>) {
  return (
    <View style={styles.chipRow}>
      {options.map(opt => {
        const active = opt.key === value;
        return (
          <TouchableOpacity
            key={opt.key}
            testID={testIDPrefix ? `${testIDPrefix}-${opt.key}` : undefined}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(opt.key)}>
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: '#1C1917',
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closeText: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    color: '#9A3412',
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: '#44403C',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D6D3D1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: '#1C1917',
    backgroundColor: '#FFFFFF',
  },
  hint: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#78716C',
    marginTop: 4,
    lineHeight: 16,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D6D3D1',
    backgroundColor: '#FAF5F0',
  },
  chipActive: {
    backgroundColor: '#9A3412',
    borderColor: '#9A3412',
  },
  chipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: '#44403C',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
});
