const { categories } = require('../data/categories/index.json')

// Older issues have separate module and category fields in English or Korean.
module.exports = function parseIssue(body, comment) {
  const command = comment.split('\n')[0].trimEnd()
  const match = command.match(/^\/approve(?:\s+(?:([\w.-]+\/[\w.-]+)\s+)?(\S+)\s+(\S+))?$/)
  if (!match) throw new Error('Use /approve or /approve [owner/repo] <moduleId> <categoryId>')

  const [, repo, moduleOverride, categoryOverride] = match
  const url = body.match(/### (?:GitHub Repository URL|GitHub 저장소 URL)\s*\n+(.+)/)?.[1]?.trim()
    ?? body.match(/GitHub\s*URL[^\n]*?(https?:\/\/github\.com\/[^\s<>)\]]+)/i)?.[1]
  const githubUrl = repo ? `https://github.com/${repo}` : url
  if (!githubUrl) throw new Error('Missing repository URL')

  const categoryId = categoryOverride ?? body.match(/### (?:Category|카테고리)\s*\n+([^\s(]+)/)?.[1]
  const category = categories.find(c => c.id === categoryId)
  if (!category) throw new Error(`Unknown category: ${categoryId}`)
  const moduleId = moduleOverride ?? body.match(/### (?:Module|분류 \(모듈\))\s*\n+([^\s(]+)/)?.[1] ?? category.moduleId
  if (category.moduleId !== moduleId) {
    throw new Error(`Category "${categoryId}" belongs to "${category.moduleId}", not "${moduleId}"`)
  }

  const description = body.match(/### (?:Description \(optional\)|설명 \(선택\))\s*\n+([\s\S]+?)(?:\n###|$)/)?.[1]?.trim()
  return {
    github_url: githubUrl,
    module_id: moduleId,
    category_id: categoryId,
    description: description === '_No response_' ? '' : description ?? '',
  }
}
