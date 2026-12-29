// O expo-updates espera que o servidor mande um cabeçalho dizendo a versão do protocolo.
// O GitHub entrega arquivos simples, sem esse cabeçalho. Este ajuste diz: "se não vier, é a versão 1".
// Roda sozinho depois do npm install / npm ci.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '../node_modules/expo-updates/android/src/main/java/expo/modules/updates/loader/FileDownloader.kt');
const from = 'protocolVersionRaw = responseHeaders["expo-protocol-version"],';
const to = 'protocolVersionRaw = responseHeaders["expo-protocol-version"] ?: "1",';

const src = fs.readFileSync(file, 'utf8');
if (!src.includes(to)) {
  // Se o expo-updates mudar por dentro, é melhor parar aqui do que gerar um app que não se atualiza
  if (!src.includes(from)) throw new Error('patch-expo-updates: não achei o trecho para ajustar. Confira a versão do expo-updates.');
  fs.writeFileSync(file, src.replace(from, to));
}
