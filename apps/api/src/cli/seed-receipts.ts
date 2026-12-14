/**
 * Redraws the dev seed's sample receipts in the current design: voids the ones earlier seed runs attached (receipts are
 * never deleted) and attaches new ones. Touches nothing else and needs no test accounts. Dev only: refuses a live Clerk
 * key or NODE_ENV=production.
 *
 *   pnpm --filter @truhost/api seed:receipts
 */
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { FILE_STORAGE, type FileStorage } from '../files/storage.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertDevEnvironment, refreshSampleReceipts } from '../dev-seed/test-accounts.js';

assertDevEnvironment(process.env);
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
try {
  const { voided, attached } = await refreshSampleReceipts(app.get(PrismaService), app.get<FileStorage>(FILE_STORAGE));
  console.log(`• voided ${voided} old sample receipts`);
  console.log(`• attached new sample receipts to ${attached} expenses`);
} finally {
  await app.close();
}
