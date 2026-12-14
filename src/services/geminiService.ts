import { GoogleGenAI } from '@google/genai'
import type {
  HouseStyleBoard,
  ModelSettings,
  QualityTier,
  RevisionPin,
  RoomSpec,
  SwatchItem,
} from '../types'

function dataUrlToInlinePart(dataUrl: string) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) {
    throw new Error('Invalid image data URL')
  }
  return {
    inlineData: {
      mimeType: match[1],
      data: match[2],
    },
  }
}

function extractImageDataUrl(response: unknown): string {
  const resp = response as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { mimeType?: string; data?: string }
          text?: string
        }>
      }
      finishReason?: string
    }>
  }

  const parts = resp?.candidates?.[0]?.content?.parts ?? []
  for (const part of parts) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType || 'image/png'
      return `data:${mime};base64,${part.inlineData.data}`
    }
  }
  const textFallback = parts
    .map((p) => p.text)
    .filter(Boolean)
    .join(' ')
    .trim()
  const reason = resp?.candidates?.[0]?.finishReason
  throw new Error(
    textFallback
      ? `Model returned text instead of an image: ${textFallback.slice(0, 220)}`
      : `No image returned by model${reason ? ` (finishReason: ${reason})` : ''}. Check that your Gemini API key has billing enabled for image generation.`,
  )
}

export async function testGeminiKey(
  apiKey: string,
  visionModel: string,
): Promise<{ ok: boolean; message: string }> {
  if (!apiKey.trim()) {
    return { ok: false, message: 'Enter a Gemini API key first.' }
  }
  try {
    const ai = new GoogleGenAI({ apiKey: apiKey.trim() })
    const res = await ai.models.generateContent({
      model: visionModel,
      contents: 'Reply with the single word READY.',
    })
    const text = res.text?.trim() || 'OK'
    return {
      ok: true,
      message: `Connected (${visionModel} responded: "${text.slice(0, 30)}").`,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, message: msg }
  }
}

export async function analyzeFloorplanView(params: {
  apiKey: string
  models: ModelSettings
  annotatedFloorplanDataUrl: string
  roomName: string
  roomNotes: string
  styleBoard: HouseStyleBoard
}): Promise<RoomSpec> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey })

  const prompt = `You are a licensed residential architect reading an annotated 2D architectural floorplan.
Look closely at the red camera dot, directional arrow, and translucent red FOV cone labeled "${params.roomName}".
Describe ONLY what is physically visible from that exact camera standing position looking along the red arrow inside the FOV cone.
Do NOT invent extra windows, doors, or widen narrow rooms. Read any dimension callouts or fixture symbols on the plan.

User notes for this room: ${params.roomNotes || 'None'}
House style context: ${params.styleBoard.aesthetic}, flooring: ${params.styleBoard.flooring}

Return a JSON object with this exact schema:
{
  "roomType": "e.g. Primary Bathroom, Kitchen, Living Room",
  "estimatedDimensions": "e.g. approx 12 ft x 16 ft (narrow/deep or wide/open)",
  "cameraPositionDescription": "where the camera stands and what it faces",
  "leftWall": "exact walls, doors, windows, cabinetry, or fixtures visible on the left side of the FOV",
  "centerWall": "exact back/focal wall, openings, or fixtures straight ahead along the red arrow",
  "rightWall": "exact walls, doors, windows, cabinetry, or fixtures visible on the right side of the FOV",
  "ceilingAndLighting": "ceiling height feel, daylight direction from windows, appropriate lighting",
  "flooringNotes": "flooring continuity or transition visible in this room",
  "spatialConstraints": ["3-5 strict geometric facts from the plan that MUST NOT be altered"]
}`

  const res = await ai.models.generateContent({
    model: params.models.visionModel,
    contents: [
      {
        role: 'user',
        parts: [dataUrlToInlinePart(params.annotatedFloorplanDataUrl), { text: prompt }],
      },
    ],
    config: {
      responseMimeType: 'application/json',
    },
  })

  const raw = res.text?.trim() || '{}'
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  const parsed = JSON.parse(cleaned) as Partial<RoomSpec>

  return {
    roomType: parsed.roomType || params.roomName,
    estimatedDimensions: parsed.estimatedDimensions || 'True-to-plan residential proportions',
    cameraPositionDescription:
      parsed.cameraPositionDescription || 'Eye-level 5ft 3in standing view along the camera arrow',
    leftWall: parsed.leftWall || 'Matches left side of floorplan FOV cone',
    centerWall: parsed.centerWall || 'Matches focal wall straight ahead of camera arrow',
    rightWall: parsed.rightWall || 'Matches right side of floorplan FOV cone',
    ceilingAndLighting: parsed.ceilingAndLighting || params.styleBoard.lightingMood,
    flooringNotes: parsed.flooringNotes || params.styleBoard.flooring,
    spatialConstraints: Array.isArray(parsed.spatialConstraints)
      ? parsed.spatialConstraints.map(String)
      : [],
  }
}

