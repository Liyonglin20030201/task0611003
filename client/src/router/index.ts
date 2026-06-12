import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/Login.vue')
    },
    {
      path: '/',
      component: () => import('@/views/Layout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '', name: 'Dashboard', component: () => import('@/views/Dashboard.vue') },
        { path: 'scene', name: 'Scene3D', component: () => import('@/views/Scene3D.vue') },
        { path: 'inspections', name: 'Inspections', component: () => import('@/views/Inspections.vue') },
        { path: 'alerts', name: 'Alerts', component: () => import('@/views/Alerts.vue') },
        { path: 'import', name: 'Import', component: () => import('@/views/Import.vue') },
        { path: 'report', name: 'Report', component: () => import('@/views/Report.vue') },
        { path: 'emergency', name: 'Emergency', component: () => import('@/views/EmergencyView.vue') },
        { path: 'disposal', name: 'Disposal', component: () => import('@/views/DisposalView.vue') },
        { path: 'mobile-inspection', name: 'MobileInspection', component: () => import('@/views/MobileInspectionView.vue') },
        { path: 'event-reports', name: 'EventReports', component: () => import('@/views/EventReportsView.vue') },
        { path: 'admin', name: 'Admin', component: () => import('@/views/Admin.vue'), meta: { requiresRole: 'admin' } }
      ]
    }
  ]
})

router.beforeEach(async (to, _from, next) => {
  const auth = useAuthStore()

  if (to.meta.requiresAuth) {
    if (!auth.isAuthenticated) {
      return next('/login')
    }
    await auth.ensureInitialized()
    if (to.meta.requiresRole && !auth.hasRole(to.meta.requiresRole as string)) {
      return next('/')
    }
  }

  next()
})

export default router
