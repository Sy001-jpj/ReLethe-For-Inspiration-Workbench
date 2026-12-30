// Run on the release checkout. No user data or credentials are needed.
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const [tag, repository = ''] = process.argv.slice(2);
const version = (tag || '').trim().replace(/^v/, '');
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ||
    !version.split('.').every(n => Number.isSafeInteger(Number(n)))) {
  throw new Error('Use a stable release tag such as v1.0.1');
}
if (repository && (!/^[\w-]+\/[\w.-]+$/.test(repository) || /\/\.{1,2}$/.test(repository))) {
  throw new Error('Expected a public GitHub repository in owner/name form');
}
// On GitHub Pages publish only the release fields needed to identify the
// official artifact. A source-only release still gets a version-only manifest.
const manifest = {version, repository};
if (process.argv[4] === '--published') {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const release = event.release;
  if (event.action !== 'published' || event.repository?.full_name !== repository ||
      release?.tag_name !== tag || release.draft !== false || release.prerelease !== false) {
    throw new Error('Release event and requested build do not match');
  }
  const name = `ReLethe-v${version}-Windows-x64.zip`;
  const files = (release.assets || []).filter(a => a?.name === name);
  if (files.length === 1) {
    const {id, size, state, digest, browser_download_url} = files[0];
    if (state === 'uploaded' && Number.isSafeInteger(id) && id > 0 &&
        Number.isSafeInteger(size) && size > 0 && size <= 128 * 1024 * 1024 &&
        /^sha256:[a-f0-9]{64}$/i.test(digest) &&
        browser_download_url === `https://github.com/${repository}/releases/download/${tag}/${name}`) {
      manifest.release = {tag_name:tag, draft:false, prerelease:false,
        assets:[{id, name, size, state, digest, browser_download_url}]};
    }
  }
  if (!manifest.release) console.warn('No verifiable Windows asset. Publishing version information only.');
}
const page = join(root, 'index.html');
const html = await readFile(page, 'utf8');
const meta = /<meta name="relethe-version" content="[^"]+">/g;
if (html.match(meta)?.length !== 1) throw new Error('Expected one relethe-version meta element');
const stamp = source => source.replace(/((?:src|href)="\.\/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g, '$1?v=' + version + '"');
await writeFile(page, stamp(html.replace(meta, `<meta name="relethe-version" content="${version}">`)));
await writeFile(join(root, 'version.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('ReLethe v' + version + ' · ' + (repository || 'same origin'));

