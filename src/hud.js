'use strict';
// Game panel: live score, timer and a stop button. Main sends the state; the only thing sent back is "cancel".
const $ = (id) => document.getElementById(id);
$('stop').addEventListener('click', () => window.hud.cancel());
window.hud.onState((s) => {
  const sparks = s.mode === 'sparks';
  $('area').hidden = !sparks;
  document.body.classList.toggle('small', !sparks);
  $('title').textContent = sparks ? 'Catch the sparks' : 'Fetch';
  $('score').textContent = sparks ? `Caught ${s.caught} of ${s.spawned}` : `${s.kicks} ${s.kicks === 1 ? 'fetch' : 'fetches'}`;
  $('timer').hidden = !sparks;
  $('time').textContent = sparks ? (s.left > 0 ? `${Math.ceil(s.left)} s` : 'Last sparks…') : '';
  if (sparks) $('fill').style.width = `${Math.max(0, Math.min(1, s.left / s.total)) * 100}%`;
  $('stop').textContent = sparks ? 'Cancel' : 'Stop fetch';
});
