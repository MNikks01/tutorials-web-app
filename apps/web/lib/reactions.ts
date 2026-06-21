export const REACTION_TYPES = ['👍', '❤️', '🚀'] as const
export type ReactionType = (typeof REACTION_TYPES)[number]

export interface ReactionAgg {
  type: string
  count: number
  reacted: boolean
}

/** Aggregate reactions into per-type counts and whether the current user reacted. */
export function aggregateReactions(
  reactions: { type: string; userId: string }[],
  userId: string | null,
  types: readonly string[] = REACTION_TYPES,
): ReactionAgg[] {
  return types.map((type) => {
    const matching = reactions.filter((r) => r.type === type)
    return {
      type,
      count: matching.length,
      reacted: userId != null && matching.some((r) => r.userId === userId),
    }
  })
}
