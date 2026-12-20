export const NAME_MAX = 12

/** 拿掉控制字元和前後空白，最多 12 個字。 */
export const cleanName = (name: string) =>
  [...name.replace(/\p{C}/gu, '').trim()].slice(0, NAME_MAX).join('').trim()
