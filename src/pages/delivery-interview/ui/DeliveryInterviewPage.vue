<script setup lang="ts">
import { watch } from 'vue'
import { useRouter } from 'vue-router'

import { useDeliveryInterviewStore } from '@/features/delivery-interview-access'
import { DELIVERY_INTERVIEW, ROUTE_NAMES } from '@/shared/config'

import { agenda, questions } from '../model/prep'

const interview = useDeliveryInterviewStore()
const router = useRouter()

watch(() => interview.experience, (experience) => {
  if (!experience) void router.replace({ name: ROUTE_NAMES.home })
}, { immediate: true })
</script>

<template>
  <div v-if="interview.experience" class="delivery-prep">
    <header class="delivery-prep__hero">
      <RouterLink :to="{ name: ROUTE_NAMES.home }">← Все направления</RouterLink>
      <p class="delivery-prep__eyebrow">{{ DELIVERY_INTERVIEW.reference }} · Логистика и транспорт</p>
      <h1>{{ DELIVERY_INTERVIEW.title }}</h1>
      <p>{{ DELIVERY_INTERVIEW.description }}</p>
      <nav aria-label="Разделы подготовки">
        <a href="#plan">План</a>
        <a href="#experience">Мой опыт</a>
        <a href="#case">Кейс доставки</a>
        <a href="#mock">Пробное интервью</a>
      </nav>
    </header>

    <section id="plan" class="delivery-prep__section" aria-labelledby="plan-title">
      <h2 id="plan-title">План на 8 часов</h2>
      <p>Начните с подтверждения опыта Vue 3 и Nuxt. Основное время отдайте асинхронности и проектированию: проговаривайте решения вслух, а темы тренажёра открывайте точечно, когда застряли.</p>
      <ol class="delivery-prep__agenda">
        <li v-for="block in agenda" :key="block.title">
          <h3>{{ block.title }} <span>{{ block.minutes }} мин</span></h3>
          <p>{{ block.task }}</p>
          <p><strong>Результат:</strong> {{ block.result }}</p>
          <a v-if="'section' in block" :href="`#${block.section}`">{{ block.link }}</a>
          <RouterLink
            v-if="'topic' in block"
            :to="{ name: ROUTE_NAMES.level, params: { levelId: block.topic.levelId, step: block.topic.step } }"
          >
            {{ block.topic.label }}
          </RouterLink>
        </li>
      </ol>
    </section>

    <section id="experience" class="delivery-prep__section" aria-labelledby="experience-title">
      <h2 id="experience-title">Как рассказать о своём опыте</h2>
      <h3>Самопрезентация на 2 минуты</h3>
      <p v-for="paragraph in interview.experience.intro" :key="paragraph">{{ paragraph }}</p>
      <h3>Что уточнить перед разговором с рекрутером</h3>
      <ul>
        <li v-for="item in interview.experience.checklist" :key="item">{{ item }}</li>
      </ul>
      <h3>Рабочие истории для технических вопросов</h3>
      <p>Перед интервью уточните, что сделали лично и что было результатом команды. Если известен только статус MR, достаточно сказать, что его влили.</p>
      <article v-for="story in interview.experience.stories" :id="story.id" :key="story.id" class="delivery-prep__story">
        <h4>{{ story.title }}</h4>
        <p>{{ story.story }}</p>
        <p><strong>Если попросят развить ответ:</strong> {{ story.followUp }}</p>
      </article>
    </section>

    <section id="case" class="delivery-prep__section" aria-labelledby="case-title">
      <h2 id="case-title">Кейс: массовый перенос дат доставки</h2>
      <p><strong>Условие для тренировки:</strong> оператор фильтрует доставки по дате и складу, выбирает несколько строк и переносит их на другую дату. Операция длится до минуты. Часть строк может не обновиться, сеть — пропасть, а другой оператор — изменить ту же доставку.</p>
      <p><strong>Связь с опытом:</strong> опирайтесь на <a href="#experience-url">восстановление фильтров из URL</a> для списка и на <a href="#experience-api">согласование GPS-контракта</a> для уточнения требований к API. Для операции записи начните с <a href="#experience-submit">случая с повторной отправкой формы</a> и объясните, что добавите для фонового задания.</p>
      <h3>Что спросить до проектирования</h3>
      <ul>
        <li>Дата доставки — календарный день склада или момент времени? Какой часовой пояс определяет дедлайн? Какие статусы запрещают перенос?</li>
        <li>Массовый перенос атомарный или частичный? Как показывать конфликты и кто может повторно подтверждать изменение?</li>
        <li>Есть ли в API идентификатор задания, способ найти его после перезагрузки, ключ идемпотентности и версия строки? Какой ожидается SLA и объём списка?</li>
      </ul>
      <details>
        <summary>Открыть пример решения</summary>
        <ol>
          <li><strong>Интерфейс и данные.</strong> Фильтры и страницу храню в URL, выбор строк — рядом с таблицей, серверные данные — в кэше с ключом фильтров. Сессию держу отдельно; middleware отвечает за UX маршрута, API — за права на данные и мутации. Для закрытой панели оцениваю пользу SSR относительно сложности сессии, кэша и деплоя.</li>
          <li><strong>Контракт.</strong> Если API поддерживает фоновые задачи, POST принимает строки с ожидаемыми версиями и возвращает 202 с operationId. Сервер выполняет перенос; клиент читает статус и построчный результат. Для календарной даты согласую формат YYYY-MM-DD и отдельное правило часового пояса, а не превращаю её в полночь UTC по умолчанию.</li>
          <li><strong>Восстановление.</strong> Начну с polling с паузой и дедлайном. При уходе со страницы останавливаю polling, но не обещаю отмену задания. После возвращения нахожу задание по operationId или через API истории, доступной текущему пользователю. Если ответ на POST потерян, восстанавливаю статус по контракту идемпотентности. SSE рассмотрю, если нужна меньшая задержка и его поддерживает инфраструктура.</li>
          <li><strong>Подтверждённый результат.</strong> После завершения обновляю список, показываю успешные и неуспешные строки. При конфликте загружаю свежие данные и прошу подтвердить перенос заново. Не рисую окончательный успех до подтверждения сервера.</li>
        </ol>
      </details>
    </section>

    <section id="mock" class="delivery-prep__section" aria-labelledby="mock-title">
      <h2 id="mock-title">Пробное интервью: ответьте вслух</h2>
      <p>На каждый выбранный вопрос дайте ответ за 60–90 секунд: решение, почему именно оно, что произойдёт при сбое и как вы это проверите. Затем раскройте подсказку.</p>
      <details v-for="item in questions" :key="item.question">
        <summary>{{ item.question }}</summary>
        <p>{{ item.answer }}</p>
        <p v-if="'example' in item"><strong>Опора на опыт:</strong> <a :href="`#${item.example.id}`">{{ item.example.label }}</a></p>
      </details>
      <h3>Что спросить команду</h3>
      <ul>
        <li>Какие сбои сейчас наиболее болезненны для операторов и как команда их измеряет?</li>
        <li>Как устроены API фоновых заданий, авторизация и правила переноса дат между часовыми поясами?</li>
        <li>Какого результата вы ждёте от Senior-разработчика в первые три месяца?</li>
      </ul>
      <p><strong>Финиш:</strong> вы можете за 2 минуты подтвердить релевантный опыт и за 5 минут защитить схему с тремя сбоями: устаревший ответ, неизвестный результат записи и восстановление фоновой операции.</p>
    </section>
  </div>
</template>

<style lang="sass" scoped>
@use './DeliveryInterviewPage'
</style>
