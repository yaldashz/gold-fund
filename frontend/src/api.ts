import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'
export const api = axios.create({ baseURL: '/api' })
api.interceptors.request.use(c => { const t = localStorage.getItem('access'); if (t) c.headers.Authorization = `Bearer ${t}`; return c })
api.interceptors.response.use(r => r, async e => {
  const r = localStorage.getItem('refresh')
  if (e.response?.status === 401 && r && !e.config._retry && !String(e.config.url).includes('auth/')) {
    e.config._retry = true
    try { const { data } = await axios.post('/api/auth/refresh/', { refresh: r }); localStorage.setItem('access', data.access); return api(e.config) }
    catch { localStorage.clear(); location.href = '/login' }
  }
  return Promise.reject(e)
})
export const errText = (e: any): string => {
  const d = e?.response?.data
  if (!d) return 'خطای ارتباط با سرور'
  return typeof d === 'string' ? 'خطای سرور' : Object.values(d).flat().join(' ')
}
export async function download(url: string, name: string) {
  const r = await api.get(url, { responseType: 'blob' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}
export function useGet<T = any>(url: string, params?: object) {
  const [data, setData] = useState<T | null>(null); const [err, setErr] = useState(''); const [loading, setL] = useState(true)
  const key = JSON.stringify(params)
  const load = useCallback(() => { setL(true); api.get(url, { params }).then(r => { setData(r.data); setErr('') }).catch(e => setErr(errText(e))).finally(() => setL(false)) }, [url, key])
  useEffect(load, [load])
  return { data, err, loading, reload: load }
}
export interface Tx { id: number; customer: number; customer_name: string; transaction_type: string; transaction_date: string; amount: number; gold_price: number; gold_weight: string; previous_balance: string; new_balance: string; description: string }
export interface Cust { id: number; full_name: string; city: string; phone_number: string; balance: string; totals?: Record<string, { weight: string; amount: number }> }
