import { useState, useMemo, useRef, useLayoutEffect } from 'react'
import { Treemap, ResponsiveContainer } from 'recharts'
import {
  moduleColors,
  getAgeBrightness,
  darkenColor,
} from '../utils/treemapColors'
import { formatRelativeTime, type Locale } from '../utils/relativeTime'
import type { Translations } from '../i18n/translations'
import type { Tool, ModuleWithCategories, Scope } from '../types'
import { isKorean, popularity, primaryLink, type ToolLink } from '../utils/toolInfo'

const KR_COLOR = '#FACC15'
const TOOLTIP_OFFSET = 14
const VIEWPORT_MARGIN = 8

// Places the tooltip beside the cursor, flipping to the left of the cursor
// and lifting it up when it would otherwise overflow the viewport.
function tooltipPosition(x: number, y: number, width: number, height: number) {
  const right = x + TOOLTIP_OFFSET
  const left = right + width > window.innerWidth - VIEWPORT_MARGIN ? x - TOOLTIP_OFFSET - width : right
  const top = Math.min(y - TOOLTIP_OFFSET, window.innerHeight - VIEWPORT_MARGIN - height)
  return {
    left: Math.max(VIEWPORT_MARGIN, left),
    top: Math.max(VIEWPORT_MARGIN, top),
  }
}

// ── Custom treemap cell renderer ────────────────────────────────────────────

// Recharts draws children on top of their parent. Reserve the same strip
// in every child rectangle so that the category heading stays clickable.
function headingHeight(width: number, height: number) {
  return width >= 86 && height >= 60 ? 22 : 0
}

interface ContentProps {
  root?: { width: number; height: number; y: number; name: string }
  categoryId?: string
  onCategorySelect: (id: string) => void
  x?: number
  y?: number
  width?: number
  height?: number
  depth?: number
  name?: string
  moduleId?: string
  toolId?: string
  lastUpdated?: string
  link?: ToolLink
  description?: string
  kr?: boolean
  onHover?: (info: TooltipInfo, clientX: number, clientY: number) => void
  onLeave?: () => void
  onClick?: (url: string) => void
}

function TreemapContent(props: ContentProps) {
  const {
    x = 0, y = 0, width = 0, height = 0,
    depth, name, moduleId, lastUpdated, link, description, kr,
    onHover, onLeave, onClick, root, categoryId, onCategorySelect,
  } = props

  if (width < 2 || height < 2) return null

  const baseColor = moduleId ? (moduleColors[moduleId] ?? '#666') : '#333'
  const brightness = getAgeBrightness(lastUpdated)
  const cellColor = darkenColor(baseColor, brightness)

  if (depth === 2 && categoryId) {
    const header = headingHeight(width, height)
    return (
      <g>
        <rect x={x} y={y} width={width} height={height}
          fill={darkenColor(baseColor, 0.3)} stroke="#fff" strokeWidth={1.5} />
        {header > 0 && (
          <foreignObject x={x} y={y} width={width} height={header}>
            <button
              title={name}
              onClick={() => onCategorySelect(categoryId)}
              className="flex w-full h-full items-center gap-px px-1 text-white text-[11px] font-bold hover:underline hover:bg-white/15"
            >
              <span aria-hidden="true">[</span>
              <span className="truncate">{name}</span>
              <span aria-hidden="true">]</span>
            </button>
          </foreignObject>
        )}
      </g>
    )
  }

  if (depth === 3 && root) {
    const header = headingHeight(root.width, root.height)
    const scale = 1 - header / root.height
    const top = root.y + header + (y - root.y) * scale
    const cellHeight = height * scale
    const area = width * cellHeight
    const fontSize = Math.min(18, Math.max(9, Math.floor(Math.sqrt(area) / 7)))
    const showName = width > 28 && cellHeight >= fontSize * 1.2 + 4
    return (
      <g
        style={{ cursor: link ? 'pointer' : 'default' }}
        onClick={() => link && onClick?.(link.url)}
        onMouseMove={(e) => {
          onHover?.({ name: name ?? '', categoryName: root.name, moduleId, lastUpdated, link, description, kr }, e.clientX, e.clientY)
        }}
        onMouseLeave={onLeave}
      >
        <rect x={x} y={top} width={width} height={cellHeight}
          fill={cellColor} stroke="rgba(255,255,255,0.4)" strokeWidth={0.5} />
        {showName && (
          <foreignObject x={x} y={top} width={width} height={cellHeight}>
            <div style={{
              color: 'white', display: 'flex', alignItems: 'center',
              justifyContent: 'center', width: '100%', height: '100%',
              textAlign: 'center', textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
              overflow: 'hidden', padding: '2px', boxSizing: 'border-box',
            } as React.CSSProperties}>
              <span className="line-clamp-2" style={{
                fontSize, fontWeight: 500, wordBreak: 'break-word', lineHeight: 1.1,
                WebkitLineClamp: cellHeight < fontSize * 2.2 + 4 ? 1 : 2,
              }}>
                {name}
              </span>
            </div>
          </foreignObject>
        )}
      </g>
    )
  }

  return null
}

