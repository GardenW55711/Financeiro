import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from './Text';
import * as Updates from 'expo-updates';
import Ionicons from '@expo/vector-icons/Ionicons';
import { C } from '../theme';
import { PrimaryButton, TextButton } from './ui';
import { applyUpdate, checkForUpdate, UpdateInfo } from '../updater';

// Confere só uma vez por abertura do app
let checkedThisSession = false;
let cached: UpdateInfo | null = null;

export default function UpdateBanner() {
  // Ao abrir, o Android já procura e baixa sozinho a atualização interna. Aqui só avisamos que está pronta.
  const { isUpdatePending } = Updates.useUpdates();
  const [info, setInfo] = useState<UpdateInfo | null>(cached);
  const [progress, setProgress] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (checkedThisSession) return;
    checkedThisSession = true;
    checkForUpdate()
      .then((i) => { cached = i; setInfo(i); })
      .catch(() => {}); // sem internet: tenta de novo na próxima abertura
  }, []);

  const needsApk = info?.kind === 'apk';
  if (hidden || (!isUpdatePending && !needsApk)) return null;

  const start = async () => {
    setProgress(0);
    try {
      if (isUpdatePending) await Updates.reloadAsync();
      else if (info) await applyUpdate(info, setProgress);
    } catch (e: any) {
      Alert.alert('Não deu para atualizar', String(e?.message ?? e));
    } finally {
      setProgress(null);
    }
  };

  return (
    <View style={{ backgroundColor: C.primarySoft, borderRadius: 16, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Ionicons name="arrow-down-circle" size={24} color={C.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>
            {isUpdatePending ? 'Atualização pronta' : `Nova versão disponível (${info?.version})`}
          </Text>
          <Text style={{ fontSize: 12, color: C.primaryInk, lineHeight: 17 }}>
            {isUpdatePending ? 'Já foi baixada. Entra sozinha na próxima vez que você abrir o app.'
              : progress === null ? 'Esta precisa ser instalada pelo Android. Seus dados continuam.'
                : `Baixando... ${Math.round(progress * 100)}%`}
          </Text>
        </View>
      </View>
      <PrimaryButton title={isUpdatePending ? 'Usar agora' : 'Atualizar'} onPress={start} loading={progress !== null} />
      {progress === null ? <TextButton title="Depois" onPress={() => setHidden(true)} /> : null}
    </View>
  );
}