export async function generateInitialRoomRender(params: {
  apiKey: string
  models: ModelSettings
  quality: QualityTier
  annotatedFloorplanDataUrl: string
  roomName: string
  roomSpec: RoomSpec
  roomNotes: string
  styleBoard: HouseStyleBoard
  roomSwatches: SwatchItem[]
  lockedElements: string[]
}): Promise<{ imageDataUrl: string; modelId: string; promptSummary: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey })
  const modelId =
    params.quality === 'pro' ? params.models.proImageModel : params.models.draftImageModel

  const allSwatches = [...params.styleBoard.swatches, ...params.roomSwatches].slice(0, 4)

  const swatchLegend = allSwatches.length
    ? `\nATTACHED MATERIAL / INSPO SWATCHES:\n${allSwatches
        .map((s, i) => `- Reference Image ${i + 2}: ${s.label || 'Material reference'}`)
        .join('\n')}`
    : ''

  const lockedBlock = params.lockedElements.length
    ? `\nLOCKED DESIGN ELEMENTS (MUST INCLUDE EXACTLY):\n${params.lockedElements
        .map((e) => `- ${e}`)
        .join('\n')}`
    : ''

  const constraintsBlock = params.roomSpec.spatialConstraints.length
    ? `\nSTRICT SPATIAL CONSTRAINTS FROM FLOORPLAN:\n${params.roomSpec.spatialConstraints
        .map((c) => `- ${c}`)
        .join('\n')}`
    : ''

  const prompt = `Create a photorealistic interior architectural photograph (16:9 widescreen, eye-level 5'-3" camera height, 24mm architectural lens, straight vertical lines) of the "${params.roomName}" shown in Reference Image 1 (the annotated floorplan crop).

CRITICAL SPATIAL GROUNDING:
- Reference Image 1 is a 2D floorplan showing a RED CAMERA DOT, RED ARROW, and RED FOV CONE.
- Render the 3D interior room from that EXACT standing position looking straight along the red arrow. Do NOT render a top-down floorplan or blueprint; render a realistic eye-level interior photograph.
- Room type & proportions: ${params.roomSpec.roomType} — ${params.roomSpec.estimatedDimensions}. Preserve exact narrowness/width; do NOT artificially widen the room.
- Camera view: ${params.roomSpec.cameraPositionDescription}
- Left wall: ${params.roomSpec.leftWall}
- Center/focal wall: ${params.roomSpec.centerWall}
- Right wall: ${params.roomSpec.rightWall}
- Ceiling & lighting: ${params.roomSpec.ceilingAndLighting}
${constraintsBlock}

HOUSE-WIDE STYLE & MATERIALS:
- Overall aesthetic: ${params.styleBoard.aesthetic}
- Flooring: ${params.roomSpec.flooringNotes || params.styleBoard.flooring}
- Wall color & finish: ${params.styleBoard.wallColor}
- Trim & doors: ${params.styleBoard.trimAndDoors}
- Cabinetry / millwork: ${params.styleBoard.cabinetry}
- Lighting mood: ${params.styleBoard.lightingMood}
${params.styleBoard.notes ? `- House-wide notes: ${params.styleBoard.notes}` : ''}
${params.roomNotes ? `- Specific room notes: ${params.roomNotes}` : ''}
${swatchLegend}
${lockedBlock}

STYLE QUALITY:
- Editorial Architectural Digest photography, natural daylight, physically plausible shadows and reflections, crisp material textures, zero text overlays, zero watermarks, zero red arrows or annotations in the output.`

  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [
    dataUrlToInlinePart(params.annotatedFloorplanDataUrl),
    ...allSwatches.map((s) => dataUrlToInlinePart(s.dataUrl)),
    { text: prompt },
  ]

  const res = await ai.models.generateContent({
    model: modelId,
    contents: [{ role: 'user', parts }],
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: '16:9',
      },
    },
  })

  const imageDataUrl = extractImageDataUrl(res)
  return {
    imageDataUrl,
    modelId,
    promptSummary: `Initial render from floorplan (${params.roomSpec.estimatedDimensions})`,
  }
}