// ── Types ────────────────────────────────────────────────────────────────────

interface TooltipInfo {
  name: string
  categoryName: string
  moduleId?: string
  lastUpdated?: string
  link?: ToolLink
  description?: string
  kr?: boolean
}

interface TooltipState extends TooltipInfo {
  x: number
  y: number
}

// ── Component ────────────────────────────────────────────────────────────────

interface Props {
  groups: ModuleWithCategories[]
  onCategorySelect: (id: string) => void
  scope: Scope
  locale: Locale
  t: Translations
}

// Korean projects are small next to global ones (median well under 1k stars),
// so the Korea view sizes cells on a log scale to keep every project readable.
const cellSize = (tool: Tool, scope: Scope): number =>
  scope === 'kr' ? 1 + Math.log10(1 + popularity(tool)) : Math.max(popularity(tool), 100)

export default function TreemapView({ groups, onCategorySelect, scope, locale, t }: Props) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)

  // Measure the rendered tooltip and position it before paint.
  useLayoutEffect(() => {
    const el = tooltipRef.current
    if (!tooltip || !el) return
    const { left, top } = tooltipPosition(tooltip.x, tooltip.y, el.offsetWidth, el.offsetHeight)
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }, [tooltip])

  const treemapData = useMemo(() => groups.map(module => ({
    name: t.moduleName(module.id),
    moduleId: module.id,
    children: module.categoryItems.map(category => ({
      name: t.categoryName(category.id, category.name),
      moduleId: module.id,
      categoryId: category.id,
      children: category.toolItems.map(tool => ({
        name: tool.name,
        size: cellSize(tool, scope),
        moduleId: module.id,
        toolId: tool.id,
        lastUpdated: tool.meta?.lastCommit ?? tool.meta?.lastUpdated,
        link: primaryLink(tool),
        description: tool.description,
        kr: isKorean(tool),
      })),
    })),
  })), [groups, scope, t])

  return (
    <div className="relative flex-1 min-h-[400px] rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm bg-gray-800">
      {/* Treemap */}
      <div
        className="absolute inset-0"
        onMouseLeave={() => setTooltip(null)}
      >
        <ResponsiveContainer width="100%" height="100%">
          <Treemap
            data={treemapData}
            dataKey="size"
            aspectRatio={4 / 3}
            stroke="#fff"
            content={
              <TreemapContent
                onCategorySelect={onCategorySelect}
                onHover={(info, x, y) => setTooltip({ ...info, x, y })}
                onLeave={() => setTooltip(null)}
                onClick={(url) => window.open(url, '_blank', 'noopener,noreferrer')}
              />
            }
            animationDuration={300}
          />
        </ResponsiveContainer>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          ref={tooltipRef}
          className="fixed z-50 pointer-events-none bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-xl p-3 w-72"
        >
          <p className="font-semibold text-sm text-gray-900 dark:text-white flex items-center gap-1.5">
            {tooltip.kr && (
              <span className="px-1 rounded-sm text-[10px] font-bold" style={{ background: KR_COLOR, color: '#111827' }}>KR</span>
            )}
            {tooltip.name}
          </p>
          <p className="text-xs font-medium text-gray-600 dark:text-gray-300 mt-1">
            {tooltip.moduleId && t.moduleName(tooltip.moduleId)} › {tooltip.categoryName}
          </p>
          {tooltip.description && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">{tooltip.description}</p>
          )}
          {tooltip.lastUpdated && (
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              {t.lastCommit}: {formatRelativeTime(tooltip.lastUpdated, locale)}
            </p>
          )}
          {tooltip.link && (
            <p className="text-xs text-blue-400 mt-1">{t[tooltip.link.label]}</p>
          )}
        </div>
      )}
    </div>
  )
}
