import {
  CheckCircle2,
  Columns2,
  Download,
  ImagePlus,
  Lightbulb,
  Lock,
  MapPin,
  MoveHorizontal,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { RevisionPin, RoomProject } from '../types'
import { compressImageFile } from '../utils/floorplanUtils'

interface RoomStudioProps {
  rooms: RoomProject[]
  selectedRoomId: string | null
  isGenerating: boolean
  statusMessage: string | null
  onSelectRoom: (roomId: string) => void
  onGenerateInitial: (roomId: string) => void
  onGenerateRevision: (
    roomId: string,
    baseVersionNumber: number,
    pins: RevisionPin[],
    generalInstruction: string,
  ) => Promise<boolean>
  onUpdateRoom: (roomId: string, updater: (room: RoomProject) => RoomProject) => void
  onGoToFloorplan: () => void
}

export function RoomStudio({
  rooms,
  selectedRoomId,
  isGenerating,
  statusMessage,
  onSelectRoom,
  onGenerateInitial,
  onGenerateRevision,
  onUpdateRoom,
  onGoToFloorplan,
}: RoomStudioProps) {
  const room = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0] ?? null
  const [selectedVersionNum, setSelectedVersionNum] = useState<number | null>(null)
  const [compareMode, setCompareMode] = useState(false)
  const [compareLeftNum, setCompareLeftNum] = useState<number>(1)
  const [compareSplitPct, setCompareSplitPct] = useState<number>(50)
  const [pinMode, setPinMode] = useState(true)
  const [pins, setPins] = useState<RevisionPin[]>([])
  const [generalNote, setGeneralNote] = useState('')
  const [newLockedText, setNewLockedText] = useState('')
  const [showSpec, setShowSpec] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const compareRef = useRef<HTMLDivElement>(null)
  const [draggingSplit, setDraggingSplit] = useState(false)

  if (!room) {
    return (
      <section className="panel">
        <div className="panel-body" style={{ textAlign: 'center', padding: '56px 24px' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.9rem', margin: '0 0 8px' }}>
            No rooms placed yet
          </h2>
          <p style={{ color: 'var(--text-secondary)', margin: '0 0 18px', fontSize: '0.9rem' }}>
            Upload a floorplan and click inside a room to place your first camera viewpoint.
          </p>
          <button type="button" className="btn btn-primary" onClick={onGoToFloorplan}>
            Go to Floorplan &amp; Cameras
          </button>
        </div>
      </section>
    )
  }

  const latestVersion = room.versions[room.versions.length - 1] ?? null
  const activeVersion =
    room.versions.find((v) => v.version === selectedVersionNum) ?? latestVersion
  const compareLeft =
    room.versions.find((v) => v.version === compareLeftNum) ?? room.versions[0] ?? activeVersion

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinMode || compareMode || !activeVersion) return
    const el = stageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height))
    const nextNum = pins.length > 0 ? Math.max(...pins.map((p) => p.number)) + 1 : 1
    setPins((prev) => [
      ...prev,
      {
        id: `pin_${Date.now()}_${nextNum}`,
        number: nextNum,
        x,
        y,
        note: '',
      },
    ])
  }

  const updateCompareFromClientX = (clientX: number) => {
    const el = compareRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setCompareSplitPct(Math.max(4, Math.min(96, pct)))
  }

  const handlePinSwatch = async (pinId: string, file: File) => {
    const { dataUrl } = await compressImageFile(file, 900, 0.85)
    setPins((prev) =>
      prev.map((p) =>
        p.id === pinId
          ? { ...p, swatchDataUrl: dataUrl, swatchLabel: file.name.replace(/\.[^.]+$/, '') }
          : p,
      ),
    )
  }

  const handleRunRevision = async () => {
    if (!activeVersion) return
    const validPins = pins.filter((p) => p.note.trim().length > 0)
    if (validPins.length === 0 && !generalNote.trim()) return
    const ok = await onGenerateRevision(room.id, activeVersion.version, validPins, generalNote.trim())
    if (ok) {
      setPins([])
      setGeneralNote('')
      setSelectedVersionNum(null) // jump to newest
    }
  }

  const handleDownloadActive = () => {
    if (!activeVersion) return
    const a = document.createElement('a')
    a.href = activeVersion.imageDataUrl
    const safeRoom = room.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    a.download = `${safeRoom}-v${activeVersion.version}.jpg`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const handleToggleApprove = () => {
    if (!activeVersion) return
    onUpdateRoom(room.id, (r) => ({
      ...r,
      versions: r.versions.map((v) =>
        v.version === activeVersion.version ? { ...v, approved: !v.approved } : v,
      ),
    }))
  }

  const handleAddLocked = () => {
    const trimmed = newLockedText.trim()
    if (!trimmed) return
    onUpdateRoom(room.id, (r) => ({
      ...r,
      lockedElements: [...r.lockedElements, trimmed],
    }))
    setNewLockedText('')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Room Switcher Strip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {rooms.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`version-chip ${r.id === room.id ? 'active' : ''}`}
            onClick={() => {
              onSelectRoom(r.id)
              setSelectedVersionNum(null)
              setCompareMode(false)
              setPins([])
            }}
          >
            {r.name}
            <span className="mono" style={{ opacity: 0.7 }}>
              {r.versions.length > 0 ? `v${r.versions.length}` : '—'}
            </span>
          </button>
        ))}
      </div>

      <div className="split-layout">
        {/* Left: Render Viewer + Compare + Versions */}
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">
                {room.name}
                {activeVersion ? ` · v${activeVersion.version}` : ''}
              </h2>
              <p className="panel-subtitle">
                {activeVersion
                  ? `${activeVersion.promptSummary} (${activeVersion.modelId})`
                  : 'No render generated for this camera yet'}
              </p>
            </div>
            {activeVersion && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {room.versions.length >= 2 && (
                  <button
                    id="btn-toggle-compare"
                    type="button"
                    className={`btn btn-sm ${compareMode ? 'btn-ink' : ''}`}
                    onClick={() => {
                      if (!compareMode) {
                        const fallbackLeft =
                          room.versions.find((v) => v.version !== activeVersion.version)?.version ??
                          1
                        setCompareLeftNum(fallbackLeft)
                      }
                      setCompareMode((m) => !m)
                    }}
                  >
                    <Columns2 size={14} />
                    {compareMode ? 'Exit Compare' : 'Compare vA ↔ vB'}
                  </button>
                )}

                {!compareMode && (
                  <button
                    id="btn-toggle-pin-mode"
                    type="button"
                    className={`btn btn-sm ${pinMode ? 'btn-ink' : ''}`}
                    onClick={() => setPinMode((p) => !p)}
                  >
                    <MapPin size={14} />
                    {pinMode ? 'Pin Mode: ON' : 'Pin Mode: OFF'}
                  </button>
                )}

                <button
                  type="button"
                  className={`btn btn-sm ${activeVersion.approved ? 'btn-primary' : ''}`}
                  onClick={handleToggleApprove}
                  title="Mark this version approved"
                >
                  <CheckCircle2 size={14} />
                  {activeVersion.approved ? 'Approved' : 'Approve'}
                </button>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleDownloadActive}
                  title="Download image"
                >
                  <Download size={14} />
                </button>
              </div>
            )}
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {!activeVersion ? (
              <div className="dropzone" style={{ minHeight: 380 }}>
                <div className="dropzone-icon">
                  <Sparkles size={24} />
                </div>
                <h2>Ready to render {room.name}</h2>
                <p>
                  We&apos;ll send your annotated floorplan crop and camera cone to Gemini Vision to
                  map walls, doors, and sightlines, then generate a photorealistic 16:9 room render.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={isGenerating}
                  onClick={() => onGenerateInitial(room.id)}
                >
                  {isGenerating ? <span className="spinner" /> : <Sparkles size={15} />}
                  Analyze Plan &amp; Render v1
                </button>
              </div>
            ) : (
              <>
                {compareMode && compareLeft ? (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <label className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        Left:
                        <select
                          value={compareLeft.version}
                          onChange={(e) => setCompareLeftNum(Number(e.target.value))}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 6,
                            border: '1px solid var(--border-strong)',
                          }}
                        >
                          {room.versions.map((v) => (
                            <option key={v.version} value={v.version}>
                              v{v.version} ({v.quality})
                            </option>
                          ))}
                        </select>
                      </label>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        Drag the divider to compare
                      </span>
                      <span className="mono">Right: v{activeVersion.version}</span>
                    </div>

                    <div
                      ref={compareRef}
                      className="render-stage"
                      onPointerDown={(e) => {
                        setDraggingSplit(true)
                        updateCompareFromClientX(e.clientX)
                      }}
                      onPointerMove={(e) => {
                        if (draggingSplit) updateCompareFromClientX(e.clientX)
                      }}
                      onPointerUp={() => setDraggingSplit(false)}
                      onPointerLeave={() => setDraggingSplit(false)}
                    >
                      <div className="compare-container">
                        <img
                          src={activeVersion.imageDataUrl}
                          alt={`${room.name} v${activeVersion.version}`}
                        />
                        <div
                          className="compare-layer-top"
                          style={{ clipPath: `inset(0 ${100 - compareSplitPct}% 0 0)` }}
                        >
                          <img
                            src={compareLeft.imageDataUrl}
                            alt={`${room.name} v${compareLeft.version}`}
                          />
                        </div>
                        <div
                          className="compare-divider"
                          style={{ left: `${compareSplitPct}%` }}
                        >
                          <div className="compare-knob">
                            <MoveHorizontal size={16} />
                          </div>
                        </div>
                        <span className="compare-badge left">v{compareLeft.version}</span>
                        <span className="compare-badge right">v{activeVersion.version}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div
                    ref={stageRef}
                    className={`render-stage ${pinMode ? 'pin-mode' : ''}`}
                    onClick={handleStageClick}
                  >
                    <img
                      src={activeVersion.imageDataUrl}
                      alt={`${room.name} v${activeVersion.version}`}
                    />
                    {pins.map((pin) => (
                      <div
                        key={pin.id}
                        className="render-pin-dot"
                        style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
                        title={pin.note || `Pin #${pin.number}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {pin.number}
                      </div>
                    ))}
                  </div>
                )}

                {/* Version Strip */}
                <div className="version-strip">
                  {room.versions.map((v) => (
                    <button
                      key={v.version}
                      type="button"
                      className={`version-chip ${v.version === activeVersion.version ? 'active' : ''}`}
                      onClick={() => setSelectedVersionNum(v.version)}
                    >
                      <span className="mono">v{v.version}</span>
                      <span style={{ opacity: 0.72, fontSize: '0.72rem' }}>{v.quality}</span>
                      {v.approved && <CheckCircle2 size={13} />}
                    </button>
                  ))}
                </div>

                {/* Collapsible Pass-1 Room Spec */}
                {room.roomSpec && (
                  <div
                    style={{
                      borderTop: '1px solid var(--border-hairline)',
                      paddingTop: 10,
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowSpec((s) => !s)}
                    >
                      {showSpec ? 'Hide' : 'Inspect'} Floorplan Spatial Spec (Pass 1)
                    </button>
                    {showSpec && (
                      <div
                        style={{
                          marginTop: 8,
                          padding: 12,
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-subtle)',
                          fontSize: '0.8rem',
                          lineHeight: 1.5,
                          display: 'grid',
                          gap: 6,
                        }}
                      >
                        <div>
                          <strong>Dimensions:</strong> {room.roomSpec.estimatedDimensions}
                        </div>
                        <div>
                          <strong>Camera View:</strong> {room.roomSpec.cameraPositionDescription}
                        </div>
                        <div>
                          <strong>Left Wall:</strong> {room.roomSpec.leftWall}
                        </div>
                        <div>
                          <strong>Center Wall:</strong> {room.roomSpec.centerWall}
                        </div>
                        <div>
                          <strong>Right Wall:</strong> {room.roomSpec.rightWall}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Right: Pin-to-Revise & Locked Elements */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Pin-to-Revise</h2>
                <p className="panel-subtitle">
                  Click the render to drop pins, describe edits, and generate v
                  {room.versions.length + 1}
                </p>
              </div>
              {pins.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPins([])}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {pins.length === 0 ? (
                <div className="hint-bar">
                  <MapPin size={14} />
                  <span>
                    Click directly on any wall, cabinet, light, or floor in the image to pin a
                    localized change.
                  </span>
                </div>
              ) : (
                pins.map((pin) => (
                  <div key={pin.id} className="pin-item">
                    <div className="pin-item-head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="pin-badge">{pin.number}</span>
                        <span className="mono" style={{ color: 'var(--text-muted)' }}>
                          {Math.round(pin.x * 100)}%, {Math.round(pin.y * 100)}%
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={`Remove pin ${pin.number}`}
                        onClick={() => setPins((prev) => prev.filter((p) => p.id !== pin.id))}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <textarea
                      rows={2}
                      placeholder="Describe exact change at this pin..."
                      value={pin.note}
                      onChange={(e) =>
                        setPins((prev) =>
                          prev.map((p) => (p.id === pin.id ? { ...p, note: e.target.value } : p)),
                        )
                      }
                      style={{
                        width: '100%',
                        padding: '7px 9px',
                        borderRadius: 6,
                        border: '1px solid var(--border-strong)',
                        fontSize: '0.82rem',
                      }}
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label
                        className="btn btn-sm"
                        style={{ cursor: 'pointer', fontSize: '0.74rem' }}
                      >
                        <ImagePlus size={13} />
                        {pin.swatchDataUrl ? 'Change Swatch' : 'Attach Swatch'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (f) handlePinSwatch(pin.id, f)
                            e.target.value = ''
                          }}
                        />
                      </label>
                      {pin.swatchDataUrl && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <img
                            src={pin.swatchDataUrl}
                            alt={pin.swatchLabel || 'Swatch'}
                            style={{
                              width: 28,
                              height: 28,
                              objectFit: 'cover',
                              borderRadius: 4,
                              border: '1px solid var(--border-strong)',
                            }}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              setPins((prev) =>
                                prev.map((p) =>
                                  p.id === pin.id
                                    ? { ...p, swatchDataUrl: undefined, swatchLabel: undefined }
                                    : p,
                                ),
                              )
                            }
                          >
                            <X size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="general-revision-note">General Revision Note (Optional)</label>
                <textarea
                  id="general-revision-note"
                  rows={2}
                  placeholder="e.g. Make daylight warmer and softer, keep everything else identical..."
                  value={generalNote}
                  onChange={(e) => setGeneralNote(e.target.value)}
                />
              </div>

              {statusMessage && (
                <div className="banner banner-warn">
                  <span className="spinner" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <button
                id="btn-generate-revision"
                type="button"
                className="btn btn-primary"
                disabled={
                  isGenerating ||
                  !activeVersion ||
                  (pins.every((p) => !p.note.trim()) && !generalNote.trim())
                }
                onClick={handleRunRevision}
              >
                {isGenerating ? <span className="spinner" /> : <Sparkles size={15} />}
                Generate Surgical Revision (v{room.versions.length + 1})
              </button>
            </div>
          </section>

          {/* Locked Elements (room-specs.json equivalent) */}
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">
                  <Lock size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                  Locked Room Elements
                </h2>
                <p className="panel-subtitle">
                  Carried forward into every revision so approved details never drift
                </p>
              </div>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {room.lockedElements.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Add finishes you love (e.g., &ldquo;Vertical zellige shower tile&rdquo;,
                  &ldquo;Fluted oak vanity&rdquo;) to lock them across revisions.
                </p>
              ) : (
                <div className="locked-list">
                  {room.lockedElements.map((item, idx) => (
                    <div key={`${item}_${idx}`} className="locked-chip">
                      <span>{item}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: 2, color: 'inherit' }}
                        onClick={() =>
                          onUpdateRoom(room.id, (r) => ({
                            ...r,
                            lockedElements: r.lockedElements.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label="Unlock element"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  placeholder="Lock an approved finish..."
                  value={newLockedText}
                  onChange={(e) => setNewLockedText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddLocked()
                  }}
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    borderRadius: 6,
                    border: '1px solid var(--border-strong)',
                    fontSize: '0.82rem',
                  }}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleAddLocked}
                  disabled={!newLockedText.trim()}
                >
                  <Plus size={14} /> Lock
                </button>
              </div>
            </div>
          </section>

          <details className="tips-card">
            <summary className="tips-summary">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Lightbulb size={15} />
                Revision Tips (Save Renders)
              </span>
              <span className="mono" style={{ opacity: 0.7 }}>
                Show
              </span>
            </summary>
            <ul className="tips-list">
              <li>
                <strong>Combine changes:</strong> Drop all your pins (e.g. tile + vanity + lighting)
                into one revision rather than running separate renders for each item.
              </li>
              <li>
                <strong>Attach a swatch for exact finishes:</strong> Real product photos beat text
                color names and cut down on retries.
              </li>
              <li>
                <strong>Wrong room shape?</strong> Don&apos;t try to force a narrow room wider/shorter
                with a pin edit — adjust the camera cone on the Floorplan tab and generate a fresh
                base render instead.
              </li>
              <li>
                <strong>Branch from the best version:</strong> Click an earlier version chip (e.g.{' '}
                <span className="mono">v1</span>) before pinning if <span className="mono">v2</span>{' '}
                drifted.
              </li>
            </ul>
          </details>
        </aside>
      </div>
    </div>
  )
}
