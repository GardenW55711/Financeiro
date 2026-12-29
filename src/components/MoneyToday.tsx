// Bloco do Início: quanto você tem hoje. Os detalhes ficam em Bancos e na Carteira, a um toque.
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNav } from '../navigation';
import Hero from './Hero';
import { C } from '../theme';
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

  return (
    <Hero style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: C.primarySoft }}>Em conta</Text>
        <Pressable onPress={toggleHidden} hitSlop={12} accessibilityRole="button" accessibilityLabel={hidden ? 'Mostrar valores' : 'Esconder valores'}>
          <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color="#fff" />
        </Pressable>
      </View>
      <Pressable onPress={() => nav.navigate('Bancos')} accessibilityRole="button" accessibilityHint="Ver bancos e cartões" style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: 30, fontWeight: '800', color: '#fff', letterSpacing: -1.4 }}>{money(inAccounts)}</Text>
        <Ionicons name="chevron-forward" size={20} color={C.primarySoft} />
      </Pressable>
      {investments.length ? (
        <Pressable
          onPress={() => nav.navigate('Tabs', { screen: 'Carteira' })}
          accessibilityRole="button"
          style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)', paddingTop: 12 }}
        >
          <Text style={{ fontSize: 13, color: C.primarySoft, fontWeight: '600' }}>Investido</Text>
          <Text style={{ fontSize: 14, color: '#fff', fontWeight: '800' }}>{money(invested)}</Text>
        </Pressable>
      ) : null}
    </Hero>
  );
}
