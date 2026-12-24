/**
 * Finds the Spotify album link for each music item and saves it as `spotifyUrl`.
 * Only the album and artist names are sent to Spotify. Uses an app token (client credentials),
 * so it needs SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in the environment.
 * Safe to re-run: items that already have a link are skipped.
 *
 *   npm run fetch-spotify -- --dry-run
 *   npm run fetch-spotify
 */
import {getCliClient} from 'sanity/cli'

const dryRun = process.argv.includes('--dry-run')
const client = getCliClient({apiVersion: '2025-01-01'})
const {SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret} = process.env
if (!id || !secret) throw new Error('Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET')

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
// "Ca$ino" = "casino": lower case, $ read as s, only letters and digits kept.
const norm = (value: string) =>
  value.toLowerCase().replace(/\$/g, 's').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]+/g, '')

const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
  method: 'POST',
  headers: {
    Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: 'grant_type=client_credentials',
})
if (!tokenRes.ok) throw new Error(`Spotify token request failed (${tokenRes.status})`)
const {access_token: token} = (await tokenRes.json()) as {access_token: string}

interface Album {
  name: string
  external_urls: {spotify: string}
  artists: {name: string}[]
}

const search = async (q: string): Promise<Album[]> => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(
      `https://api.spotify.com/v1/search?type=album&limit=10&q=${encodeURIComponent(q)}`,
      {headers: {Authorization: `Bearer ${token}`}},
    )
    if (res.status === 429) {
      await sleep((Number(res.headers.get('retry-after')) || 5) * 1000)
      continue
    }
    if (!res.ok) return []
    return ((await res.json()) as {albums: {items: Album[]}}).albums.items
  }
  return []
}

const items = await client.fetch<{_id: string; title: string; creator?: string}[]>(
  `*[_type == "backlogItem" && kind == "music" && !defined(spotifyUrl)]{_id, title, creator} | order(title)`,
)

let found = 0
const missing: string[] = []
for (const {_id, title, creator} of items) {
  const wanted = norm(title)
  const artists = (creator ?? '').split(/&|,| and /).map(norm).filter(Boolean)
  const match = (album: Album) => {
    const name = norm(album.name)
    const titleOk = name === wanted || name.startsWith(wanted + 'deluxe') || name.startsWith(wanted + 'ep')
    const artistOk =
      !artists.length ||
      album.artists.some((a) => artists.some((x) => norm(a.name).includes(x) || x.includes(norm(a.name))))
    return titleOk && artistOk
  }
  const first = (creator ?? '').split(/&|,/)[0].trim()
  const queries = [`album:"${title}"${first ? ` artist:"${first}"` : ''}`, `${title} ${creator ?? ''}`.trim()]
  let url: string | undefined
  for (const q of queries) {
    url = (await search(q)).find(match)?.external_urls.spotify
    if (url) break
  }
  await sleep(250)
  if (!url) {
    missing.push(`${title}${creator ? ` (${creator})` : ''}`)
    console.log(`  no match  ${title}`)
    continue
  }
  found++
  console.log(`  ${title}  ->  ${url}`)
  if (!dryRun) await client.patch(_id).set({spotifyUrl: url}).commit()
}

console.log(`\n${found} links${dryRun ? ' (dry run)' : ' saved'}, ${missing.length} without a match:`)
for (const line of missing) console.log(`  - ${line}`)
