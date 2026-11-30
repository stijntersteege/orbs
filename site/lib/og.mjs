// The social preview image (og:image): a cluster of orbs on the night background, 1200×630 PNG.
// Link previews (Open Graph, X, Mastodon, chat apps) need a bitmap, so the build draws the orbs from the same
// SVG as everywhere else with a tiny rasterizer for the shapes lib/orb.mjs uses (circle, ellipse, rect, path
// with M/L/C/Q/A/Z, fills and round strokes) and writes the PNG with zlib. No browser or native packages needed.
import { deflateSync } from 'node:zlib'
import { orbSvg, PALETTE } from './orb.mjs'

const W = 1200
const H = 630
const SS = 3 // supersampling per axis, for smooth edges

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** A float RGB canvas at SS× the final size. */
function canvas() {
  const w = W * SS
  const h = H * SS
  return { w, h, px: new Float32Array(w * h * 3) }
}

/** Blends `rgb` into the canvas through a coverage mask (0..1) placed at x0/y0. */
function composite(c, mask, x0, y0, mw, mh, rgb, alpha) {
  for (let y = 0; y < mh; y++) {
    const yy = y0 + y
    if (yy < 0 || yy >= c.h) continue
    for (let x = 0; x < mw; x++) {
      const m = mask[y * mw + x]
      const xx = x0 + x
      if (!m || xx < 0 || xx >= c.w) continue
      const a = alpha * m
      const i = (yy * c.w + xx) * 3
      c.px[i] += (rgb[0] - c.px[i]) * a
      c.px[i + 1] += (rgb[1] - c.px[i + 1]) * a
      c.px[i + 2] += (rgb[2] - c.px[i + 2]) * a
    }
  }
}

function bounds(points, pad = 0) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of points) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  x0 = Math.floor(x0 - pad)
  y0 = Math.floor(y0 - pad)
  return { x0, y0, mw: Math.ceil(x1 + pad) - x0 + 1, mh: Math.ceil(y1 + pad) - y0 + 1 }
}

/** Even-odd scanline fill of closed polygons. */
function fillMask(polys) {
  const b = bounds(polys.flat())
  const mask = new Float32Array(b.mw * b.mh)
  for (let y = 0; y < b.mh; y++) {
    const yc = b.y0 + y + 0.5
    const xs = []
    for (const poly of polys) {
      for (let i = 0; i < poly.length; i++) {
        const [ax, ay] = poly[i]
        const [bx, by] = poly[(i + 1) % poly.length]
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) * (bx - ax)) / (by - ay))
      }
    }
    xs.sort((p, q) => p - q)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil(xs[k] - 0.5) - b.x0)
      const to = Math.min(b.mw - 1, Math.floor(xs[k + 1] - 0.5) - b.x0)
      for (let x = from; x <= to; x++) mask[y * b.mw + x] = 1
    }
  }
  return { mask, ...b }
}

/** Round-capped, round-joined strokes: every pixel within half the width of a segment. */
function strokeMask(lines, width) {
  const r = width / 2
  const b = bounds(lines.flatMap((l) => l.points), r + 1)
  const mask = new Float32Array(b.mw * b.mh)
  for (const { points, closed } of lines) {
    const segs = points.length === 1 ? [[points[0], points[0]]] : []
    for (let i = 0; i + 1 < points.length; i++) segs.push([points[i], points[i + 1]])
    if (closed && points.length > 2) segs.push([points.at(-1), points[0]])
    for (const [[ax, ay], [bx, by]] of segs) {
      const dx = bx - ax
      const dy = by - ay
      const len2 = dx * dx + dy * dy || 1
      const sx = Math.floor(Math.min(ax, bx) - r) - b.x0
      const ex = Math.ceil(Math.max(ax, bx) + r) - b.x0
      const sy = Math.floor(Math.min(ay, by) - r) - b.y0
      const ey = Math.ceil(Math.max(ay, by) + r) - b.y0
      for (let y = Math.max(0, sy); y <= Math.min(b.mh - 1, ey); y++) {
        for (let x = Math.max(0, sx); x <= Math.min(b.mw - 1, ex); x++) {
          const px = b.x0 + x + 0.5
          const py = b.y0 + y + 0.5
          const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2))
          const qx = ax + t * dx - px
          const qy = ay + t * dy - py
          if (qx * qx + qy * qy <= r * r) mask[y * b.mw + x] = 1
        }
      }
    }
  }
  return { mask, ...b }
}

