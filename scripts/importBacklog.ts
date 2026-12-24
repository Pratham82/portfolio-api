/**
 * Seeds the backlog (music + anime) in Sanity. Safe to run more than once: it replaces by _id.
 *
 *   npm run import-backlog -- --dry-run   # print the planned mutations
 *   npm run import-backlog                # apply them
 *
 * Covers are not set here; add them in the Studio or with a later script.
 */
import {getCliClient} from 'sanity/cli'

const dryRun = process.argv.includes('--dry-run')
const client = getCliClient({apiVersion: '2025-01-01'})

type Mention = {list: string; rank?: number}
interface Item {
  kind: 'music' | 'movie' | 'anime'
  title: string
  creator?: string
  done?: boolean
  rating?: number
  ratingNote?: string
  episodes?: string
  volumes?: string
  status?: string
  notes?: string
  mentions: Mention[]
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const items = new Map<string, Item>()

/**
 * The podcast list was transcribed by ear, so some titles differ from the real release.
 * Each entry maps the transcribed title to the Spotify title and artist. The _id still comes
 * from the transcribed title, so existing documents (and their covers) are kept. "Moving Fast"
 * and "Always Moving" are the same album, so they share one _id.
 */
const OFFICIAL: Record<string, {title: string; creator: string; idFrom?: string}> = {
  'Bulldog': {title: 'BULLDAWG', creator: 'Kenny Mason'},
  'Forever End Someday': {title: 'Forever Ends Someday', creator: 'Wesley Joseph'},
  'God, Afro and Gold Hoops': {title: 'God Gotta Afro & Gold Hoops', creator: 'Rapsody'},
  'Grace for the Hungry': {title: 'GRACE 4 DA HUNGRY', creator: 'Cap1talA'},
  'My Ghost Go Ghost': {title: 'My Ghosts Go Ghost', creator: 'By Storm & Injury Reserve'},
  'Red Star Woo: The Worldwide Scourge': {title: 'REDSTAR WU & THE WORLDWIDE SCOURGE', creator: 'Genesis Owusu'},
  'Socket to My Pocket': {title: 'Sock It 2 My Pocket', creator: 'Rome Streetz'},
  'Striking': {title: 'STRIKING', creator: 'Ovrkast.'},
  'Two': {title: 'ii', creator: 'Denzel Curry & Kenny Beats'},
  'Wax Museum': {title: "WHACK'S MUSEUM", creator: 'Tierra Whack'},
  'Diligence 2': {title: 'DILLAGENCE II', creator: 'Busta Rhymes & J Dilla'},
  'Surrender': {title: 'Sir Render', creator: 'Navy Blue'},
  'Blood Lux': {title: 'Half Blood (BloodLuxe)', creator: 'slayr'},
  'Moving Fast': {title: 'ALWAYS MOVING', creator: 'BexBlu & Paul Stephan', idFrom: 'Always Moving'},
  'Always Moving': {title: 'ALWAYS MOVING', creator: 'BexBlu & Paul Stephan'},
}

const add = (item: Omit<Item, 'mentions'>, mention: Mention) => {
  const official = item.kind === 'music' ? OFFICIAL[item.title] : undefined
  const id = `backlog-${item.kind}-${slugify(official?.idFrom ?? item.title)}`
  const existing = items.get(id)
  if (existing) existing.mentions.push(mention)
  else items.set(id, {...item, ...(official ? {title: official.title, creator: official.creator} : {}), mentions: [mention]})
}

// ---- Music: NFR Podcast, "Top 25 Rap Albums of 2026" ----
const NFR = 'NFR Podcast: Top 25 Rap Albums of 2026'
const LOU = `${NFR} (Lou)`
const COHOST = `${NFR} (co-host)`
const MERGED = `${NFR} (combined)`
const HONORABLE = `${NFR} (honorable mentions)`
const PASSING = `${NFR} (mentioned in passing)`

const ranked = (list: string, rows: [string, string][]) =>
  rows.forEach(([title, creator], i) => add({kind: 'music', title, creator}, {list, rank: i + 1}))

ranked(LOU, [
  ['The Fall Off', 'J. Cole'],
  ['Junkie in the Sun', "Deante' Hitchcock"],
  ['Two', 'Denzel Curry & Kenny Beats'],
  ["It's Been Awful", 'Isaiah Rashad'],
  ['Moving Fast', 'Paul Stephan & Beex Blue'],
  ['ETDS', 'IDK'],
  ['Crybaby', 'Vince Staples'],
  ['Bulldog', 'Kenny Mason'],
  ['Iceman', 'Drake'],
  ['Casino', 'Baby Keem'],
  ['God, Afro and Gold Hoops', 'Rapsody'],
  ['Socket to My Pocket', 'Rome Streetz'],
  ['Surrender', 'Navy Blue'],
  ['My Ghost Go Ghost', 'By Storm'],
  ["Don't Be Dumb", 'A$AP Rocky'],
  ['Snakes and Ladders', 'Armand Hammer'],
  ['Blood Lux', 'Slayer'],
  ['Heavy Is the Crown', 'Anderson .Paak & Cordae'],
  ['Time Heals Everything', 'Blu & Exile'],
  ['No Rest for the Wicked', 'AZ Chike'],
  ['Wax Museum', 'Tierra Whack'],
  ['Czarface Meets Frankie Pulitzer', 'Czarface & Frankie Pulitzer'],
  ['Planet Frog', 'Action Bronson'],
  ['Simmy Sims III', 'Buddy'],
  ['Heelmatic', 'Westside Gunn'],
])

ranked(COHOST, [
  ['The Fall Off', 'J. Cole'],
  ['Iceman', 'Drake'],
  ["It's Been Awful", 'Isaiah Rashad'],
  ['Two', 'Denzel Curry & Kenny Beats'],
  ["Don't Be Dumb", 'A$AP Rocky'],
  ['Casino', 'Baby Keem'],
  ['ETDS', 'IDK'],
  ['Junkie in the Sun', "Deante' Hitchcock"],
  ['Socket to My Pocket', 'Rome Streetz'],
  ['Heavy Is the Crown', 'Anderson .Paak & Cordae'],
  ['God, Afro and Gold Hoops', 'Rapsody'],
  ['Bulldog', 'Kenny Mason'],
  ['Red Star Woo: The Worldwide Scourge', 'Genesis Owusu'],
  ['Crybaby', 'Vince Staples'],
  ['Left Coast Musical', 'Mark Lux'],
  ['No Rest for the Wicked', 'AZ Chike'],
  ['Snakes and Ladders', 'Armand Hammer'],
  ['My Ghost Go Ghost', 'By Storm'],
  ['Blood Lux', 'Slayer'],
  ['Always Moving', 'Beex Blue & Paul Stephan'],
  ['Surrender', 'Navy Blue'],
  ['Grace for the Hungry', 'Capital A'],
  ['Planet Frog', 'Action Bronson'],
  ['Bully', 'Ye'],
  ['Octane', 'Don Toliver'],
])

const honorable = (title: string, creator?: string, notes?: string) =>
  add({kind: 'music', title, creator, notes}, {list: HONORABLE})

honorable('Striking', 'Overcast')
honorable('Diligence 2', 'Busta Rhymes & J Dilla')
honorable('Grace for the Hungry', 'Capital A', 'An EP, so Lou left it off the ranked list.')
honorable('The Fork and Knife', 'Skepta')
honorable('Forever End Someday', 'Wesley Joseph')
honorable('Heelmatic', 'Westside Gunn', 'Narrowly missed the co-host list.')
honorable('Nitrous', undefined, 'Joked about as a possible top 20 or top 5 entry.')

const passing = (title: string, creator?: string, notes?: string) =>
  add({kind: 'music', title, creator, notes}, {list: PASSING})

passing('Vultures', undefined, 'Compared against Bully.')
passing('Mr. Wonderful', 'Action Bronson')
passing('GNX', undefined, 'Came up when discussing West Coast features.')
passing('Below the Heavens', 'Blu & Exile')
passing('Miles', 'Blu & Exile')
passing('Kiss the Ring', 'Rome Streetz')
for (const title of ['Views', 'More Life', 'Scorpion', 'For All the Dogs']) passing(title, 'Drake')
passing('Reasonable Doubt', undefined, 'Benchmark used when discussing The Fall Off.')

// ---- Anime ----
const RECS = 'Recommendations'
const RATED = 'Rated recommendations (YouTube)'

type Rec = [done: boolean, title: string, episodes: string, volumes: string, status: string]
const recs: Rec[] = [
  [true, 'Smoking Behind Supermarket with You', '~12 (ongoing)', '', 'Airing (Jul 2026)'],
  [false, 'Witch Hat Atelier', '13', '12+ volumes (ongoing)', 'Completed'],
  [false, 'Dandadan', '13 (S2 due 2025)', '17+ volumes (ongoing)', 'Completed'],
  [false, "Hell's Paradise", '13 (S2 announced)', '13 volumes', 'Completed'],
  [false, 'Delicious Dungeon', '24 (S2 due 2026)', '14 volumes', 'Completed'],
  [false, 'Sakamoto Days', '24 (S2 airing)', '18+ volumes (ongoing)', 'Airing (2026)'],
  [false, "Frieren: Beyond Journey's End", '38 (S3 Oct 2027)', '14+ volumes (ongoing)', 'Completed'],
  [false, 'Blue Lock', '38 (S3 announced)', '30+ volumes (ongoing)', 'Completed'],
  [false, 'The Apothecary Diaries', '48 (S3 Oct 2026)', '15+ volumes (ongoing)', 'Completed'],
  [false, 'Code Geass: Lelouch of the Rebellion', '50', '8 volumes', 'Completed'],
  [false, 'Hunter x Hunter', '148', '37 volumes (on hiatus)', 'Completed'],
  [false, "Jojo's Bizarre Adventure", '191 (S6 airing)', '131 volumes', 'Airing (Netflix)'],
  [false, 'Bleach', '366+', '74 volumes', 'Completed'],
  [false, 'One Piece', '1168+', '110+ volumes (ongoing)', 'Airing (ongoing)'],
  [false, 'Blue Period', '12', '20 volumes', 'Completed'],
  [false, 'Demons of Shadow Realm', '', '', ''],
]
recs.forEach(([done, title, episodes, volumes, status], i) => {
  add(
    {
      kind: 'anime',
      title,
      done,
      episodes: episodes || undefined,
      volumes: volumes || undefined,
      status: status || undefined,
    },
    {list: RECS, rank: i + 1},
  )
})

// rating is a number when it is a plain "n/10"; otherwise the text goes in ratingNote.
type Rated = [title: string, episodes: string, volumes: string, rating: string]
const rated: Rated[] = [
  ['Kill la Kill', '24', '', '7/10'],
  ['Hajime no Ippo', '75 (+ sequels)', '139 volumes (ongoing)', '9/10'],
  ['Solo Leveling', '12 (S1, S2 ongoing)', '14 volumes (manhwa)', '8.5/10'],
  ['Spy x Family', '25 (S1) + 12 (S2), ongoing', '13+ volumes (ongoing)', '8/10'],
  ['Neon Genesis Evangelion', '26', '14 volumes', '9.5/10'],
  ['Erased', '12', '8 volumes', '8.5/10'],
  ['Dr. Stone', '24 (S1, multi-season series)', '26 volumes', '8.5/10'],
  ['Pluto', '8', '8 volumes', '8.5/10 (so far)'],
  ['Made in Abyss', '13 (S1)', '12+ volumes (ongoing)', '9/10'],
  ['Gurren Lagann', '27', '', '10/10'],
  ['School Days', '12', '', '10/10 (entertainment) / 0/10 (everything else)'],
  ['Fullmetal Alchemist: Brotherhood', '64', '27 volumes', '9/10 (so far)'],
  ['Code Geass: Lelouch of the Rebellion', '50', '8 volumes', 'Legendary (no numeric rating)'],
  ['Re:Zero − Starting Life in Another World', '25 (S1, ongoing)', 'Light novel (40+ volumes)', '9/10 or 10/10 (undecided)'],
  ['Mushoku Tensei: Jobless Reincarnation', '23 (S1)', 'Light novel (26 vols, manga)', '8.5/10'],
  ['Blood Blockade Battlefront', '12', '10 volumes', '7/10'],
  ['A Silent Voice', '1 (movie)', '7 volumes', '10/10'],
  ['Trigun', '26', '14 volumes', '8/10'],
  ['86 Eighty-Six', '23', 'Light novel (11+ volumes)', '9/10 (so far)'],
  ['Cowboy Bebop', '26', '', '9/10 (so far)'],
  ['Great Teacher Onizuka (GTO)', '43', '25 volumes', '8/10 or 9/10 (undecided)'],
  ['Danganronpa: The Animation', '13', '', '7.5/10'],
  ['Nana', '47', '21 volumes (on hiatus)', '8/10'],
  ['Run with the Wind', '23', 'Novel (no manga)', '8.5/10'],
  ['Puella Magi Madoka Magica', '12', '3 volumes', '6.5/10'],
  ['Fate Series', 'Varies (multiple series/films)', 'Various (VN source)', '9/10 (potential 10/10)'],
  ['Samurai Champloo', '26', '2 volumes', '8.5/10'],
  ['Link Click', '11 (S1)', 'Manhua (ongoing)', '8.5/10'],
  ['The Disastrous Life of Saiki K.', '120 (incl. specials)', '26 volumes', '10/10'],
  ['Eden of the East', '11', '', '8.5/10'],
]
rated.forEach(([title, episodes, volumes, rating], i) => {
  const plain = /^(\d+(?:\.\d+)?)\/10$/.exec(rating)
  add(
    {
      kind: 'anime',
      title,
      episodes: episodes || undefined,
      volumes: volumes || undefined,
      rating: plain ? Number(plain[1]) : undefined,
      ratingNote: plain ? undefined : rating,
    },
    {list: RATED, rank: i + 1},
  )
})

// ---- Merge Lou's and the co-host's lists into one ----
// Combined rank = average of both ranks; an album missing from one list counts as 26th there.
const hostRanks = new Map<string, {lou?: number; cohost?: number}>()
for (const [id, item] of items) {
  const lou = item.mentions.find((m) => m.list === LOU)?.rank
  const cohost = item.mentions.find((m) => m.list === COHOST)?.rank
  if (lou || cohost) hostRanks.set(id, {lou, cohost})
}
const score = ({lou, cohost}: {lou?: number; cohost?: number}) => ((lou ?? 26) + (cohost ?? 26)) / 2
const order = [...hostRanks.entries()].sort(
  ([aId, a], [bId, b]) =>
    score(a) - score(b) ||
    Math.min(a.lou ?? 26, a.cohost ?? 26) - Math.min(b.lou ?? 26, b.cohost ?? 26) ||
    aId.localeCompare(bId),
)
order.forEach(([id, ranks], i) => {
  const item = items.get(id)!
  item.mentions = item.mentions.filter((m) => m.list !== LOU && m.list !== COHOST)
  item.mentions.unshift({list: MERGED, rank: i + 1})
  const picks = [
    ranks.lou ? `Lou #${ranks.lou}` : 'Not on Lou\'s list',
    ranks.cohost ? `co-host #${ranks.cohost}` : 'not on the co-host\'s list',
  ].join(' · ')
  item.notes = [picks, item.notes].filter(Boolean).join('. ')
})

// ---- Write ----
// createIfNotExists + patch, so a re-run keeps covers, `done` and anything else set in the Studio.
const tx = client.transaction()
for (const [_id, item] of items) {
  console.log(`${dryRun ? '[dry run] ' : ''}upsert ${_id}`)
  tx.createIfNotExists({_id, _type: 'backlogItem', kind: item.kind, title: item.title, done: item.done ?? false})
  const {done: _done, mentions, ...fields} = item
  tx.patch(_id, {
    set: {
      ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)),
      mentions: mentions.map((mention, i) => ({_key: `m${i}`, _type: 'backlogMention', ...mention})),
    },
  })
}
console.log(`${items.size} items`)

if (!dryRun) {
  await tx.commit()
  console.log('Imported.')
}
