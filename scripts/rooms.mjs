import sharp from 'sharp'

// Offline room plates. The back edge of all three worktops meets the bench camera at y=706.
const width = 1920,
  height = 1080,
  horizon = 706
let seed
function random(n = 1) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return (seed / 4294967296) * n
}
const pick = (items) => items[Math.floor(random(items.length))]
const bell = (x) => Math.exp(-x * x)
const clamp = (x) => Math.min(1, Math.max(0, x))
const rect = (x, y, w, h, fill, opacity = 1, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" opacity="${opacity}"/>`
const oval = (x, y, w, h, fill, opacity = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${fill}" opacity="${opacity}"/>`
const stroke = (d, color, w, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" opacity="${opacity}"/>`
function ramp(id, colors, vertical = false) {
  const stops = colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`)
  return `<linearGradient id="${id}" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.join('')}</linearGradient>`
}
let lampID = 0
function light(x, y, w, h, color, strength) {
  const id = `lamp${lampID++}`
  return `<radialGradient id="${id}"><stop stop-color="${color}"/><stop offset="1"
    stop-color="${color}" stop-opacity="0"/></radialGradient>${oval(x, y, w, h, `url(#${id})`, strength)}`
}
async function layer(content, blur, blend = 'over') {
  // Blur emission into black for screen blending, silhouettes into transparency.
  const backing = blend === 'screen' ? rect(0, 0, width, height, '#000') : ''
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${backing}${content}</svg>`)
  const input = await sharp(svg).blur(blur).raw().toBuffer()
  return { input, raw: { width, height, channels: 4 }, blend }
}
async function scene(layers) {
  const [base, ...details] = await Promise.all(layers)
  return sharp(base.input, { raw: base.raw }).composite(details).raw().toBuffer()
}

// Slender precision drivers and two reels on the sill, lit by the window behind them.
function tools(night) {
  let s = ramp('cup', night
    ? ['#6b7596', '#1e233b', '#17182a', '#0a0e1b', '#0a0f1c', '#493756']
    : ['#fff4cf', '#d0cbb4', '#91a195', '#56716e', '#37494a', '#5b6963'])
  s += ramp('wire', night
    ? ['#874c4a', '#ed9583', '#6c303a', '#2d192b', '#493142']
    : ['#93502b', '#ffd992', '#d57438', '#783727', '#a96346'])
  const ink = night ? '#0e1220' : '#494339'
  s += oval(0, 653, 229, 12, ink, 0.72) + oval(0, 496, 74, 9, ink)
  for (const [angle, length, grip] of [
    [-24, 186, '#353544'], [-12, 145, '#b65d32'], [-4, 229, '#37394a'],
    [7, 165, '#303537'], [21, 214, '#ce7237'], [28, 180, '#394751'],
  ]) {
    s += `<g transform="rotate(${angle} 0 584)">
      ${rect(-5, 584 - length, 10, length, ink)}
      ${rect(-10, 584 - length, 22, 92, grip, night ? 0.5 : 1, 7)}
      ${rect(-11, 570 - length, 24, 19, ink, 1, 6)}
      ${rect(-10, 580 - length, 4, 104, night ? '#a0bfff' : '#fff1ca', 0.8)}</g>`
  }
  s += rect(-74, 496, 148, 156, 'url(#cup)', 1, 8) + rect(-75, 493, 150, 6, '#d7ddff', 0.65)
  for (const y of [551, 602]) {
    s += rect(-189, y, 102, 52, 'url(#wire)')
    for (let i = 3; i < 50; i += 5) s += rect(-189, y + i, 102, 2, ink, 0.65)
    for (const d of [-3, 43]) s += rect(-199, y + d, 122, 10, ink, 1, 5)
  }
  if (!night) s += light(-126, 452, 228, 168, '#fff3c7', 0.38)
  return `<g transform="translate(${night ? 1890 : 1851} 0)">${s}</g>`
}

function nightRoom() {
  let skyline = ramp('sky', ['#111637', '#424787', '#a27fb0', '#423f68', '#202034'], true)
  skyline += rect(0, 0, width, 720, 'url(#sky)')
  skyline += light(70, 355, 650, 327, '#fb96a2', 0.56) + light(1800, 310, 630, 310, '#5eafff', 0.77)
  for (let x = -25; x < width; x += 24 + random(27)) {
    const y = 257 + random(140) + 82 * bell((x - 980) / 350)
    skyline += rect(x, y, 36 + random(40), 380, pick(['#312b53', '#34365a', '#49426b']), 0.66)
    for (let j = 0; j < 24; j++) skyline += rect(x + random(46), y + random(148), 9, 5, '#ffe1ce', 0.52)
  }
  let windows = '',
    lamps = ''
  const warm = ['#ff9b52', '#ffd395', '#ff726c']
  const cool = ['#a8dcff', '#9598ff', '#d3c2ff', '#60bbff']
  function bulb(x, y, r, c, strength) {
    lamps += oval(x, y, r, r, c, strength) + light(x, y, r * 3, r * 3, c, strength * 0.29)
  }
  // Step the roof heights down towards the sightline behind the instrument.
  for (const [x, y, w, roof] of [
    [-53, 285, 122], [78, 188, 105, 'mast'], [199, 297, 85], [311, 242, 98, 'slope'], [425, 347, 102],
    [548, 213, 92, 'band'], [652, 331, 94], [764, 379, 119], [915, 401, 86], [1032, 358, 62],
    [1120, 335, 93], [1236, 235, 112, 'mast'], [1375, 279, 92], [1475, 357, 86],
    [1581, 239, 102], [1692, 294, 79, 'band'], [1785, 205, 98, 'slope'], [1898, 271, 132],
  ]) {
    const facade = pick(['#242441', '#161e3d', '#202447', '#12172d'])
    const tint = pick(cool)
    skyline += rect(x, y, w, 560 - y, facade) + rect(x + 0.7 * w, y, 0.3 * w, 560 - y, '#0b0f23', 0.65)
    if (roof === 'mast') {
      skyline += rect(x + 16, y - 14, w - 36, 22, facade)
      skyline += rect(x + 29, y - 27, w - 60, 15, facade) + rect(x + w / 2, y - 75, 6, 75, facade)
      bulb(x + w / 2, y - 75, 7, '#ff485c', 1)
      windows += rect(x + 4, y, w - 10, 6, '#ffb17b') + rect(x + 18, y - 14, w - 40, 4, '#ff996a')
      windows += rect(x + 5, y + 6, 4, 176, '#88beff', 0.82) + rect(x + w * 0.65, y + 6, 5, 140, '#878fff', 0.84)
      lamps += light(x + w / 2, y, w, 35, '#ff9364', 0.38)
    } else if (roof === 'slope') {
      skyline += `<path d="M${x} ${y + 10}v-37l${w} 27v10Z" fill="${facade}"/>`
      windows += stroke(`M${x} ${y + 113}v-140l${w} 27v215`, '#6cdcff', 5, 0.75)
    } else if (roof === 'band') {
      windows += rect(x, y + 10, w, 9, '#ffd398', 0.74) + rect(x, y + 28, w, 4, '#ff9e75', 0.87)
    } else {
      skyline += rect(x + 12, y - 9, w * 0.42, 14, facade)
      windows += rect(x + 7, y, w - 16, 4, tint, 0.68)
    }
    for (let row = y + 17; row < 492; row += 14) {
      const lit = random()
      for (let col = x + 6; col < x + w - 11; col += 13) {
        if (random() > lit) continue
        const c = random() < 0.18 ? pick(warm) : tint
        windows += rect(col, row, 9, 6, c, 0.17 + random(0.62))
        if (random() < 0.056) bulb(col, row, 5 + random(5), c, 0.24 + random(0.33))
      }
    }
  }
  skyline += ramp('street', ['#2c2954', '#12192e', '#0d1023'], true)
  for (let x = -32; x < width; x += 46 + random(55))
    skyline += rect(x, 405 + random(95), 105, 198, 'url(#street)')
  for (let i = 0; i < 230; i++) {
    const x = random(width)
    const r = 5 + random(14)
    const c = pick(random() > 0.49 ? warm : cool)
    bulb(x, 411 + random(133), r, c, (0.1 + random(0.64)) * (1 - 0.79 * bell((x - 940) / 470)))
  }
  for (const [x, y, r, c] of [
    [36, 362, 17, '#98dcff'], [107, 472, 22, '#ffae50'], [219, 417, 15, '#ff7766'],
    [124, 323, 9, '#ffda9c'], [228, 317, 9, '#e6bcff'], [19, 500, 12, '#ff7b67'],
    [1702, 431, 20, '#87e4ff'], [1766, 393, 14, '#ff9646'], [1865, 274, 10, '#ffd7ad'],
    [1734, 481, 13, '#ff6b85'], [1831, 324, 8, '#97d9ff'], [1881, 429, 20, '#8467ff'],
  ]) bulb(x, y, r, c, 1)

  // Ghosts of the strip lights in the glass, then out-of-focus beads and rivulets.
  let glass = stroke('M-16 36L485 135', '#f3c0cb', 17, 0.29)
  glass += stroke('M1430 126L2040 12', '#bed4ff', 13, 0.27)
  glass += rect(640, 0, 413, 610, '#0b1328', 0.26) + rect(1560, 0, 335, 600, '#757cbd', 0.09)
  glass += light(999, 485, 927, 435, '#161937', 0.46)
  let rain = ''
  for (let i = 0; i < 1670; i++) {
    const x = random(width),
      y = random(570),
      r = 0.9 + random() ** 3 * 3.4
    if (random() < 0.041)
      rain += stroke(`M${x} ${y}q-3 -${random(42)} 6 -${40 + random(117)}`, '#c9d4ff', r, 0.19)
    rain += oval(x, y, r, r * 1.45, '#0a0f26', 0.35) + oval(x, y + r, r, r * 0.72, '#e2e7ff', 0.44)
  }
  let frame = ramp('rail', ['#0c1021', '#13162d', '#070b18', '#343555'], true)
  for (const x of [246, 710, 1210, 1640, 1911])
    frame += rect(x - 6, 0, 57, 601, '#8b87bc', 0.48) + rect(x, 0, 44, 603, '#0a0c1e')
  frame += rect(0, 573, width, 176, '#090d1e') + rect(0, 575, width, 74, 'url(#rail)')
  frame += rect(0, 572, width, 8, '#9788cc', 0.77) + rect(0, 649, width, 9, '#6774a4', 0.75)
  frame += light(98, 591, 410, 135, '#ad577a', 0.28) + light(1697, 630, 435, 126, '#426edf', 0.29)
  return scene([
    layer(skyline, 8), layer(windows, 4.4, 'screen'), layer(lamps, 27, 'screen'),
    layer(lamps, 3.4, 'screen'), layer(glass, 9), layer(rain, 3.3),
    layer(frame, 5), layer(tools(true), 4.5),
  ])
}

function plant() {
  let leaves = '',
    stems = ''
  const greens = [
    ['#203c34', '#6e9242', '#cfdb6b'], ['#102f24', '#38623b', '#91a345'],
    ['#122421', '#1c4434', '#739549'], ['#4e5a25', '#a9be44', '#fff187'],
  ]
  for (const [i, colors] of greens.entries()) leaves += ramp(`leaf${i}`, colors, true)
  // Leaf bases and tips are in window coordinates. Bend each midrib off the stem axis.
  for (const [x, y, tx, ty, w, bend, tone] of [
    [62, 210, -83, 95, 44, -34, 1], [56, 182, 109, 41, 41, -16, 0],
    [91, 249, 274, 150, 46, -42, 3], [42, 306, -99, 238, 63, 23, 0],
    [21, 258, -41, 60, 58, 39, 2], [60, 295, 134, 155, 38, 2, 1],
    [127, 369, 328, 264, 50, -48, 0], [102, 336, 220, 201, 40, 9, 3],
    [79, 362, -100, 367, 69, 66, 2], [45, 373, 1, 183, 54, 12, 1],
    [94, 402, 242, 421, 54, -61, 1], [36, 443, -65, 483, 40, 37, 0],
    [99, 419, 312, 501, 55, -29, 2], [25, 429, 7, 587, 39, -34, 2],
    [21, 394, 164, 516, 49, -46, 1], [47, 407, -21, 285, 39, 5, 1],
  ]) {
    const length = Math.hypot(tx - x, ty - y)
    const angle = Math.atan2(ty - y, tx - x) * 180 / Math.PI
    stems += stroke(`M55 538Q${x * 0.6} ${y + 70} ${x} ${y}`, '#415028', 7)
    let veins = ''
    for (let i = 1; i <= 6; i++) {
      const t = i / 9
      const h = 0.75 * w * Math.sin(Math.PI * t)
      veins += stroke(`M${200 * t} ${2.5 * bend * t * (1 - t)}q24 0 54 -${h}`, '#eafdaa', 2.5, 0.35)
    }
    leaves += `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${length / 200} 1)">
      <path d="M0 0Q32 ${bend - w} 114 ${bend - w * 0.65}Q161 ${bend - w * 0.5} 200 0
      C143 ${bend} 72 ${bend + 2 * w} 0 0" fill="url(#leaf${tone})"/>
      <path d="M0 0Q100 ${1.25 * bend} 200 0C143 ${bend} 72 ${bend + 2 * w} 0 0" fill="#0b3224" opacity=".31"/>
      ${veins}${stroke(`M0 0Q100 ${1.25 * bend} 200 0`, '#e2e798', 3, 0.64)}</g>`
  }
  const ceramic = ramp('pot', ['#958378', '#b3a296', '#d7cbb9', '#faf1da', '#fff8e4'])
  return `${ceramic}${stems}
    ${oval(88, 653, 145, 15, '#614832', 0.54)}
    ${oval(56, 494, 112, 15, '#685940')}
    <path d="M-56 493Q56 510 168 493L149 645Q62 669 -42 645Z" fill="url(#pot)"/>
    ${rect(-57, 494, 228, 21, 'url(#pot)', 1, 6)}
    ${light(83, 503, 112, 90, '#524126', 0.59)}${leaves}`
}

function daylightRoom() {
  let window = ramp('wall', ['#fffaeb', '#fff9eb', '#e0d4bf', '#a69481', '#877665'])
  window += rect(0, 0, width, 743, 'url(#wall)')
  window += ramp('garden', ['#cfdedd', '#fffef3', '#fffddf', '#a4b783', '#728778'], true)
  window += rect(0, 0, 820, 631, 'url(#garden)')
  for (let i = 0; i < 280; i++) {
    const r = 9 + random(59)
    window += oval(random(789), 302 + random(315), r, r, pick(['#fffccc', '#f8ffe4', '#699553', '#53775b']), random(0.75))
  }
  let trim = ramp('jamb', ['#fffeeb', '#fffbee', '#c3b8a5', '#f0dfc6', '#bcad94'])
  for (const x of [321, 777]) trim += rect(x, 0, 76, 635, 'url(#jamb)')
  for (let y = -21; y < 216; y += 52)
    trim += rect(0, y, 816, 28, '#b1a48f') + rect(0, y + 21, 821, 10, '#fffcf2')
  for (const x of [137, 627]) trim += rect(x, 0, 8, 216, '#baaf9b')
  for (let i = 0; i < 74; i++) {
    const r = 6 + random(21)
    trim += oval(random(765), 253 + random(326), r, r, '#fffde1', random(0.71))
  }
  trim += rect(0, 584, 825, 70, '#efead7') + rect(0, 578, 814, 26, '#c9c4ae')
  trim += rect(0, 617, 938, 120, '#b7a086') + rect(0, 611, 950, 43, '#fff9e7')
  trim += rect(0, 654, 949, 27, '#dccbb1')
  trim += light(304, 247, 422, 346, '#fffef5', 0.46)

  let shelf = rect(1309, -6, 650, 730, '#897560') + rect(1327, 0, 625, 730, '#b6a48f')
  for (let x = 1353; x < width; x += 42)
    for (let y = 10; y < 653; y += 42)
      shelf += oval(x, y, 5, 5, '#574432', 0.65)
  shelf += rect(1623, 138, 400, 180, '#664323', 0.29)
  shelf += light(1760, 574, 367, 226, '#594229', 0.49)
  for (const [x, w, h, color] of [
    [1545, 53, 188, '#414e4c'], [1599, 39, 210, '#e5d1ac'], [1639, 50, 191, '#b2673d'],
    [1690, 37, 222, '#646549'], [1730, 29, 224, '#f0dcb9'],
  ]) {
    shelf += rect(x, 308 - h, w, h, color, 1, 5) + rect(x, 310 - h, 7, h, '#fff2cb', 0.46)
    shelf += rect(x, 271, w, 5, '#ffd499') + rect(x, 280, w, 4, '#ffd499')
  }
  for (const y of [106, 208]) {
    shelf += rect(1799, y, 248, 103, '#9c8063') + rect(1791, y, 252, 22, '#d1ad85')
    shelf += rect(1880, y + 42, 71, 28, '#463a32', 1, 8)
  }
  shelf += rect(1290, 319, 711, 84, '#634731', 0.33) + rect(1247, 306, 709, 40, '#907254')
  shelf += rect(1247, 304, 712, 29, '#d9ad79')
  shelf += rect(1145, 644, 796, 80, '#876244') + rect(1145, 641, 796, 25, '#d8b68c')
  let sun = ''
  for (let y = -361; y < 615; y += 119)
    sun += stroke(`M796 ${y}l1300 422`, '#ffedc0', 67, 0.49)
  sun += light(1130, 138, 657, 563, '#fff3d9', 0.58)
  sun += light(1882, 671, 309, 463, '#402812', 0.47)
  return scene([
    layer(window, 15), layer(trim, 5.7), layer(shelf, 7), layer(sun, 10),
    layer(tools(false), 5), layer(plant(), 4.9), layer(light(281, 164, 354, 269, '#fff6b9', 0.52), 16, 'screen'),
  ])
}

// A satin finish spreads the reflected skyline much farther along the viewing axis.
async function reflections(room) {
  const raw = { width, height, channels: 4 }
  const strip = await sharp(room, { raw })
    .extract({ left: 0, top: 216, width, height: 361 })
    .resize(width, 36, { fit: 'fill' })
    .blur(5)
    .raw()
    .toBuffer()
  return sharp(strip, { raw: { ...raw, height: 36 } })
    .resize(width, height - horizon, { fit: 'fill' })
    .flip()
    .raw()
    .toBuffer()
}

// Sample long fibres in desk coordinates so the grain opens up towards the viewer.
async function worktop(night, room) {
  const mirror = night && await reflections(room)
  const out = Buffer.alloc(width * height * 3)
  const lines = Array.from({ length: 4096 }, () => random() - 0.5)
  function noise(v) {
    const i = Math.floor(v)
    return lines[i & 4095] * (1 - (v - i)) + lines[(i + 1) & 4095] * (v - i)
  }
  for (let y = 0; y < height; y++) {
    const d = y - horizon
    const z = 1 + d * 0.0018
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const grain = (random() + random() - 1) * (d < 0 ? 4 : 8)
      const shade = 1 - (night ? 0.31 : 0.13) * (((x - 960) / 1120) ** 2 + ((y - 523) / 702) ** 2)
      let r = room[4 * i], g = room[4 * i + 1], b = room[4 * i + 2]
      if (d >= 0) {
        const u = (x - 960) / z
        const v = d / z
        const fibre = noise(v * 4 + noise(u / 115)) * 14 + noise(v * 1.9) * 10 + noise(v * 8 + u / 55) * 11
        if (night) {
          const j = 4 * (width * d + Math.round(x + noise(v * 2) * Math.min(39, x, width - x)))
          const glow = (0.26 + 0.81 * bell((d - 91) / 155)) * (1 + fibre / 45)
          const violet = glow * (bell((x - 149) / 266) + 0.53 * bell((x - 1430) / 329))
          const blue = glow * (bell((x - 1710) / 175) + 0.46 * bell((x - 510) / 238))
          const copper = glow * bell((x - 113 + noise(v * 2) * 37) / 50) * bell((d - 125) / 94)
          const brushed = 0.4 * fibre + 20 * bell(d / 2)
          r = 12 + 56 * violet + 14 * blue + 94 * copper + brushed + 0.29 * glow * mirror[j]
          g = 17 + 30 * violet + 47 * blue + 52 * copper + brushed + 0.29 * glow * mirror[j + 1]
          b = 29 + 72 * violet + 93 * blue + 18 * copper + brushed + 0.29 * glow * mirror[j + 2]
        } else {
          const bend = 13 * bell((u - 549) / 136) * bell((v - 126) / 23) - 9 * bell((u + 521) / 137) * bell((v - 94) / 19)
          const wave = v + bend + 3 * Math.sin(u * 0.009 + v * 0.039) + noise(u / 149) + noise(v / 28)
          const seam = 22 * (bell((v - 45) / 0.75) + bell((v - 160) / 0.63))
          const wood = fibre + noise(wave * 2) * 18 + noise(wave * 0.5) * 13 + noise(wave / 9) * 16 - seam
          const slat = clamp(0.72 + 1.38 * Math.sin((v - 0.14 * u) * 0.088)) * bell((x - 260) / 720)
          const shadow = bell(x / 164) * (0.11 + 0.28 * bell((v - 0.13 * x - 17) / 19) + 0.17 * bell((v + 0.2 * x - 90) / 22))
          const light = (0.82 + 0.19 * bell((x - 467) / 769) + 0.29 * slat - shadow) *
            (0.8 + 0.2 * bell((d - 103) / 199))
          r = (224 + wood * 0.66) * light
          g = (182 + wood * 0.84) * light
          b = (132 + wood) * light + 14 + 12 * slat
        }
      }
      out[3 * i] = Math.round(clamp((r * shade + grain) / 255) * 255)
      out[3 * i + 1] = Math.round(clamp((g * shade + grain) / 255) * 255)
      out[3 * i + 2] = Math.round(clamp((b * shade + grain) / 255) * 255)
    }
  }
  return out
}

for (const night of [true, false]) {
  seed = night ? 7921 : 1767
  const room = await (night ? nightRoom() : daylightRoom())
  const plate = await worktop(night, room)
  await sharp(plate, { raw: { width, height, channels: 3 } })
    .webp({ quality: 89, effort: 6 })
    .toFile(`public/${night ? 'night' : 'daylight'}.webp`)
}
