import ToolCard from './ToolCard'
import type { ModuleWithCategories } from '../types'
import type { Translations } from '../i18n/translations'
import type { ResolvedTheme } from '../theme/useTheme'
import { moduleColors } from '../utils/treemapColors'

function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return { r, g, b }
}

function deriveColors(base: string) {
  const { r, g, b } = hexToRgb(base)
  return {
    header: base,
    border: base,
    bg: `rgba(${r}, ${g}, ${b}, 0.08)`,
    bgDark: `rgba(${r}, ${g}, ${b}, 0.15)`,
  }
}

interface ModuleSectionProps {
  module: ModuleWithCategories
  onCategorySelect: (id: string) => void
  t: Translations
  resolvedTheme: ResolvedTheme
}

export default function ModuleSection({ module, onCategorySelect, t, resolvedTheme }: ModuleSectionProps) {
  const baseColor = moduleColors[module.id] ?? '#9E9E9E'
  const colors = deriveColors(baseColor)

  return (
    <div
      className="rounded-lg overflow-hidden border-2 transition-all duration-300"
      style={{ borderColor: colors.border }}
    >
      {/* Module header */}
      <div
        className="px-4 py-2 flex items-center justify-between"
        style={{ backgroundColor: colors.header }}
      >
        <span className="text-white font-semibold text-sm">{t.moduleName(module.id)}</span>
        <span className="text-xs px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}>
          {t.items(module.toolCount)}
        </span>
      </div>

      {/* Categories grid */}
      <div
        className="p-3 grid gap-3"
        style={{
          backgroundColor: resolvedTheme === 'dark' ? colors.bgDark : colors.bg,
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
        }}
      >
        {module.categoryItems.map((category) => (
          <div key={category.id}>
            <button
              onClick={() => onCategorySelect(category.id)}
              className="w-full text-left text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1.5 pb-1 border-b hover:underline"
              style={{ borderColor: colors.border }}
            >
              <span aria-hidden="true">[</span>
              {t.categoryName(category.id, category.name)}
              <span aria-hidden="true">]</span>
              <span className="font-normal ml-1">({category.toolItems.length})</span>
            </button>
            <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 172px), 1fr))' }}>
              {category.toolItems.map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
