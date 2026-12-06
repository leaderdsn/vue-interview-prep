import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

import { useSessionStore } from '@/entities/session'
import { env } from '@/shared/config'
import { loadFirebase } from '@/shared/lib'

type Experience = {
  intro: string[]
  checklist: string[]
  stories: { id: string; title: string; story: string; followUp: string }[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

function isExperience(value: unknown): value is Experience {
  if (!isRecord(value)) return false
  const { intro, checklist, stories } = value
  return Array.isArray(intro) && intro.every((item) => typeof item === 'string') &&
    Array.isArray(checklist) && checklist.every((item) => typeof item === 'string') &&
    Array.isArray(stories) && stories.every((item) => isRecord(item) &&
      ['id', 'title', 'story', 'followUp'].every((key) => typeof item[key] === 'string'))
}

async function fetchExperience(uid: string, signal: AbortSignal): Promise<Experience | null> {
  const base = env.firebase?.databaseURL
  if (!base) return null
  const { auth } = await loadFirebase()
  const account = auth.currentUser
  if (account?.uid !== uid || !account.emailVerified) return null
  // REST с ID-токеном: не используем клиентский кеш RTDB, общий для сменяющихся аккаунтов.
  const url = new URL(`${base.replace(/\/+$/, '')}/interviewPrep/deliveryInterview/experience.json`)
  url.searchParams.set('auth', await account.getIdToken())
  if (signal.aborted || auth.currentUser !== account) return null
  const response = await fetch(url, { cache: 'no-store', signal, redirect: 'error' })
  if (!response.ok) return null
  const value: unknown = await response.json()
  return isExperience(value) ? value : null
}

export const useDeliveryInterviewStore = defineStore('delivery-interview', () => {
  const session = useSessionStore()
  const experience = ref<Experience | null>(null)
  let pending: Promise<boolean> | null = null
  let request: AbortController | null = null

  function load(): Promise<boolean> {
    const user = session.user
    if (!user?.emailVerified) return Promise.resolve(false)
    if (experience.value) return Promise.resolve(true)
    if (pending) return pending

    const controller = new AbortController()
    request = controller
    const timeout = setTimeout(() => controller.abort(), 5000)
    pending = fetchExperience(user.uid, controller.signal)
      .then((value) => {
        if (request !== controller || controller.signal.aborted) return false
        experience.value = value
        return value !== null
      })
      .catch(() => false)
      .finally(() => {
        clearTimeout(timeout)
        if (request === controller) {
          pending = null
          request = null
        }
      })
    return pending
  }

  watch([() => session.user?.uid, () => session.user?.email, () => session.user?.emailVerified], () => {
    request?.abort()
    request = null
    pending = null
    experience.value = null
  }, { flush: 'sync' })

  return { experience, load }
})
