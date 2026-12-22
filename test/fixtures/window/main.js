// A plain window from a separate process, for the smoke test's "walk on windows" check.
const { app, BrowserWindow } = require('electron');
const arg = process.argv.find((a) => a.startsWith('--rect='));
const [x, y, width, height] = (arg ? arg.slice(7) : '300,350,700,300').split(',').map(Number);
app.whenReady().then(() => {
  const w = new BrowserWindow({ x, y, width, height, title: 'Volt test window', backgroundColor: '#29205a', show: false, alwaysOnTop: true });
  w.loadURL('data:text/html,<body style="background:%2329205a;color:white;font:20px sans-serif">Volt smoke-test window</body>');
  w.once('ready-to-show', () => { w.showInactive(); console.log('READY'); });
});
