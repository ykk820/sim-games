export interface LogEntry {
  id: string
  tick: number
}

export interface MergeResult<T> {
  log: T[]
  /** 本機要從哪個 tick 開始重跑；沒有新東西就是 null。 */
  rerunFrom: number | null
}

const compare = (a: LogEntry, b: LogEntry) =>
  a.tick - b.tick || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * 兩邊紀錄取聯集，按 tick（同 tick 按 id）排序。
 * id 相同但內容不同時，取 JSON 較小的那筆，這樣不管誰合併誰結果都一樣。
 */
export function mergeLogs<T extends LogEntry>(local: T[], remote: T[]): MergeResult<T> {
  const byId = new Map(local.map((e) => [e.id, e]))
  let rerunFrom: number | null = null
  const changed = (tick: number) => {
    rerunFrom = rerunFrom === null ? tick : Math.min(rerunFrom, tick)
  }
  for (const entry of remote) {
    const mine = byId.get(entry.id)
    if (!mine) {
      byId.set(entry.id, entry)
      changed(entry.tick)
    } else if (JSON.stringify(entry) < JSON.stringify(mine)) {
      byId.set(entry.id, entry)
      changed(Math.min(entry.tick, mine.tick))
    }
  }
  return { log: [...byId.values()].sort(compare), rerunFrom }
}
