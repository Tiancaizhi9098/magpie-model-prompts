import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { VERSION } from '../lib/service.mjs';

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const launcher = await readFile(new URL('../page/launch.js', import.meta.url), 'utf8');
const locationURL = 'https://magpie.example/_magpie/plugin/test-id/page/launch.html';
const loopback = 'http://127.0.0.1:34931';
const token = 'example-editor-token';

async function launch(service, misses = 0) {
  let destination;
  const delays = [];
  const status = { textContent: '' };
  await runInNewContext(launcher, {
    URL,
    magpie: { ready: Promise.resolve(), service },
    document: {
      getElementById: () => status,
      createElement: () => ({ remove() {} }),
      head: { appendChild: (script) => misses-- > 0 ? script.onerror() : script.onload() },
    },
    location: { href: locationURL, replace: (url) => { destination = url; } },
    window: { MODEL_PROMPT_SERVICE: { base: loopback, token } },
    setTimeout: (callback, ms) => { delays.push(ms); queueMicrotask(callback); },
  });
  assert.equal(status.textContent, '');
  return { destination, delays };
}

test('declares the local editor to Magpie and preserves custom ports', () => {
  assert.deepEqual(manifest.magpie.page.service, {
    port: manifest.magpie.options.servicePort,
    option: 'servicePort',
  });
  assert.equal(manifest.version, VERSION);
});

test('launches a remote editor through the Magpie page service', async () => {
  const service = 'https://magpie.example/_magpie/plugin/test-id/_magpie/service/';
  assert.deepEqual(await launch(service), { destination: service + 'editor.html#' + token, delays: [] });
});

test('falls back to loopback when the bridge offers no page service', async () => {
  assert.deepEqual(await launch(''), { destination: loopback + '/editor.html#' + token, delays: [] });
});

test('cold start retries promptly and stops waiting once the service is ready', async () => {
  assert.deepEqual(await launch('', 3), { destination: loopback + '/editor.html#' + token, delays: [100, 200, 400] });
});
