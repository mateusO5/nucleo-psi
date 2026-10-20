import { beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'

describe('API', () => {
  let app: import('express').Express

  beforeAll(async () => {
    process.env.DATABASE_URL = 'mysql://test:test@localhost:3306/test'
    process.env.JWT_SECRET = 'segredo-de-teste-123456'
    process.env.NODE_ENV = 'test'
    const { createApp } = await import('./app.js')
    app = createApp()
  })

  it('GET /health retorna ok', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })

  it('rota inexistente retorna erro padronizado', async () => {
    const res = await request(app).get('/nao-existe')
    expect(res.status).toBe(404)
    expect(res.body.code).toBe('NOT_FOUND')
  })
})
