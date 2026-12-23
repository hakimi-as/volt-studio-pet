// Adapter for the host's event stream. All timestamps are monotonic milliseconds.
// A host calls signal once per event edge and renders the returned clip once.
// No polling timer, idle loop, persistent state or IO.
const triggers = ["hiccup","sprint","downstroke","land","turn","turn","finFlick","unfold"]
function createDirector(random = Math.random) {
  let ready = triggers.map(()=>0), busyUntil = 0, nextPause = 0, lastRare = -1, rareAt = 900000
  function signal({form, event, now, muted=false, sleeping=false, reduced=false, occupied=false, rareAvailable=false}) {
    if (!Number.isInteger(form) || form<0 || form>=triggers.length || !Number.isFinite(now)) return null
    if (sleeping || muted || occupied || reduced || now<ready[form] || now<busyUntil) return null
    if (event==='pause') {
      if (now<nextPause) return null
      nextPause = now + 45000 + random()*45000
      if (random() >= .36) return null
    } else if (event!==triggers[form]) return null
    const rare = rareAvailable && now >= rareAt && form !== lastRare && random()<.03
    if (rare) { lastRare = form; rareAt = now+900000 }
    ready[form] = now + 8000
    busyUntil = now + 3600
    return rare ? {rare:true, form} : {clip:25+form, durationMs:3600, loop:false}
  }
  return {signal}
}
module.exports = {createDirector,triggers}

