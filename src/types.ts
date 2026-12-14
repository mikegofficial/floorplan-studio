export type QualityTier = 'draft' | 'pro'

export interface SwatchItem {
  id: string
  label: string
  dataUrl: string
}

export interface FloorplanAsset {
  fileName: string
  dataUrl: string
  width: number
  height: number
  pageCount: number
  currentPage: number
}

export interface HouseStyleBoard {
  aesthetic: string
  flooring: string
  wallColor: string
  trimAndDoors: string
  cabinetry: string
  lightingMood: string
  notes: string
  swatches: SwatchItem[]
}

export interface CameraPin {
  /** Normalized 0..1 X coordinate on floorplan */
  x: number
  /** Normalized 0..1 Y coordinate on floorplan */
  y: number
  /** Viewing direction in degrees (0 = East/Right, 90 = South/Down) */
  angleDeg: number
  /** Field of view cone width in degrees (e.g., 55..85) */
  fovDeg: number
  /** Radius of room context crop around camera (normalized 0.12..0.5) */
  cropRadius: number
}

export interface RoomSpec {
  roomType: string
  estimatedDimensions: string
  cameraPositionDescription: string
  leftWall: string
  centerWall: string
  rightWall: string
  ceilingAndLighting: string
  flooringNotes: string
  spatialConstraints: string[]
}

export interface RevisionPin {
  id: string
  number: number
  /** Normalized 0..1 X coordinate on render image */
  x: number
  /** Normalized 0..1 Y coordinate on render image */
  y: number
  note: string
  swatchDataUrl?: string
  swatchLabel?: string
}

export interface RenderVersion {
  version: number
  imageDataUrl: string
  promptSummary: string
  modelId: string
  quality: QualityTier
  createdAt: string
  pinsApplied: RevisionPin[]
  approved?: boolean
}

export interface RoomProject {
  id: string
  name: string
  camera: CameraPin
  roomNotes: string
  roomSwatches: SwatchItem[]
  roomSpec?: RoomSpec
  lockedElements: string[]
  versions: RenderVersion[]
}

export interface ProjectState {
  schemaVersion: number
  id: string
  name: string
  updatedAt: string
  floorplan: FloorplanAsset | null
  styleBoard: HouseStyleBoard
  rooms: RoomProject[]
}

export interface ModelSettings {
  visionModel: string
  draftImageModel: string
  proImageModel: string
}
