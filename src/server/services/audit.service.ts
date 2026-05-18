import { Prisma } from '@prisma/client';

export async function auditLog(
  tx: Prisma.TransactionClient,
  entityId: string,
  entityType: string,
  action: string,
  actorId: string,
  metadata?: any
) {
  return await tx.auditLog.create({
    data: {
      entityId,
      entityType,
      action,
      actorId,
      metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : null
    }
  });
}
