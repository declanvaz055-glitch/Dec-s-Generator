// Backtracking search finds a valid one-to-one assignment while respecting exclusions.
export function createDraw(participants, exclusions = []) {
  if (participants.length < 3) throw new Error('Add at least 3 participants before drawing.')
  const ids = participants.map(p => p.id)
  const blocked = new Set(exclusions.map(([a,b]) => [a,b].sort().join('|')))
  const canPair = (giver, receiver) =>
    giver !== receiver && !blocked.has([giver, receiver].sort().join('|'))

  // Randomize candidate order so repeated draws do not always look the same.
  const order = [...ids].sort(() => Math.random() - 0.5)
  const assigned = {}
  const used = new Set()

  function search(index) {
    if (index === order.length) return true
    const giver = order[index]
    const candidates = [...ids].filter(id => !used.has(id) && canPair(giver, id))
      .sort(() => Math.random() - 0.5)
    for (const receiver of candidates) {
      assigned[giver] = receiver
      used.add(receiver)
      if (search(index + 1)) return true
      used.delete(receiver)
      delete assigned[giver]
    }
    return false
  }
  if (!search(0)) throw new Error('These exclusions do not allow a valid Secret Santa draw. Remove one or more restricted pairs and try again.')
  return assigned
}
