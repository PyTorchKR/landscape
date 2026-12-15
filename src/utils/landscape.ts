import type { Category, Module, ModuleWithCategories, Scope, Tool } from '../types'
import { getTranslations } from '../i18n/translations'
import { inScope, popularity } from './toolInfo'

const en = getTranslations('en')

// Keep empty categories in the directory, even in the Korea view.
export function groupProjects(modules: Module[], categories: Category[], tools: Tool[], scope: Scope, search: string): ModuleWithCategories[] {
  const query = search.trim().toLowerCase()
  const byCategory = new Map<string, Tool[]>()
  for (const tool of tools) {
    if (!inScope(tool, scope)) continue
    const group = byCategory.get(tool.categoryId) ?? []
    group.push(tool)
    byCategory.set(tool.categoryId, group)
  }

  return [...modules].sort((a, b) => a.order - b.order).map(module => {
    const categoryItems = categories.filter(c => c.moduleId === module.id)
      .sort((a, b) => a.order - b.order)
      .map(c => {
        const names = [c.id, c.name, en.categoryName(c.id, c.name)]
        const wholeCategory = !query || names.some(name => name.toLowerCase().includes(query))
        const toolItems = (byCategory.get(c.id) ?? []).filter(tool =>
          wholeCategory || [tool.name, tool.id, tool.githubUrl, tool.huggingfaceUrl, tool.description, ...tool.tags]
            .some(value => value?.toLowerCase().includes(query)),
        ).sort((a, b) => popularity(b) - popularity(a))
        return { ...c, toolItems }
      })
    return { ...module, categoryItems, toolCount: countProjects(categoryItems) }
  })
}

function countProjects(categories: ModuleWithCategories['categoryItems']) {
  return categories.reduce((total, c) => total + c.toolItems.length, 0)
}

// Focusing a category temporarily replaces the module filter in both views.
export function visibleGroups(groups: ModuleWithCategories[], selected: Set<string>, categoryId: string | null) {
  return groups.filter(m => categoryId || selected.has(m.id)).map(m => {
    const categoryItems = m.categoryItems.filter(c => c.toolItems.length && (!categoryId || c.id === categoryId))
    return { ...m, categoryItems, toolCount: countProjects(categoryItems) }
  }).filter(m => m.toolCount > 0)
}
