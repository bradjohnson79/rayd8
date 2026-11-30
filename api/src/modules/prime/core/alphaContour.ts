/**
 * Median width of isolated opaque runs, in 1024-viewBox units.
 * A raster master cannot be restroked safely; callers flag it when this differs from the universal stroke.
 */
export function rasterStrokeReview(rgba: Uint8Array | Uint8ClampedArray, size: number, targetUnits: number) {
  const runs: number[] = []
  const stride = Math.max(1, Math.round(size / 64))
  for (let y = 0; y < size; y += stride) {
    let run = 0
    for (let x = 0; x < size; x += 1) {
      const alpha = rgba[(y * size + x) * 4 + 3] ?? 0
      if (alpha > 24) {
        run += 1
      } else if (run > 0) {
        if (run < size * 0.25) runs.push(run)
        run = 0
      }
    }
  }
  if (runs.length < 8 || !(targetUnits > 0)) {
    return { reliable: false, units: 0, review: true }
  }
  runs.sort((left, right) => left - right)
  const median = runs[Math.floor(runs.length / 2)] ?? 0
  const units = median * (1024 / size)
  const delta = Math.abs(units - targetUnits) / targetUnits
  return { reliable: true, units, review: delta > 0.1 }
}

/** White alpha contour drawn behind the original pixels. The source artwork is copied on top unchanged. */
export function alphaContour(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, radiusPx: number) {
  const radius = Math.max(1, Math.min(8, Math.round(radiusPx)))
  const output = new Uint8Array(rgba.length)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let cover = 0
      for (let dy = -radius; dy <= radius && cover === 0; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const sx = x + dx
          const sy = y + dy
          if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue
          if ((rgba[(sy * width + sx) * 4 + 3] ?? 0) > 24) {
            cover = 255
            break
          }
        }
      }
      const offset = (y * width + x) * 4
      if (cover > 0) {
        output[offset] = 255
        output[offset + 1] = 255
        output[offset + 2] = 255
        output[offset + 3] = 255
      }
    }
  }
  for (let index = 0; index < rgba.length; index += 4) {
    const alpha = rgba[index + 3] ?? 0
    if (alpha === 0) continue
    output[index] = rgba[index] ?? 0
    output[index + 1] = rgba[index + 1] ?? 0
    output[index + 2] = rgba[index + 2] ?? 0
    output[index + 3] = alpha
  }
  return output
}
