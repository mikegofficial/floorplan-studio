import { CheckCircle2, ExternalLink, KeyRound, RotateCcw, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import { testGeminiKey } from '../services/geminiService'
import {
  clearStoredApiKey,
  DEFAULT_MODEL_SETTINGS,
  openAiStudioKeyPicker,
  saveModelSettings,
  saveStoredApiKey,
} from '../services/keyProvider'
import type { ModelSettings } from '../types'

interface KeyModalProps {
  isOpen: boolean
  onClose: () => void
  isAiStudio: boolean
  apiKey: string
  models: ModelSettings
  onKeyUpdated: (newKey: string) => void
  onModelsUpdated: (models: ModelSettings) => void
}

export function KeyModal({
  isOpen,
  onClose,
  isAiStudio,
  apiKey,
  models,
  onKeyUpdated,
  onModelsUpdated,
}: KeyModalProps) {
  const [draftKey, setDraftKey] = useState(apiKey)
  const [draftModels, setDraftModels] = useState<ModelSettings>(models)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [showAdvanced, setShowAdvanced] = useState(false)

  if (!isOpen) return null

  const handleSave = () => {
    saveStoredApiKey(draftKey)
    saveModelSettings(draftModels)
    onKeyUpdated(draftKey.trim())
    onModelsUpdated(draftModels)
    onClose()
  }

  const handleClear = () => {
    clearStoredApiKey()
    setDraftKey('')
    onKeyUpdated('')
    setTestResult(null)
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    const res = await testGeminiKey(draftKey, draftModels.visionModel)
    setTestResult(res)
    setTesting(false)
  }

  const handleAiStudioSelect = async () => {
    await openAiStudioKeyPicker()
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="key-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-header">
          <div>
            <h2 id="key-modal-title" className="panel-title">
              Bring Your Own Gemini API Key
            </h2>
            <p className="panel-subtitle">
              Your key stays in your browser and calls Google&apos;s Gemini API directly.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {isAiStudio && (
            <div className="banner banner-ok">
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <strong>Google AI Studio detected.</strong> Click below to connect your Gemini key
                with one click — no copy-pasting needed.
                <div style={{ marginTop: 8 }}>
                  <button
                    id="btn-aistudio-select-key"
                    type="button"
                    className="btn btn-ink btn-sm"
                    onClick={handleAiStudioSelect}
                  >
                    <KeyRound size={14} />
                    Select API Key in AI Studio
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="gemini-api-key-input">
              <span>Gemini API Key</span>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                style={{
                  color: 'var(--accent-terracotta)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                Get a key in AI Studio <ExternalLink size={12} />
              </a>
            </label>
            <input
              id="gemini-api-key-input"
              type="password"
              placeholder="AIzaSy..."
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="banner banner-warn">
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Cost &amp; Billing Note:</strong> Gemini image generation models require a
              paid/billed API key in AI Studio (~$0.04 Draft · ~$0.13 Pro per render). Zero requests
              pass through any third-party server.
            </div>
          </div>

          <div className="tier-table-wrap">
            <table className="tier-table">
              <thead>
                <tr>
                  <th>Google Account / Plan</th>
                  <th>Monthly API Credits</th>
                  <th>Est. Draft (~$0.04)</th>
                  <th>Est. Pro (~$0.13)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Free</strong> ($0)
                  </td>
                  <td className="mono-cell">$0 (paid billing req.)</td>
                  <td className="mono-cell">0 free (~125 / $5)</td>
                  <td className="mono-cell">0 free (~37 / $5)</td>
                </tr>
                <tr>
                  <td>
                    <strong>AI Plus</strong> ($4.99/mo)
                  </td>
                  <td className="mono-cell">$0 (not eligible)</td>
                  <td className="mono-cell">0 incl. (~125 / $5)</td>
                  <td className="mono-cell">0 incl. (~37 / $5)</td>
                </tr>
                <tr>
                  <td>
                    <strong>AI Pro</strong> ($19.99/mo)
                  </td>
                  <td className="mono-cell">$10 / mo</td>
                  <td className="mono-cell">~250 / mo</td>
                  <td className="mono-cell">~74 / mo</td>
                </tr>
                <tr>
                  <td>
                    <strong>AI Ultra</strong> ($99–$199/mo)
                  </td>
                  <td className="mono-cell">$40 – $100 / mo</td>
                  <td className="mono-cell">~1,000 – 2,500 / mo</td>
                  <td className="mono-cell">~300 – 740 / mo</td>
                </tr>
              </tbody>
            </table>
            <div
              style={{
                padding: '7px 10px',
                fontSize: '0.73rem',
                color: 'var(--text-secondary)',
                borderTop: '1px solid var(--border-hairline)',
                background: '#f6f4ef',
              }}
            >
              AI Pro &amp; Ultra primary subscribers can{' '}
              <a
                href="https://aistudio.google.com/learn/claim-google-ai-plan-credits-in-ai-studio"
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent-terracotta)', fontWeight: 600 }}
              >
                claim monthly API credits in AI Studio
              </a>{' '}
              (requires activating a $5 Prepay balance once; monthly credits spend first and roll
              over for 12 months).
            </div>
          </div>

          {testResult && (
            <div className={`banner ${testResult.ok ? 'banner-ok' : 'banner-err'}`}>
              {testResult.message}
            </div>
          )}

          <div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAdvanced((s) => !s)}
            >
              {showAdvanced ? 'Hide' : 'Show'} Model IDs (Advanced)
            </button>

            {showAdvanced && (
              <div
                style={{
                  marginTop: 10,
                  padding: 12,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-subtle)',
                }}
              >
                <div className="field">
                  <label htmlFor="model-vision">Vision / Floorplan Analysis Model</label>
                  <input
                    id="model-vision"
                    type="text"
                    className="mono"
                    value={draftModels.visionModel}
                    onChange={(e) =>
                      setDraftModels({ ...draftModels, visionModel: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="model-draft">Draft Image Generation Model</label>
                  <input
                    id="model-draft"
                    type="text"
                    className="mono"
                    value={draftModels.draftImageModel}
                    onChange={(e) =>
                      setDraftModels({ ...draftModels, draftImageModel: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="model-pro">Pro Image Generation Model</label>
                  <input
                    id="model-pro"
                    type="text"
                    className="mono"
                    value={draftModels.proImageModel}
                    onChange={(e) =>
                      setDraftModels({ ...draftModels, proImageModel: e.target.value })
                    }
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setDraftModels({ ...DEFAULT_MODEL_SETTINGS })}
                >
                  <RotateCcw size={13} />
                  Reset Default Models
                </button>
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              paddingTop: 6,
              borderTop: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                id="btn-test-key"
                type="button"
                className="btn btn-sm"
                onClick={handleTest}
                disabled={testing || !draftKey.trim()}
              >
                {testing ? <span className="spinner" /> : null}
                Test Key
              </button>
              {apiKey && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleClear}>
                  Remove Key
                </button>
              )}
            </div>
            <button id="btn-save-key" type="button" className="btn btn-primary" onClick={handleSave}>
              Save &amp; Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
