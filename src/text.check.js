import assert from 'node:assert'
import { stripGutenberg, paginate, chapters, isHeading } from './text.js'

const raw = 'License junk\r\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\r\n\r\nChapter 1\r\n\r\nHello\r\nworld.\r\n\r\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\r\nmore junk'
const body = stripGutenberg(raw)
assert.equal(body, 'Chapter 1\n\nHello\nworld.')
assert.deepEqual(paginate(body), [['Chapter 1', 'Hello world.']])
assert.equal(stripGutenberg('no markers'), 'no markers')
assert.equal(paginate('a'.repeat(10) + '\n\n' + 'b'.repeat(10), 15).length, 2)

assert.ok(isHeading('CHAPTER I.') && isHeading('XIV.') && isHeading('Act II') && !isHeading('It is a truth universally acknowledged.'))
// contents page + two chapters: each chapter starts a page, contents entries resolve to the real pages
const book = ['Contents', 'CHAPTER I.', 'CHAPTER II.', 'x'.repeat(900), 'CHAPTER I.', 'y'.repeat(900), 'CHAPTER II.', 'z'.repeat(50)].join('\n\n')
const pages = paginate(book)
assert.equal(pages.length, 3)
assert.deepEqual(chapters(pages), [{ title: 'CHAPTER I.', page: 1 }, { title: 'CHAPTER II.', page: 2 }])
console.log('text helpers ok')
