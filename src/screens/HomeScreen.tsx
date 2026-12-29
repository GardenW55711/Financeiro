import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Dot, Empty, H2, IconButton, LinkText, Loading, MonthNav, Notice, Pill, pw, RowDivider, Screen, Segmented } from '../components/ui';
import { C } from '../theme';
import UpdateBanner from '../components/UpdateBanner';
import MoneyToday from '../components/MoneyToday';
import { useNav } from '../navigation';
import { billsForMonth, loadMonth, MonthData } from '../data';
import { getPaySettings, getSetting } from '../db';
import { syncAll } from '../pluggy';
import { addMonths, ddmm, todayYmd, ymKey, ymOf, YM } from '../lib/dates';
import { cycleOf, PeriodKey } from '../lib/paydays';
import { groupByCategory, inPeriod, investedIn, isSpending, sum } from '../lib/analysis';
import { brl, pct } from '../lib/format';

export default function HomeScreen() {
  const nav = useNav();
  const [ym, setYm] = useState<YM>(() => ymOf(todayYmd()));
  const [period, setPeriod] = useState<PeriodKey>('mes');
  const [initDone, setInitDone] = useState(false);
  const [data, setData] = useState<MonthData | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [allCats, setAllCats] = useState(false);

  const load = useCallback(async () => {
    let target = ym;
    if (!initDone) {
      // Abre já no ciclo de pagamento em que estamos hoje
      const st = await getPaySettings();
      const c = cycleOf(todayYmd(), st);
      target = c.ym;
      setYm(c.ym);
      setPeriod(c.key);
      setInitDone(true);
    }
    setData(await loadMonth(target));
    setLastSync(await getSetting('last_sync_at'));
  }, [ym, initDone]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const doSync = async () => {
    setSyncing(true);
    try {
      const r = await syncAll();
      const extra = r.warnings.length ? `\n\n${r.warnings.join('\n')}` : '';
      Alert.alert('Sincronizado', `${r.newTx} lançamento(s) novo(s) e ${r.classified} classificado(s) sozinho.${extra}`);
      await load();
    } catch (e: any) {
      Alert.alert('Não deu para sincronizar', String(e?.message ?? e));
    } finally {
      setSyncing(false);
    }
  };

  const view = useMemo(() => {
    if (!data) return null;
    const prevYm = addMonths(ym, -1);
    const spend = data.txs.filter((t) => isSpending(t, data.excluded));
    const cur = spend.filter((t) => inPeriod(t, period, ym, data.periods, data.settings));
    const prev = spend.filter((t) => inPeriod(t, period, prevYm, data.prevPeriods, data.settings));
    const total = sum(cur);
    const prevTotal = sum(prev);
    const cats = groupByCategory(cur, data.cats);
    const bills = billsForMonth(data, ym).filter((b) => period === 'mes' || b.cycle === period);
    const range = period === 'mes' ? data.periods.mes : data.periods[period];
    const all = data.txs.filter((t) => inPeriod(t, period, ym, data.periods, data.settings));
    const income = sum(all.filter((t) => t.type === 'CREDIT' && !(t.category_id && data.excluded.has(t.category_id))));
    return { total, prevTotal, cats, bills, range, income, invest: investedIn(all) };
  }, [data, period, ym]);

  if (!data || !view) return <Loading />;

  const diff = view.prevTotal ? ((view.total - view.prevTotal) / view.prevTotal) * 100 : null;
  const toPay = view.bills.filter((b) => !b.status.paid).sort((a, b) => a.status.due.localeCompare(b.status.due));
  const rangeLabel = period === 'mes' ? 'Gasto no mês' : `Gasto de ${ddmm(view.range.from)} a ${ddmm(view.range.to)}`;
  // Mostra as 4 maiores. "Sem categoria" aparece sempre, para você resolver.
  const shown = allCats || view.cats.length <= 5 ? view.cats : view.cats.filter((c, i) => i < 4 || c.id === 'none');
  const rest = view.cats.length - shown.length;
  const noData = data.accounts.length === 0 && data.txs.length === 0;

  return (
    <Screen refreshing={syncing} onRefresh={doSync}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ gap: 2, flex: 1 }}>
          <Text style={{ fontSize: 14, color: C.muted, fontWeight: '600' }}>Financeiro</Text>
          <Text style={{ fontSize: 12, color: C.muted }}>
            {lastSync ? `Sincronizado em ${new Date(lastSync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : 'Ainda não sincronizado'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton name="refresh" label="Buscar dados dos bancos" onPress={doSync} />
          <IconButton name="settings-outline" label="Ajustes" onPress={() => nav.navigate('Ajustes')} />
        </View>
      </View>

      <UpdateBanner />

      {noData ? (
        <Notice
          title="Conecte seus bancos"
          text="Vá em Ajustes, cole as chaves da Pluggy e os IDs dos bancos do Meu Pluggy. Depois puxe a tela para baixo para sincronizar."
          onPress={() => nav.navigate('Ajustes')}
        />
      ) : null}

      <MoneyToday accounts={data.accounts} investments={data.investments} />

      <MonthNav ym={ym} onChange={setYm} />

      <Segmented
        options={[{ value: 'mes', label: 'Mês todo' }, { value: 'c5', label: '5º dia útil' }, { value: 'c20', label: 'Dia 20' }]}
        value={period}
        onChange={setPeriod}
      />

      <Card pad={false}>
        <View style={{ padding: 18, gap: 10 }}>
          <Text style={{ fontSize: 13, color: C.muted, fontWeight: '600' }}>{rangeLabel}</Text>
          <Text style={{ fontSize: 34, fontWeight: '800', color: C.ink, letterSpacing: -0.5 }}>{brl(view.total)}</Text>
          {diff !== null ? (
            <Text style={{ fontSize: 13, fontWeight: '700', color: diff > 0 ? C.warn : C.green }}>
              {diff > 0 ? '▲' : '▼'} {Math.abs(Math.round(diff))}% {diff > 0 ? 'a mais' : 'a menos'} que o {period === 'mes' ? 'mês' : 'ciclo'} anterior
            </Text>
          ) : null}
          {view.total > 0 ? (
            <View style={{ height: 12, borderRadius: 6, overflow: 'hidden', flexDirection: 'row', backgroundColor: C.track }}>
              {view.cats.map((c) => (
                <View key={c.id} style={{ width: pw(pct(c.value, view.total)), backgroundColor: c.color, borderRightWidth: 2, borderRightColor: '#fff' }} />
              ))}
            </View>
          ) : <Text style={{ fontSize: 13, color: C.muted }}>Nenhum gasto neste período ainda.</Text>}
        </View>
        {shown.map((c) => (
          <View key={c.id}>
            <RowDivider />
            <Pressable
              onPress={() => nav.navigate('Tabs', { screen: 'Lancamentos', params: { categoryId: c.id, ym: ymKey(ym) } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, minHeight: 48 }}
              accessibilityRole="button"
            >
              <Dot color={c.color} />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: c.id === 'none' ? C.warnDark : C.ink }}>{c.name}</Text>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{brl(c.value)}</Text>
              <Ionicons name="chevron-forward" size={16} color={C.faint} />
            </Pressable>
          </View>
        ))}
        {rest > 0 || allCats ? (
          <View>
            <RowDivider />
            <Pressable onPress={() => setAllCats(!allCats)} accessibilityRole="button" style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: C.green, fontWeight: '700', fontSize: 13 }}>{allCats ? 'Mostrar menos' : `Ver mais ${rest}`}</Text>
            </Pressable>
          </View>
        ) : null}
      </Card>

      {view.invest.aporte || view.invest.resgate ? (
        <Card pad={false}>
          <Pressable
            onPress={() => nav.navigate('Tabs', { screen: 'Lancamentos', params: { categoryId: 'investimento', ym: ymKey(ym) } })}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14 }}
          >
            <Ionicons name="trending-up-outline" size={22} color={C.green} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>Você investiu</Text>
              <Text style={{ fontSize: 12, color: C.muted }}>
                {[
                  view.invest.aporte && view.income ? `${Math.round(pct(view.invest.aporte, view.income))}% do que entrou` : null,
                  view.invest.resgate ? `resgatou ${brl(view.invest.resgate)}` : null,
                ].filter(Boolean).join(' · ') || 'Não conta como gasto'}
              </Text>
            </View>
            <Text style={{ fontSize: 17, fontWeight: '800', color: C.green }}>{brl(view.invest.aporte)}</Text>
            <Ionicons name="chevron-forward" size={16} color={C.faint} />
          </Pressable>
        </Card>
      ) : null}

      <H2 right={<LinkText title="Ver todas" onPress={() => nav.navigate('Tabs', { screen: 'ContasFixas' })} />}>A pagar</H2>
      {toPay.length ? (
        <Card pad={false}>
          {toPay.slice(0, 3).map((b, i) => (
            <View key={b.id}>
              {i > 0 ? <RowDivider /> : null}
              <Pressable onPress={() => nav.navigate('ContaFixa', { id: b.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, minHeight: 52 }}>
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: C.ink }}>{b.name}</Text>
                <View><Pill tone={b.status.due < todayYmd() ? 'danger' : 'neutral'} text={`${b.status.due < todayYmd() ? 'Venceu' : 'Vence'} ${ddmm(b.status.due)}`} /></View>
                <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{b.estimated ? '≈ ' : ''}{brl(b.value)}</Text>
              </Pressable>
            </View>
          ))}
        </Card>
      ) : <Empty text={view.bills.length ? 'Tudo pago neste período.' : 'Cadastre aluguel, luz, internet... na aba Contas fixas.'} />}
    </Screen>
  );
}
