// Runs before any test module (and therefore before src/config/env.ts is evaluated).
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://app:app@localhost:5432/booking_test';
process.env.DATABASE_SSL = 'false';
process.env.JWT_ACCESS_SECRET = 'test-secret-test-secret-test-secret-test-secret';
process.env.BCRYPT_COST = '4';
process.env.DB_POOL_MAX = '60';
process.env.CORS_ORIGINS = 'http://localhost:5173';
