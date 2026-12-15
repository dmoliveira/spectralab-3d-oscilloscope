import sharp from 'sharp'
// Layered backplate. Keep the room soft, but sample the grain at desk depth.
const width = 1920,
  height = 1080
let seed = 441
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
function svg(content) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`,
  )
}
function lighting(id, colours, radial = false, vertical = true) {
  const g = radial ? 'radialGradient' : 'linearGradient'
  return `<${g} id="${id}" ${radial ? '' : vertical ? 'x2="0" y2="1"' : 'x2="1" y2="0"'}>${colours.map((c, i) => `<stop offset="${i / (colours.length - 1)}" stop-color="${c.slice(0, 7)}" stop-opacity="${c.length > 7 ? parseInt(c.slice(7), 16) / 255 : 1}"/>`).join('')}</${g}>`
}
const defs = `<defs>
${lighting('wall', ['#172024', '#3c4240', '#1c2426', '#0d171d'], false, false)}
${lighting('glow', ['#ffc67dcb', '#e18b4460', '#d6894700'], true)}
${lighting('steel', ['#454b49', '#383d3b', '#212823'])}
${lighting('lamp', ['#191714', '#3f382f', '#222420', '#111011'], false, false)}
${lighting('bulb', ['#fffdec', '#ffce80', '#ffb238'], true)}
${lighting('wire', ['#26201b', '#0c0c0b', '#483631', '#17120e'])}
</defs>`
let wall = `${defs}<rect width="1920" height="1080" fill="url(#wall)"/>`
for (let x = -100; x < 2000; x += 260) {
  wall += `<rect x="${x}" y="0" width="6" height="780" fill="#101315"/>
 <rect x="${x + 6}" width="4" height="780" fill="#aea99a" opacity=".3"/>`
}
for (const y of [0, 308, 588]) {
  wall += `<rect y="${y}" width="1920" height="48" fill="#141515"/>
 <rect y="${y}" width="1920" height="10" fill="#645645"/>`
}
for (const [x, y, w, h] of [
  [1545, 112, 440, 192],
  [1445, 359, 381, 224],
  [1862, 340, 210, 243],
  [1565, 624, 412, 131],
  [-120, 388, 362, 193],
  [21, 622, 338, 150],
  [60, 128, 318, 185],
  [420, 156, 320, 144],
  [1160, 108, 350, 194],
]) {
  wall += `<g transform="translate(${x} ${y})">
 <rect width="${w}" height="${h}" rx="10" fill="#0f1719"/><rect x="8" y="9" width="${w - 16}" height="${h - 27}" rx="6" fill="url(#steel)"/>
 <rect x="26" y="30" width="${w * 0.42}" height="${h * 0.47}" rx="4" fill="#0a1011"/>`
  for (let i = 0; i < 9; i++)
    wall += `<rect x="${40 + (i * (w * 0.42 - 32)) / 9}" y="51" width="7" height="${15 + random() * 14}" fill="#df872c" opacity=".62"/>`
  for (let i = 0; i < 4; i++) {
    const a = w * 0.55 + w * 0.108 * i
    wall += `<circle cx="${a}" cy="${h * 0.68}" r="17" fill="#121514"/><circle cx="${a + 3}" cy="${h * 0.68 - 5}" r="11" fill="#69675c"/>
  <circle cx="${a}" cy="48" r="7" fill="${['#ffa042', '#f58a35', '#85ebc3', '#e48440'][i]}"/>
  <rect x="${a - 12}" y="70" width="26" height="4" fill="#999981"/>`
  }
  wall += '</g>'
}
for (let i = 0; i < 5; i++)
  wall += `<path d="M ${1770 + i * 31} 194 q ${-80 + random() * 100} 420 30 430 t 128 -392" stroke="${['#12141a', '#87583a', '#28231c', '#1b1a1b', '#60352a'][i]}" stroke-width="10" fill="none"/>`
wall += `<rect width="1920" height="840" fill="#081016" opacity=".38"/>
<ellipse cx="152" cy="494" rx="731" ry="534" fill="url(#glow)" opacity=".7"/>`
const lamp = svg(`${defs}
<path d="M-65 437L53 142L87 139L-38 470" stroke="#131211" stroke-width="22" fill="none"/>
<g transform="rotate(-27 117 260)">
<rect x="95" y="88" width="83" height="163" rx="22" fill="url(#lamp)"/>
<path d="M-28 338 Q-22 258 76 191 Q125 174 195 190 Q281 240 292 338Z" fill="url(#lamp)"/>
<ellipse cx="132" cy="339" rx="163" ry="32" fill="#171615"/>
<ellipse cx="132" cy="344" rx="155" ry="24" fill="url(#bulb)"/></g>
<ellipse cx="143" cy="335" rx="326" ry="153" opacity=".4" fill="url(#glow)"/>`)
const back = await sharp(svg(wall)).blur(9).png().toBuffer()
const room = await sharp(back)
  .composite([{ input: await sharp(lamp).blur(4).png().toBuffer() }])
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
const out = Buffer.alloc(width * height * 3)
const lines = Array.from({ length: 5000 }, () => random() - 0.5)
const curve = (x) => Math.exp(-x * x)
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const i = y * width + x,
      d = y - 706
    let c = [...room.data.subarray(i * room.info.channels, i * room.info.channels + 3)]
    if (d >= 0) {
      const z = 1 + d * 0.002
      const u = x / z + 18 * Math.sin(y * 0.12),
        v = (d * 4) / z + 3 * Math.sin(x * 0.006 + d * 0.02) + 1.2 * Math.sin(u * 0.024)
      const j = Math.floor(v + 100)
      const grain =
        lines[j] * 11 +
        lines[Math.floor(v / 10 + 30)] * 10 +
        lines[Math.round(v * 1.8 + 50)] * 9 +
        3 * Math.sin(u * 0.04 + v) +
        lines[(j + Math.floor(x / 60)) % 4000] * 5
      const seam = Math.min(1, Math.abs(d - 161) / 2 + 0.36, Math.abs(d - 38) / 2 + 0.4)
      const light =
        (0.87 + 0.76 * curve((x - 271) / 352) + 0.46 * curve((x - 900) / 655)) *
        (0.56 + 0.52 * curve((d - 162) / 155))
      c = [88, 55, 36].map((t, k) => (t + grain * (1 - k * 0.18)) * seam * light + (k === 2 ? 8 : 0))
    }
    const noise = 4 * (random() - 0.5)
    const shade = 1 - 0.24 * ((x - 960) / 960) ** 2 - 0.62 * ((y - 542) / 564) ** 2
    for (let j = 0; j < 3; j++) out[i * 3 + j] = Math.max(0, Math.min(255, c[j] * shade + noise))
  }
const lead = svg(`${defs}<g transform="rotate(-6 1850 860)" fill="none">
${[0, 1, 2, 3]
  .map(
    (
      i,
    ) => `<ellipse cx="${1889 - i * 18}" cy="${858 - i * 11}" rx="${182 + i * 4}" ry="37" stroke="#0d0c0b" stroke-width="18"/>
<ellipse cx="${1889 - i * 18}" cy="${855 - i * 11}" rx="${182 + i * 4}" ry="37" stroke="url(#wire)" stroke-width="10"/>`,
  )
  .join('')}
<path d="M2040 830 Q1620 817 1672 930 T2060 970" stroke="#100f0d" stroke-width="17"/>
<path d="M2040 826 Q1620 813 1672 926 T2060 966" stroke="url(#wire)" stroke-width="10"/></g>`)
await sharp(out, { raw: { width, height, channels: 3 } })
  .composite([{ input: await sharp(lead).blur(2.2).png().toBuffer() }])
  .webp({ quality: 89 })
  .toFile('public/bench.webp')
