import { Prisma } from '@prisma/client';

export async function createNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  title: string,
  message: string,
  type: string,
  actionUrl?: string
) {
  return await tx.notification.create({
    data: {
      userId,
      title,
      message,
      type,
      actionUrl
    }
  });
}
