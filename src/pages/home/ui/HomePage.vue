<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useProgressStore } from '@/entities/progress'
import { useSessionStore } from '@/entities/session'
import { findLevel, LEVEL_LABELS, TRACK_CATEGORIES, TRACKS } from '@/entities/track'
import { useDeliveryInterviewStore } from '@/features/delivery-interview-access'
import { ManageProgress } from '@/features/manage-progress'
import { DELIVERY_INTERVIEW, ROUTE_NAMES } from '@/shared/config'
import { TrackGrid } from '@/widgets/track-grid'

import type { TrackCategory } from '@/entities/track'

const progress = useProgressStore()
const session = useSessionStore()
const interview = useDeliveryInterviewStore()
const route = useRoute()
const router = useRouter()

watch(() => session.user, () => { void interview.load() }, { immediate: true })

type CategoryFilter = TrackCategory | 'all'

const filterOptions: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  ...TRACK_CATEGORIES.map((category) => ({ value: category.id, label: category.label })),
]

// Выбранная категория хранится в адресе (?category=react), чтобы ссылкой можно было поделиться.
const category = computed<CategoryFilter>({
  get: () => {
    const value = route.query.category
    return filterOptions.some((option) => option.value === value) ? (value as CategoryFilter) : 'all'
  },
  set: (value) => {
    void router.replace({ query: value === 'all' ? {} : { category: value } })
  },
})

/** Группы для показа: при «Все» — каждая категория со своим заголовком, иначе одна выбранная. */
const groups = computed(() =>
  TRACK_CATEGORIES.filter((item) => category.value === 'all' || item.id === category.value).map((item) => {
    const tracks = TRACKS.filter((track) => track.category === item.id)
    const categoryLevels = tracks.flatMap((track) => track.levels)
    return {
      ...item,
      tracks,
      levelCount: categoryLevels.length,
      // Сданным считается уровень с результатом теста не ниже проходного балла.
      passedCount: categoryLevels.filter((level) => progress.getLevel(level.id).passedAt !== null).length,
    }
  }),
)

// Главная считает темы по индексу направлений (tracks.json, tracks-extra.json), а не по правкам из базы:
// иначе пришлось бы загружать правки всех уровней. Новые темы появляются здесь, когда индекс закоммичен.
const levels = TRACKS.flatMap((track) => track.levels)
const totalTopics = levels.reduce((sum, level) => sum + level.topicTitles.length, 0)

const seenTopics = computed(() =>
  levels.reduce((sum, level) => sum + progress.seenCount(level.id, level.topicTitles.length), 0),
)
const passedLevels = computed(() => levels.filter((level) => progress.getLevel(level.id).passedAt !== null).length)
const percent = computed(() => (totalTopics === 0 ? 0 : Math.round((seenTopics.value / totalTopics) * 100)))

const resume = computed(() => {
  const last = progress.lastVisited
  const found = last ? findLevel(last.levelId) : null
  if (!last || !found) return null
  return {
    to: { name: ROUTE_NAMES.level, params: { levelId: last.levelId, step: String(last.step) } },
    label: `${found.track.title} · ${LEVEL_LABELS[found.level.level]}`,
  }
})
</script>

<template>
  <div class="home-page">
    <section class="home-page__hero" aria-labelledby="home-title">
      <div class="home-page__intro">
        <h1 id="home-title" class="home-page__title">Готовимся к собеседованию</h1>
        <p class="home-page__lead">Короткие темы, тесты на 12 вопросов и сохранённый прогресс. Выберите трек и уровень.</p>
      </div>

      <div class="home-page__progress">
        <p class="home-page__stats">
          <strong>{{ seenTopics }}</strong> из {{ totalTopics }} тем изучено ·
          <strong>{{ passedLevels }}</strong> из {{ levels.length }} уровней сдано
        </p>
        <ProgressBar :value="percent" :show-value="false" aria-label="Общий прогресс по темам" class="home-page__bar" />
        <RouterLink v-if="resume" v-slot="{ navigate, href }" :to="resume.to" custom>
          <Button as="a" :href="href" icon="pi pi-play" :label="`Продолжить: ${resume.label}`" @click="navigate" />
        </RouterLink>
      </div>
    </section>

    <section v-if="interview.experience" class="home-page__vacancy" aria-labelledby="vacancy-title">
      <div>
        <p class="home-page__hint">Разбор вакансии · {{ DELIVERY_INTERVIEW.reference }}</p>
        <h2 id="vacancy-title" class="home-page__subtitle">{{ DELIVERY_INTERVIEW.title }}</h2>
        <p class="home-page__hint">{{ DELIVERY_INTERVIEW.description }}</p>
      </div>
      <RouterLink v-slot="{ navigate, href }" :to="{ name: ROUTE_NAMES.deliveryInterview }" custom>
        <Button as="a" :href="href" label="Открыть план подготовки" @click="navigate" />
      </RouterLink>
    </section>

    <section class="home-page__tracks" aria-labelledby="tracks-title">
      <div class="home-page__tracks-head">
        <h2 id="tracks-title" class="home-page__subtitle">Направления</h2>
        <SelectButton
          v-model="category"
          :options="filterOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          aria-label="Категория направлений"
        />
      </div>

      <section
        v-for="group in groups"
        :key="group.id"
        class="home-page__category"
        :aria-labelledby="`category-${group.id}`"
      >
        <div class="home-page__category-head">
          <h3 :id="`category-${group.id}`" class="home-page__category-title">{{ group.label }}</h3>
          <span v-if="group.levelCount" class="home-page__category-stats">
            сдано {{ group.passedCount }} из {{ group.levelCount }} уровней
          </span>
        </div>
        <TrackGrid v-if="group.tracks.length" :tracks="group.tracks" />
        <p v-else class="home-page__hint">Направления готовятся.</p>
      </section>
    </section>

    <section class="home-page__manage" aria-labelledby="manage-title">
      <h2 id="manage-title" class="home-page__subtitle">Мой прогресс</h2>
      <p class="home-page__hint">Он хранится в этом браузере. Сохраните файл, чтобы перенести его на другое устройство.</p>
      <ManageProgress />
    </section>
  </div>
</template>

<style lang="sass" scoped>
@use './HomePage'
</style>
