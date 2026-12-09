<template>
  <div class="modal-backdrop" data-testid="detail-modal">
    <div class="modal">
      <h3>{{ entity }}详情 #{{ row.id }}</h3>
      <dl class="detail-list" data-testid="detail-fields">
        <template v-for="field in fields" :key="field">
          <dt>{{ field }}</dt>
          <dd>{{ row[field] ?? '—' }}</dd>
        </template>
        <dt>当前状态</dt>
        <dd>{{ row.status }}</dd>
      </dl>
      <div v-if="sources.length > 0" class="detail-sources" data-testid="detail-sources">
        <h4>关联来源</h4>
        <section
          v-for="source in sources"
          :key="source.label"
          class="detail-source"
          :data-testid="source.testid"
        >
          <h5>{{ source.label }}</h5>
          <p v-for="(line, i) in source.lines" :key="i">{{ line }}</p>
        </section>
      </div>
      <div class="page-actions">
        <button class="btn" data-testid="close-detail" type="button" @click="$emit('close')">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { EntryRow } from '@/data/types'
import type { DetailSource } from './cross-sources'

defineProps<{
  entity: string
  fields: string[]
  row: EntryRow
  sources: DetailSource[]
}>()

defineEmits<{ (e: 'close'): void }>()
</script>
