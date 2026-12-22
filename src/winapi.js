'use strict';
// Read-only Win32 queries: where visible top-level windows are, and whether something is fullscreen.
// Plus the speakers' overall output level (a single number, never the audio itself).
// Nothing is moved, hooked or recorded. Returns [] off Windows or if the FFI can't load.

let api = null;
function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'win32') return api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const dwm = koffi.load('dwmapi.dll');
    const RECT = koffi.struct('VOLT_RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
    const HWND = koffi.pointer('VOLT_HWND', koffi.opaque());
    const EnumProc = koffi.proto('bool __stdcall VoltEnumProc(VOLT_HWND hwnd, intptr_t lparam)');
    api = {
      koffi, RECT,
      EnumWindows: user32.func('bool __stdcall EnumWindows(VoltEnumProc *cb, intptr_t lparam)'),
      IsWindowVisible: user32.func('bool __stdcall IsWindowVisible(VOLT_HWND hwnd)'),
      IsIconic: user32.func('bool __stdcall IsIconic(VOLT_HWND hwnd)'),
      GetWindowRect: user32.func('bool __stdcall GetWindowRect(VOLT_HWND hwnd, _Out_ VOLT_RECT *rect)'),
      GetWindowLongW: user32.func('long __stdcall GetWindowLongW(VOLT_HWND hwnd, int index)'),
      GetWindowThreadProcessId: user32.func('uint32_t __stdcall GetWindowThreadProcessId(VOLT_HWND hwnd, _Out_ uint32_t *pid)'),
      GetClassNameW: user32.func('int __stdcall GetClassNameW(VOLT_HWND hwnd, _Out_ uint16_t *buf, int max)'),
      GetForegroundWindow: user32.func('VOLT_HWND __stdcall GetForegroundWindow()'),
      DwmGetWindowAttribute: dwm.func('long __stdcall DwmGetWindowAttribute(VOLT_HWND hwnd, uint32_t attr, _Out_ void *out, uint32_t size)'),
      EnumProc,
    };
  } catch (e) {
    console.warn('[volt] window detection unavailable:', e.message);
    api = false;
  }
  return api;
}

const GWL_EXSTYLE = -20, WS_EX_TOOLWINDOW = 0x80, WS_EX_NOACTIVATE = 0x08000000, WS_EX_LAYERED = 0x80000, WS_EX_TRANSPARENT = 0x20;
const DWMWA_EXTENDED_FRAME_BOUNDS = 9, DWMWA_CLOAKED = 14;
const SKIP_CLASSES = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'NotifyIconOverflowWindow',
  'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow', 'TopLevelWindowForOverflowXamlIsland']);

function className(a, h) {
  const buf = new Uint16Array(128);
  const n = a.GetClassNameW(h, buf, 128);
  return String.fromCharCode(...buf.subarray(0, Math.max(0, n)));
}

function frameRect(a, h) {
  const b = Buffer.alloc(16);                     // DWM bounds exclude the invisible resize border
  if (a.DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, b, 16) === 0) {
    return { left: b.readInt32LE(0), top: b.readInt32LE(4), right: b.readInt32LE(8), bottom: b.readInt32LE(12) };
  }
  const r = {};
  return a.GetWindowRect(h, r) ? r : null;
}

