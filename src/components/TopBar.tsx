import { Compass, Download, KeyRound, Palette, Sparkles, Upload } from 'lucide-react'
import { useRef } from 'react'
import type { QualityTier } from '../types'

export type ActiveTab = 'floorplan' | 'style' | 'studio'

interface TopBarProps {
  projectName: string
  onProjectNameChange: (name: string) => void
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  roomCount: number
  quality: QualityTier
  onQualityChange: (q: QualityTier) => void
  hasKey: boolean
  isAiStudio: boolean
  onOpenKeyModal: () => void
  onExportProject: () => void
  onImportProject: (file: File) => void
  saveStatus: string
}

export function TopBar({
  projectName,
  onProjectNameChange,
  activeTab,
  onTabChange,
  roomCount,
  quality,
  onQualityChange,
  hasKey,
  isAiStudio,
  onOpenKeyModal,
  onExportProject,
  onImportProject,
  saveStatus,
}: TopBarProps) {
  const importRef = useRef<HTMLInputElement>(null)

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <div className="brand-mark" aria-hidden="true">
          <Compass size={18} />
        </div>
        <div className="brand-titles">
          <h1 className="brand-title">Floorplan Studio</h1>
          <input
            id="project-name-input"
            className="project-name-input"
            value={projectName}
            onChange={(e) => onProjectNameChange(e.target.value)}
            aria-label="Project name"
            title={saveStatus}
          />
        </div>
      </div>

      <nav className="topbar-nav" aria-label="Workspace sections">
        <button
          id="tab-floorplan"
          type="button"
          className={`nav-tab ${activeTab === 'floorplan' ? 'active' : ''}`}
          onClick={() => onTabChange('floorplan')}
        >
          <Compass size={15} />
          Floorplan &amp; Cameras
          <span className="nav-badge">{roomCount}</span>
        </button>
        <button
          id="tab-style"
          type="button"
          className={`nav-tab ${activeTab === 'style' ? 'active' : ''}`}
          onClick={() => onTabChange('style')}
        >
          <Palette size={15} />
          Style Board
        </button>
        <button
          id="tab-studio"
          type="button"
          className={`nav-tab ${activeTab === 'studio' ? 'active' : ''}`}
          onClick={() => onTabChange('studio')}
        >
          <Sparkles size={15} />
          Room Studio
        </button>
      </nav>

      <div className="topbar-actions">
        <div className="quality-toggle" role="group" aria-label="Render quality">
          <div className="tooltip-wrap">
            <button
              id="quality-draft"
              type="button"
              className={`quality-btn ${quality === 'draft' ? 'active' : ''}`}
              onClick={() => onQualityChange('draft')}
              aria-describedby="tooltip-draft"
            >
              Draft
            </button>
            <div id="tooltip-draft" role="tooltip" className="tooltip-popover">
              <div className="tooltip-title">
                <span>Draft Mode (Flash Image)</span>
                <span className="tooltip-price">~$0.04 / img</span>
              </div>
              <p className="tooltip-desc">
                <strong>Use first</strong> to test camera placement, check room proportions, and
                explore early layouts quickly at ~3× lower cost.
              </p>
            </div>
          </div>

          <div className="tooltip-wrap">
            <button
              id="quality-pro"
              type="button"
              className={`quality-btn ${quality === 'pro' ? 'active' : ''}`}
              onClick={() => onQualityChange('pro')}
              aria-describedby="tooltip-pro"
            >
              Pro
            </button>
            <div id="tooltip-pro" role="tooltip" className="tooltip-popover">
              <div className="tooltip-title">
                <span>Pro Mode (3 Pro Image)</span>
                <span className="tooltip-price">~$0.13 / img</span>
              </div>
              <p className="tooltip-desc">
                <strong>Use for finals</strong> once your camera angle looks right — higher
                resolution, sharper architectural geometry, and better material/swatch accuracy.
              </p>
            </div>
          </div>
        </div>

        <button
          id="btn-export-project"
          type="button"
          className="btn btn-sm"
          onClick={onExportProject}
          title="Export project (.json) to back up or share"
        >
          <Download size={14} />
          Export
        </button>

        <button
          id="btn-import-project"
          type="button"
          className="btn btn-sm"
          onClick={() => importRef.current?.click()}
          title="Import a saved .floorplan-studio.json project"
        >
          <Upload size={14} />
          Import
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onImportProject(file)
            e.target.value = ''
          }}
        />

        <button
          id="btn-api-key"
          type="button"
          className={`key-pill ${hasKey ? 'connected' : 'missing'}`}
          onClick={onOpenKeyModal}
        >
          <span className="status-dot" />
          <KeyRound size={14} />
          {hasKey ? (isAiStudio ? 'AI Studio Key' : 'Key Connected') : 'Connect API Key'}
        </button>
      </div>
    </header>
  )
}
