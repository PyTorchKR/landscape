/**
 * add-tool.ts
 *
 * Used by the GitHub Actions workflow (add-project.yml) to add a new tool
 * from an approved Issue into the appropriate tools.json and categories/index.json.
 *
 * --github-url also accepts a HuggingFace model, dataset or collection URL
 * for projects that are published only on the HuggingFace Hub.
 *
 * Usage:
 *   GITHUB_TOKEN=... tsx scripts/add-tool.ts \
 *     --github-url https://github.com/owner/repo \
 *     --module-id model-algorithm \
 *     --category-id llm \
 *     [--description "Custom description"] \
 *     [--region KR] [--dry-run]
 */

import { Octokit } from '@octokit/rest'
import * as fs from 'fs'
import * as path from 'path'
import { parseHuggingFaceUrl, fetchHuggingFace, type HfRef } from './huggingface'
import type { Category, Module, Tool } from '../src/types'

interface Args {
  githubUrl: string
  moduleId: string
  categoryId: string
  description?: string
  region?: 'KR'
  dryRun: boolean
}

function parseArgs(): Args {
  const args = process.argv.slice(2)
  const values = new Map<string, string>()
  let dryRun = false
  for (let i = args[0] === '--' ? 1 : 0; i < args.length; i++) {
    const flag = args[i]
    if (flag === '--dry-run') dryRun = true
    else {
      if (!['--github-url', '--module-id', '--category-id', '--description', '--region'].includes(flag)
        || i + 1 >= args.length || args[i + 1].startsWith('--')) {
        throw new Error(`Invalid or incomplete argument: ${flag}`)
      }
      values.set(flag, args[++i])
    }
  }

  const githubUrl = values.get('--github-url')
  const moduleId = values.get('--module-id')
  const categoryId = values.get('--category-id')

  if (!githubUrl || !moduleId || !categoryId) {
    console.error('Usage: tsx scripts/add-tool.ts --github-url <url> --module-id <id> --category-id <id> [--description <text>] [--region KR] [--dry-run]')
    process.exit(1)
  }

  const region = values.get('--region')
  if (region && region !== 'KR') {
    console.error(`Unsupported region: ${region} (only KR)`)
    process.exit(1)
  }

  return {
    githubUrl: githubUrl.trim(), moduleId, categoryId, description: values.get('--description')?.trim() || undefined,
    region: region ? 'KR' : undefined, dryRun,
  }
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

async function buildHuggingFaceTool(ref: HfRef, args: Args): Promise<Tool> {
  // Model and dataset cards have no short description field, so the issue must provide one.
  if (!args.description && ref.kind !== 'collections') {
    console.error('A description is required for HuggingFace models and datasets (fill in the Description field of the issue)')
    process.exit(1)
  }

  console.log(`Fetching HuggingFace ${ref.kind}: ${ref.owner}/${ref.name}...`)
  const info = await fetchHuggingFace(ref)
  const now = new Date().toISOString()

  return {
    // Keep the kind in the id so a model and a dataset with the same name do not collide
    id: slugify(`hf-${ref.kind === 'models' ? '' : `${ref.kind.slice(0, -1)}-`}${ref.owner}-${ref.name}`),
    name: info.name,
    description: args.description ?? info.description,
    categoryId: args.categoryId,
    moduleId: args.moduleId,
    license: info.license,
    huggingfaceUrl: ref.url,
    koreanSupport: false,
    ...(args.region ? { region: args.region } : {}),
    tags: info.tags,
    meta: {
      stars: 0,
      likes: info.likes,
      downloads: info.downloads,
      lastUpdated: info.lastModified,
      lastCommit: info.lastModified,
      fetchedAt: now,
    },
  }
}

function parseGitHubUrl(url: string) {
  const match = url.match(/^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)\/?(?:[?#]\S*)?$/i)
  if (!match) throw new Error(`Invalid GitHub or HuggingFace URL: ${url}`)
  return { owner: match[1], repo: match[2].replace(/\.git$/i, '') }
}

async function buildGitHubTool(owner: string, repoName: string, args: Args): Promise<Tool> {
  const token = process.env.GITHUB_TOKEN
  if (!token) {
    console.error('GITHUB_TOKEN environment variable is required')
    process.exit(1)
  }

  const { moduleId, categoryId, description } = args

  const octokit = new Octokit({ auth: token })

  // Fetch repo info
  console.log(`Fetching GitHub repo: ${owner}/${repoName}...`)
  const { data: repo } = await octokit.repos.get({ owner, repo: repoName })

  const now = new Date().toISOString()

  return {
    id: slugify(repo.full_name ?? `${owner}-${repoName}`),
    name: repo.name,
    description: description ?? repo.description ?? '',
    categoryId,
    moduleId,
    license: repo.license?.spdx_id ?? 'Unknown',
    githubUrl: repo.html_url,
    koreanSupport: false,
    ...(args.region ? { region: args.region } : {}),
    tags: repo.topics ?? [],
    meta: {
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      lastUpdated: repo.updated_at ?? now,
      lastCommit: repo.pushed_at ?? now,
      fetchedAt: now,
    },
  }
}

async function main() {
  const args = parseArgs()
  const { moduleId, categoryId } = args

  const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'))
  const modules: Module[] = read('data/modules/index.json').modules
  const categoriesPath = 'data/categories/index.json'
  const categoriesData: { categories: Category[] } = read(categoriesPath)
  const category = categoriesData.categories.find(c => c.id === categoryId)
  const mod = modules.find(m => m.id === moduleId)
  if (!mod?.categories.includes(categoryId) || category?.moduleId !== moduleId) {
    throw new Error(`Invalid module/category: ${moduleId}/${categoryId}`)
  }

  const toolsPath = (id: string) => path.join('data/tools', id, 'tools.json')
  const toolsData: { tools: Tool[] } = read(toolsPath(moduleId))
  const existing: Tool[] = modules.flatMap(m => m.id === moduleId ? toolsData.tools : read(toolsPath(m.id)).tools)
  function rejectDuplicate(url: string, id?: string) {
    const key = url.toLowerCase()
    const duplicate = existing.find(t => {
      const source = t.githubUrl ?? t.huggingfaceUrl
      return t.id === id || source?.toLowerCase().split(/[?#]/)[0].replace(/\/$/, '') === key
    })
    if (duplicate) {
      throw new Error(`Tool already exists: ${duplicate.name} (${duplicate.id}, ${duplicate.moduleId}/${duplicate.categoryId})`)
    }
  }

  // Check the submitted URL first, then the canonical URL after redirects.
  const hf = parseHuggingFaceUrl(args.githubUrl)
  let newTool: Tool
  if (hf) {
    rejectDuplicate(hf.url)
    newTool = await buildHuggingFaceTool(hf, args)
  } else {
    const { owner, repo } = parseGitHubUrl(args.githubUrl)
    rejectDuplicate(`https://github.com/${owner}/${repo}`)
    newTool = await buildGitHubTool(owner, repo, args)
  }
  const toolId = newTool.id
  const sourceUrl = newTool.githubUrl ?? newTool.huggingfaceUrl!
  rejectDuplicate(sourceUrl, toolId)
  if (categoriesData.categories.some(c => c.tools.includes(toolId))) {
    throw new Error(`Project ID already listed in the category index: ${toolId}`)
  }

  console.log(`${newTool.name} (${toolId}) → ${moduleId}/${categoryId} · ${sourceUrl}`)
  if (args.dryRun) {
    console.log('Dry run. No files changed.')
  } else {
    toolsData.tools.push(newTool)
    category.tools.push(toolId)
    fs.writeFileSync(toolsPath(moduleId), JSON.stringify(toolsData, null, 2) + '\n')
    fs.writeFileSync(categoriesPath, JSON.stringify(categoriesData, null, 2) + '\n')
    console.log(`Success! Added: ${newTool.name} (${toolId})`)
  }
  if (newTool.huggingfaceUrl) console.log(`  Likes: ${(newTool.meta.likes ?? 0).toLocaleString()}`)
  else console.log(`  Stars: ${newTool.meta.stars.toLocaleString()}`)
  console.log(`  License: ${newTool.license}`)
  if (newTool.region) console.log(`  Region: ${newTool.region}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
