import {defineField, defineType} from 'sanity'

const hexColor = /^#[0-9a-f]{6}$/i

/** A book on the /books shelf. */
export default defineType({
  name: 'book',
  title: 'Book',
  type: 'document',

  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'author', title: 'Author', type: 'string'}),
    defineField({
      name: 'order',
      title: 'Shelf position',
      description: 'Left to right, lowest first. Books without one go last.',
      type: 'number',
      validation: (rule) => rule.integer().min(1),
    }),
    defineField({
      name: 'cover',
      title: 'Front cover',
      description: 'Shown when the book comes off the shelf. Crop it to the cover only.',
      type: 'image',
    }),
    defineField({
      name: 'spineColor',
      title: 'Spine colour',
      description: 'Hex, e.g. #d7263d.',
      type: 'string',
      initialValue: '#3f3f46',
      validation: (rule) => rule.regex(hexColor, {name: 'hex colour'}),
    }),
    defineField({
      name: 'spineTextColor',
      title: 'Spine text colour',
      description: 'Hex, e.g. #ffffff.',
      type: 'string',
      initialValue: '#ffffff',
      validation: (rule) => rule.regex(hexColor, {name: 'hex colour'}),
    }),
    defineField({
      name: 'pages',
      title: 'Pages',
      description: 'Sets how thick the book is on the shelf.',
      type: 'number',
      validation: (rule) => rule.integer().min(1),
    }),
    defineField({
      name: 'height',
      title: 'Height (mm)',
      description: 'Sets how tall the book is on the shelf. Most paperbacks are 180 to 230.',
      type: 'number',
      validation: (rule) => rule.integer().min(100).max(350),
    }),
    defineField({
      name: 'notes',
      title: 'Notes',
      description: 'Optional. Shown under the shelf when the book is out.',
      type: 'text',
      rows: 3,
    }),
  ],

  orderings: [
    {title: 'Shelf position', name: 'orderAsc', by: [{field: 'order', direction: 'asc'}]},
    {title: 'Title', name: 'titleAsc', by: [{field: 'title', direction: 'asc'}]},
  ],

  preview: {
    select: {title: 'title', subtitle: 'author', media: 'cover'},
  },
})