/** Points along an SVG elliptical arc (endpoint parameterisation, as in the SVG spec). */
function arcPoints([x1, y1], rx, ry, phi, large, sweep, x2, y2, steps = 32) {
  const rad = (phi * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const dx = (x1 - x2) / 2
  const dy = (y1 - y2) / 2
  const x1p = cos * dx + sin * dy
  const y1p = -sin * dx + cos * dy
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    rx *= Math.sqrt(lambda)
    ry *= Math.sqrt(lambda)
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den))
  const cxp = (coef * rx * y1p) / ry
  const cyp = (-coef * ry * x1p) / rx
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2
  const angle = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const t1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  let dt = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (!sweep && dt > 0) dt -= 2 * Math.PI
  if (sweep && dt < 0) dt += 2 * Math.PI
  const out = []
  for (let i = 1; i <= steps; i++) {
    const t = t1 + (dt * i) / steps
    out.push([cos * rx * Math.cos(t) - sin * ry * Math.sin(t) + cx, sin * rx * Math.cos(t) + cos * ry * Math.sin(t) + cy])
  }
  return out
}

/** Subpaths of an SVG path using M, L, C, Q, A and Z (absolute), as lib/orb.mjs writes them. */
function pathPoints(d) {
  const tokens = d.match(/[MLCQAZ]|-?\d*\.?\d+(?:e-?\d+)?/gi)
  const subpaths = []
  let current
  let i = 0
  const n = () => Number(tokens[i++])
  while (i < tokens.length) {
    const cmd = tokens[i++]
    const last = () => current.points.at(-1)
    if (cmd === 'M') {
      current = { points: [[n(), n()]], closed: false }
      subpaths.push(current)
    } else if (cmd === 'L') current.points.push([n(), n()])
    else if (cmd === 'C') {
      const [x0, y0] = last()
      const [x1, y1, x2, y2, x3, y3] = [n(), n(), n(), n(), n(), n()]
      for (let s = 1; s <= 20; s++) {
        const t = s / 20
        const u = 1 - t
        current.points.push([
          u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        ])
      }
    } else if (cmd === 'Q') {
      const [x0, y0] = last()
      const [x1, y1, x2, y2] = [n(), n(), n(), n()]
      for (let s = 1; s <= 16; s++) {
        const t = s / 16
        const u = 1 - t
        current.points.push([u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2])
      }
    } else if (cmd === 'A') {
      const [rx, ry, phi, large, sweep, x, y] = [n(), n(), n(), n(), n(), n(), n()]
      current.points.push(...arcPoints(last(), rx, ry, phi, large, sweep, x, y))
    } else if (cmd === 'Z') current.closed = true
  }
  return subpaths
}

const ellipsePoints = (cx, cy, rx, ry, steps = 72) =>
  Array.from({ length: steps }, (_, i) => {
    const t = (i / steps) * 2 * Math.PI
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]
  })

function roundRectPoints(x, y, w, h, r) {
  const corner = (cx, cy, from) =>
    Array.from({ length: 13 }, (_, i) => {
      const t = from + (i / 12) * (Math.PI / 2)
      return [cx + r * Math.cos(t), cy + r * Math.sin(t)]
    })
  return [
    ...corner(x + w - r, y + r, -Math.PI / 2),
    ...corner(x + w - r, y + h - r, 0),
    ...corner(x + r, y + h - r, Math.PI / 2),
    ...corner(x + r, y + r, Math.PI),
  ]
}

