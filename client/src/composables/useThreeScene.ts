import { ref, shallowRef, onMounted, onBeforeUnmount, type Ref } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export function useThreeScene(containerRef: Ref<HTMLElement | null>) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000)
  const renderer = shallowRef<THREE.WebGLRenderer | null>(null)
  const controls = shallowRef<OrbitControls | null>(null)
  const raycaster = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  let animationId = 0
  let frameCount = 0
  let lastFpsTime = Date.now()
  const fps = ref(0)

  scene.background = new THREE.Color(0x1a1a2e)
  scene.fog = new THREE.Fog(0x1a1a2e, 200, 800)

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6)
  scene.add(ambientLight)

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8)
  directionalLight.position.set(50, 100, 50)
  directionalLight.castShadow = true
  scene.add(directionalLight)

  const groundGrid = new THREE.GridHelper(500, 50, 0x444444, 0x333333)
  scene.add(groundGrid)

  const groundGeometry = new THREE.PlaneGeometry(500, 500)
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x2d2d44,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide
  })
  const ground = new THREE.Mesh(groundGeometry, groundMaterial)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.01
  scene.add(ground)

  camera.position.set(60, 40, 60)
  camera.lookAt(25, -3, 0)

  function init() {
    if (!containerRef.value) return

    const w = containerRef.value.clientWidth
    const h = containerRef.value.clientHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()

    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    r.setSize(w, h)
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFSoftShadowMap
    containerRef.value.appendChild(r.domElement)
    renderer.value = r

    const ctrl = new OrbitControls(camera, r.domElement)
    ctrl.enableDamping = true
    ctrl.dampingFactor = 0.05
    ctrl.maxPolarAngle = Math.PI * 0.85
    ctrl.minDistance = 5
    ctrl.maxDistance = 500
    ctrl.target.set(25, -3, 0)
    controls.value = ctrl

    animate()
    window.addEventListener('resize', onResize)
  }

  function animate() {
    animationId = requestAnimationFrame(animate)
    controls.value?.update()
    renderer.value?.render(scene, camera)

    frameCount++
    const now = Date.now()
    if (now - lastFpsTime >= 1000) {
      fps.value = frameCount
      frameCount = 0
      lastFpsTime = now
    }
  }

  function onResize() {
    if (!containerRef.value || !renderer.value) return
    const w = containerRef.value.clientWidth
    const h = containerRef.value.clientHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.value.setSize(w, h)
  }

  function raycast(event: MouseEvent, objects: THREE.Object3D[]): THREE.Intersection[] {
    if (!containerRef.value) return []
    const rect = containerRef.value.getBoundingClientRect()
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(mouse, camera)
    return raycaster.intersectObjects(objects, true)
  }

  function dispose() {
    cancelAnimationFrame(animationId)
    window.removeEventListener('resize', onResize)
    renderer.value?.dispose()
    controls.value?.dispose()
    scene.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose())
        } else {
          child.material.dispose()
        }
      }
    })
  }

  onMounted(init)
  onBeforeUnmount(dispose)

  return { scene, camera, renderer, controls, fps, raycast, dispose }
}
