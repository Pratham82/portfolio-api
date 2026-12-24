/**
 * Fills `coverUrl` on backlog items that have no cover yet. Safe to re-run.
 * Music comes from the iTunes Search API, anime from Jikan (MyAnimeList). No API keys.
 *
 *   npm run fetch-covers -- --dry-run   # print matches only
 *   npm run fetch-covers                # write coverUrl to Sanity
 *
 * Matches are best effort: check the printed list, and fix a wrong one in the Studio.
 */
import {getCliClient} from 'sanity/cli'

const dryRun = process.argv.includes('--dry-run')
const client = getCliClient({apiVersion: '2025-01-01'})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const getJson = async (url: string, retries = 3): Promise<any> => {
  for (let attempt = 0; attempt < retries; attempt++) {
    const res = await fetch(url)
    if (res.ok) return res.json()
    if (res.status === 429 || res.status === 403) await sleep(15_000)
    else return null
  }
  return null
}

interface Item {
  _id: string
  kind: 'music' | 'movie' | 'anime'
  title: string
  creator?: string
}

const musicCover = async ({title, creator}: Item) => {
  const term = encodeURIComponent(`${title} ${creator ?? ''}`.trim())
  const data = await getJson(`https://itunes.apple.com/search?media=music&entity=album&limit=10&term=${term}`)
  const results: any[] = data?.results ?? []
  const wanted = norm(title)
  const artists = (creator ?? '').split(/&|,| and /).map(norm).filter(Boolean)
  const hit = results.find((r) => {
    const name = norm(String(r.collectionName ?? '')).replace(/ (ep|single|deluxe|deluxe edition)$/, '')
    const artist = norm(String(r.artistName ?? ''))
    const titleOk = name === wanted || name.startsWith(wanted)
    const artistOk = !artists.length || artists.some((a) => artist.includes(a) || a.includes(artist))
    return titleOk && artistOk
  })
  // 600px art instead of the default 100px thumbnail.
  return hit?.artworkUrl100?.replace('100x100bb', '600x600bb') as string | undefined
}

const animeCover = async ({title}: Item) => {
  const query = title.replace(/\s*\(.*?\)\s*/g, ' ').trim()
  const data = await getJson(`https://api.jikan.moe/v4/anime?limit=1&sfw=true&q=${encodeURIComponent(query)}`)
  const hit = data?.data?.[0]
  return (hit?.images?.jpg?.large_image_url ?? hit?.images?.jpg?.image_url) as string | undefined
}

const items = await client.fetch<Item[]>(
  `*[_type == "backlogItem" && !defined(coverUrl) && !defined(cover)]{_id, kind, title, creator} | order(kind, title)`,
)

let found = 0
const missing: string[] = []
for (const item of items) {
  const finder = item.kind === 'music' ? musicCover : item.kind === 'anime' ? animeCover : undefined
  if (!finder) continue
  const url = await finder(item)
  // iTunes allows about 20 requests a minute; Jikan about 3 a second.
  await sleep(item.kind === 'music' ? 3200 : 600)
  if (!url) {
    missing.push(`${item.kind}: ${item.title}`)
    console.log(`  no match  ${item.title}`)
    continue
  }
  found++
  console.log(`  ${item.title}  ->  ${url}`)
  if (!dryRun) await client.patch(item._id).set({coverUrl: url}).commit()
}

console.log(`\n${found} covers${dryRun ? ' (dry run)' : ' saved'}, ${missing.length} without a match:`)
for (const line of missing) console.log(`  - ${line}`)
