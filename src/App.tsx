import { AlertCircle, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FloorplanWorkspace } from './components/FloorplanWorkspace'
import { KeyModal } from './components/KeyModal'
import { RoomStudio } from './components/RoomStudio'
import { StyleBoardPanel } from './components/StyleBoardPanel'
import { type ActiveTab, TopBar } from './components/TopBar'
import {
  analyzeFloorplanView,
  generateInitialRoomRender,
  generatePinRevision,
} from './services/geminiService'
import {
  getModelSettings,
  getStoredApiKey,
  hasAiStudioSelectedKey,
  isAiStudioRuntime,
} from './services/keyProvider'
import {
  createDefaultProject,
  exportProjectJson,
  importProjectJson,
  loadProjectFromDb,
  saveProjectToDb,
} from './services/storage'
import type {
  FloorplanAsset,
  ModelSettings,
  ProjectState,
  QualityTier,
  RevisionPin,
  RoomProject,
} from './types'
import {
  loadFloorplanFile,
  renderAnnotatedFloorplanCrop,
  renderAnnotatedRevisionBase,
} from './utils/floorplanUtils'

export function App() {
  const [project, setProject] = useState<ProjectState>(() => createDefaultProject())
  const [hydrated, setHydrated] = useState(false)
  const [saveStatus, setSaveStatus] = useState('Local auto-save ready')
  const [activeTab, setActiveTab] = useState<ActiveTab>('floorplan')
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [quality, setQuality] = useState<QualityTier>('draft')

  const [apiKey, setApiKey] = useState<string>(() => getStoredApiKey())
  const [models, setModels] = useState<ModelSettings>(() => getModelSettings())
  const [isAiStudio] = useState<boolean>(() => isAiStudioRuntime())
  const [aiStudioKeyReady, setAiStudioKeyReady] = useState<boolean>(false)
  const [keyModalOpen, setKeyModalOpen] = useState(false)

  const [isGenerating, setIsGenerating] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)

  const rawPdfFileRef = useRef<File | null>(null)

  // Load saved project from IndexedDB on boot
  useEffect(() => {
    let mounted = true
    loadProjectFromDb().then((saved) => {
      if (!mounted) return
      if (saved) {
        setProject(saved)
        if (saved.rooms.length > 0) {
          setSelectedRoomId(saved.rooms[0].id)
        }
        setSaveStatus('Restored from browser storage')
      }
      setHydrated(true)
    })
    if (isAiStudio) {
      hasAiStudioSelectedKey().then((ok) => {
        if (mounted) setAiStudioKeyReady(ok)
      })
    }
    return () => {
      mounted = false
    }
  }, [isAiStudio])

  // Debounced auto-save to IndexedDB
  useEffect(() => {
    if (!hydrated) return
    const timer = window.setTimeout(() => {
      const updated: ProjectState = { ...project, updatedAt: new Date().toISOString() }
      saveProjectToDb(updated).then((ok) => {
        setSaveStatus(ok ? `Auto-saved at ${new Date().toLocaleTimeString()}` : 'Use Export to save')
      })
    }, 450)
    return () => window.clearTimeout(timer)
  }, [project, hydrated])

  const hasKey = Boolean(apiKey.trim()) || aiStudioKeyReady

  const requireApiKey = (): string | null => {
    const current = apiKey.trim() || getStoredApiKey()
    if (!current) {
      setKeyModalOpen(true)
      setErrorBanner('Connect your Gemini API key first to generate renders.')
      return null
    }
    return current
  }

  const updateRoom = (roomId: string, updater: (r: RoomProject) => RoomProject) => {
    setProject((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? updater(r) : r)),
    }))
  }

  const handleFloorplanLoaded = (asset: FloorplanAsset, rawFile?: File) => {
    if (rawFile && (rawFile.type === 'application/pdf' || rawFile.name.toLowerCase().endsWith('.pdf'))) {
      rawPdfFileRef.current = rawFile
    } else {
      rawPdfFileRef.current = null
    }
    setProject((prev) => ({
      ...prev,
      floorplan: asset,
      name:
        prev.name === 'Untitled House Project'
          ? asset.fileName.replace(/\.[^.]+$/, '')
          : prev.name,
    }))
  }

  const handleChangePdfPage = async (page: number) => {
    const file = rawPdfFileRef.current
    if (!file) return
    try {
      const asset = await loadFloorplanFile(file, page)
      setProject((prev) => ({ ...prev, floorplan: asset }))
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to switch PDF page')
    }
  }

  const handleAddRoomAt = (x: number, y: number) => {
    const num = project.rooms.length + 1
    const newRoom: RoomProject = {
      id: `room_${Date.now()}_${num}`,
      name: `Room ${num}`,
      camera: {
        x,
        y,
        angleDeg: -90,
        fovDeg: 68,
        cropRadius: 0.26,
      },
      roomNotes: '',
      roomSwatches: [],
      lockedElements: [],
      versions: [],
    }
    setProject((prev) => ({ ...prev, rooms: [...prev.rooms, newRoom] }))
    setSelectedRoomId(newRoom.id)
  }

  const handleDeleteRoom = (roomId: string) => {
    setProject((prev) => {
      const remaining = prev.rooms.filter((r) => r.id !== roomId)
      if (selectedRoomId === roomId) {
        setSelectedRoomId(remaining[0]?.id ?? null)
      }
      return { ...prev, rooms: remaining }
    })
  }

  const handleGenerateInitial = async (roomId: string) => {
    const key = requireApiKey()
    if (!key || !project.floorplan) return
    const room = project.rooms.find((r) => r.id === roomId)
    if (!room) return

    setErrorBanner(null)
    setIsGenerating(true)
    try {
      setStatusMessage('Preparing annotated floorplan camera crop...')
      const annotatedCrop = await renderAnnotatedFloorplanCrop(
        project.floorplan,
        room.camera,
        room.name,
      )

      setStatusMessage(`Pass 1/2: Analyzing room geometry with ${models.visionModel}...`)
      const roomSpec = await analyzeFloorplanView({
        apiKey: key,
        models,
        annotatedFloorplanDataUrl: annotatedCrop,
        roomName: room.name,
        roomNotes: room.roomNotes,
        styleBoard: project.styleBoard,
      })

      setStatusMessage(
        `Pass 2/2: Rendering ${room.name} (${quality === 'pro' ? models.proImageModel : models.draftImageModel})...`,
      )
      const result = await generateInitialRoomRender({
        apiKey: key,
        models,
        quality,
        annotatedFloorplanDataUrl: annotatedCrop,
        roomName: room.name,
        roomSpec,
        roomNotes: room.roomNotes,
        styleBoard: project.styleBoard,
        roomSwatches: room.roomSwatches,
        lockedElements: room.lockedElements,
      })

      updateRoom(roomId, (r) => ({
        ...r,
        roomSpec,
        versions: [
          ...r.versions,
          {
            version: r.versions.length + 1,
            imageDataUrl: result.imageDataUrl,
            promptSummary: result.promptSummary,
            modelId: result.modelId,
            quality,
            createdAt: new Date().toISOString(),
            pinsApplied: [],
          },
        ],
      }))
      setSelectedRoomId(roomId)
      setActiveTab('studio')
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Render failed')
    } finally {
      setIsGenerating(false)
      setStatusMessage(null)
    }
  }

  const handleGenerateRevision = async (
    roomId: string,
    baseVersionNumber: number,
    pins: RevisionPin[],
    generalInstruction: string,
  ): Promise<boolean> => {
    const key = requireApiKey()
    if (!key) return false
    const room = project.rooms.find((r) => r.id === roomId)
    const baseVersion = room?.versions.find((v) => v.version === baseVersionNumber)
    if (!room || !baseVersion) return false

    setErrorBanner(null)
    setIsGenerating(true)
    try {
      setStatusMessage('Annotating pin locations...')
      const annotatedPinsImage = await renderAnnotatedRevisionBase(baseVersion.imageDataUrl, pins)

      setStatusMessage(
        `Generating surgical revision v${room.versions.length + 1} (${quality === 'pro' ? models.proImageModel : models.draftImageModel})...`,
      )
      const result = await generatePinRevision({
        apiKey: key,
        models,
        quality,
        baseImageDataUrl: baseVersion.imageDataUrl,
        annotatedPinsImageDataUrl: annotatedPinsImage,
        roomName: room.name,
        pins,
        generalInstruction,
        lockedElements: room.lockedElements,
        styleBoard: project.styleBoard,
      })

      updateRoom(roomId, (r) => ({
        ...r,
        versions: [
          ...r.versions,
          {
            version: r.versions.length + 1,
            imageDataUrl: result.imageDataUrl,
            promptSummary: result.promptSummary,
            modelId: result.modelId,
            quality,
            createdAt: new Date().toISOString(),
            pinsApplied: pins,
          },
        ],
      }))
      return true
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Revision failed')
      return false
    } finally {
      setIsGenerating(false)
      setStatusMessage(null)
    }
  }

  const handleImportProject = async (file: File) => {
    try {
      const imported = await importProjectJson(file)
      setProject(imported)
      setSelectedRoomId(imported.rooms[0]?.id ?? null)
      setErrorBanner(null)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to import project')
    }
  }

  return (
    <div className="app-shell">
      <TopBar
        projectName={project.name}
        onProjectNameChange={(name) => setProject((p) => ({ ...p, name }))}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        roomCount={project.rooms.length}
        quality={quality}
        onQualityChange={setQuality}
        hasKey={hasKey}
        isAiStudio={isAiStudio}
        onOpenKeyModal={() => setKeyModalOpen(true)}
        onExportProject={() => exportProjectJson(project)}
        onImportProject={handleImportProject}
        saveStatus={saveStatus}
      />

      <main className="workspace-main">
        {errorBanner && (
          <div className="banner banner-err" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>{errorBanner}</div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: 2, color: 'inherit' }}
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {activeTab === 'floorplan' && (
          <FloorplanWorkspace
            floorplan={project.floorplan}
            rooms={project.rooms}
            selectedRoomId={selectedRoomId}
            isGenerating={isGenerating}
            statusMessage={statusMessage}
            onFloorplanLoaded={handleFloorplanLoaded}
            onChangePdfPage={handleChangePdfPage}
            onSelectRoom={setSelectedRoomId}
            onAddRoomAt={handleAddRoomAt}
            onUpdateRoom={updateRoom}
            onDeleteRoom={handleDeleteRoom}
            onGenerateRoom={handleGenerateInitial}
            onOpenStudio={(id) => {
              setSelectedRoomId(id)
              setActiveTab('studio')
            }}
          />
        )}

        {activeTab === 'style' && (
          <StyleBoardPanel
            styleBoard={project.styleBoard}
            onChange={(styleBoard) => setProject((p) => ({ ...p, styleBoard }))}
          />
        )}

        {activeTab === 'studio' && (
          <RoomStudio
            rooms={project.rooms}
            selectedRoomId={selectedRoomId}
            isGenerating={isGenerating}
            statusMessage={statusMessage}
            onSelectRoom={setSelectedRoomId}
            onGenerateInitial={handleGenerateInitial}
            onGenerateRevision={handleGenerateRevision}
            onUpdateRoom={updateRoom}
            onGoToFloorplan={() => setActiveTab('floorplan')}
          />
        )}
      </main>

      <KeyModal
        isOpen={keyModalOpen}
        onClose={() => setKeyModalOpen(false)}
        isAiStudio={isAiStudio}
        apiKey={apiKey}
        models={models}
        onKeyUpdated={(k) => {
          setApiKey(k)
          if (k) setErrorBanner(null)
        }}
        onModelsUpdated={setModels}
      />
    </div>
  )
}

export default App
