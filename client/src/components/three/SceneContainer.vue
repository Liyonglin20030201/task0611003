<template>
  <div class="scene-container" ref="containerRef" @click="handleClick">
    <div class="scene-overlay-left">
      <LayerPanel />
    </div>
    <div class="fps-counter">FPS: {{ fps }}</div>
    <AlertNotification />
    <div v-if="selectedObject" class="info-popup">
      <div class="info-header">
        <span>{{ selectedObject.label }}</span>
        <button class="close-btn" @click="selectedObject = null">×</button>
      </div>
      <div class="info-body">
        <p v-for="(val, key) in selectedObject.props" :key="key">{{ key }}: {{ val }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import * as THREE from 'three'
import axios from 'axios'
import { useThreeScene } from '@/composables/useThreeScene'
import { useWebSocket } from '@/composables/useWebSocket'
import { useLayerStore } from '@/stores/layers'
import { useAlertStore } from '@/stores/alerts'
import { useAnnotationStore } from '@/stores/annotations'
import LayerPanel from '@/components/map/LayerPanel.vue'
import AlertNotification from '@/components/three/AlertNotification.vue'

interface PipelineData {
  id: string
  layerId: string
  name: string
  diameter: number
  status: string
  pathPoints: { x: number; y: number; z: number }[]
  layerType: string
  layerColor: string
  layerName: string
}

interface SensorData {
  id: string
  name: string
  type: string
  position: { x: number; y: number; z: number }
  unit: string
  status: string
}

const containerRef = ref<HTMLElement | null>(null)
const { scene, camera, fps, raycast } = useThreeScene(containerRef)
const { connect, on } = useWebSocket()
const layerStore = useLayerStore()
const alertStore = useAlertStore()
const annotationStore = useAnnotationStore()

const pipelineGroups = new Map<string, THREE.Group>()
const sensorMeshes: THREE.Mesh[] = []
const selectedObject = ref<{ label: string; props: Record<string, string> } | null>(null)

const LAYER_COLORS: Record<string, number> = {
  water: 0x2196f3,
  gas: 0xffc107,
  sewage: 0x795548,
  drainage: 0x4caf50,
  telecom: 0x9c27b0
}

function createPipelineMesh(pipeline: PipelineData): THREE.Mesh {
  const points = pipeline.pathPoints.map(p => new THREE.Vector3(p.x, p.y, p.z))
  if (points.length < 2) return new THREE.Mesh()
  const curve = new THREE.CatmullRomCurve3(points)
  const camDist = camera.position.distanceTo(points[0])
  const segments = camDist > 100 ? 6 : camDist > 40 ? 14 : 24

  const geometry = new THREE.TubeGeometry(curve, segments, pipeline.diameter / 2, 8, false)
  const color = LAYER_COLORS[pipeline.layerType] || 0xcccccc
  const material = new THREE.MeshPhongMaterial({
    color,
    transparent: true,
    opacity: 0.85,
    shininess: 60
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.userData = { type: 'pipeline', id: pipeline.id, name: pipeline.name, layerType: pipeline.layerType, diameter: pipeline.diameter, status: pipeline.status }
  mesh.castShadow = true
  return mesh
}

function createSensorMesh(sensor: SensorData): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(0.6, 16, 16)
  const isOnline = sensor.status === 'online'
  const material = new THREE.MeshPhongMaterial({
    color: isOnline ? 0x00e676 : 0xff5252,
    emissive: isOnline ? 0x003d00 : 0x3d0000,
    emissiveIntensity: 0.4
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(sensor.position.x, sensor.position.y + 0.6, sensor.position.z)
  mesh.userData = { type: 'sensor', id: sensor.id, name: sensor.name, sensorType: sensor.type, unit: sensor.unit, status: sensor.status }
  return mesh
}

function createAlertPulse(position: { x: number; y: number; z: number }, level: string) {
  const colors: Record<string, number> = { warning: 0xff9800, critical: 0xf44336, emergency: 0x9c27b0, info: 0x2196f3 }
  const geometry = new THREE.TorusGeometry(1.2, 0.15, 8, 32)
  const material = new THREE.MeshBasicMaterial({ color: colors[level] || 0xff0000, transparent: true, opacity: 0.9 })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(position.x, position.y + 1.5, position.z)
  mesh.rotation.x = Math.PI / 2
  scene.add(mesh)

  let elapsed = 0
  function pulse() {
    elapsed += 0.05
    const s = 1 + Math.sin(elapsed * 3) * 0.3
    mesh.scale.set(s, s, 1)
    material.opacity = 0.5 + Math.sin(elapsed * 4) * 0.4
    if (mesh.parent) requestAnimationFrame(pulse)
  }
  pulse()
}

async function loadPipelines() {
  try {
    const res = await axios.get('/api/pipelines')
    const pipelines: PipelineData[] = res.data.data || []

    for (const type of Object.keys(LAYER_COLORS)) {
      const group = new THREE.Group()
      group.name = `layer_${type}`
      scene.add(group)
      pipelineGroups.set(type, group)
    }

    for (const p of pipelines) {
      const group = pipelineGroups.get(p.layerType)
      if (group && p.pathPoints?.length >= 2) {
        group.add(createPipelineMesh(p))
      }
    }
  } catch (e) {
    console.warn('Failed to load pipelines:', e)
  }
}

async function loadSensors() {
  try {
    const res = await axios.get('/api/sensors')
    const sensors: SensorData[] = res.data || []
    for (const s of sensors) {
      if (s.position) {
        const mesh = createSensorMesh(s)
        scene.add(mesh)
        sensorMeshes.push(mesh)
      }
    }
  } catch (e) {
    console.warn('Failed to load sensors:', e)
  }
}

async function loadActiveAlerts() {
  try {
    await alertStore.fetchActiveAlerts()
    for (const alert of alertStore.activeAlerts) {
      if (alert.position) createAlertPulse(alert.position, alert.level)
    }
  } catch {}
}

watch(() => layerStore.layers, (layers) => {
  for (const layer of layers) {
    const group = pipelineGroups.get(layer.type)
    if (group) group.visible = layer.visible
  }
}, { deep: true })

function handleClick(event: MouseEvent) {
  const allObjects = [...sensorMeshes, ...Array.from(pipelineGroups.values()).flatMap(g => g.children)]
  const intersects = raycast(event, allObjects)
  if (intersects.length > 0) {
    const ud = intersects[0].object.userData
    if (ud.type === 'sensor') {
      selectedObject.value = {
        label: `传感器: ${ud.name}`,
        props: { '类型': ud.sensorType, '状态': ud.status, '单位': ud.unit || '-' }
      }
    } else if (ud.type === 'pipeline') {
      selectedObject.value = {
        label: `管线: ${ud.name || ud.id}`,
        props: { '类型': ud.layerType, '管径': `${ud.diameter}m`, '状态': ud.status }
      }
    }
  } else {
    selectedObject.value = null
  }
}

onMounted(async () => {
  await layerStore.fetchLayers()
  await loadPipelines()
  await loadSensors()
  await loadActiveAlerts()

  const socket = connect()
  if (socket) {
    socket.emit('join:scene')
    on('alert:new', (data: any) => {
      alertStore.addRealtimeAlert(data)
      if (data.position) createAlertPulse(data.position, data.level)
    })
    on('alert:update', (data: any) => {
      alertStore.updateAlertStatus(data.id, data.status)
    })
    on('annotation:update', (data: any) => {
      annotationStore.handleRemoteUpdate(data.action, data.annotation)
    })
  }
})
</script>

<style scoped>
.scene-container {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}
.scene-overlay-left {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 10;
}
.fps-counter {
  position: absolute;
  top: 12px;
  right: 12px;
  background: rgba(0,0,0,0.75);
  color: #0f0;
  padding: 4px 10px;
  border-radius: 4px;
  font-family: monospace;
  font-size: 12px;
  z-index: 10;
}
.info-popup {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0,0,0,0.88);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 8px;
  padding: 12px 16px;
  color: white;
  min-width: 200px;
  z-index: 12;
}
.info-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: bold;
  margin-bottom: 6px;
}
.info-body p { margin: 3px 0; font-size: 13px; color: #ccc; }
.close-btn { background: none; border: none; color: #888; font-size: 18px; cursor: pointer; line-height: 1; }
.close-btn:hover { color: white; }
</style>
