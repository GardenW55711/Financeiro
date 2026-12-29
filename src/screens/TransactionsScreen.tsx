import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Chip, Empty, IconButton, Loading, MonthNav, RowDivider, Screen, Title } from '../components/ui';
import { C } from '../theme';
import { TabParamList, useNav } from '../navigation';
import { Account, accountLabel, listAccounts, listCategories, listTransactions, parseTags, Tx } from '../db';
import { Category } from '../lib/categories';
import { longDate, monthEnd, monthStart, todayYmd, ymOf, YM } from '../lib/dates';
import { brl, normalize } from '../lib/format';

export default function TransactionsScreen() {
  const nav = useNav();
  const route = useRoute<RouteProp<TabParamList, 'Lancamentos'>>();
  const [ym, setYm] = useState<YM>(() => ymOf(todayYmd()));
  const [cat, setCat] = useState<string | null>(null);
  const [acc, setAcc] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [txs, setTxs] = useState<Tx[] | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);

  // Quando outra tela manda um filtro (ex.: tocou numa categoria no Início)
  useEffect(() => {
    const p = route.params;
    if (!p) return;
    if (p.ym) setYm(ymOf(`${p.ym}-01`));
    setCat(p.categoryId ?? null);
    setAcc(p.accountId ?? null);
  }, [route.params]);

  const load = useCallback(async () => {
    const [t, c, a] = await Promise.all([
      listTransactions({ from: monthStart(ym), to: monthEnd(ym) }), listCategories(), listAccounts(),
    ]);
    setTxs(t);
    setCats(c);
    setAccounts(a);
  }, [ym]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);
  const accById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const filtered = useMemo(() => {
    if (!txs) return [];
    const q = normalize(search);
    return txs.filter((t) => {
      if (acc && (t.account_id ?? 'manual') !== acc) return false;
      if (cat === 'none' && (t.category_id || t.type !== 'DEBIT')) return false;
      if (cat && cat !== 'none' && t.category_id !== cat) return false;
      if (q) {
        const hay = normalize(`${t.description} ${t.display_name ?? ''} ${t.note ?? ''} ${parseTags(t.tags).join(' ')} ${catById.get(t.category_id ?? '')?.name ?? ''}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [txs, search, cat, acc, catById]);

  const groups = useMemo(() => {
    const map = new Map<string, Tx[]>();
    filtered.forEach((t) => map.set(t.date, [...(map.get(t.date) || []), t]));
    return Array.from(map.entries());
  }, [filtered]);

  if (!txs) return <Loading />;

  const noneCount = txs.filter((t) => t.type === 'DEBIT' && !t.category_id).length;
  const accSel = acc ? accById.get(acc) : undefined;
  const accLabel = accSel ? `${accSel.bank_name ?? ''} ${accountLabel(accSel)}`.trim() : 'Lançados à mão';
  const filteredTotal = filtered.filter((t) => t.type === 'DEBIT').reduce((a, t) => a + Math.abs(t.amount), 0);
  const usedCats = cats.filter((c) => txs.some((t) => t.category_id === c.id));

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <Title>Gastos</Title>
        <IconButton name="add" label="Adicionar gasto manual" filled onPress={() => nav.navigate('Detalhe', {})} />
      </View>
      <MonthNav ym={ym} onChange={setYm} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 14 }}>
        <Ionicons name="search" size={18} color={C.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar"
          placeholderTextColor={C.faint}
          accessibilityLabel="Buscar lançamentos"
          style={{ flex: 1, fontSize: 15, color: C.ink, minHeight: 44 }}
        />
        <Pressable onPress={() => setShowFilters(!showFilters)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Filtros" accessibilityState={{ expanded: showFilters }}>
          <Ionicons name={showFilters ? 'close' : 'filter'} size={20} color={cat || acc ? C.green : C.ink2} />
        </Pressable>
      </View>

      {showFilters ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {accounts.map((a) => (
            <Chip key={a.id} label={`${a.bank_name ?? ''} ${accountLabel(a)}`.trim()} active={acc === a.id} onPress={() => setAcc(acc === a.id ? null : a.id)} />
          ))}
          {usedCats.map((c) => (
            <Chip key={c.id} label={c.name} color={c.color} active={cat === c.id} onPress={() => setCat(cat === c.id ? null : c.id)} />
          ))}
        </View>
      ) : null}

      {cat || acc || noneCount > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {cat && cat !== 'none' && !showFilters ? <Chip label={`${catById.get(cat)?.name ?? 'Categoria'}  ✕`} active onPress={() => setCat(null)} /> : null}
          {acc && !showFilters ? <Chip label={`${accLabel}  ✕`} active onPress={() => setAcc(null)} /> : null}
          {noneCount > 0 && (!cat || cat === 'none') ? (
            <Chip label={cat === 'none' ? 'Sem categoria  ✕' : `${noneCount} sem categoria`} dashed active={cat === 'none'} onPress={() => setCat(cat === 'none' ? null : 'none')} />
          ) : null}
          {cat || acc ? <Text style={{ marginLeft: 'auto', fontSize: 15, fontWeight: '800', color: C.ink }}>{brl(filteredTotal)}</Text> : null}
        </View>
      ) : null}

      {groups.length === 0 ? <Empty text={txs.length ? 'Nada encontrado com esses filtros.' : 'Nenhum lançamento neste mês. Sincronize no Início ou adicione um gasto no botão +.'} /> : null}

      {groups.map(([date, list]) => {
        // Soma do dia só com gastos de verdade (sem transferência entre suas contas nem fatura)
        const out = list.filter((t) => t.type === 'DEBIT' && !catById.get(t.category_id ?? '')?.excluded).reduce((a, t) => a + Math.abs(t.amount), 0);
        return (
          <View key={date} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink2 }}>{longDate(date)}</Text>
              {out ? <Text style={{ fontSize: 13, fontWeight: '600', color: C.muted }}>− {brl(out)}</Text> : null}
            </View>
            <Card pad={false}>
              {list.map((t, i) => {
                const c = t.category_id ? catById.get(t.category_id) : undefined;
                const isMove = t.category_id === 'transferencia';
                const isInv = t.category_id === 'investimento';
                const entering = t.type === 'CREDIT'; // dinheiro entrando na conta
                const isIn = t.type === 'CREDIT' && !isMove && !isInv;
                const none = !c && !isIn;
                return (
                  <View key={t.id}>
                    {i > 0 ? <RowDivider /> : null}
                    <Pressable onPress={() => nav.navigate('Detalhe', { id: t.id })} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 14, paddingVertical: 12, alignItems: 'center' }}>
                      <View style={{
                        width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
                        backgroundColor: isIn ? C.greenSoft : none ? C.warnSoft : `${c?.color ?? C.faint}22`,
                        borderWidth: none ? 1.5 : 0, borderStyle: 'dashed', borderColor: C.warn,
                      }}>
                        <Text style={{ fontWeight: '800', fontSize: 15, color: isIn ? C.greenDark : none ? C.warnDark : c?.color ?? C.ink }}>
                          {isMove ? '⇄' : isInv ? (entering ? '↙' : '↗') : isIn ? '+' : (c?.name ?? '?').charAt(0)}
                        </Text>
                      </View>
                      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: C.ink }}>{t.display_name || t.description}</Text>
                        <Text numberOfLines={1} style={{ fontSize: 12, color: none ? C.warnDark : C.muted }}>
                          {isMove ? 'Entre minhas contas' : isInv ? `${t.type === 'CREDIT' ? 'Resgate' : 'Investimento'}${t.cat_detail ? ` · ${t.cat_detail}` : ''}` : isIn ? 'Entrada' : (cat && t.cat_detail) || c?.name || 'Sem categoria'}
                          {t.total_installments && t.total_installments > 1 ? ` · ${t.installment_number}/${t.total_installments}` : ''}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: isMove || (isInv && entering) ? C.faint : isIn || isInv ? C.green : C.ink }}>
                        {isInv ? '' : t.type === 'CREDIT' ? '+ ' : '− '}{brl(Math.abs(t.amount))}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </Card>
          </View>
        );
      })}
    </Screen>
  );
}
