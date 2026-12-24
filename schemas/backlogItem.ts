import {defineField, defineType} from 'sanity'

/** One list an item appears on, e.g. "Top 25 Rap Albums of 2026" at rank 3. */
export const backlogMention = defineType({
  name: 'backlogMention',
  title: 'List mention',
  type: 'object',
  fields: [
    defineField({
      name: 'list',
      title: 'List',
      description: 'Name of the list or source, e.g. "NFR Top 25 (Lou)".',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'rank', title: 'Rank', type: 'number', validation: (rule) => rule.integer().min(1)}),
  ],
  preview: {
    select: {title: 'list', rank: 'rank'},
    prepare: ({title, rank}) => ({title, subtitle: rank ? `#${rank}` : undefined}),
  },
})

/** An entry in the /backlog page: an album, film or anime to listen to or watch. */
export default defineType({
  name: 'backlogItem',
  title: 'Backlog item',
  type: 'document',

  fields: [
    defineField({
      name: 'kind',
      title: 'Section',
      type: 'string',
      options: {
        list: [
          {title: 'Music', value: 'music'},
          {title: 'Movies', value: 'movie'},
          {title: 'Anime', value: 'anime'},
        ],
        layout: 'radio',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'creator',
      title: 'Artist / director / studio',
      type: 'string',
    }),
    defineField({name: 'year', title: 'Year', type: 'number', validation: (rule) => rule.integer()}),
    defineField({
      name: 'done',
      title: 'Done',
      description: 'Listened to or watched.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'rating',
      title: 'Rating (out of 10)',
      type: 'number',
      validation: (rule) => rule.min(0).max(10),
    }),
    defineField({
      name: 'ratingNote',
      title: 'Rating note',
      description: 'When the rating is not a plain number, e.g. "Legendary" or "9/10 or 10/10".',
      type: 'string',
    }),
    defineField({
      name: 'mentions',
      title: 'Lists',
      description: 'Lists or sources this item appears on, with its rank where there is one.',
      type: 'array',
      of: [{type: 'backlogMention'}],
    }),
    defineField({
      name: 'episodes',
      title: 'Episodes',
      description: 'Anime only, e.g. "13 (S2 due 2025)".',
      type: 'string',
      hidden: ({document}) => document?.kind !== 'anime',
    }),
    defineField({
      name: 'volumes',
      title: 'Manga / volumes',
      description: 'Anime only.',
      type: 'string',
      hidden: ({document}) => document?.kind !== 'anime',
    }),
    defineField({
      name: 'status',
      title: 'Status',
      description: 'Anime only, e.g. "Airing (Jul 2026)" or "Completed".',
      type: 'string',
      hidden: ({document}) => document?.kind !== 'anime',
    }),
    defineField({name: 'notes', title: 'Notes', type: 'text', rows: 3}),
    defineField({
      name: 'spotifyUrl',
      title: 'Spotify link',
      description:
        'Album link, e.g. https://open.spotify.com/album/… The site links to it and takes the cover from Spotify when there is no uploaded image.',
      type: 'url',
      hidden: ({document}) => document?.kind !== 'music',
    }),
    defineField({
      name: 'coverUrl',
      title: 'Cover URL',
      description: 'Fallback when there is no uploaded image or Spotify link.',
      type: 'url',
    }),
    defineField({
      name: 'cover',
      title: 'Cover image',
      type: 'image',
      options: {hotspot: true},
    }),
  ],

  orderings: [
    {title: 'Title', name: 'titleAsc', by: [{field: 'title', direction: 'asc'}]},
    {title: 'Rating', name: 'ratingDesc', by: [{field: 'rating', direction: 'desc'}]},
  ],

  preview: {
    select: {title: 'title', creator: 'creator', kind: 'kind', media: 'cover', done: 'done'},
    prepare: ({title, creator, kind, media, done}) => ({
      title: `${done ? '✓ ' : ''}${title}`,
      subtitle: [kind, creator].filter(Boolean).join(' · '),
      media,
    }),
  },
})
