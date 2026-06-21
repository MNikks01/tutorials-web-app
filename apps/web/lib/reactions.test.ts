import { describe, it, expect } from 'vitest'
import { aggregateReactions } from './reactions'

describe('aggregateReactions', () => {
  const reactions = [
    { type: '👍', userId: 'u1' },
    { type: '👍', userId: 'u2' },
    { type: '🚀', userId: 'u1' },
  ]

  it('counts per type across the default set', () => {
    const agg = aggregateReactions(reactions, null)
    expect(agg.find((a) => a.type === '👍')!.count).toBe(2)
    expect(agg.find((a) => a.type === '🚀')!.count).toBe(1)
    expect(agg.find((a) => a.type === '❤️')!.count).toBe(0)
  })

  it('marks which the current user reacted to', () => {
    const agg = aggregateReactions(reactions, 'u1')
    expect(agg.find((a) => a.type === '👍')!.reacted).toBe(true)
    expect(agg.find((a) => a.type === '❤️')!.reacted).toBe(false)
  })

  it('never marks reacted for anonymous users', () => {
    expect(aggregateReactions(reactions, null).every((a) => !a.reacted)).toBe(true)
  })
})
