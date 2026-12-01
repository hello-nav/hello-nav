import { useEffect, useMemo, useState } from 'react'

const INITIAL_CARD_COUNT = 72
const CARD_CHUNK_SIZE = 24
const IDLE_TIMEOUT_MS = 120

const countLibraries = (list: AppItem[] | CateItem[], type: CategoryType) =>
  type === 'list'
    ? (list as AppItem[]).length
    : (list as CateItem[]).reduce((total, category) => total + category.children.length, 0)

function sliceCategories(categories: CateItem[], budget: number): CateItem[] {
  const visibleCounts: number[] = categories.map(category => (category.children.length && budget > 0 ? 1 : 0))
  let remaining = budget - visibleCounts.reduce((total, count) => total + count, 0)

  // Reserve one card for every matching category before filling from the top.
  // This keeps all sidebar anchors available while later cards stream in.
  for (let index = 0; index < categories.length && remaining > 0; index += 1) {
    const available = categories[index].children.length - visibleCounts[index]
    const added = Math.min(available, remaining)
    visibleCounts[index] += added
    remaining -= added
  }

  return categories.map((category, index) => ({
    ...category,
    children: category.children.slice(0, visibleCounts[index]),
  }))
}

function scheduleIdle(callback: () => void) {
  if (typeof window.requestIdleCallback === 'function') {
    return {
      type: 'idle' as const,
      handle: window.requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS }),
    }
  }

  return { type: 'timer' as const, handle: window.setTimeout(callback, 32) }
}

export default function useProgressiveLibraries(
  list: AppItem[] | CateItem[],
  type: CategoryType,
  generationKey: string,
) {
  const total = useMemo(() => countLibraries(list, type), [list, type])
  const initialBudget = Math.min(total, INITIAL_CARD_COUNT)
  const [progress, setProgress] = useState(() => ({ key: generationKey, budget: initialBudget }))

  // Derive the reset synchronously so a newly expanded result never renders
  // hundreds of cards during the click that cleared the search input.
  const budget = progress.key === generationKey ? Math.min(progress.budget, total) : initialBudget

  useEffect(() => {
    setProgress(current => (current.key === generationKey ? current : { key: generationKey, budget: initialBudget }))
  }, [generationKey, initialBudget])

  useEffect(() => {
    if (budget >= total) return

    const task = scheduleIdle(() => {
      setProgress(current => {
        if (current.key !== generationKey) return current
        return { ...current, budget: Math.min(total, current.budget + CARD_CHUNK_SIZE) }
      })
    })

    return () => {
      if (task.type === 'idle') window.cancelIdleCallback(task.handle)
      else window.clearTimeout(task.handle)
    }
  }, [budget, generationKey, total])

  return useMemo(() => {
    if (budget >= total) return list
    return type === 'list' ? (list as AppItem[]).slice(0, budget) : sliceCategories(list as CateItem[], budget)
  }, [budget, list, total, type])
}
