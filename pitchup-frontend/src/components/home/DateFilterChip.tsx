import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { colors } from '../../theme';

interface DateFilterChipProps {
    value: Date | null;
    onChange: (date: Date | null) => void;
}

export const DateFilterChip: React.FC<DateFilterChipProps> = ({ value, onChange }) => {
    const [showPicker, setShowPicker] = useState(false);

    const openPicker = () => {
        if (Platform.OS === 'android') {
            DateTimePickerAndroid.open({
                value: value ?? new Date(),
                mode: 'date',
                onChange: (event, selectedDate) => {
                    if (event.type === 'set' && selectedDate) onChange(selectedDate);
                },
            });
        } else {
            setShowPicker(true);
        }
    };

    const label = value
        ? value.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
        : 'Any date';

    return (
        <View>
            <View style={styles.row}>
                <TouchableOpacity
                    style={[styles.chip, value && styles.chipActive]}
                    onPress={openPicker}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.chipText, value && styles.chipTextActive]}>📅 {label}</Text>
                </TouchableOpacity>
                {value && (
                    <TouchableOpacity onPress={() => onChange(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Text style={styles.clear}>✕</Text>
                    </TouchableOpacity>
                )}
            </View>

            {Platform.OS === 'ios' && showPicker && (
                <DateTimePicker
                    value={value ?? new Date()}
                    mode="date"
                    display="spinner"
                    onChange={(event, selectedDate) => {
                        setShowPicker(false);
                        if (selectedDate) onChange(selectedDate);
                    }}
                />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    chip: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
    },
    chipActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    chipText: {
        fontSize: 12,
        fontWeight: '600',
        color: colors.textDark,
    },
    chipTextActive: {
        color: '#FFF',
        fontWeight: '700',
    },
    clear: {
        fontSize: 16,
        color: colors.textMuted,
        paddingHorizontal: 4,
    },
});