/**
 * Fills `coverUrl` on backlog items that have no cover yet. Safe to re-run.
 * Music comes from the iTunes Search API, anime from AniList. No API keys.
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
// Compact form: lower case, $ read as s, everything but letters and digits dropped ("Ca$ino" = "casino").
const norm = (value: string) =>
  value.toLowerCase().replace(/\$/g, 's').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]+/g, '')

const getJson = async (url: string, init?: RequestInit, retries = 3): Promise<any> => {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, init)
      if (res.ok) return await res.json()
      if (res.status === 429 || res.status === 403) await sleep(15_000)
      else return null
    } catch {
      await sleep(3_000)
    }
  }
  return null
}

interface Item {
  _id: string
  kind: 'music' | 'movie' | 'anime'
  title: string
  creator?: string
}

const searchAlbums = async (term: string): Promise<any[]> => {
  const data = await getJson(
    `https://itunes.apple.com/search?media=music&entity=album&limit=25&term=${encodeURIComponent(term)}`,
  )
  return data?.results ?? []
}

const musicCover = async ({title, creator}: Item) => {
  const wanted = norm(title)
  const artists = (creator ?? '').split(/&|,| and /).map(norm).filter(Boolean)
  const match = (r: any) => {
    const name = norm(String(r.collectionName ?? ''))
    const artist = norm(String(r.artistName ?? ''))
    // "Crybaby (Deluxe)" and "Two - EP" still count; "Two Face" does not.
    const titleOk = name === wanted || name.startsWith(wanted + 'deluxe') || name.startsWith(wanted + 'ep')
    const artistOk = !artists.length || artists.some((a) => artist.includes(a) || a.includes(artist))
    return titleOk && artistOk
  }
  // Title + artist first; then the artist alone, which finds albums the combined search misses.
  const queries = [`${title} ${creator ?? ''}`.trim(), ...(creator ? [creator.split(/&|,/)[0].trim()] : [])]
  for (const term of queries) {
    const hit = (await searchAlbums(term)).find(match)
    // 600px art instead of the default 100px thumbnail.
    if (hit) return hit.artworkUrl100?.replace('100x100bb', '600x600bb') as string | undefined
    await sleep(3200)
  }
  return undefined
}

const ANILIST_QUERY = `query ($search: String) {
  Media(search: $search, type: ANIME, sort: SEARCH_MATCH) { coverImage { extraLarge large } }
}`

const animeCover = async ({title}: Item) => {
  const search = title.replace(/\s*\(.*?\)\s*/g, ' ').trim()
  const data = await getJson('https://graphql.anilist.co', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({query: ANILIST_QUERY, variables: {search}}),
  })
  const cover = data?.data?.Media?.coverImage
  return (cover?.extraLarge ?? cover?.large) as string | undefined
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
  // iTunes allows about 20 requests a minute; AniList about 90.
  await sleep(item.kind === 'music' ? 3200 : 1000)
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
