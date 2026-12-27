import { expect, test } from 'vitest'
import { fromEmail, read, search, type Person } from './people'

const leo: Person = { email: 'leo@fern.example', name: 'Leo Brandt', hue: 1 }
const known = [leo]

test('reads a messy list', () => {
  const got = read('leo@fern.example, "Ana Souza" <Ana@Harbor.example>;\nLeo Brandt\nnot a person', known)
  expect(got.map((p) => p.person?.email ?? null)).toEqual([leo.email, 'ana@harbor.example', leo.email, null])
  expect(got[1].person?.name).toBe('Ana Souza')
})
test('splits emails joined only by spaces', () => {
  expect(read('a@x.example b@y.example', known)).toHaveLength(2)
})
test('names people from their address', () => {
  expect(fromEmail('ana.souza@harbor.example').name).toBe('Ana Souza')
})
test('searches first and last names', () => {
  expect(search('bra', known)).toEqual([leo])
  expect(search('ran', known)).toEqual([])
})
