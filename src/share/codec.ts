import lz from 'lz-string'

/** 貼上來的東西可能是任何內容，太長就直接拒絕。 */
const MAX_CODE_LENGTH = 20_000

export function encodePayload(data: unknown): string {
  return lz.compressToEncodedURIComponent(JSON.stringify(data))
}

/** 解不開就回傳 null。內容是否合法由各遊戲自己檢查。 */
export function decodePayload(code: string): unknown {
  if (!code || code.length > MAX_CODE_LENGTH) return null
  try {
    const json = lz.decompressFromEncodedURIComponent(code)
    return json ? JSON.parse(json) : null
  } catch {
    return null
  }
}
