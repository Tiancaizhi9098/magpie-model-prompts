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

async function launch(service) {
  let destination;
  const status = { textContent: '' };
  await runInNewContext(launcher, {
    URL,
    magpie: { ready: Promise.resolve(), service },
    document: {
      getElementById: () => status,
      createElement: () => ({ remove() {} }),
      head: { append: (script) => script.onload() },
    },
    location: { href: locationURL, replace: (url) => { destination = url; } },
    window: { MODEL_PROMPT_SERVICE: { base: loopback, token } },
    setTimeout: (callback) => queueMicrotask(callback),
  });
  assert.equal(status.textContent, '');
  return destination;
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
  assert.equal(await launch(service), service + 'editor.html#' + token);
});

test('falls back to loopback when the bridge offers no page service', async () => {
  assert.equal(await launch(''), loopback + '/editor.html#' + token);
});
