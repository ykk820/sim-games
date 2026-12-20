/** localStorage 在無痕模式或被停用時會丟例外，存不了就算了，遊戲照跑。 */
export function load(key: string): unknown {
  try {
    const raw = localStorage.getItem(`sim-games:${key}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(`sim-games:${key}`, JSON.stringify(value))
  } catch {
    /* 存不了就算了 */
  }
}
