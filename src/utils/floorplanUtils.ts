import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { CameraPin, FloorplanAsset, RevisionPin } from '../types'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export async function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not decode image'))
    img.src = dataUrl
  })
}

export async function compressImageFile(
  file: File,
  maxDim = 1600,
  quality = 0.88,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
  const img = await loadImageElement(rawUrl)
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
  const width = Math.round(img.naturalWidth * scale)
  const height = Math.round(img.naturalHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)
  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    width,
    height,
  }
}

export async function loadFloorplanFile(
  file: File,
  pageNumber = 1,
): Promise<FloorplanAsset> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) {
    const { dataUrl, width, height } = await compressImageFile(file, 2200, 0.9)
    return {
      fileName: file.name,
      dataUrl,
      width,
      height,
      pageCount: 1,
      currentPage: 1,
    }
  }

  const buffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise
  const safePage = Math.max(1, Math.min(pageNumber, pdf.numPages))
  const page = await pdf.getPage(safePage)
  const baseViewport = page.getViewport({ scale: 1 })
  const targetMax = 2200
  const scale = Math.min(2.5, targetMax / Math.max(baseViewport.width, baseViewport.height))
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  await page.render({ canvasContext: ctx, viewport, canvas }).promise
  return {
    fileName: file.name,
    dataUrl: canvas.toDataURL('image/jpeg', 0.9),
    width: canvas.width,
    height: canvas.height,
    pageCount: pdf.numPages,
    currentPage: safePage,
  }
}

/**
 * Renders a cropped, annotated floorplan image showing the exact room area,
 * a bright red camera dot, a directional arrow, and a translucent FOV wedge.
 * Sending this visual cue to Gemini Vision & Image Gen dramatically improves
 * spatial fidelity compared to text-only descriptions.
 */
export async function renderAnnotatedFloorplanCrop(
  floorplan: FloorplanAsset,
  camera: CameraPin,
  roomName: string,
): Promise<string> {
  const img = await loadImageElement(floorplan.dataUrl)
  const W = img.naturalWidth
  const H = img.naturalHeight

  const cx = camera.x * W
  const cy = camera.y * H
  const halfSide = Math.max(180, camera.cropRadius * Math.max(W, H))

  // Shift crop slightly in viewing direction so what's in front of the camera has full context
  const rad = (camera.angleDeg * Math.PI) / 180
  const shift = halfSide * 0.28
  const centerX = cx + Math.cos(rad) * shift
  const centerY = cy + Math.sin(rad) * shift

  const sx = Math.max(0, Math.min(W - 100, centerX - halfSide))
  const sy = Math.max(0, Math.min(H - 100, centerY - halfSide))
  const sw = Math.min(W - sx, halfSide * 2)
  const sh = Math.min(H - sy, halfSide * 2)

  const outSize = 1024
  const scale = outSize / Math.max(sw, sh)
  const outW = Math.round(sw * scale)
  const outH = Math.round(sh * scale)

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, outW, outH)
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH)

  const camX = (cx - sx) * scale
  const camY = (cy - sy) * scale
  const coneLen = Math.min(outW, outH) * 0.38
  const halfFovRad = ((camera.fovDeg / 2) * Math.PI) / 180

  // Draw translucent FOV wedge
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(camX, camY)
  ctx.arc(camX, camY, coneLen, rad - halfFovRad, rad + halfFovRad)
  ctx.closePath()
  ctx.fillStyle = 'rgba(220, 38, 38, 0.20)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)'
  ctx.lineWidth = 3
  ctx.stroke()

  // Draw center sightline arrow
  const arrowX = camX + Math.cos(rad) * (coneLen * 0.88)
  const arrowY = camY + Math.sin(rad) * (coneLen * 0.88)
  ctx.beginPath()
  ctx.moveTo(camX, camY)
  ctx.lineTo(arrowX, arrowY)
  ctx.strokeStyle = '#dc2626'
  ctx.lineWidth = 4
  ctx.stroke()

  // Arrowhead
  const headLen = 18
  ctx.beginPath()
  ctx.moveTo(arrowX, arrowY)
  ctx.lineTo(
    arrowX - headLen * Math.cos(rad - Math.PI / 6),
    arrowY - headLen * Math.sin(rad - Math.PI / 6),
  )
  ctx.lineTo(
    arrowX - headLen * Math.cos(rad + Math.PI / 6),
    arrowY - headLen * Math.sin(rad + Math.PI / 6),
  )
  ctx.closePath()
  ctx.fillStyle = '#dc2626'
  ctx.fill()

  // Camera origin circle
  ctx.beginPath()
  ctx.arc(camX, camY, 12, 0, Math.PI * 2)
  ctx.fillStyle = '#dc2626'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()

  // Subtle legend badge at top-left
  ctx.fillStyle = 'rgba(28, 27, 25, 0.88)'
  ctx.fillRect(14, 14, Math.min(outW - 28, 430), 34)
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 14px sans-serif'
  ctx.fillText(`CAMERA VIEWPOINT: ${roomName} (RED DOT → ARROW)`, 24, 36)
  ctx.restore()

  return canvas.toDataURL('image/jpeg', 0.92)
}

/**
 * Draws numbered revision pins onto a copy of the base render so the image
 * model can see the exact pixel locations referenced by each pin note.
 */
export async function renderAnnotatedRevisionBase(
  baseImageDataUrl: string,
  pins: RevisionPin[],
): Promise<string> {
  const img = await loadImageElement(baseImageDataUrl)
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.drawImage(img, 0, 0)

  const radius = Math.max(18, Math.round(Math.min(canvas.width, canvas.height) * 0.024))
  for (const pin of pins) {
    const px = pin.x * canvas.width
    const py = pin.y * canvas.height
    ctx.beginPath()
    ctx.arc(px, py, radius, 0, Math.PI * 2)
    ctx.fillStyle = '#b85d3b'
    ctx.fill()
    ctx.lineWidth = Math.max(3, Math.round(radius * 0.16))
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.font = `700 ${Math.round(radius * 1.1)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(pin.number), px, py + 1)
  }

  return canvas.toDataURL('image/jpeg', 0.92)
}
