// Consulta o cadastro público da empresa (Receita Federal) pela BrasilAPI, que é grátis e sem chave.
// Só o CNPJ da loja sai do celular. Valor, data, descrição e CPF nunca são enviados.

import { cnpjsToLookup, getSetting, saveMerchant, setSetting } from './db';
import { cnaeDigits } from './lib/classify';

const MAX_PER_SYNC = 60; // o que passar disso fica para a próxima sincronização

export async function lookupEnabled(): Promise<boolean> {
  return (await getSetting('cnpj_lookup')) !== '0';
}

export async function setLookupEnabled(on: boolean): Promise<void> {
  await setSetting('cnpj_lookup', on ? '1' : '0');
}

/** Consulta os CNPJs novos, um de cada vez. Se o serviço cair ou pedir calma, para e tenta na próxima. */
export async function lookupMerchants(): Promise<number> {
  if (!(await lookupEnabled())) return 0;
  let found = 0;
  for (const cnpj of await cnpjsToLookup(MAX_PER_SYNC)) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { signal: ctrl.signal });
      if (res.status === 404 || res.status === 400) {
        await saveMerchant({ cnpj, name: null, cnae: null, activity: null });
        continue;
      }
      if (!res.ok) break;
      const d = await res.json();
      await saveMerchant({
        cnpj,
        name: d.nome_fantasia || d.razao_social || null,
        cnae: cnaeDigits(d.cnae_fiscal),
        activity: d.cnae_fiscal_descricao || null,
      });
      found++;
    } catch {
      break; // sem internet ou demorou demais
    } finally {
      clearTimeout(timer);
    }
  }
  return found;
}
