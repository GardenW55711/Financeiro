// Verificador de atualização. Existem dois tipos:
// - "interna": só o código mudou. O app baixa e troca por dentro, sem instalar nada (sem Play Protect).
//   É o caso normal. Ao abrir, o Android já baixa sozinho e a versão nova vale na próxima abertura.
// - "apk": mudou a parte nativa (bibliotecas, ícone, permissões). Aí precisa instalar o APK do GitHub.

import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Updates from 'expo-updates';
import { Linking } from 'react-native';
import { compareVersions, updateKind } from './lib/version';

export const REPO = 'GardenW55711/Financeiro';

const STATUS_URL = `https://raw.githubusercontent.com/${REPO}/ota/status.json`;

export type UpdateInfo = {
  kind: 'interna' | 'apk';
  version: string;
  notes: string;
  apkUrl: string;
  pageUrl: string;
};

export function currentVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/**
 * Descobre qual é a versão mais nova publicada.
 * Caminho 1: a página normal do GitHub (github.com/.../releases/latest), que redireciona
 * para a página da versão mais nova. Não tem limite de consultas.
 * Caminho 2 (reserva): a API do GitHub, que tem limite de 60 consultas por hora por
 * endereço de internet. Em internet móvel, muita gente divide o mesmo endereço,
 * então esse limite estoura fácil (foi o que travou o aviso de atualização).
 */
async function latestRelease(): Promise<{ version: string; apkUrl: string; notes: string } | null> {
  const bust = `t=${Date.now()}`;
  try {
    const res = await fetch(`https://github.com/${REPO}/releases/latest?${bust}`, {
      headers: { 'Cache-Control': 'no-cache' },
    });
    const m = String(res.url || '').match(/\/releases\/tag\/v?([0-9][0-9.]*)/i);
    if (res.ok && m) {
      const version = m[1];
      return {
        version,
        apkUrl: `https://github.com/${REPO}/releases/download/v${version}/financeiro-v${version}.apk`,
        notes: '',
      };
    }
  } catch {
    // tenta o caminho 2
  }
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest?${bust}`, {
    headers: { Accept: 'application/vnd.github+json', 'Cache-Control': 'no-cache' },
  });
  // 404: ou não há versão publicada, ou o repositório está privado (aí o app não enxerga nada).
  if (res.status === 404) throw new Error('Não encontrei as versões no GitHub. Confira se o repositório Financeiro está público.');
  if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`);
  const rel = await res.json();
  const version = String(rel.tag_name ?? '').replace(/^v/i, '');
  const asset = (rel.assets ?? []).find((a: any) => String(a.name).endsWith('.apk'));
  if (!version || !asset) return null;
  return { version, apkUrl: String(asset.browser_download_url), notes: String(rel.body ?? '') };
}

/** Retorna os dados da versão nova, ou null se o app já está atualizado. */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(`${STATUS_URL}?t=${Date.now()}`, { headers: { 'Cache-Control': 'no-cache' } });
    if (res.ok) {
      const status = await res.json();
      const kind = updateKind(status, currentVersion(), Updates.runtimeVersion);
      if (!kind) return null;
      const version = kind === 'apk' ? status.apkVersion : status.version;
      return {
        kind, version, notes: '',
        apkUrl: `https://github.com/${REPO}/releases/download/v${version}/financeiro-v${version}.apk`,
        pageUrl: `https://github.com/${REPO}/releases/latest`,
      };
    }
  } catch {
    // sem o arquivo de status: olha a página de versões do GitHub
  }
  const rel = await latestRelease();
  if (!rel || compareVersions(rel.version, currentVersion()) <= 0) return null;
  return { kind: 'apk', ...rel, pageUrl: `https://github.com/${REPO}/releases/latest` };
}

/** Aplica a versão nova. onProgress (0 a 1) só é usado no APK. */
export async function applyUpdate(info: UpdateInfo, onProgress?: (p: number) => void): Promise<void> {
  if (info.kind === 'apk') return downloadAndInstall(info, onProgress);
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) throw new Error('A versão nova ainda está chegando ao GitHub. Tente de novo em alguns minutos.');
  await Updates.fetchUpdateAsync();
  await Updates.reloadAsync();
}

/** Baixa o APK e abre a tela de instalação. onProgress recebe de 0 a 1. */
async function downloadAndInstall(info: UpdateInfo, onProgress?: (p: number) => void): Promise<void> {
  const dest = `${FileSystem.cacheDirectory}financeiro-v${info.version}.apk`;
  try {
    const dl = FileSystem.createDownloadResumable(info.apkUrl, dest, {}, (p) => {
      if (p.totalBytesExpectedToWrite > 0) onProgress?.(p.totalBytesWritten / p.totalBytesExpectedToWrite);
    });
    const result = await dl.downloadAsync();
    if (!result || result.status !== 200) throw new Error('download falhou');
    const contentUri = await FileSystem.getContentUriAsync(result.uri);
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      flags: 1, // FLAG_GRANT_READ_URI_PERMISSION: deixa o instalador ler o arquivo
      type: 'application/vnd.android.package-archive',
    });
  } catch {
    // Plano B: abre o link no navegador, que baixa o APK normalmente
    await Linking.openURL(info.apkUrl);
  }
}
