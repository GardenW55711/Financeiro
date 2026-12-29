// Cartão de destaque roxo, com faixas de luz na lateral.
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, HERO, R } from '../theme';

const RIBS = 9;

export default function Hero({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={{ borderRadius: R.panel, overflow: 'hidden', backgroundColor: HERO[0], borderWidth: 1, borderColor: C.primaryLine }}>
      <LinearGradient colors={HERO} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      {/* Cada faixa acende um pouco mais perto da borda. Só enfeite: não recebe toque nem leitura de tela. */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '46%', flexDirection: 'row' }}>
        {Array.from({ length: RIBS }, (_, i) => (
          <LinearGradient
            key={i}
            colors={['rgba(170,161,247,0.75)', 'rgba(97,88,255,0.35)', 'rgba(12,7,66,0.15)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1, opacity: ((i + 1) / RIBS) ** 1.6 * 0.38 }}
          />
        ))}
      </View>
      <View style={[{ padding: 20, gap: 12 }, style]}>{children}</View>
    </View>
  );
}
