// Publicação das atualizações internas (sem APK). Usado pelo GitHub Actions.
//   node scripts/ota.js prepare <numero>            escreve a versão no app.json
//   node scripts/ota.js mode <pasta-ota>            responde "js" (só código) ou "apk" (precisa instalar)
//   node scripts/ota.js publish <dist> <pasta-ota> <js|apk>   monta os arquivos da atualização
//
// "runtime" é a identidade da parte nativa do app (bibliotecas, ícone, permissões).
// Enquanto ela não muda, dá para trocar só o código. Mudou, precisa de APK novo.
// Analogia: trocar os móveis não exige obra; mudar uma parede, sim.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const BASE = 'https://raw.githubusercontent.com/GardenW55711/Financeiro/ota';
const KEEP = 5; // quantas versões de código ficam guardadas

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); };
const hash = (alg, buf, enc) => crypto.createHash(alg).update(buf).digest(enc);

function runtime() {
  const { expo } = read(path.join(ROOT, 'app.json'));
  const { version, runtimeVersion, updates, ...app } = expo;
  const { versionCode, ...android } = app.android;
  const h = crypto.createHash('sha256');
  h.update(JSON.stringify({ ...app, android }));
  h.update(fs.readFileSync(path.join(ROOT, 'package-lock.json')));
  h.update(fs.readFileSync(path.join(__dirname, 'patch-expo-updates.js')));
  const assets = path.join(ROOT, 'assets');
  for (const f of fs.readdirSync(assets).sort()) h.update(f).update(fs.readFileSync(path.join(assets, f)));
  return h.digest('hex').slice(0, 16);
}

function prepare(run) {
  if (!/^\d+$/.test(run)) throw new Error('Informe o número da versão');
  const file = path.join(ROOT, 'app.json');
  const json = read(file);
  const rt = runtime();
  json.expo.version = `1.0.${run}`;
  json.expo.android.versionCode = Number(run);
  json.expo.runtimeVersion = rt;
  json.expo.updates = { ...json.expo.updates, url: `${BASE}/${rt}/manifest.json` };
  write(file, json);
  // A hora é marcada antes de compilar, para o APK recém-instalado não baixar de novo o mesmo código
  write(path.join(ROOT, 'dist-info.json'), { createdAt: new Date().toISOString() });
  console.log(`versão 1.0.${run}, runtime ${rt}`);
}

function mode(ota) {
  const f = path.join(ota, 'status.json');
  return fs.existsSync(f) && read(f).runtime === read(path.join(ROOT, 'app.json')).expo.runtimeVersion ? 'js' : 'apk';
}

const MIME = { ttf: 'font/ttf', otf: 'font/otf', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', json: 'application/json' };

function publish(dist, ota, kind) {
  const { expo } = read(path.join(ROOT, 'app.json'));
  const rt = expo.runtimeVersion;
  const { createdAt } = read(path.join(ROOT, 'dist-info.json'));
  const meta = read(path.join(dist, 'metadata.json')).fileMetadata.android;
  const old = path.join(ota, 'status.json');
  const previous = fs.existsSync(old) ? read(old) : null;

  if (kind === 'apk') for (const f of fs.readdirSync(ota)) if (f !== '.git') fs.rmSync(path.join(ota, f), { recursive: true });

  const put = (src, dest, extra) => {
    const buf = fs.readFileSync(path.join(dist, src));
    const target = path.join(ota, rt, dest(hash('md5', buf, 'hex')));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buf);
    return {
      hash: hash('sha256', buf, 'base64url'),
      key: hash('md5', buf, 'hex'),
      url: `${BASE}/${path.relative(ota, target).split(path.sep).join('/')}`,
      ...extra,
    };
  };

  const launchAsset = put(meta.bundle, () => `bundles/${expo.version}.bundle`, { contentType: 'application/javascript' });
  const assets = meta.assets.map((a) => put(a.path, (md5) => `assets/${md5}`, {
    contentType: MIME[a.ext] ?? 'application/octet-stream', fileExtension: `.${a.ext}`,
  }));

  const h = hash('sha256', `${rt}:${expo.version}:${launchAsset.hash}`, 'hex');
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
  write(path.join(ota, rt, 'manifest.json'), {
    id, createdAt, runtimeVersion: rt, launchAsset, assets, metadata: {}, extra: { expoClient: expo },
  });
  write(path.join(ota, 'status.json'), {
    version: expo.version, runtime: rt, apkVersion: kind === 'apk' ? expo.version : previous.apkVersion,
  });

  // Guarda só os últimos códigos (os antigos ficam um tempo por causa do cache do GitHub)
  const dir = path.join(ota, rt, 'bundles');
  const n = (f) => Number(f.split('.')[2]);
  fs.readdirSync(dir).sort((a, b) => n(b) - n(a)).slice(KEEP).forEach((f) => fs.rmSync(path.join(dir, f)));
  console.log(`${kind}: ${expo.version} (${id})`);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'prepare') prepare(args[0]);
else if (cmd === 'mode') console.log(mode(args[0]));
else if (cmd === 'publish') publish(...args);
else throw new Error('Use: prepare, mode ou publish');