/** Draws an orb's SVG (120×120 view box) with its top left at x/y, `size` px wide. */
function drawOrb(c, x, y, size, look) {
  const scale = (size / 120) * SS
  const svg = orbSvg(look)
  for (const [, tag, attrText] of svg.matchAll(/<(circle|ellipse|rect|path)\b([^>]*?)\/>/g)) {
    const a = Object.fromEntries([...attrText.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]))
    const num = (key) => Number(a[key] ?? 0)
    let lines
    if (tag === 'circle') lines = [{ points: ellipsePoints(num('cx'), num('cy'), num('r'), num('r')), closed: true }]
    else if (tag === 'ellipse') lines = [{ points: ellipsePoints(num('cx'), num('cy'), num('rx'), num('ry')), closed: true }]
    else if (tag === 'rect')
      lines = [{ points: roundRectPoints(num('x'), num('y'), num('width'), num('height'), Math.min(num('rx'), num('width') / 2, num('height') / 2)), closed: true }]
    else lines = pathPoints(a.d)

    const rotate = a.transform?.match(/rotate\(([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\)/)
    const place = ([px, py]) => {
      if (rotate) {
        const [deg, ox, oy] = rotate.slice(1).map(Number)
        const t = (deg * Math.PI) / 180
        const dx = px - ox
        const dy = py - oy
        px = ox + dx * Math.cos(t) - dy * Math.sin(t)
        py = oy + dx * Math.sin(t) + dy * Math.cos(t)
      }
      return [x * SS + px * scale, y * SS + py * scale]
    }
    const placed = lines.map((l) => ({ ...l, points: l.points.map(place) }))
    const alpha = a.opacity === undefined ? 1 : Number(a.opacity)
    if (a.fill && a.fill !== 'none') {
      const m = fillMask(placed.map((l) => l.points))
      composite(c, m.mask, m.x0, m.y0, m.mw, m.mh, rgbOf(a.fill), alpha)
    }
    if (a.stroke) {
      const m = strokeMask(placed, num('stroke-width') * scale)
      composite(c, m.mask, m.x0, m.y0, m.mw, m.mh, rgbOf(a.stroke), alpha)
    }
  }
}

/** A soft blurred disc behind an orb, like the site's .orb-glow. */
function drawGlow(c, cx, cy, r, sigma, hex, alpha) {
  const reach = (r + sigma * 3) * SS
  const x0 = Math.floor(cx * SS - reach)
  const y0 = Math.floor(cy * SS - reach)
  const size = Math.ceil(reach * 2)
  const mask = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x0 + x + 0.5 - cx * SS, y0 + y + 0.5 - cy * SS) / SS
      const z = (d - r) / sigma
      mask[y * size + x] = 1 / (1 + Math.exp(1.7 * z))
    }
  }
  composite(c, mask, x0, y0, size, size, rgbOf(hex), alpha)
}

function background(c) {
  const inner = rgbOf('#2A1F5C')
  const outer = rgbOf('#0B0A12')
  const cx = W * 0.5 * SS
  const cy = H * 0.55 * SS
  const reach = 720 * SS
  for (let y = 0; y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      const t = Math.min(1, Math.hypot(x - cx, y - cy) / reach)
      const i = (y * c.w + x) * 3
      for (let k = 0; k < 3; k++) c.px[i + k] = inner[k] + (outer[k] - inner[k]) * t
    }
  }
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

/** Averages the supersampled canvas down to the final size and encodes it as an RGB PNG. */
function encode(c) {
  const raw = Buffer.alloc((W * 3 + 1) * H)
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0
    for (let x = 0; x < W; x++) {
      for (let k = 0; k < 3; k++) {
        let sum = 0
        for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) sum += c.px[((y * SS + sy) * c.w + x * SS + sx) * 3 + k]
        raw[y * (W * 3 + 1) + 1 + x * 3 + k] = Math.round(sum / (SS * SS))
      }
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0)
  ihdr.writeUInt32BE(H, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** The crew on the preview: [x, y, size, look]. The big plasma orb is Pip, the app's sample orb. */
export const OG_ORBS = [
  [150, 290, 170, { color: 'sky', eyes: 'sleepy', accessory: 'headphones' }],
  [300, 130, 190, { color: 'sun', shape: 'blob', eyes: 'wide', mouth: 'open', accessory: 'halo', blush: false }],
  [740, 130, 180, { color: 'mint', shape: 'squircle', eyes: 'visor', mouth: 'flat', accessory: 'sprout', blush: false }],
  [880, 310, 170, { color: 'bubblegum', shape: 'drop', eyes: 'wink', mouth: 'grin', accessory: 'crown', blush: false }],
  [430, 200, 340, { color: 'plasma', eyes: 'happy', accessory: 'antenna' }],
]

/** The 1200×630 social preview image as PNG bytes. */
export function ogImagePng() {
  const c = canvas()
  background(c)
  for (const [x, y, size, look] of OG_ORBS) {
    drawGlow(c, x + size / 2, y + size * 0.55, size * 0.34, size * 0.14, PALETTE[look.color].tint, 0.5)
    drawOrb(c, x, y, size, look)
  }
  return encode(c)
}
