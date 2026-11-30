import assert from 'node:assert/strict'
import test from 'node:test'
import { FACE_OVAL } from '../../../../api/src/modules/prime/core/prescription.ts'
import {
  dragOffset,
  ellipseCoverageAlpha,
  faceCropGeometry,
  outputCanvasSize,
  photoDrawRect,
  scaleOffsets,
  sliderLimit,
  zoomOnly,
} from './faceCrop.ts'

test('dragging changes only the offsets and follows the pointer at any zoom', () => {
  for (const zoom of [1, 3]) {
    const start = { zoom, offsetX: 12, offsetY: -8 }
    const next = dragOffset(start, { x: 10, y: 20 }, { x: 40, y: -5 })
    assert.equal(next.zoom, zoom)
    assert.equal(next.offsetX, 42)
    assert.equal(next.offsetY, -33)
  }
})

test('zoom keeps the current offsets', () => {
  const next = zoomOnly({ zoom: 1, offsetX: 80, offsetY: -40 }, 2.4)
  assert.deepEqual(next, { zoom: 2.4, offsetX: 80, offsetY: -40 })
})

test('preview geometry is the export geometry', () => {
  const geometry = faceCropGeometry(200, 200, { zoom: 1.7, offsetX: 24, offsetY: -18 })
  assert.equal(geometry.ovalCenterX, 100)
  assert.equal(geometry.ovalCenterY, 100)
  assert.equal(geometry.ovalRadiusX, 100 * FACE_OVAL.width)
  assert.equal(geometry.ovalRadiusY, 100 * FACE_OVAL.height)
  assert.equal(geometry.zoom, 1.7)
  assert.equal(geometry.offsetX, 24)
  assert.equal(geometry.offsetY, -18)
  const output = outputCanvasSize(geometry)
  assert.ok(Math.abs(output.width / output.height - FACE_OVAL.width / FACE_OVAL.height) < 0.01)
})

test('offsets move the photograph and leave the ellipse centered', () => {
  const geometry = faceCropGeometry(200, 200, { zoom: 2, offsetX: 30, offsetY: -16 })
  const moved = photoDrawRect(geometry, 240, 360, 406, 512)
  const centered = photoDrawRect(faceCropGeometry(200, 200, { zoom: 2, offsetX: 0, offsetY: 0 }), 240, 360, 406, 512)
  assert.ok(moved.x > centered.x)
  assert.ok(moved.y < centered.y)
  assert.equal(moved.width, centered.width)
  const zoomed = photoDrawRect(faceCropGeometry(200, 200, { zoom: 3, offsetX: 30, offsetY: -16 }), 240, 360, 406, 512)
  assert.ok(zoomed.width > moved.width)
  assert.equal(zoomed.x + zoomed.width / 2, moved.x + moved.width / 2)
  assert.equal(zoomed.y + zoomed.height / 2, moved.y + moved.height / 2)
})

test('resizing the viewport keeps the same alignment and zoom', () => {
  const next = scaleOffsets({ zoom: 2, offsetX: 40, offsetY: -20 }, 200, 300)
  assert.deepEqual(next, { zoom: 2, offsetX: 60, offsetY: -30 })
})

test('pixels outside the ellipse have zero alpha', () => {
  const width = 62
  const height = 78
  const outside = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [1, 1],
  ]
  for (const [x, y] of outside) {
    assert.equal(ellipseCoverageAlpha(x, y, width, height), 0)
  }
  assert.equal(ellipseCoverageAlpha(Math.floor(width / 2), Math.floor(height / 2), width, height), 255)
  let transparent = 0
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (ellipseCoverageAlpha(x, y, width, height) === 0) transparent += 1
    }
  }
  assert.ok(transparent > 100)
})

test('slider range covers the photo and grows past that instead of clamping', () => {
  assert.equal(sliderLimit(10, 200, 300), 500)
  assert.equal(sliderLimit(900, 200, 300), 1100)
  assert.equal(sliderLimit(-900, 200, 300), 1100)
})

test('an uncovered margin stays empty instead of shifting the photo', () => {
  const geometry = faceCropGeometry(200, 200, { zoom: 1, offsetX: 180, offsetY: 0 })
  const draw = photoDrawRect(geometry, 200, 200, 200, 200)
  assert.ok(draw.x > 0)
  assert.ok(draw.x + draw.width > 200)
})
