import React from 'react';
import { Text, type TextProps } from 'react-native';
import { colors, typography } from '../../theme';

export type TextVariant = keyof typeof typography;

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

export function AppText({ variant = 'body', color = colors.textDark, align, style, ...rest }: AppTextProps) {
  return <Text {...rest} style={[typography[variant], { color }, align && { textAlign: align }, style]} />;
}
