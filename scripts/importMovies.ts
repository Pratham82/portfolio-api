/**
 * Seeds the movie backlog from the Letterboxd watchlist snapshot in
 * scripts/data/letterboxdWatchlist.json (list order = watchlist order, newest first).
 * Posters come from TMDB; set TMDB_API_KEY (v3 key or v4 read token) to fetch them.
 * Safe to re-run: it replaces by _id and keeps `done`, `rating` and `notes` you set in the Studio.
 *
 *   TMDB_API_KEY=… npm run import-movies -- --dry-run
 *   TMDB_API_KEY=… npm run import-movies
 */
import fs from 'node:fs'
import path from 'node:path'
import {getCliClient} from 'sanity/cli'

const dryRun = process.argv.includes('--dry-run')
const client = getCliClient({apiVersion: '2025-01-01'})
const LIST = 'Letterboxd watchlist'
const key = process.env.TMDB_API_KEY

const films = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'scripts/data/letterboxdWatchlist.json'), 'utf-8'),
) as {title: string; year: number; slug: string}[]

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const poster = async (title: string, year: number) => {
  if (!key) return undefined
  const readToken = key.startsWith('eyJ')
  const find = async (extra: Record<string, string>) => {
    const url = new URL('https://api.themoviedb.org/3/search/movie')
    url.searchParams.set('query', title)
    for (const [name, value] of Object.entries(extra)) url.searchParams.set(name, value)
    if (!readToken) url.searchParams.set('api_key', key)
    const res = await fetch(url, {headers: readToken ? {Authorization: `Bearer ${key}`} : undefined})
    if (!res.ok) return undefined
    const {results} = (await res.json()) as {results: {poster_path: string | null}[]}
    return results.find((r) => r.poster_path)?.poster_path ?? undefined
  }
  const found = (await find({primary_release_year: String(year)})) ?? (await find({}))
  return found ? `https://image.tmdb.org/t/p/w500${found}` : undefined
}

const existing = new Map(
  (await client.fetch<{_id: string; coverUrl?: string; done?: boolean}[]>(
    `*[_type == "backlogItem" && kind == "movie"]{_id, coverUrl, done}`,
  )).map((doc) => [doc._id, doc]),
)

const tx = client.transaction()
let missing = 0
for (const [i, film] of films.entries()) {
  const _id = `backlog-movie-${film.slug}`
  const before = existing.get(_id)
  const coverUrl = before?.coverUrl ?? (await poster(film.title, film.year))
  if (!before?.coverUrl) await sleep(150)
  if (!coverUrl) missing++
  console.log(`${dryRun ? '[dry run] ' : ''}${_id}${coverUrl ? '' : '  (no poster)'}`)
  tx.createIfNotExists({_id, _type: 'backlogItem', kind: 'movie', title: film.title, done: false})
  tx.patch(_id, {
    set: {
      title: film.title,
      kind: 'movie',
      year: film.year,
      mentions: [{_key: 'm0', _type: 'backlogMention', list: LIST, rank: i + 1}],
      ...(coverUrl ? {coverUrl} : {}),
    },
  })
}
console.log(`${films.length} films, ${missing} without a poster`)

if (!dryRun) {
  await tx.commit()
  console.log('Imported.')
}
