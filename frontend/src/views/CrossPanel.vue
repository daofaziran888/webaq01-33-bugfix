<template>
  <div class="cross-panel" data-testid="cross-panel">
    <h4>跨模块关联数据</h4>
    <div v-for="mod in sections" :key="mod.moduleKey" class="cross-section">
      <h5>{{ mod.label }} ({{ mod.rows.length }} 条)</h5>
      <table v-if="mod.rows.length > 0" class="data-table compact">
        <thead>
          <tr>
            <th v-for="col in mod.columns" :key="col">{{ col }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in mod.rows.slice(0, 5)" :key="i">
            <td v-for="col in mod.columns" :key="col">{{ r[col] ?? '—' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-else class="cross-empty">暂无关联数据</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CrossSection } from './cross-sources'

defineProps<{ sections: CrossSection[] }>()
</script>
