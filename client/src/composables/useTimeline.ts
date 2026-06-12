import { ref } from 'vue'
import axios from 'axios'

interface Snapshot {
  id: string
  timestamp: string
  type: string
  stateData: Record<string, unknown>
}

export function useTimeline() {
  const snapshots = ref<Snapshot[]>([])
  const currentIndex = ref(0)
  const playing = ref(false)
  const playbackSpeed = ref(1)
  let intervalId: ReturnType<typeof setInterval> | null = null

  async function loadSnapshots(startTime?: string, endTime?: string) {
    try {
      const res = await axios.get('/api/snapshots', { params: { startTime, endTime } })
      snapshots.value = res.data || []
      currentIndex.value = 0
    } catch {
      snapshots.value = []
    }
  }

  function play() {
    if (snapshots.value.length === 0) return
    playing.value = true
    intervalId = setInterval(() => {
      if (currentIndex.value < snapshots.value.length - 1) {
        currentIndex.value++
      } else {
        stop()
      }
    }, 1000 / playbackSpeed.value)
  }

  function stop() {
    playing.value = false
    if (intervalId) {
      clearInterval(intervalId)
      intervalId = null
    }
  }

  function seekTo(index: number) {
    currentIndex.value = Math.max(0, Math.min(index, snapshots.value.length - 1))
  }

  function setSpeed(speed: number) {
    playbackSpeed.value = speed
    if (playing.value) {
      stop()
      play()
    }
  }

  function getCurrentSnapshot(): Snapshot | null {
    return snapshots.value[currentIndex.value] || null
  }

  return { snapshots, currentIndex, playing, playbackSpeed, loadSnapshots, play, stop, seekTo, setSpeed, getCurrentSnapshot }
}
