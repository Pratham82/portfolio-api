/**
 * Seeds the /books shelf in Sanity. Safe to re-run: it only creates missing books and fills
 * missing covers, so edits made in the Studio are kept.
 *
 *   npm run import-books -- --dry-run   # print what would change
 *   npm run import-books                # apply it
 *
 * Colours and heights are estimated from a photo of the shelf. Books without a `cover` had no
 * matching edition online; the site draws a plain cover until one is uploaded in the Studio.
 */
import {getCliClient} from 'sanity/cli'

const dryRun = process.argv.includes('--dry-run')
const client = getCliClient({apiVersion: '2025-01-01'})

const openLibrary = (id: string) => `https://covers.openlibrary.org/b/${id}-L.jpg?default=false`
const amazon = (isbn10: string) =>
  `https://images-na.ssl-images-amazon.com/images/P/${isbn10}.01.LZZZZZZZ.jpg`

interface Book {
  title: string
  author?: string
  spineColor: string
  spineTextColor: string
  height: number
  pages?: number
  cover?: string
}

/** Left to right, as they stand on the shelf. */
const books: Book[] = [
  {title: 'Meditations', author: 'Marcus Aurelius', spineColor: '#d3262f', spineTextColor: '#ffffff', height: 202, pages: 204},
  {title: 'The Book of Elon', author: 'Eric Jorgenson', spineColor: '#e0103f', spineTextColor: '#ffffff', height: 216, pages: 386, cover: openLibrary('id/15201336')},
  {title: 'Bhagavad Gita', spineColor: '#a8141c', spineTextColor: '#e9c46a', height: 158},
  {title: 'White Nights', author: 'Fyodor Dostoyevsky', spineColor: '#1f2125', spineTextColor: '#ffffff', height: 160, pages: 128, cover: amazon('0241252083')},
  {title: 'The Subtle Art of Not Giving a F*ck', author: 'Mark Manson', spineColor: '#f0591a', spineTextColor: '#1a1a1a', height: 210, pages: 224, cover: amazon('0062641549')},
  {title: 'The 48 Laws of Power', author: 'Robert Greene', spineColor: '#b3142b', spineTextColor: '#ffffff', height: 198, cover: amazon('1861972784')},
  {title: 'Think and Grow Rich', author: 'Napoleon Hill', spineColor: '#8fa01e', spineTextColor: '#23260c', height: 191, pages: 256, cover: amazon('8192910911')},
  {title: 'The Psychology of Money', author: 'Morgan Housel', spineColor: '#e9ebe8', spineTextColor: '#1f2421', height: 207, pages: 252, cover: openLibrary('isbn/9789390166268')},
  {title: 'The Almanack of Naval Ravikant', author: 'Eric Jorgenson', spineColor: '#e4e0d8', spineTextColor: '#1f1f1f', height: 211, pages: 242, cover: openLibrary('isbn/9789354893896')},
  {title: 'How to Win Friends and Influence People', author: 'Dale Carnegie', spineColor: '#d0161c', spineTextColor: '#fbe9d0', height: 191, pages: 280, cover: openLibrary('id/12973211')},
  {title: 'Zero to One', author: 'Peter Thiel', spineColor: '#e2943a', spineTextColor: '#1a1a1a', height: 207, pages: 224, cover: openLibrary('isbn/9780753555200')},
  {title: 'Crime and Punishment', author: 'Fyodor Dostoyevsky', spineColor: '#0d1a22', spineTextColor: '#ffffff', height: 195, pages: 720, cover: amazon('0140449132')},
  {title: 'Berserk, Volume 1', author: 'Kentaro Miura', spineColor: '#17171a', spineTextColor: '#e8e8e8', height: 183, pages: 224, cover: amazon('1593070209')},
]

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const uploadCover = async (url: string, id: string) => {
  const res = await fetch(url)
  if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) {
    throw new Error(`${res.status} ${url}`)
  }
  const asset = await client.assets.upload('image', Buffer.from(await res.arrayBuffer()), {
    filename: `${id}.jpg`,
  })
  return {_type: 'image', asset: {_type: 'reference', _ref: asset._id}}
}

const existing = new Map(
  (await client.fetch<{_id: string; hasCover: boolean}[]>(
    `*[_type == "book"]{_id, "hasCover": defined(cover.asset)}`,
  )).map((book) => [book._id, book.hasCover]),
)

const results = await Promise.allSettled(
  books.map(async ({cover, ...book}, i) => {
    const _id = `book-${slugify(book.title)}`
    const isNew = !existing.has(_id)
    const needsCover = Boolean(cover) && !existing.get(_id)
    const plan = [isNew && 'create', needsCover && 'add cover'].filter(Boolean).join(' + ')
    console.log(`${dryRun ? '[dry run] ' : ''}${_id}: ${plan || 'unchanged'}`)
    if (dryRun) return
    if (isNew) await client.createIfNotExists({_id, _type: 'book', order: i + 1, ...book})
    if (cover && needsCover) {
      await client.patch(_id).setIfMissing({cover: await uploadCover(cover, _id)}).commit()
    }
  }),
)

const failed = results.filter((result) => result.status === 'rejected')
for (const {reason} of failed) console.error(reason)
console.log(`${books.length - failed.length} of ${books.length} books OK`)
if (failed.length) process.exitCode = 1
