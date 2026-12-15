import ModuleSection from './ModuleSection'
import type { ModuleWithCategories } from '../types'
import type { Translations } from '../i18n/translations'
import type { ResolvedTheme } from '../theme/useTheme'

interface LandscapeGridProps {
  groups: ModuleWithCategories[]
  onCategorySelect: (id: string) => void
  t: Translations
  resolvedTheme: ResolvedTheme
}

export default function LandscapeGrid({ groups, onCategorySelect, t, resolvedTheme }: LandscapeGridProps) {
  return (
    <div className="flex flex-col gap-4">
      {groups.map(module => (
        <ModuleSection
          key={module.id}
          module={module}
          onCategorySelect={onCategorySelect}
          t={t}
          resolvedTheme={resolvedTheme}
        />
      ))}
    </div>
  )
}
