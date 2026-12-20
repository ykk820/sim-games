import { useState } from 'react'

/** 內容一直看得到，瀏覽器不給用剪貼簿時還可以自己選取複製。 */
export function CopyBox({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('已複製')
    } catch {
      setStatus('瀏覽器不給複製，請長按文字自己複製')
    }
  }
  return (
    <div className="copybox">
      <label>{label}
        <input readOnly value={value} onFocus={(e) => e.target.select()} />
      </label>
      <button onClick={copy}>複製</button>
      <span role="status">{status}</span>
    </div>
  )
}
