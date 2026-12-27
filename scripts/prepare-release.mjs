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
const page = join(root, 'index.html');
const html = await readFile(page, 'utf8');
const meta = /<meta name="relethe-version" content="[^"]+">/g;
if (html.match(meta)?.length !== 1) throw new Error('Expected one relethe-version meta element');
const stamp = source => source.replace(/((?:src|href)="\.\/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g, '$1?v=' + version + '"');
const widget = join(root, 'widget.html');
const widgetPage = await readFile(widget, 'utf8');
await writeFile(page, stamp(html.replace(meta, `<meta name="relethe-version" content="${version}">`)));
await writeFile(widget, stamp(widgetPage));
await writeFile(join(root, 'version.json'), JSON.stringify({version, repository}, null, 2) + '\n');
console.log('ReLethe v' + version + ' · ' + (repository || 'same origin'));

