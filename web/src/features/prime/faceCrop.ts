import { FACE_OVAL } from '../../../../api/src/modules/prime/core/prescription.ts'

export type CropTransform = {
  zoom: number
  offsetX: number
  offsetY: number
}

export type FaceCropGeometry = {
  viewportWidth: number
  viewportHeight: number
  ovalCenterX: number
  ovalCenterY: number
  ovalRadiusX: number
  ovalRadiusY: number
  zoom: number
  offsetX: number
  offsetY: number
}

export const DEFAULT_CROP: CropTransform = { zoom: 1, offsetX: 0, offsetY: 0 }

export function fittedSize(viewport: number, naturalWidth: number, naturalHeight: number) {
  const fit = Math.max(viewport / naturalWidth, viewport / naturalHeight)
  return { fit, width: naturalWidth * fit, height: naturalHeight * fit }
}

export function faceCropGeometry(viewportWidth: number, viewportHeight: number, transform: CropTransform): FaceCropGeometry {
  return {
    viewportWidth,
    viewportHeight,
    ovalCenterX: viewportWidth / 2,
    ovalCenterY: viewportHeight / 2,
    ovalRadiusX: (viewportWidth * FACE_OVAL.width) / 2,
    ovalRadiusY: (viewportHeight * FACE_OVAL.height) / 2,
    zoom: transform.zoom,
    offsetX: transform.offsetX,
    offsetY: transform.offsetY,
  }
}

export function scaleOffsets(transform: CropTransform, previousViewport: number, nextViewport: number): CropTransform {
  if (previousViewport <= 0 || nextViewport <= 0 || previousViewport === nextViewport) return transform
  const ratio = nextViewport / previousViewport
  return { zoom: transform.zoom, offsetX: transform.offsetX * ratio, offsetY: transform.offsetY * ratio }
}

export function outputCanvasSize(geometry: FaceCropGeometry, maxEdge = 512) {
  const ovalWidth = geometry.ovalRadiusX * 2
  const ovalHeight = geometry.ovalRadiusY * 2
  const scale = maxEdge / Math.max(ovalWidth, ovalHeight)
  return {
    width: Math.max(1, Math.round(ovalWidth * scale)),
    height: Math.max(1, Math.round(ovalHeight * scale)),
  }
}

/** Photo rectangle on the output canvas. The ellipse stays centered; only this rectangle moves. */
export function photoDrawRect(geometry: FaceCropGeometry, naturalWidth: number, naturalHeight: number, outputWidth: number, outputHeight: number) {
  const fitted = fittedSize(geometry.viewportWidth, naturalWidth, naturalHeight)
  const scaleX = outputWidth / (geometry.ovalRadiusX * 2)
  const scaleY = outputHeight / (geometry.ovalRadiusY * 2)
  const width = fitted.width * geometry.zoom * scaleX
  const height = fitted.height * geometry.zoom * scaleY
  const centerX = (geometry.offsetX + geometry.ovalRadiusX) * scaleX
  const centerY = (geometry.offsetY + geometry.ovalRadiusY) * scaleY
  return { x: centerX - width / 2, y: centerY - height / 2, width, height }
}

export function ellipseCoverageAlpha(x: number, y: number, width: number, height: number) {
  const radiusX = width / 2
  const radiusY = height / 2
  if (radiusX <= 0 || radiusY <= 0) return 0
  const nx = (x + 0.5 - radiusX) / radiusX
  const ny = (y + 0.5 - radiusY) / radiusY
  return nx * nx + ny * ny <= 1 ? 255 : 0
}

export function viewportToSource(geometry: FaceCropGeometry, naturalWidth: number, naturalHeight: number, viewportX: number, viewportY: number) {
  const fitted = fittedSize(geometry.viewportWidth, naturalWidth, naturalHeight)
  const localX = (viewportX - (geometry.viewportWidth / 2 + geometry.offsetX)) / geometry.zoom
  const localY = (viewportY - (geometry.viewportHeight / 2 + geometry.offsetY)) / geometry.zoom
  return {
    x: (localX / fitted.width + 0.5) * naturalWidth,
    y: (localY / fitted.height + 0.5) * naturalHeight,
  }
}

export function ellipseInsideImage(geometry: FaceCropGeometry, naturalWidth: number, naturalHeight: number) {
  const points = [
    [geometry.ovalCenterX - geometry.ovalRadiusX, geometry.ovalCenterY],
    [geometry.ovalCenterX + geometry.ovalRadiusX, geometry.ovalCenterY],
    [geometry.ovalCenterX, geometry.ovalCenterY - geometry.ovalRadiusY],
    [geometry.ovalCenterX, geometry.ovalCenterY + geometry.ovalRadiusY],
  ]
  return points.every(([viewportX, viewportY]) => {
    const source = viewportToSource(geometry, naturalWidth, naturalHeight, viewportX, viewportY)
    return source.x >= -0.5 && source.y >= -0.5 && source.x <= naturalWidth + 0.5 && source.y <= naturalHeight + 0.5
  })
}

type Drawable = CanvasImageSource & { naturalWidth: number; naturalHeight: number }

export function paintFaceCrop(context: CanvasRenderingContext2D, image: Drawable, geometry: FaceCropGeometry) {
  const draw = photoDrawRect(geometry, image.naturalWidth, image.naturalHeight, context.canvas.width, context.canvas.height)
  context.clearRect(0, 0, context.canvas.width, context.canvas.height)
  context.globalCompositeOperation = 'source-over'
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, draw.x, draw.y, draw.width, draw.height)
  context.globalCompositeOperation = 'destination-in'
  context.beginPath()
  context.ellipse(context.canvas.width / 2, context.canvas.height / 2, context.canvas.width / 2, context.canvas.height / 2, 0, 0, Math.PI * 2)
  context.fill()
  context.globalCompositeOperation = 'source-over'
}

export function dragOffset(start: CropTransform, origin: { x: number; y: number }, point: { x: number; y: number }): CropTransform {
  return {
    zoom: start.zoom,
    offsetX: start.offsetX + (point.x - origin.x),
    offsetY: start.offsetY + (point.y - origin.y),
  }
}

export function zoomOnly(current: CropTransform, zoom: number): CropTransform {
  return { zoom, offsetX: current.offsetX, offsetY: current.offsetY }
}

export function sliderLimit(offset: number, viewport: number, fittedEdge = 0) {
  const travel = Math.max(viewport * 2, fittedEdge + viewport)
  const needed = Math.abs(offset)
  return needed > travel ? needed + viewport : travel
}

export function offsetLabel(offset: number, viewport: number, negative: string, positive: string) {
  if (viewport <= 0 || Math.abs(offset) < viewport * 0.02) return 'Center'
  const percent = Math.round((offset / viewport) * 100)
  return `${offset > 0 ? positive : negative} ${Math.abs(percent)}%`
}
