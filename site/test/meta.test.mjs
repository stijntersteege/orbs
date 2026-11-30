import assert from 'node:assert/strict'
import { test } from 'node:test'
import { layout } from '../lib/layout.mjs'
import { ogImagePng } from '../lib/og.mjs'

test('the social preview is a 1200×630 PNG', () => {
  const png = ogImagePng()
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('pages get a canonical address and social preview tags for their language', () => {
  const html = layout({ title: 'T', description: 'D', body: '', root: '../', lang: 'nl', page: 'get/', siteUrl: 'https://example.org/orbs/' })
  assert.match(html, /<link rel="canonical" href="https:\/\/example.org\/orbs\/nl\/get\/" \/>/)
  assert.match(html, /<meta property="og:image" content="https:\/\/example.org\/orbs\/og.png" \/>/)
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/)
})

test('English-only pages use their own path as canonical address', () => {
  const html = layout({ title: 'T', description: 'D', body: '', root: '../', path: 'privacy/', siteUrl: 'https://example.org/' })
  assert.match(html, /<link rel="canonical" href="https:\/\/example.org\/privacy\/" \/>/)
  assert.doesNotMatch(html, /<link rel="alternate"/)
})
