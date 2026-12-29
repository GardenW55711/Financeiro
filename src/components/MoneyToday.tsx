// Bloco do Início: quanto você tem hoje. Os detalhes ficam em Bancos e na Carteira, a um toque.
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNav } from '../navigation';
import { Frost } from './Backdrop';
import { C, R } from '../theme';
import { Account, getSetting, setSetting } from '../db';
import { Investment } from '../lib/investments';
import { brl } from '../lib/format';

export default function MoneyToday({ accounts, investments }: { accounts: Account[]; investments: Investment[] }) {
  const nav = useNav();
  const [hidden, setHidden] = useState(false);
  useEffect(() => { getSetting('hide_balances').then((v) => setHidden(v === '1')); }, []);
  const toggleHidden = () => {
    const next = !hidden;
    setHidden(next);
    setSetting('hide_balances', next ? '1' : '0');
  };

  const banks = accounts.filter((a) => a.type === 'BANK');
  if (!banks.length && !investments.length) return null;
  const inAccounts = banks.reduce((s, a) => s + (a.balance ?? 0), 0);
  const invested = investments.reduce((s, i) => s + i.balance, 0);
  const money = (n: number) => (hidden ? 'R$ ••••' : brl(n));

  // Sem painel: o saldo fica direto sobre o fundo, com a barra de ouro atrás
  return (
    <View style={{ minHeight: 282, justifyContent: 'flex-end', gap: 14 }}>
      <Pressable onPress={() => nav.navigate('Bancos')} accessibilityRole="button" accessibilityHint="Ver bancos e cartões" style={{ gap: 2, alignSelf: 'flex-start' }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: C.onDark, ...shade }}>Em conta</Text>
        <Text style={{ fontSize: 42, fontWeight: '800', color: '#fff', letterSpacing: -2, ...shade }}>{money(inAccounts)}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {investments.length ? (
          <GlassButton onPress={() => nav.navigate('Tabs', { screen: 'Carteira' })}>
            <Text style={{ fontSize: 13, color: C.onDark }}>Investido</Text>
            <Text style={{ fontSize: 13, color: '#fff', fontWeight: '800' }}>{money(invested)}</Text>
          </GlassButton>
        ) : null}
        <GlassButton onPress={toggleHidden} label={hidden ? 'Mostrar valores' : 'Esconder valores'}>
          <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={18} color="#fff" />
        </GlassButton>
      </View>
    </View>
  );
}

const shade = { textShadowColor: 'rgba(12,7,66,0.75)', textShadowRadius: 14, textShadowOffset: { width: 0, height: 1 } } as const;

function GlassButton({ children, onPress, label }: { children: React.ReactNode; onPress: () => void; label?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 13, borderRadius: R.control, borderWidth: 1, borderColor: C.line }}
    >
      <Frost radius={R.control - 1} />
      {children}
    </Pressable>
  );
}
