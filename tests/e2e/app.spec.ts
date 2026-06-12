import { test, expect } from '@playwright/test'

test.describe('Pipeline Inspector E2E', () => {
  test('should show login page', async ({ page }) => {
    await page.goto('http://localhost:5173/login')
    await expect(page.locator('h2')).toContainText('地下管网巡检系统')
  })

  test('should login successfully', async ({ page }) => {
    await page.goto('http://localhost:5173/login')
    await page.fill('input[placeholder="用户名"]', 'admin')
    await page.fill('input[placeholder="密码"]', 'admin123')
    await page.click('button:has-text("登录")')
    await expect(page).toHaveURL('http://localhost:5173/')
  })

  test('should navigate to 3D scene', async ({ page }) => {
    await page.goto('http://localhost:5173/login')
    await page.fill('input[placeholder="用户名"]', 'admin')
    await page.fill('input[placeholder="密码"]', 'admin123')
    await page.click('button:has-text("登录")')
    await page.click('a:has-text("三维场景")')
    await expect(page).toHaveURL('http://localhost:5173/scene')
    await expect(page.locator('.scene-container')).toBeVisible()
  })

  test('should display layer controls', async ({ page }) => {
    await page.goto('http://localhost:5173/login')
    await page.fill('input[placeholder="用户名"]', 'admin')
    await page.fill('input[placeholder="密码"]', 'admin123')
    await page.click('button:has-text("登录")')
    await page.click('a:has-text("三维场景")')
    await expect(page.locator('.layer-panel')).toBeVisible()
    await expect(page.locator('.layer-panel')).toContainText('图层控制')
  })

  test('should show alerts page', async ({ page }) => {
    await page.goto('http://localhost:5173/login')
    await page.fill('input[placeholder="用户名"]', 'admin')
    await page.fill('input[placeholder="密码"]', 'admin123')
    await page.click('button:has-text("登录")')
    await page.click('a:has-text("告警中心")')
    await expect(page).toHaveURL('http://localhost:5173/alerts')
  })

  test('should show admin page for admin user', async ({ page }) => {
    await page.goto('http://localhost:5173/login')
    await page.fill('input[placeholder="用户名"]', 'admin')
    await page.fill('input[placeholder="密码"]', 'admin123')
    await page.click('button:has-text("登录")')
    await page.click('a:has-text("系统管理")')
    await expect(page).toHaveURL('http://localhost:5173/admin')
  })
})
