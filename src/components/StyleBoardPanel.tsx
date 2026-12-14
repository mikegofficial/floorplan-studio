import { ImagePlus, X } from 'lucide-react'
import { useRef } from 'react'
import type { HouseStyleBoard } from '../types'
import { compressImageFile } from '../utils/floorplanUtils'

interface StyleBoardPanelProps {
  styleBoard: HouseStyleBoard
  onChange: (next: HouseStyleBoard) => void
}

const PRESETS: Array<{ name: string; values: Partial<HouseStyleBoard> }> = [
  {
    name: 'Warm Organic Modern',
    values: {
      aesthetic: 'Warm Contemporary Organic with natural plaster and soft minimalism',
      flooring: 'Wide-plank natural white oak hardwood, matte finish',
      wallColor: 'Warm alabaster plaster off-white',
      trimAndDoors: 'Minimal flat-stock warm white trim and solid white oak doors',
      cabinetry: 'Rift-sawn white oak with unlacquered brass pulls',
      lightingMood: 'Soft afternoon daylight with warm 2700K indirect LED coves',
    },
  },
  {
    name: 'Mid-Century Architectural',
    values: {
      aesthetic: 'Refined Mid-Century Modern with warm walnut, terrazzo, and crisp lines',
      flooring: 'Medium-tone amber bamboo or walnut plank flooring',
      wallColor: 'Crisp warm gallery white with walnut accent paneling',
      trimAndDoors: 'Shadow-gap minimal trim and flush walnut interior doors',
      cabinetry: 'Flat-panel American walnut with matte black pulls',
      lightingMood: 'Sunlit architectural shadows with sculptural brass pendants',
    },
  },
  {
    name: 'Coastal Transitional',
    values: {
      aesthetic: 'Airy Coastal Transitional with natural linen, limewash, and soft blues',
      flooring: 'Light wire-brushed European oak hardwood',
      wallColor: 'Soft chalk white with subtle tongue-and-groove accents',
      trimAndDoors: 'Classic stepped baseboards and 5-panel painted doors',
      cabinetry: 'Inset shaker cabinetry in muted sage/greige with polished nickel',
      lightingMood: 'Bright diffused coastal daylight with woven and glass fixtures',
    },
  },
]

export function StyleBoardPanel({ styleBoard, onChange }: StyleBoardPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  const handleAddSwatch = async (file: File) => {
    const { dataUrl } = await compressImageFile(file, 900, 0.85)
    onChange({
      ...styleBoard,
      swatches: [
        ...styleBoard.swatches,
        {
          id: `hsw_${Date.now()}`,
          label: file.name.replace(/\.[^.]+$/, ''),
          dataUrl,
        },
      ],
    })
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Global House Style Board</h2>
          <p className="panel-subtitle">
            Every room inherits these finishes automatically — keeping your whole house cohesive
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              className="btn btn-sm"
              onClick={() => onChange({ ...styleBoard, ...preset.values })}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-body">
        <div className="style-grid">
          <div className="field">
            <label htmlFor="style-aesthetic">Overall Aesthetic</label>
            <input
              id="style-aesthetic"
              type="text"
              value={styleBoard.aesthetic}
              onChange={(e) => onChange({ ...styleBoard, aesthetic: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="style-flooring">Primary Flooring</label>
            <input
              id="style-flooring"
              type="text"
              value={styleBoard.flooring}
              onChange={(e) => onChange({ ...styleBoard, flooring: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="style-walls">Wall Color &amp; Texture</label>
            <input
              id="style-walls"
              type="text"
              value={styleBoard.wallColor}
              onChange={(e) => onChange({ ...styleBoard, wallColor: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="style-trim">Trim, Baseboards &amp; Doors</label>
            <input
              id="style-trim"
              type="text"
              value={styleBoard.trimAndDoors}
              onChange={(e) => onChange({ ...styleBoard, trimAndDoors: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="style-cabinetry">Cabinetry &amp; Hardware</label>
            <input
              id="style-cabinetry"
              type="text"
              value={styleBoard.cabinetry}
              onChange={(e) => onChange({ ...styleBoard, cabinetry: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="style-lighting">Lighting &amp; Mood</label>
            <input
              id="style-lighting"
              type="text"
              value={styleBoard.lightingMood}
              onChange={(e) => onChange({ ...styleBoard, lightingMood: e.target.value })}
            />
          </div>
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="style-notes">House-Wide Architectural Notes</label>
          <textarea
            id="style-notes"
            rows={3}
            placeholder="e.g. 10-foot ceilings on 1st floor, black aluminum window mullions, no upper kitchen cabinets on window wall..."
            value={styleBoard.notes}
            onChange={(e) => onChange({ ...styleBoard, notes: e.target.value })}
          />
        </div>

        <div className="field" style={{ marginTop: 16 }}>
          <label>
            <span>House-Wide Material Swatches &amp; Inspo Photos (inherited by all rooms)</span>
            <button
              id="btn-add-house-swatch"
              type="button"
              className="btn btn-sm"
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={14} /> Upload Swatch
            </button>
          </label>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleAddSwatch(f)
              e.target.value = ''
            }}
          />

          {styleBoard.swatches.length === 0 ? (
            <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Optional: upload flooring planks, paint chips, tile photos, or an inspiration room
              photo. Up to 4 swatches are sent alongside each room render.
            </p>
          ) : (
            <div className="swatch-grid">
              {styleBoard.swatches.map((sw) => (
                <div key={sw.id} className="swatch-tile">
                  <img src={sw.dataUrl} alt={sw.label} />
                  <input
                    value={sw.label}
                    onChange={(e) =>
                      onChange({
                        ...styleBoard,
                        swatches: styleBoard.swatches.map((item) =>
                          item.id === sw.id ? { ...item, label: e.target.value } : item,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="swatch-remove"
                    aria-label="Remove swatch"
                    onClick={() =>
                      onChange({
                        ...styleBoard,
                        swatches: styleBoard.swatches.filter((item) => item.id !== sw.id),
                      })
                    }
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
