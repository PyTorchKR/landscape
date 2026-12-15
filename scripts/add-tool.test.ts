import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const script = resolve('scripts/add-tool.ts')
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'landscape-add-'))
  const categories = 'data/categories/index.json'
  const target = 'data/tools/second/tools.json'
  const write = (file: string, obj: unknown) => {
    mkdirSync(join(root, file, '..'), { recursive: true })
    writeFileSync(join(root, file), JSON.stringify(obj))
  }
  const read = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'))
  write('data/modules/index.json', { modules: [{ id: 'first', categories: ['a'] }, { id: 'second', categories: ['b'] }] })
  write(categories, { categories: [{ id: 'a', moduleId: 'first', tools: ['old'] }, { id: 'b', moduleId: 'second', tools: [] }] })
  write('data/tools/first/tools.json', { tools: [{ id: 'old', name: 'First', githubUrl: 'https://github.com/Org/First' }] })
  write(target, { tools: [] })
  const mock = join(root, 'mock.mjs')
  writeFileSync(mock, `
    globalThis.fetch = async input => {
      const url = String(input)
      console.log('MOCK', url)
      if (url.includes('huggingface.co')) return Response.json({likes: 5, lastModified: '2026-01-01'})
      return Response.json({name: 'Project', html_url: url.endsWith('/alias')
        ? 'https://github.com/Org/First' : 'https://github.com/org/project', stargazers_count: 12})
    }
  `)
  return {
    run: (url: string, category = 'b', ...extra: string[]) => spawnSync(process.execPath,
      ['--import', import.meta.resolve('tsx'), '--import', pathToFileURL(mock).href, script,
        '--github-url', url, '--module-id', 'second', '--category-id', category, ...extra],
      { cwd: root, env: { ...process.env, GITHUB_TOKEN: 'test-token' }, encoding: 'utf8' }),
    state: () => [read(target).tools, read(categories).categories[1].tools],
    clean: () => rmSync(root, { recursive: true, force: true }),
  }
}

test('invalid sources and classifications fail before any request or write', () => {
  const fx = fixture()
  try {
    for (const [url, category] of [
      ['https://github.com/org/project', 'missing'],
      ['https://github.com/org/project', 'a'],
      ['https://notgithub.com/org/project', 'b'],
    ]) {
      const result = fx.run(url, category)
      assert.equal(result.status, 1)
      assert.doesNotMatch(result.stdout, /MOCK/)
      assert.deepEqual(fx.state(), [[], []])
    }
  } finally { fx.clean() }
})

test('duplicate repositories in other modules are rejected before and after redirects', () => {
  const fx = fixture()
  try {
    for (const name of ['first.git?tab=readme', 'alias']) {
      const result = fx.run('https://github.com/org/' + name)
      assert.equal(result.status, 1)
      assert.match(result.stderr, /already exists.*First/)
      assert.deepEqual(fx.state(), [[], []])
    }
  } finally { fx.clean() }
})

test('dry runs leave both files intact and successful submissions update both exactly once', () => {
  const fx = fixture()
  try {
    const url = 'https://github.com/org/project'
    assert.equal(fx.run(url, 'b', '--description', '--dry-run').status, 1)
    assert.deepEqual(fx.state(), [[], []])
    const preview = fx.run(url, 'b', '--dry-run')
    assert.equal(preview.status, 0, preview.stderr)
    assert.match(preview.stdout, /second\/b/)
    assert.deepEqual(fx.state(), [[], []])
    const result = fx.run(url, 'b', '--region', 'KR')
    assert.equal(result.status, 0, result.stderr)
    const [tools, ids] = fx.state()
    assert.equal(tools[0].region, 'KR')
    assert.deepEqual(ids, ['org-project'])
    assert.equal(fx.run(url).status, 1)
    assert.deepEqual(fx.state(), [tools, ids])
  } finally { fx.clean() }
})

test('Hugging Face aliases resolve to one source per kind', () => {
  const fx = fixture()
  try {
    const add = (url: string) => fx.run(url, 'b', '--description', 'Sample')
    assert.equal(add('https://hf.co/org/model').status, 0)
    assert.equal(add('https://huggingface.co/org/model/').status, 1)
    assert.equal(add('https://huggingface.co/datasets/org/model').status, 0)
    assert.deepEqual(fx.state()[1], ['hf-org-model', 'hf-dataset-org-model'])
  } finally { fx.clean() }
})
