/** Compara versões tipo '1.0.12' e 'v1.0.9'. Retorna >0 se a for mais nova que b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export type PublishedStatus = { version: string; runtime: string; apkVersion: string };

/**
 * Que tipo de atualização serve para este celular? null = já está em dia.
 * Se a parte nativa (runtime) é a mesma, troca só o código. Se é outra, precisa do APK.
 */
export function updateKind(s: PublishedStatus, current: string, runtime: string | null): 'interna' | 'apk' | null {
  if (compareVersions(s.version, current) <= 0) return null;
  if (s.runtime === runtime) return 'interna';
  return compareVersions(s.apkVersion, current) > 0 ? 'apk' : null;
}
