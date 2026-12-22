'use strict';
// Loads and checks Atlas.json, Wardrobe.json and the engine file. Throws readable errors.

const fs = require('fs');
const path = require('path');
const C = require('./config');

class AssetError extends Error {}

function readJson(dir, name) {
  const f = path.join(dir, name);
  if (!fs.existsSync(f)) throw new AssetError(`Missing ${name} in\n${dir}\n\nCopy it from the Volt_Studio kit.`);
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new AssetError(`${name} is not valid JSON: ${e.message}`); }
}

function loadAssets(dir) {
  const engine = path.join(dir, 'engine', 'VoltEngine.js');
  if (!fs.existsSync(engine)) throw new AssetError(`Missing engine/VoltEngine.js in\n${dir}\n\nCopy the engine folder from the Volt_Studio kit.`);
  const atlas = readJson(dir, 'Atlas.json');
  const wardrobe = readJson(dir, 'Wardrobe.json');

  if (atlas.version !== 2) throw new AssetError(`Atlas.json is version ${atlas.version}; this app needs version 2 (160 px cells). The old 96 px Volt sheets don't apply.`);
  if (atlas.frameWidth !== C.FRAME || atlas.frameHeight !== C.FRAME || atlas.frameCount !== C.FRAMES_PER_CLIP
      || atlas.width !== C.SHEET || atlas.height !== C.SHEET) {
    throw new AssetError(`Atlas.json describes ${atlas.frameCount} frames of ${atlas.frameWidth}x${atlas.frameHeight} on ${atlas.width}x${atlas.height}; expected 8 of 160x160 on 3840x3840.`);
  }
  if (!atlas.anchor || atlas.anchor.x !== C.ANCHOR[0] || atlas.anchor.y !== C.ANCHOR[1]) throw new AssetError('Atlas.json anchor must be (80, 133).');
  const clips = {};
  for (const [name, a] of Object.entries(atlas.animations || {})) {
    if (!Number.isInteger(a.x) || !Number.isInteger(a.y) || !(a.fps > 0) || typeof a.loop !== 'boolean') throw new AssetError(`Action "${name}" in Atlas.json is malformed.`);
    if (a.x < 0 || a.y < 0 || a.x + C.FRAME * C.FRAMES_PER_CLIP > C.SHEET || a.y + C.FRAME > C.SHEET) throw new AssetError(`Action "${name}" falls outside the 3840x3840 sheet.`);
    clips[name] = { x: a.x, y: a.y, fps: a.fps, loop: a.loop, group: a.group || 'Other' };
  }
  if (Object.keys(clips).length !== C.ACTIONS) throw new AssetError(`Atlas.json lists ${Object.keys(clips).length} actions; expected ${C.ACTIONS}.`);
  if (!clips.idle) throw new AssetError('Atlas.json has no "idle" action.');

  const okW = Array.isArray(wardrobe.slots) && Array.isArray(wardrobe.catalog) && Array.isArray(wardrobe.pigments)
    && Array.isArray(wardrobe.forms) && wardrobe.forms.length === 8 && wardrobe.slots.length === 6
    && wardrobe.catalog.length === 6 && wardrobe.catalog.every((c) => Array.isArray(c) && c.length === 9)
    && wardrobe.pigments.length === 8
    && wardrobe.forms.every((f) => typeof f.name === 'string' && Number.isInteger(f.level) && Array.isArray(f.signature) && f.signature.length === 6);
  if (!okW) throw new AssetError('Wardrobe.json must have 8 forms, 6 slots with 9 items each, and 8 dyes.');
  return { dir, engine, atlas, wardrobe, clips };
}

module.exports = { loadAssets, AssetError };
