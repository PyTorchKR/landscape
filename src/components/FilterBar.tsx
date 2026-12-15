import { useRef } from 'react'
import type { Category, ModuleWithCategories } from '../types'
import type { Translations } from '../i18n/translations'
import { moduleColors } from '../utils/treemapColors'

interface FilterBarProps {
  groups: ModuleWithCategories[]
  category?: Category
  onCategorySelect: (id: string | null) => void
  onReset: () => void
  selectedModules: Set<string>
  onModuleToggle: (moduleId: string) => void
  view: 'grid' | 'treemap'
  onViewChange: (v: 'grid' | 'treemap') => void
  t: Translations
}

export default function FilterBar({
  groups, category, onCategorySelect, onReset, selectedModules, onModuleToggle, view, onViewChange, t,
}: FilterBarProps) {
  const directory = useRef<HTMLDialogElement>(null)
  const total = groups.reduce((sum, m) => sum + m.categoryItems.length, 0)

  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10 shadow-sm">
      <div className="max-w-screen-2xl mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center gap-2 text-xs">
        <div className="flex border border-gray-200 dark:border-gray-600 rounded-md overflow-hidden">
          {(['treemap', 'grid'] as const).map(v => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => onViewChange(v)}
              className={`px-2.5 py-1.5 ${view === v
                ? 'bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-800'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
            >
              {t[v]}
            </button>
          ))}
        </div>
        <button
          aria-haspopup="dialog"
          onClick={() => directory.current?.showModal()}
          className="flex items-center gap-2 rounded-md px-3 py-1.5 border border-gray-300 dark:border-gray-600 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M1 3h2m2 0h10M1 8h2m2 0h10M1 13h2m2 0h10" />
          </svg>
          {t.categories} <span className="text-blue-600 dark:text-blue-300">{total}</span>
        </button>
        {category ? (
          <button
            onClick={() => onCategorySelect(null)}
            title={t.clearCategory}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-gray-100 dark:bg-gray-700 text-left"
          >
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: moduleColors[category.moduleId] }} />
            {t.moduleName(category.moduleId)} › {t.categoryName(category.id, category.name)}
            <span aria-label={t.clearCategory} className="text-base leading-none">×</span>
          </button>
        ) : (
          <div className="flex flex-wrap gap-1.5 flex-1 min-w-[min(100%,38rem)]">
            {groups.map(m => {
              const color = moduleColors[m.id] ?? '#666'
              const selected = selectedModules.has(m.id)
              return (
                <button
                  key={m.id}
                  aria-pressed={selected}
                  onClick={() => onModuleToggle(m.id)}
                  style={{ borderColor: color, backgroundColor: selected ? color : undefined }}
                  className={`px-2.5 py-1 rounded-full border transition-colors ${selected ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`}
                >
                  {t.moduleName(m.id)}
                </button>
              )
            })}
          </div>
        )}
        {selectedModules.size < groups.length && !category && (
          <button onClick={onReset} className="underline">{t.reset}</button>
        )}
      </div>

      <dialog
        ref={directory}
        aria-labelledby="categories-title"
        onClick={e => { if (e.target === e.currentTarget) directory.current?.close() }}
        className="w-[96vw] max-w-screen-xl max-h-[90dvh] rounded-xl shadow-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 backdrop:bg-slate-950/50"
      >
        <div className="px-4 sm:px-6 pb-5">
          <div className="sticky top-0 bg-white dark:bg-gray-800 flex items-center gap-4 py-4">
            <h2 id="categories-title" className="font-semibold">{t.categories} · {total}</h2>
            <button onClick={() => { directory.current?.close(); onReset() }} className="ml-auto text-xs underline">
              {t.reset}
            </button>
            <button aria-label={t.close} onClick={() => directory.current?.close()} className="w-8 h-8 rounded-md text-xl bg-gray-100 dark:bg-gray-700">×</button>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 min-[1180px]:grid-cols-4">
            {groups.map(m => (
              <section key={m.id}>
                <h3 className="flex items-center gap-2 pb-2 mb-1 border-b-2 text-sm font-semibold" style={{ borderColor: moduleColors[m.id] }}>
                  {t.moduleName(m.id)}
                  <span className="ml-auto text-xs tabular-nums">{t.projectCount(m.toolCount)}</span>
                </h3>
                {m.categoryItems.map(c => (
                  <button
                    key={c.id}
                    title={`${m.id} / ${c.id}`}
                    aria-pressed={category?.id === c.id}
                    disabled={!c.toolItems.length && category?.id !== c.id}
                    onClick={() => { directory.current?.close(); onCategorySelect(c.id) }}
                    className="flex w-full items-center gap-2 rounded px-1.5 py-2 sm:py-1 text-left text-[13px] hover:bg-gray-100 dark:hover:bg-gray-700 aria-pressed:bg-blue-100 dark:aria-pressed:bg-blue-900 disabled:opacity-50"
                  >
                    {t.categoryName(c.id, c.name)}
                    <span className="ml-auto tabular-nums text-gray-500 dark:text-gray-400">{c.toolItems.length}</span>
                  </button>
                ))}
              </section>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  )
}
