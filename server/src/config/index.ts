export default {
  port: Number(process.env.PORT) || 3000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || 'pipeline_inspector',
    user: process.env.DB_USER || 'pipeline',
    password: process.env.DB_PASSWORD || 'pipeline123'
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'pipeline-inspector-secret-key-2024',
    expiresIn: '24h'
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT) || 6379
  },
  upload: {
    maxFileSize: 50 * 1024 * 1024,
    chunkSize: 2 * 1024 * 1024,
    uploadDir: './uploads'
  }
}
