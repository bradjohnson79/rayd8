export interface HexCell {
  q: number
  r: number
  x: number
  y: number
}

export function hexNeighborSpacing(size: number) {
  return size * Math.sqrt(3)
}

export function hexCenter(q: number, r: number, size: number) {
  return {
    x: size * Math.sqrt(3) * (q + r / 2),
    y: size * 1.5 * r,
  }
}

export function hexVertices(centerX: number, centerY: number, radius: number) {
  const vertices: Array<{ x: number; y: number }> = []

  for (let index = 0; index < 6; index += 1) {
    const angle = (Math.PI / 180) * (60 * index - 30)
    vertices.push({
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
    })
  }

  return vertices
}

export function buildHexLattice(width: number, height: number, size: number, maxCells = 160): HexCell[] {
  const safeSize = Math.max(24, size)
  const columnStep = hexNeighborSpacing(safeSize)
  const rowStep = safeSize * 1.5
  const columns = Math.ceil(width / columnStep) + 3
  const rows = Math.ceil(height / rowStep) + 3
  const cells: HexCell[] = []

  for (let r = -1; r < rows; r += 1) {
    for (let q = -2; q < columns; q += 1) {
      const center = hexCenter(q, r, safeSize)
      if (center.x < -columnStep || center.y < -rowStep || center.x > width + columnStep || center.y > height + rowStep) {
        continue
      }

      cells.push({ q, r, x: center.x, y: center.y })
      if (cells.length >= maxCells) {
        return cells
      }
    }
  }

  return cells
}

export function glyphFit(imageWidth: number, imageHeight: number, size: number) {
  const apothem = (Math.sqrt(3) / 2) * size
  const inner = apothem * 0.88
  const scale = Math.min(inner / Math.max(1, imageWidth), inner / Math.max(1, imageHeight))
  return {
    width: imageWidth * scale,
    height: imageHeight * scale,
  }
}
