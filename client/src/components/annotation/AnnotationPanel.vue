<template>
  <div class="annotation-panel">
    <h4>现场标注</h4>
    <div class="anno-btns">
      <button class="anno-btn" @click="startCreate('marker')">+ 标记</button>
      <button class="anno-btn" @click="startCreate('text')">+ 文字</button>
      <button class="anno-btn" @click="startCreate('measurement')">+ 测量</button>
    </div>
    <div v-if="annotations.length" class="anno-list">
      <div v-for="anno in annotations" :key="anno.id" class="anno-item" @click="selectAnnotation(anno)">
        <span class="anno-type-tag">{{ typeLabel(anno.type) }}</span>
        <span class="anno-title">{{ anno.title || '未命名' }}</span>
        <span v-if="anno.lockOwner" class="anno-locked">🔒</span>
      </div>
    </div>
    <div v-if="editing" class="anno-editor">
      <input v-model="editForm.title" placeholder="标注标题" class="anno-input" />
      <textarea v-model="editForm.content" placeholder="标注内容" rows="3" class="anno-textarea"></textarea>
      <div class="anno-editor-btns">
        <button class="anno-save" @click="saveAnnotation">保存</button>
        <button class="anno-cancel" @click="editing = false">取消</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAnnotationStore } from '@/stores/annotations'
import type { Annotation } from '@pipeline/shared'

type AnnotationType = 'marker' | 'text' | 'polygon' | 'measurement' | 'photo'

const annotationStore = useAnnotationStore()
const annotations = computed(() => annotationStore.annotations)
const editing = ref(false)
const editForm = ref({ title: '', content: '', type: 'marker' as AnnotationType })

const typeLabels: Record<string, string> = { marker: '标记', text: '文字', polygon: '区域', measurement: '测量', photo: '照片' }
function typeLabel(type: string) { return typeLabels[type] || type }

function startCreate(type: AnnotationType) {
  editForm.value = { title: '', content: '', type }
  editing.value = true
}

function selectAnnotation(anno: Annotation) {
  editForm.value = { title: anno.title || '', content: anno.content || '', type: anno.type }
  editing.value = true
}

async function saveAnnotation() {
  if (!editForm.value.title.trim()) return
  await annotationStore.createAnnotation({
    type: editForm.value.type,
    title: editForm.value.title,
    content: editForm.value.content,
    position: { x: Math.random() * 40, y: -2, z: Math.random() * 20 - 10 }
  })
  editing.value = false
}

onMounted(() => { annotationStore.fetchAnnotations() })
</script>

<style scoped>
.annotation-panel {
  background: rgba(0, 0, 0, 0.85);
  border-radius: 8px;
  padding: 12px 14px;
  color: white;
  max-height: 360px;
  overflow-y: auto;
  min-width: 200px;
}
.annotation-panel h4 { margin-bottom: 8px; font-size: 13px; color: #aaa; font-weight: normal; }
.anno-btns { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
.anno-btn {
  background: rgba(79,195,247,0.15);
  border: 1px solid rgba(79,195,247,0.4);
  color: #4fc3f7;
  padding: 3px 10px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}
.anno-btn:hover { background: rgba(79,195,247,0.25); }
.anno-list { margin: 6px 0; }
.anno-item {
  padding: 5px 6px;
  margin: 3px 0;
  background: rgba(255,255,255,0.04);
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.anno-item:hover { background: rgba(255,255,255,0.08); }
.anno-type-tag { color: #4fc3f7; font-size: 11px; }
.anno-title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.anno-locked { font-size: 11px; }
.anno-editor { margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px; }
.anno-input, .anno-textarea {
  width: 100%;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 4px;
  color: white;
  padding: 6px 8px;
  font-size: 13px;
  margin-bottom: 6px;
  outline: none;
}
.anno-input:focus, .anno-textarea:focus { border-color: #4fc3f7; }
.anno-textarea { resize: vertical; font-family: inherit; }
.anno-editor-btns { display: flex; gap: 8px; }
.anno-save {
  background: #4fc3f7;
  border: none;
  color: #111;
  padding: 4px 14px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  font-weight: bold;
}
.anno-save:hover { background: #80d8ff; }
.anno-cancel {
  background: none;
  border: 1px solid #555;
  color: #aaa;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}
.anno-cancel:hover { color: white; border-color: #888; }
</style>
