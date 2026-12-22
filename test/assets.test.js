'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadAssets, AssetError } = require('../src/assets');

const real = path.join(__dirname, '..', 'assets');

function copyKit() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'volt-assets-'));
  fs.cpSync(path.join(real, 'engine'), path.join(d, 'engine'), { recursive: true });
  for (const f of ['Atlas.json', 'Wardrobe.json']) fs.copyFileSync(path.join(real, f), path.join(d, f));
  return d;
}

test('real assets load: 72 actions, 8 forms', () => {
  const a = loadAssets(real);
  assert.strictEqual(Object.keys(a.clips).length, 72);
  assert.strictEqual(a.wardrobe.forms.length, 8);
});

test('missing files give readable errors', () => {
  for (const [rm, msg] of [['engine/VoltEngine.js', /engine\/VoltEngine\.js/], ['Atlas.json', /Missing Atlas\.json/], ['Wardrobe.json', /Missing Wardrobe\.json/]]) {
    const d = copyKit();
    fs.rmSync(path.join(d, rm));
    assert.throws(() => loadAssets(d), (e) => e instanceof AssetError && msg.test(e.message));
  }
});

test('old 96 px atlas is refused', () => {
  const d = copyKit();
  const a = JSON.parse(fs.readFileSync(path.join(d, 'Atlas.json')));
  delete a.version; a.frameWidth = 96;
  fs.writeFileSync(path.join(d, 'Atlas.json'), JSON.stringify(a));
  assert.throws(() => loadAssets(d), /version 2/);
});
