'use strict';
// Talks to the Breakwater dock over its local pipe, when the dock is there. Without it this only retries quietly.
// Frames: 4-byte little-endian length, then JSON of at most 16 KB. The server accepts only this Windows user.
const net = require('net'), crypto = require('crypto');
const { execFile } = require('child_process');
const MAX = 16 * 1024, RETRY = 5000;

const pipeName = (session, sid) => `\\\\.\\pipe\\breakwater.tide.${session}.${crypto.createHash('sha256').update(sid).digest('hex').slice(0, 12)}`;
function encode(m) { const body = Buffer.from(JSON.stringify(m)), head = Buffer.alloc(4); head.writeInt32LE(body.length); return Buffer.concat([head, body]); }
/** Feeds bytes in, gives whole messages out. Throws on a frame that breaks the rules. */
function decoder(give) {
  let kept = Buffer.alloc(0);
  return (bytes) => {
    kept = Buffer.concat([kept, bytes]);
    while (kept.length >= 4) {
      const n = kept.readInt32LE(0); if (n < 2 || n > MAX) throw Error('frame length');
      if (kept.length < 4 + n) return;
      const m = JSON.parse(kept.subarray(4, 4 + n)); kept = kept.subarray(4 + n);
      if (m && m.v === 1 && typeof m.type === 'string') give(m);
    }
  };
}
/** The pipe's name needs the user's SID and session number, which Node cannot give. */
function whoami() {
  return new Promise((ok, no) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Security.Principal.WindowsIdentity]::GetCurrent().User.Value; (Get-Process -Id $PID).SessionId'], { windowsHide: true, timeout: 15000 },
    (e, out) => { const [sid, session] = String(out).trim().split(/\s+/); if (e || !/^S-1-/.test(sid) || !/^\d+$/.test(session)) no(e || Error('no SID')); else ok(pipeName(session, sid)); }));
}

/** source: 'pebblewick' or 'volt'. hello(): sends the first snapshot. message(m): one message from the dock. closed(): the dock went away. */
function connect({ source, hello, message, closed, name }) {
  let sock = null, seq = 0, timer = null, over = false, live = false;
  const send = (type, body = {}) => { if (sock && (live || type === 'hello')) sock.write(encode({ ...body, v: 1, type, source, seq: ++seq, ts: Date.now() })); };
  const again = () => { if (!over) { clearTimeout(timer); timer = setTimeout(open, RETRY); timer.unref?.(); } };
  async function open() {
    try { name ||= await whoami(); } catch { return again(); }
    if (over) return;
    const s = sock = net.connect(name);
    const read = decoder((m) => { if (m.type === 'hello') { live = true; hello?.(); } else if (live) message(m); });
    s.on('connect', () => { seq = 0; send('hello'); });
    s.on('data', (b) => { try { read(b); } catch { s.destroy(); } });
    s.on('error', () => {});
    s.on('close', () => { if (sock !== s) return; const was = live; sock = null; live = false; if (was) closed?.(); again(); });
  }
  open();
  return { send, get live() { return live; }, close() { over = true; clearTimeout(timer); sock?.destroy(); } };
}
module.exports = { connect, encode, decoder, pipeName };
