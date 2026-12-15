import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import type { Category, Module, Tool } from '../src/types'
import { getTranslations } from '../src/i18n/translations'
import { groupProjects, visibleGroups } from '../src/utils/landscape'
import parseIssue from './parse-issue.cjs'

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const modules: Module[] = read('data/modules/index.json').modules
const categories: Category[] = read('data/categories/index.json').categories
const files: Tool[][] = modules.map(m => read(`data/tools/${m.id}/tools.json`).tools)
const tools = files.flat()

test('modules, categories and tool files agree in both directions', () => {
  const ids = modules.map(m => m.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual(readdirSync('data/tools', { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort(), ids.sort())
  assert.equal(new Set(categories.map(c => c.id)).size, categories.length)
  assert.equal(new Set(tools.map(t => t.id)).size, tools.length)
  for (const [index, m] of modules.entries()) {
    const owned = categories.filter(c => c.moduleId === m.id).sort((a, b) => a.order - b.order)
    assert.deepEqual(m.categories, owned.map(c => c.id), m.id)
    for (const tool of files[index]) {
      assert.equal(tool.moduleId, m.id, tool.id)
      assert.ok(m.categories.includes(tool.categoryId), `${tool.id}: ${m.id}/${tool.categoryId}`)
    }
  }
  for (const c of categories) {
    assert.ok(ids.includes(c.moduleId), c.id)
    assert.deepEqual([...c.tools].sort(), tools.filter(t => t.categoryId === c.id).map(t => t.id).sort(), c.id)
  }
})

test('every category has a translated name and appears once in the submission form', () => {
  const en = getTranslations('en')
  const form = readFileSync('.github/ISSUE_TEMPLATE/add-project.yml', 'utf8')
  const options = form.split('id: category_id')[1].split('validations:')[0]
  const values = [...options.matchAll(/- "([^"]+)"/g)].map(match => match[1])
  assert.deepEqual(values, categories.map(c =>
    `${c.id} (${en.moduleName(c.moduleId)} / ${en.categoryName(c.id, c.name)})`,
  ))
  for (const [index, c] of categories.entries()) {
    assert.ok(c.name)
    assert.notEqual(en.categoryName(c.id, c.name), c.id)
    const body = `### GitHub Repository URL\n\nhttps://github.com/example/repo\n\n### Category\n\n${values[index]}`
    const parsed = parseIssue(body, '/approve')
    assert.equal(parsed.category_id, c.id)
    assert.equal(parsed.module_id, c.moduleId)
  }
})

test('legacy forms and explicit approvals still work, and invalid commands fail', () => {
  const url = 'https://github.com/company/repo'
  const body = `### GitHub 저장소 URL\r\n\r\n${url}\r\n### 분류 (모듈)\r\nmodel-algorithm\r\n### 카테고리\r\nllm (LLM)\r\n### 설명 (선택)\r\n_No response_`
  assert.deepEqual(parseIssue(body, '/approve\nDetails'), {
    github_url: url, module_id: 'model-algorithm', category_id: 'llm', description: '',
  })
  const wrong = body.replace('model-algorithm', 'platform-mlops')
  assert.throws(() => parseIssue(wrong, '/approve'), /belongs to/)
  assert.equal(parseIssue(wrong, '/approve platform-mlops model-serving').category_id, 'model-serving')
  assert.equal(parseIssue('', '/approve company/repo model-algorithm llm').github_url, url)
  assert.equal(parseIssue('- **GitHub URL**: ' + url, '/approve model-algorithm llm').github_url, url)
  for (const cmd of ['/approved', '/approve llm', '/approve missing llm', '/approve model-algorithm nope']) {
    assert.throws(() => parseIssue(body, cmd))
  }
})

test('every project is visible in its category and both scopes use the same counts', () => {
  const selected = new Set(modules.map(m => m.id))
  for (const scope of ['all', 'kr'] as const) {
    const groups = groupProjects(modules, categories, tools, scope, '')
    const expected = tools.filter(tool => scope === 'all' || tool.region === 'KR')
    assert.equal(groups.flatMap(m => m.categoryItems).length, categories.length)
    for (const c of categories) {
      const focused = visibleGroups(groups, selected, c.id)
      const ids = expected.filter(tool => tool.categoryId === c.id).map(t => t.id)
      assert.deepEqual(focused.flatMap(m => m.categoryItems.flatMap(cat => cat.toolItems.map(t => t.id))).sort(), ids.sort())
    }
    const visible = visibleGroups(groups, selected, null)
    assert.equal(visible.reduce((sum, m) => sum + m.toolCount, 0), expected.length)
  }
})

test('module, repository and bilingual category filters compose', () => {
  const selected = new Set(['model-algorithm'])
  const search = (query: string) => groupProjects(modules, categories, tools, 'all', query)
  for (const query of ['시계열 모델', 'Time Series Model', 'time-series-model']) {
    const results = visibleGroups(search(query), selected, 'time-series-model')
    assert.equal(results[0].toolCount, tools.filter(t => t.categoryId === 'time-series-model').length)
  }
  const matches = search('  github.com/APACHE/tvm  ')
  assert.deepEqual(visibleGroups(matches, selected, null), [])
  assert.equal(visibleGroups(matches, selected, 'inference-optimization')[0].toolCount, 1)
  assert.deepEqual(visibleGroups(search('no-such-project-000'), selected, null), [])
})

test('report sources for review without removing entries', t => {
  const sources = new Map<string, string[]>()
  for (const tool of tools) {
    const source = tool.githubUrl ?? tool.huggingfaceUrl
    assert.ok(source, tool.id)
    const key = source.toLowerCase().replace(/\/$/, '')
    sources.set(key, [...(sources.get(key) ?? []), tool.id])
  }
  t.diagnostic(`${modules.length} modules, ${categories.length} categories, ${tools.length} entries, ${sources.size} distinct URLs`)
  for (const [url, ids] of sources) {
    if (ids.length > 1) t.diagnostic(`Shared URL: ${url} (${ids.join(', ')})`)
  }
  for (const flag of ['fetchError', 'archived', 'disabled'] as const) {
    const ids = tools.filter(tool => tool.meta[flag]).map(tool => tool.id)
    if (ids.length) t.diagnostic(`${flag} (${ids.length}): ${ids.join(', ')}`)
  }
})
