'use strict'
// Bundle from the same checked-in scripts that Electron loads. No network or eval.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../src/legend')
const read = name => fs.readFileSync(path.resolve(root, name), 'utf8').replace(/\r\n?/g, '\n')
const sourceHash = text => "'sha256-" + crypto.createHash('sha256').update(text).digest('base64') + "'"
const hashes = []
const css = read('legend.css')
const html = read('index.html')
  .replace('<link rel="stylesheet" href="legend.css">', () => '<style>'+css+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    let src = read(file)
    if (file === 'app.js') {
      src = src.replace(/const sources=\[.*\]/, line => {
        const urls = [...line.matchAll(/'([^']+)'/g)].map(([,v]) => 'data:image/png;base64,' + fs.readFileSync(path.resolve(root,v),'base64'))
        if (urls.length !== 4) throw Error('Invalid atlas count')
        return 'const sources='+JSON.stringify(urls)
      })
    }
    if (/<\/script/i.test(src)) throw Error('Cannot inline '+file)
    hashes.push(sourceHash(src))
    return '<script>'+src+'</script>'
  }).replace("script-src 'self'; style-src 'self'", () => 'script-src '+hashes.join(' ')+'; style-src '+sourceHash(css))
if (hashes.length!==8 || !html.includes('data:image/png;base64,')) throw Error('Incomplete script list')
const dest = path.resolve(process.argv[2] || 'Volt_Legend.html')
fs.writeFileSync(dest,html)
console.log(dest)
