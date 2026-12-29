// Texto com a fonte do app (Geist). No Android, cada peso é um arquivo de fonte separado,
// então aqui a gente troca "fontWeight" pelo arquivo certo. Use sempre estes no lugar dos do react-native.
import React from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, TextInputProps, TextProps } from 'react-native';

export const FONTS = {
  'Geist-Regular': require('@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf'),
  'Geist-Medium': require('@expo-google-fonts/geist/500Medium/Geist_500Medium.ttf'),
  'Geist-SemiBold': require('@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf'),
  'GeistMono-Medium': require('@expo-google-fonts/geist-mono/500Medium/GeistMono_500Medium.ttf'),
};

function withFont(style: TextProps['style'], inherit: boolean) {
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  if (rest.fontFamily) return rest;
  // Texto dentro de outro texto, sem peso próprio, continua com a fonte de fora
  if (inherit && fontWeight === undefined) return rest;
  const w = Number(fontWeight === 'bold' ? 700 : fontWeight === 'normal' ? 400 : fontWeight ?? 400);
  return { ...rest, fontFamily: w >= 700 ? 'Geist-SemiBold' : w >= 500 ? 'Geist-Medium' : 'Geist-Regular' };
}

const Nested = React.createContext(false);

export function Text({ style, ...props }: TextProps) {
  const nested = React.useContext(Nested);
  return (
    <Nested.Provider value>
      <RNText {...props} style={withFont(style, nested)} />
    </Nested.Provider>
  );
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={withFont(style, false)} />;
}