export async function generatePinRevision(params: {
  apiKey: string
  models: ModelSettings
  quality: QualityTier
  baseImageDataUrl: string
  annotatedPinsImageDataUrl: string
  roomName: string
  pins: RevisionPin[]
  generalInstruction: string
  lockedElements: string[]
  styleBoard: HouseStyleBoard
}): Promise<{ imageDataUrl: string; modelId: string; promptSummary: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey })
  const modelId =
    params.quality === 'pro' ? params.models.proImageModel : params.models.draftImageModel

  const pinSwatches = params.pins
    .filter((p) => p.swatchDataUrl)
    .slice(0, 3)

  const pinInstructions = params.pins
    .map((p) => {
      const swatchIdx = p.swatchDataUrl
        ? pinSwatches.findIndex((s) => s.id === p.id)
        : -1
      const swatchRef =
        swatchIdx >= 0
          ? ` (match exact color/texture from Reference Image ${swatchIdx + 3}${p.swatchLabel ? `: ${p.swatchLabel}` : ''})`
          : ''
      return `- Pin #${p.number} (at ${Math.round(p.x * 100)}% from left, ${Math.round(p.y * 100)}% from top): ${p.note}${swatchRef}`
    })
    .join('\n')

  const lockedBlock = params.lockedElements.length
    ? `\nLOCKED ELEMENTS — DO NOT ALTER OR REGRESS:\n${params.lockedElements
        .map((e) => `- ${e}`)
        .join('\n')}`
    : ''

  const prompt = `Perform a SURGICAL IN-PLACE ARCHITECTURAL REVISION on Reference Image 1 (the clean base interior photograph of "${params.roomName}").
Reference Image 2 shows the exact same room with numbered terracotta pins marking where each requested change belongs.

CRITICAL RULES:
- Preserve 100% of the camera angle, wall geometry, room proportions, perspective lines, lighting mood, and every unmentioned object from Reference Image 1.
- REMOVE all numbered pin markers in the final output (produce a clean, unannotated photograph).
- Apply ONLY the specific requested changes below cleanly and photorealistically:

${pinInstructions || '(No localized pins)'}
${params.generalInstruction ? `\nADDITIONAL REVISION NOTE:\n- ${params.generalInstruction}` : ''}
${lockedBlock}

HOUSE STYLE REFERENCE:
- Aesthetic: ${params.styleBoard.aesthetic}
- Flooring: ${params.styleBoard.flooring}
- Wall finish: ${params.styleBoard.wallColor}`

  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [
    dataUrlToInlinePart(params.baseImageDataUrl),
    dataUrlToInlinePart(params.annotatedPinsImageDataUrl),
    ...pinSwatches.map((p) => dataUrlToInlinePart(p.swatchDataUrl!)),
    { text: prompt },
  ]

  const res = await ai.models.generateContent({
    model: modelId,
    contents: [{ role: 'user', parts }],
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: '16:9',
      },
    },
  })

  const imageDataUrl = extractImageDataUrl(res)
  const summaryParts = [
    ...params.pins.map((p) => `#${p.number} ${p.note}`),
    ...(params.generalInstruction ? [params.generalInstruction] : []),
  ]
  return {
    imageDataUrl,
    modelId,
    promptSummary: summaryParts.join(' · ') || 'Surgical revision',
  }
}
