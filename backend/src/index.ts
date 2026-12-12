import { RadiusApp } from './app.ts';
import { PostgresPersistence } from './db/pg-persistence.ts';
import { seedDemoData } from './db/demo-seed.ts';
import { db } from './db/in-memory-db.ts';

const PORT = parseInt(process.env.PORT || '4000', 10);

async function bootstrap() {
  await PostgresPersistence.init();
  db.setMutationHook(() => PostgresPersistence.scheduleSave());

  if (db.users.size === 0 && process.env.DISABLE_DEMO_SEED !== 'true') {
    seedDemoData();
    await PostgresPersistence.saveNow();
    console.log('🌱 Seeded initial staging demo data');
  }

  const app = new RadiusApp();
  app.listen(PORT, () => {
    console.log(`🚀 Radius Backend API & WebSocket server listening on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});
