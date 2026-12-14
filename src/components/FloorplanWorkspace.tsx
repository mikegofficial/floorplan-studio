import {
  Camera,
  ChevronLeft,
  ChevronRight,
  FileUp,
  ImagePlus,
  Lightbulb,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { FloorplanAsset, RoomProject } from '../types'
import { compressImageFile, loadFloorplanFile } from '../utils/floorplanUtils'

interface FloorplanWorkspaceProps {
  floorplan: FloorplanAsset | null
  rooms: RoomProject[]
  selectedRoomId: string | null
  isGenerating: boolean
  statusMessage: string | null
  onFloorplanLoaded: (asset: FloorplanAsset, rawFile?: File) => void
  onChangePdfPage: (page: number) => void
  onSelectRoom: (roomId: string) => void
  onAddRoomAt: (x: number, y: number) => void
  onUpdateRoom: (roomId: string, updater: (room: RoomProject) => RoomProject) => void
  onDeleteRoom: (roomId: string) => void
  onGenerateRoom: (roomId: string) => void
  onOpenStudio: (roomId: string) => void
}

type DragMode = 'move' | 'aim' | null

export function FloorplanWorkspace({
  floorplan,
  rooms,
  selectedRoomId,
  isGenerating,
  statusMessage,
  onFloorplanLoaded,
  onChangePdfPage,
  onSelectRoom,
  onAddRoomAt,
  onUpdateRoom,
  onDeleteRoom,
  onGenerateRoom,
  onOpenStudio,
}: FloorplanWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const swatchInputRef = useRef<HTMLInputElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [draggingFile, setDraggingFile] = useState(false)
  const [loadingPlan, setLoadingPlan] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [dragState, setDragState] = useState<{ roomId: string; mode: DragMode } | null>(null)

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? null

  const handleFile = async (file: File) => {
    setLoadingPlan(true)
    setUploadError(null)
    try {
      const asset = await loadFloorplanFile(file, 1)
      onFloorplanLoaded(asset, file)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load floorplan')
    } finally {
      setLoadingPlan(false)
    }
  }

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const el = stageRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return {
      x: Math.max(0.02, Math.min(0.98, (clientX - rect.left) / rect.width)),
      y: Math.max(0.02, Math.min(0.98, (clientY - rect.top) / rect.height)),
      rect,
    }
  }

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState) return
    const pt = getNormalizedPoint(e.clientX, e.clientY)
    if (!pt) return
    onAddRoomAt(pt.x, pt.y)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState || !dragState.mode) return
    const pt = getNormalizedPoint(e.clientX, e.clientY)
    if (!pt) return
    const room = rooms.find((r) => r.id === dragState.roomId)
    if (!room) return

    if (dragState.mode === 'move') {
      onUpdateRoom(room.id, (r) => ({
        ...r,
        camera: { ...r.camera, x: pt.x, y: pt.y },
      }))
    } else if (dragState.mode === 'aim') {
      const dx = (pt.x - room.camera.x) * pt.rect.width
      const dy = (pt.y - room.camera.y) * pt.rect.height
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI
      onUpdateRoom(room.id, (r) => ({
        ...r,
        camera: { ...r.camera, angleDeg: Math.round(deg) },
      }))
    }
  }

  const handlePointerUp = () => {
    if (dragState) {
      setTimeout(() => setDragState(null), 0)
    }
  }

  const handleAddRoomSwatch = async (file: File) => {
    if (!selectedRoom) return
    const { dataUrl } = await compressImageFile(file, 900, 0.85)
    onUpdateRoom(selectedRoom.id, (r) => ({
      ...r,
      roomSwatches: [
        ...r.roomSwatches,
        {
          id: `sw_${Date.now()}`,
          label: file.name.replace(/\.[^.]+$/, ''),
          dataUrl,
        },
      ],
    }))
  }

  return (
    <div className="split-layout">
      {/* Left: Floorplan Stage */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Floorplan &amp; Camera Placement</h2>
            <p className="panel-subtitle">
              {floorplan
                ? `${floorplan.fileName} · Click anywhere on the plan to drop a new room camera`
                : 'Upload any architectural PDF, PNG, or JPG floorplan to begin'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {floorplan && floorplan.pageCount > 1 && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={floorplan.currentPage <= 1}
                  onClick={() => onChangePdfPage(floorplan.currentPage - 1)}
                  aria-label="Previous PDF page"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="mono">
                  p.{floorplan.currentPage}/{floorplan.pageCount}
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={floorplan.currentPage >= floorplan.pageCount}
                  onClick={() => onChangePdfPage(floorplan.currentPage + 1)}
                  aria-label="Next PDF page"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
            <button
              id="btn-upload-floorplan"
              type="button"
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={14} />
              {floorplan ? 'Replace Plan' : 'Upload Floorplan'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleFile(f)
                e.target.value = ''
              }}
            />
          </div>
        </div>

        <div className="panel-body">
          {uploadError && (
            <div className="banner banner-err" style={{ marginBottom: 12 }}>
              {uploadError}
            </div>
          )}

          {!floorplan ? (
            <div
              className={`dropzone ${draggingFile ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault()
                setDraggingFile(true)
              }}
              onDragLeave={() => setDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDraggingFile(false)
                const f = e.dataTransfer.files?.[0]
                if (f) handleFile(f)
              }}
            >
              <div className="dropzone-icon">
                {loadingPlan ? <span className="spinner" /> : <FileUp size={24} />}
              </div>
              <h2>Drop your floorplan here</h2>
              <p>
                Works with architect PDFs, Zillow screenshots, or hand-sketched PNG/JPG plans.
                Everything stays in your browser — only the cropped room view is sent to your own
                Gemini API key when you click Render.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={loadingPlan}
              >
                Choose PDF or Image
              </button>
            </div>
          ) : (
            <>
              <div className="floorplan-toolbar">
                <div className="hint-bar">
                  <Camera size={14} />
                  <span>
                    <strong>Click</strong> floorplan to add a camera · <strong>Drag dot</strong> to
                    reposition · <strong>Drag arrow tip</strong> to aim
                  </span>
                </div>
              </div>

              <div className="floorplan-stage-wrap">
                <div
                  ref={stageRef}
                  className="floorplan-canvas-inner"
                  onClick={handleStageClick}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                >
                  <img
                    src={floorplan.dataUrl}
                    alt={floorplan.fileName}
                    className="floorplan-img"
                  />

                  <svg
                    className="floorplan-svg-overlay"
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                  >
                    {rooms.map((room) => {
                      const isSel = room.id === selectedRoomId
                      const cx = room.camera.x * 1000
                      const cy = room.camera.y * 1000
                      const rad = (room.camera.angleDeg * Math.PI) / 180
                      const halfFov = ((room.camera.fovDeg / 2) * Math.PI) / 180
                      const coneR = 115
                      const x1 = cx + Math.cos(rad - halfFov) * coneR
                      const y1 = cy + Math.sin(rad - halfFov) * coneR
                      const x2 = cx + Math.cos(rad + halfFov) * coneR
                      const y2 = cy + Math.sin(rad + halfFov) * coneR
                      const tipX = cx + Math.cos(rad) * coneR
                      const tipY = cy + Math.sin(rad) * coneR
                      const color = isSel ? '#b85d3b' : '#1f5e5b'

                      return (
                        <g key={room.id}>
                          <path
                            d={`M ${cx} ${cy} L ${x1} ${y1} A ${coneR} ${coneR} 0 0 1 ${x2} ${y2} Z`}
                            fill={isSel ? 'rgba(184, 93, 59, 0.22)' : 'rgba(31, 94, 91, 0.14)'}
                            stroke={color}
                            strokeWidth={isSel ? 2.6 : 1.6}
                          />
                          <line
                            x1={cx}
                            y1={cy}
                            x2={tipX}
                            y2={tipY}
                            stroke={color}
                            strokeWidth={isSel ? 3 : 2}
                          />
                          {/* Aim handle */}
                          <circle
                            cx={tipX}
                            cy={tipY}
                            r={isSel ? 11 : 8}
                            fill="#ffffff"
                            stroke={color}
                            strokeWidth={3}
                            className="camera-handle"
                            onClick={(e) => e.stopPropagation()}
                            onPointerDown={(e) => {
                              e.stopPropagation()
                              onSelectRoom(room.id)
                              setDragState({ roomId: room.id, mode: 'aim' })
                            }}
                          />
                          {/* Camera origin dot */}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isSel ? 14 : 11}
                            fill={color}
                            stroke="#ffffff"
                            strokeWidth={3}
                            className="camera-handle"
                            onClick={(e) => {
                              e.stopPropagation()
                              onSelectRoom(room.id)
                            }}
                            onPointerDown={(e) => {
                              e.stopPropagation()
                              onSelectRoom(room.id)
                              setDragState({ roomId: room.id, mode: 'move' })
                            }}
                          />
                        </g>
                      )
                    })}
                  </svg>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Right: Rooms & Selected Camera Controls */}
      <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Room Cameras ({rooms.length})</h2>
              <p className="panel-subtitle">Each camera stores its own versions &amp; locked specs</p>
            </div>
          </div>
          <div className="panel-body">
            {rooms.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                {floorplan
                  ? 'Click inside any room on the floorplan to drop your first camera.'
                  : 'Upload a floorplan first to place room cameras.'}
              </p>
            ) : (
              <div className="room-list">
                {rooms.map((room) => (
                  <div
                    key={room.id}
                    className={`room-card ${room.id === selectedRoomId ? 'active' : ''}`}
                    onClick={() => onSelectRoom(room.id)}
                  >
                    <div className="room-card-meta">
                      <span className="room-card-name">{room.name}</span>
                      <span className="room-card-sub">
                        {room.versions.length > 0
                          ? `${room.versions.length} render version${room.versions.length > 1 ? 's' : ''}`
                          : 'No render yet'}
                        {' · '}
                        {room.camera.angleDeg}°
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {room.versions.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpenStudio(room.id)
                          }}
                        >
                          Open
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={`Delete ${room.name}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteRoom(room.id)
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {selectedRoom && (
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Camera Settings</h2>
                <p className="panel-subtitle">Fine-tune sightline &amp; room-specific notes</p>
              </div>
            </div>
            <div className="panel-body">
              <div className="field">
                <label htmlFor="room-name-input">Room Name</label>
                <input
                  id="room-name-input"
                  type="text"
                  value={selectedRoom.name}
                  onChange={(e) =>
                    onUpdateRoom(selectedRoom.id, (r) => ({ ...r, name: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="camera-angle-range">
                  <span>Camera Direction</span>
                  <span className="mono">{selectedRoom.camera.angleDeg}°</span>
                </label>
                <input
                  id="camera-angle-range"
                  type="range"
                  min={-180}
                  max={180}
                  value={selectedRoom.camera.angleDeg}
                  onChange={(e) =>
                    onUpdateRoom(selectedRoom.id, (r) => ({
                      ...r,
                      camera: { ...r.camera, angleDeg: Number(e.target.value) },
                    }))
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="camera-fov-range">
                  <span>Field of View (Lens Width)</span>
                  <span className="mono">{selectedRoom.camera.fovDeg}°</span>
                </label>
                <input
                  id="camera-fov-range"
                  type="range"
                  min={45}
                  max={95}
                  value={selectedRoom.camera.fovDeg}
                  onChange={(e) =>
                    onUpdateRoom(selectedRoom.id, (r) => ({
                      ...r,
                      camera: { ...r.camera, fovDeg: Number(e.target.value) },
                    }))
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="camera-crop-range">
                  <span>Floorplan Context Crop</span>
                  <span className="mono">{Math.round(selectedRoom.camera.cropRadius * 100)}%</span>
                </label>
                <input
                  id="camera-crop-range"
                  type="range"
                  min={14}
                  max={48}
                  value={Math.round(selectedRoom.camera.cropRadius * 100)}
                  onChange={(e) =>
                    onUpdateRoom(selectedRoom.id, (r) => ({
                      ...r,
                      camera: { ...r.camera, cropRadius: Number(e.target.value) / 100 },
                    }))
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="room-notes-input">Room-Specific Notes (Overrides Style Board)</label>
                <textarea
                  id="room-notes-input"
                  rows={3}
                  placeholder="e.g. Vertical zellige tile in shower, fluted walnut vanity, skylight over tub..."
                  value={selectedRoom.roomNotes}
                  onChange={(e) =>
                    onUpdateRoom(selectedRoom.id, (r) => ({ ...r, roomNotes: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label>
                  <span>Room Material Swatches</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => swatchInputRef.current?.click()}
                  >
                    <ImagePlus size={13} /> Add Swatch
                  </button>
                </label>
                <input
                  ref={swatchInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleAddRoomSwatch(f)
                    e.target.value = ''
                  }}
                />
                {selectedRoom.roomSwatches.length > 0 && (
                  <div className="swatch-grid">
                    {selectedRoom.roomSwatches.map((sw) => (
                      <div key={sw.id} className="swatch-tile">
                        <img src={sw.dataUrl} alt={sw.label} />
                        <input
                          value={sw.label}
                          onChange={(e) =>
                            onUpdateRoom(selectedRoom.id, (r) => ({
                              ...r,
                              roomSwatches: r.roomSwatches.map((item) =>
                                item.id === sw.id ? { ...item, label: e.target.value } : item,
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="swatch-remove"
                          aria-label="Remove swatch"
                          onClick={() =>
                            onUpdateRoom(selectedRoom.id, (r) => ({
                              ...r,
                              roomSwatches: r.roomSwatches.filter((item) => item.id !== sw.id),
                            }))
                          }
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {statusMessage && (
                <div className="banner banner-warn" style={{ marginBottom: 12 }}>
                  <span className="spinner" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <button
                id="btn-generate-room-render"
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={isGenerating || !floorplan}
                onClick={() => onGenerateRoom(selectedRoom.id)}
              >
                {isGenerating ? <span className="spinner" /> : <Sparkles size={15} />}
                {selectedRoom.versions.length > 0
                  ? `Generate New Base Render (v${selectedRoom.versions.length + 1})`
                  : 'Analyze Plan & Render Room (v1)'}
              </button>
            </div>
          </section>
        )}

        <details className="tips-card" open>
          <summary className="tips-summary">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Lightbulb size={15} />
              Tips to Avoid Wasted Renders
            </span>
            <span className="mono" style={{ opacity: 0.7 }}>
              Best Practices
            </span>
          </summary>
          <ul className="tips-list">
            <li>
              <strong>Set Style Board first:</strong> Fill in your house-wide flooring, walls, and
              cabinetry once before rendering rooms so you don&apos;t burn retries fixing finishes.
            </li>
            <li>
              <strong>Start in Draft (~$0.04):</strong> Verify the camera angle, door/window
              placement, and room width in Draft before switching to Pro (~$0.13) for finals.
            </li>
            <li>
              <strong>Keep Context Crop tight:</strong> Adjust the crop slider so the full target
              room and its walls/dimension labels are clearly legible without half the house.
            </li>
            <li>
              <strong>Batch your pin edits:</strong> In Room Studio, drop 3–5 numbered pins into one
              revision instead of generating a new image for each single tweak.
            </li>
            <li>
              <strong>Lock approved details:</strong> Add finishes you love to{' '}
              <em>Locked Room Elements</em> so future revisions don&apos;t accidentally drift them.
            </li>
          </ul>
        </details>
      </aside>
    </div>
  )
}