/** Visible, un-minimised app windows in z-order (topmost first), physical-pixel rects. */
function listWindows() {
  const a = load();
  if (!a) return [];
  const out = [];
  const pid = [0];
  const cb = a.koffi.register((h) => {
    try {
      if (!a.IsWindowVisible(h) || a.IsIconic(h)) return true;
      const ex = a.GetWindowLongW(h, GWL_EXSTYLE);
      if (ex & WS_EX_TOOLWINDOW) return true;
      if (ex & WS_EX_LAYERED && ex & (WS_EX_TRANSPARENT | WS_EX_NOACTIVATE)) return true;   // see-through overlays (other pets, HUDs)
      a.GetWindowThreadProcessId(h, pid);
      if (pid[0] === process.pid) return true;                 // Volt's own windows
      const cloaked = Buffer.alloc(4);
      a.DwmGetWindowAttribute(h, DWMWA_CLOAKED, cloaked, 4);   // hidden UWP / other-desktop windows
      if (cloaked.readUInt32LE(0)) return true;
      const cls = className(a, h);
      if (SKIP_CLASSES.has(cls)) return true;
      const r = frameRect(a, h);
      if (!r || r.right - r.left < 80 || r.bottom - r.top < 60) return true;
      out.push({ id: Number(a.koffi.address(h)), cls, left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    } catch (e) { if (process.env.VOLT_DEBUG) console.error(e.message); }
    return true;
  }, a.koffi.pointer(a.EnumProc));
  try { a.EnumWindows(cb, 0); } finally { a.koffi.unregister(cb); }
  return out;
}

/** Physical rect of the foreground window if it is a real app window (not the desktop), else null. */
function foregroundRect() {
  const a = load();
  if (!a) return null;
  const h = a.GetForegroundWindow();
  if (!h) return null;
  const pid = [0];
  a.GetWindowThreadProcessId(h, pid);
  if (pid[0] === process.pid || SKIP_CLASSES.has(className(a, h))) return null;
  return frameRect(a, h);
}

/** An id for the current foreground window (0 if none): only compared, to notice when another app comes to the front. */
function foregroundId() {
  const a = load();
  const h = a && a.GetForegroundWindow();
  return h ? String(require('koffi').address(h)) : '';
}

// ---------------------------------------------------------------- output level (Core Audio peak meter)
let audio = null, meter = null, meterAge = 0;
function audioApi() {
  if (audio !== null) return audio;
  audio = false;
  const a = load();
  if (!a) return audio;
  try {
    const { koffi } = a, ole = koffi.load('ole32.dll');
    koffi.struct('VOLT_GUID', { d1: 'uint32', d2: 'uint16', d3: 'uint16', d4: koffi.array('uint8', 8) });
    const guid = (g) => { const h = g.replace(/-/g, ''); return { d1: parseInt(h.slice(0, 8), 16), d2: parseInt(h.slice(8, 12), 16), d3: parseInt(h.slice(12, 16), 16), d4: [...Buffer.from(h.slice(16), 'hex')] }; };
    audio = {
      koffi, guid,
      CoInitializeEx: ole.func('long __stdcall CoInitializeEx(void*, uint32)'),
      CoCreateInstance: ole.func('long __stdcall CoCreateInstance(VOLT_GUID*, void*, uint32, VOLT_GUID*, _Out_ void**)'),
      GetDefault: koffi.proto('long __stdcall VoltGetDefaultEndpoint(void*, int, int, _Out_ void**)'),
      Activate: koffi.proto('long __stdcall VoltActivate(void*, VOLT_GUID*, uint32, void*, _Out_ void**)'),
      GetPeak: koffi.proto('long __stdcall VoltGetPeakValue(void*, _Out_ float*)'),
      Release: koffi.proto('uint32 __stdcall VoltRelease(void*)'),
    };
    audio.CoInitializeEx(null, 2);                 // already initialised by Electron is fine too
  } catch (e) { console.warn('[volt] audio level unavailable:', e.message); audio = false; }
  return audio;
}
/** Call slot i of a COM object's vtable. */
function vcall(au, obj, i, proto, ...args) {
  const fn = au.koffi.decode(au.koffi.decode(obj, 'void *'), i * 8, 'void *');
  return au.koffi.call(fn, proto, obj, ...args);
}
function openMeter(au) {
  const CLSCTX_ALL = 0x17, out = [null];
  if (au.CoCreateInstance(au.guid('BCDE0395-E52F-467C-8E3D-C4579291692E'), null, CLSCTX_ALL, au.guid('A95664D2-9614-4F35-A746-DE8DB63617E6'), out) < 0) return null;
  const en = out[0], dev = [null], m = [null];
  try {
    if (vcall(au, en, 4, au.GetDefault, 0 /* eRender */, 0 /* eConsole */, dev) < 0) return null;
    const hr = vcall(au, dev[0], 3, au.Activate, au.guid('C02216F6-8C67-4B5B-9D00-D008E73E0064'), CLSCTX_ALL, null, m);
    vcall(au, dev[0], 2, au.Release);
    return hr < 0 ? null : m[0];
  } finally { vcall(au, en, 2, au.Release); }
}
/** Peak output level 0..1 of the default speakers, or null if unavailable. */
function audioPeak() {
  const au = audioApi();
  if (!au) return null;
  try {
    if (meter && ++meterAge > 30) { vcall(au, meter, 2, au.Release); meter = null; }   // follow headphone/speaker switches
    if (!meter) { meter = openMeter(au); meterAge = 0; }
    if (!meter) return null;
    const v = [0];
    if (vcall(au, meter, 3, au.GetPeak, v) < 0) { meter = null; return null; }
    return v[0];
  } catch (e) { if (process.env.VOLT_DEBUG) console.error(e.message); meter = null; return null; }
}

module.exports = { listWindows, foregroundRect, foregroundId, audioPeak, available: () => !!load() };
