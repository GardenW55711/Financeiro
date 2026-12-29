import React, { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { Text, TextInput } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Chip, Collapse, Field, Loading, Notice, PrimaryButton, RowDivider, Screen, Segmented, SwitchRow, TextButton, s as ui } from '../components/ui';
import { C } from '../theme';
import {
  addCategory, applyClassification, applyTransferDetection, deleteCategory, deleteRule, getItemIds, getPaySettings, getSetting, getTransferSettings,
  listCategories, listRules, setItemIds, setPaySettings, setTransferSettings, suggestOwnName, TransferSettings, wipeAll,
} from '../db';
import { clearCredentials, getClientId, hasSecret, saveCredentials, syncAll } from '../pluggy';
import { lookupEnabled, lookupMerchants, setLookupEnabled } from '../cnpj';
import { Category, CATEGORY_COLORS, DEFAULT_CATEGORIES, Rule } from '../lib/categories';
import { addMonths, shortDate, todayYmd, ymOf } from '../lib/dates';
import { day20Payment, fifthBusinessDay, PaySettings } from '../lib/paydays';
import { applyUpdate, checkForUpdate, currentVersion } from '../updater';
import { getBrapiToken, getQuote, setBrapiToken } from '../market';

export default function SettingsScreen() {
  const [loaded, setLoaded] = useState(false);
  const [clientId, setClientId] = useState('');
  const [secret, setSecret] = useState('');
  const [secretSaved, setSecretSaved] = useState(false);
  const [items, setItems] = useState<string[]>([]);
  const [newItem, setNewItem] = useState('');
  const [pay, setPay] = useState<PaySettings | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [newCat, setNewCat] = useState('');
  const [newColor, setNewColor] = useState(CATEGORY_COLORS[0]);
  const [syncing, setSyncing] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [tr, setTr] = useState<TransferSettings>({ enabled: true, names: [], docs: [] });
  const [names, setNames] = useState('');
  const [nameHint, setNameHint] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [lookup, setLookup] = useState(true);
  const [classifying, setClassifying] = useState(false);
  const [brapi, setBrapi] = useState('');
  const [brapiSaved, setBrapiSaved] = useState(false);
  const [testingBrapi, setTestingBrapi] = useState(false);

  const load = useCallback(async () => {
    const [id, hs, it, ps, cs, rs, w] = await Promise.all([
      getClientId(), hasSecret(), getItemIds(), getPaySettings(), listCategories(), listRules(), getSetting('last_sync_warnings'),
    ]);
    setClientId(id ?? '');
    setSecretSaved(hs);
    setItems(it);
    setPay(ps);
    setCats(cs);
    setRules(rs);
    try { setWarnings(w ? JSON.parse(w) : []); } catch { setWarnings([]); }
    setBrapiSaved(!!(await getBrapiToken()));
    const t = await getTransferSettings();
    setTr(t);
    setNames(t.names.join(', '));
    setNameHint(await suggestOwnName());
    setLookup(await lookupEnabled());
    setLoaded(true);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!loaded || !pay) return <Loading />;

  const updatePay = async (p: PaySettings) => {
    setPay(p);
    await setPaySettings(p);
  };

  const saveKeys = async () => {
    if (!clientId.trim()) return Alert.alert('Faltou o Client ID');
    if (!secret.trim() && !secretSaved) return Alert.alert('Faltou o Client Secret');
    await saveCredentials(clientId, secret.trim() || null);
    setSecret('');
    setSecretSaved(true);
    Alert.alert('Chaves salvas', 'Elas ficam guardadas no cofre do celular, só neste aparelho.');
  };

  const addItem = async () => {
    const v = newItem.trim();
    if (!/^[0-9a-f-]{36}$/i.test(v)) return Alert.alert('ID inválido', 'O ID do item tem 36 caracteres, no formato xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.');
    if (items.includes(v)) return setNewItem('');
    const next = [...items, v];
    setItems(next);
    setNewItem('');
    await setItemIds(next);
  };

  const removeItem = (id: string) => {
    Alert.alert('Remover este banco?', 'Os lançamentos já baixados continuam no app.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: async () => { const n = items.filter((x) => x !== id); setItems(n); await setItemIds(n); } },
    ]);
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const r = await syncAll();
      setWarnings(r.warnings);
      Alert.alert('Tudo certo!', `${r.accounts} conta(s) lidas, ${r.newTx} lançamento(s) novo(s), ${r.classified} classificado(s) e ${r.investments} investimento(s).`);
    } catch (e: any) {
      Alert.alert('Não deu para sincronizar', String(e?.message ?? e));
    } finally {
      setSyncing(false);
    }
  };

  const saveTransfers = async (next: TransferSettings) => {
    setTr(next);
    await setTransferSettings(next);
  };

  const runDetection = async () => {
    setDetecting(true);
    try {
      const list = names.split(/[,;\n]/).map((n) => n.trim()).filter((n) => n.split(/\s+/).length >= 2 || n.length >= 4);
      const next = { ...tr, names: list };
      await saveTransfers(next);
      const n = await applyTransferDetection();
      await applyClassification();
      Alert.alert('Pronto', n
        ? `${n} lançamento(s) reconhecido(s) como transferência entre suas contas. Eles não contam mais como gasto.`
        : 'Não encontrei transferências entre suas contas.');
    } catch (e: any) {
      Alert.alert('Não deu certo', String(e?.message ?? e));
    } finally {
      setDetecting(false);
    }
  };

  const runClassify = async () => {
    setClassifying(true);
    try {
      const shops = await lookupMerchants();
      const n = await applyClassification();
      Alert.alert('Pronto', `${n} gasto(s) mudaram de categoria.${shops ? ` ${shops} loja(s) consultada(s) pelo CNPJ.` : ''}`);
    } catch (e: any) {
      Alert.alert('Não deu certo', String(e?.message ?? e));
    } finally {
      setClassifying(false);
    }
  };

  const saveBrapi = async () => {
    if (!brapi.trim()) return Alert.alert('Cole o token da brapi primeiro');
    setTestingBrapi(true);
    try {
      await setBrapiToken(brapi);
      const q = await getQuote('PETR4', { force: true });
      setBrapi('');
      setBrapiSaved(true);
      Alert.alert('Tudo certo!', q?.price ? `Teste: PETR4 a R$ ${q.price.toFixed(2).replace('.', ',')}.` : 'Token salvo.');
    } catch (e: any) {
      Alert.alert('Não deu certo', String(e?.message ?? e));
    } finally {
      setTestingBrapi(false);
    }
  };

  const checkUpdate = async () => {
    setChecking(true);
    try {
      const info = await checkForUpdate();
      if (!info) {
        Alert.alert('Tudo em dia', `Você já está na versão mais nova (${currentVersion()}).`);
      } else {
        Alert.alert(`Versão ${info.version} disponível`, info.kind === 'interna'
          ? 'O app baixa e reabre sozinho. Seus dados continuam.'
          : 'Esta precisa ser instalada pelo Android. Seus dados continuam.', [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Atualizar', onPress: () => applyUpdate(info).catch((e) => Alert.alert('Não deu para atualizar', String(e?.message ?? e))) },
        ]);
      }
    } catch (e: any) {
      Alert.alert('Não consegui consultar o GitHub', `${String(e?.message ?? e)}\n\nVocê também pode baixar a versão nova pelo navegador.`, [
        { text: 'Fechar', style: 'cancel' },
        { text: 'Abrir no navegador', onPress: () => Linking.openURL('https://github.com/GardenW55711/Financeiro/releases/latest') },
      ]);
    } finally {
      setChecking(false);
    }
  };

  const wipe = () => {
    Alert.alert('Apagar todos os dados?', 'Lançamentos, contas fixas, regras e configurações deste aparelho serão apagados. As chaves da Pluggy também.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar tudo', style: 'destructive', onPress: async () => { await wipeAll(); await clearCredentials(); load(); } },
    ]);
  };

  const now = ymOf(todayYmd());
  const next5 = [0, 1].map((i) => shortDate(fifthBusinessDay(addMonths(now, i), pay)));
  const next20 = [0, 1].map((i) => shortDate(day20Payment(addMonths(now, i), pay)));
  const isDefault = (id: string) => DEFAULT_CATEGORIES.some((c) => c.id === id);

  return (
    <Screen edges={['bottom']}>
      <Collapse title="Meus pagamentos" sub="5º dia útil e dia 20">
        <Card style={{ gap: 6 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>5º dia útil</Text>
          <SwitchRow label="Sábado conta como dia útil" value={pay.countSaturday} onChange={(v) => updatePay({ ...pay, countSaturday: v })} />
          <SwitchRow label="Pular feriados nacionais" value={pay.skipHolidays} onChange={(v) => updatePay({ ...pay, skipHolidays: v })} />
          <Text style={ui.hint}>Próximas datas: {next5.join(' · ')}</Text>
        </Card>
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>Dia 20</Text>
          <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink }}>Se cair em fim de semana ou feriado</Text>
          <Segmented
            options={[{ value: 'antecipar', label: 'Antecipa' }, { value: 'adiar', label: 'Adia' }]}
            value={pay.rule20}
            onChange={(v) => updatePay({ ...pay, rule20: v })}
          />
          <Text style={ui.hint}>Próximas datas: {next20.join(' · ')}</Text>
        </Card>
      </Collapse>

      <Collapse title="Conexão com os bancos (Pluggy)" sub="Chaves e bancos conectados" open={!secretSaved || warnings.length > 0}>
        <Notice
          tone="info"
          title="Como conseguir essas informações"
          text="Use o Meu Pluggy (grátis para uso pessoal, até 5 bancos). O passo a passo está no README do projeto no GitHub. Toque para abrir a explicação da Pluggy."
          onPress={() => Linking.openURL('https://docs.pluggy.ai/en/docs/guides/meu-pluggy-personal-use')}
        />
        <Card style={{ gap: 14 }}>
          <Field label="Client ID" value={clientId} onChangeText={setClientId} autoCapitalize="none" autoCorrect={false} placeholder="Cole aqui o Client ID" />
          <Field
            label="Client Secret"
            value={secret}
            onChangeText={setSecret}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={secretSaved ? '•••••••• (já salvo — cole outro para trocar)' : 'Cole aqui o Client Secret'}
            hint="Fica guardado no cofre do celular. Nunca vai para o GitHub nem para outro lugar."
          />
          <PrimaryButton title="Salvar chaves" onPress={saveKeys} />
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={ui.label}>Bancos conectados (IDs dos itens)</Text>
          {items.length === 0 ? <Text style={ui.hint}>Nenhum ainda. Cole o ID de cada banco que aparece em “Connected Items” no painel da Pluggy.</Text> : null}
          {items.map((id) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="business-outline" size={18} color={C.primaryInk} />
              <Text style={{ flex: 1, fontSize: 12, color: C.ink2, fontFamily: 'monospace' }} numberOfLines={1}>{id}</Text>
              <Pressable onPress={() => removeItem(id)} accessibilityRole="button" accessibilityLabel="Remover banco" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="trash-outline" size={20} color={C.danger} />
              </Pressable>
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={newItem}
              onChangeText={setNewItem}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="ID do item"
              placeholderTextColor={C.faint}
              accessibilityLabel="ID do item"
              style={[ui.input, { flex: 1 }]}
            />
            <Pressable onPress={addItem} accessibilityRole="button" accessibilityLabel="Adicionar banco" style={[ui.iconBtn, { width: 48, height: 48, borderRadius: 14 }]}>
              <Ionicons name="add" size={22} color={C.ink} />
            </Pressable>
          </View>
          <PrimaryButton title="Testar e sincronizar agora" onPress={sync} loading={syncing} />
        </Card>
        {warnings.map((w) => <Notice key={w} title="Atenção" text={w} />)}
      </Collapse>

      <Collapse title="Transferências entre minhas contas" sub="O que não conta como gasto">
        <Card style={{ gap: 12 }}>
          <Text style={ui.hint}>
            Dinheiro que sai de uma conta sua e entra em outra conta sua não é gasto. O app reconhece sozinho quando:
            o CPF do outro lado é o seu, o banco marca como "mesma titularidade", o mesmo valor sai de uma conta e entra
            em outra sua em até 3 dias, ou o Pix tem o seu nome. Compra de investimento vai para “Investimentos”.
          </Text>
          <SwitchRow
            label="Reconhecer automaticamente"
            sub="Esses lançamentos vão para a categoria “Entre minhas contas”, que fica fora do gráfico."
            value={tr.enabled}
            onChange={(v) => saveTransfers({ ...tr, enabled: v })}
          />
          <Field
            label="Seu nome como aparece no extrato"
            optional
            value={names}
            onChangeText={setNames}
            autoCapitalize="words"
            placeholder={nameHint ?? 'Ex.: Eder Almeida'}
            hint="Ajuda a reconhecer Pix para você mesmo. Se tiver mais de um jeito, separe por vírgula."
          />
          {nameHint && !names.trim() ? (
            <TextButton title={`Usar “${nameHint}”`} color={C.primary} onPress={() => setNames(nameHint)} />
          ) : null}
          <PrimaryButton title="Salvar e reconhecer agora" onPress={runDetection} loading={detecting} />
          <Text style={ui.hint}>
            Errou algum? Abra o lançamento e toque em “Não é transferência minha”. O app não muda mais esse lançamento.
          </Text>
        </Card>
      </Collapse>

      <Collapse title="Dados da bolsa (brapi)" sub="Opcional, para a aba Carteira">
        <Card style={{ gap: 12 }}>
          <Text style={ui.hint}>
            Opcional. Com um token grátis da brapi, a aba Carteira mostra preço, P/L, P/VP, dividendos e preço justo das suas ações e FIIs.
            Crie a conta em brapi.dev, copie o token no painel e cole aqui. Ele fica guardado no cofre do celular.
          </Text>
          <Field
            label="Token da brapi"
            value={brapi}
            onChangeText={setBrapi}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder={brapiSaved ? 'Já salvo (cole outro para trocar)' : 'Cole aqui o token'}
          />
          <PrimaryButton title="Salvar e testar" onPress={saveBrapi} loading={testingBrapi} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <TextButton title="Abrir brapi.dev" onPress={() => Linking.openURL('https://brapi.dev/dashboard')} color={C.primary} />
            {brapiSaved ? <TextButton title="Remover token" color={C.danger} onPress={async () => { await setBrapiToken(null); setBrapiSaved(false); }} /> : null}
          </View>
        </Card>
      </Collapse>

      <Collapse title="Categorias" sub="Ver, criar e excluir">
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {cats.map((c) => (
              <Chip
                key={c.id}
                label={c.excluded ? `${c.name} (fora do gráfico)` : c.name}
                color={c.color}
                onPress={() => {
                  if (isDefault(c.id)) return Alert.alert(c.name, 'Esta é uma categoria padrão do app.');
                  Alert.alert(`Excluir “${c.name}”?`, 'Os lançamentos dela ficam sem categoria.', [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Excluir', style: 'destructive', onPress: async () => { await deleteCategory(c.id); load(); } },
                  ]);
                }}
              />
            ))}
          </View>
          <RowDivider />
          <Field label="Nova categoria" value={newCat} onChangeText={setNewCat} placeholder="Ex.: Pet, Academia" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {CATEGORY_COLORS.map((col) => (
              <Pressable key={col} onPress={() => setNewColor(col)} accessibilityRole="button" accessibilityLabel={`Cor ${col}`}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: col, borderWidth: newColor === col ? 3 : 0, borderColor: C.ink }} />
            ))}
          </View>
          <PrimaryButton
            title="Adicionar categoria"
            disabled={!newCat.trim()}
            onPress={async () => { await addCategory(newCat.trim(), newColor); setNewCat(''); load(); }}
          />
        </Card>
      </Collapse>

      <Collapse title="Classificação automática" sub="Como o app escolhe a categoria">
        <Card style={{ gap: 12 }}>
          <Text style={ui.hint}>
            O app olha o ramo do CNPJ, o tipo de loja informado na maquininha, a categoria do banco e as palavras da descrição.
            O que você classificou à mão nunca é trocado.
          </Text>
          <SwitchRow
            label="Consultar o CNPJ das lojas"
            sub="Envia só o CNPJ para a BrasilAPI (cadastro público). Valor, data e CPF não saem do celular."
            value={lookup}
            onChange={async (v) => { setLookup(v); await setLookupEnabled(v); }}
          />
          <PrimaryButton title="Classificar de novo agora" onPress={runClassify} loading={classifying} />
        </Card>
      </Collapse>

      <Collapse title="Regras automáticas" sub="O que você mandou o app lembrar">
        <Card style={{ gap: 8 }}>
          {rules.length === 0 ? <Text style={ui.hint}>Crie regras marcando “Lembrar para os próximos” ao classificar um lançamento.</Text> : null}
          {rules.map((r) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ flex: 1, fontSize: 13, color: C.ink }}>
                “{r.pattern}” → {cats.find((c) => c.id === r.category_id)?.name ?? 'sem categoria'}
              </Text>
              <Pressable onPress={async () => { await deleteRule(r.id); load(); }} accessibilityRole="button" accessibilityLabel="Apagar regra" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close-circle-outline" size={22} color={C.muted} />
              </Pressable>
            </View>
          ))}
        </Card>
      </Collapse>

      <Collapse title="Sobre o app" sub="Versão e atualização">
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 14, color: C.ink }}>Financeiro · versão {currentVersion()}</Text>
          <PrimaryButton title="Verificar atualização" onPress={checkUpdate} loading={checking} />
          <Text style={ui.hint}>O app se atualiza sozinho: baixa a versão nova ao abrir e usa ela na próxima abertura.</Text>
        </Card>
      </Collapse>

      <Collapse title="Dados" sub="Onde ficam e como apagar">
        <Text style={ui.hint}>Todos os dados ficam só neste celular. Se você desinstalar o app, eles são apagados.</Text>
        <TextButton title="Apagar todos os dados do app" color={C.danger} onPress={wipe} />
      </Collapse>
    </Screen>
  );
}
