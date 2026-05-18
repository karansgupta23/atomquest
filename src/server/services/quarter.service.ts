import { prisma } from '@/lib/prisma';

export class QuarterService {
  static async lockQuarter(cycle: string) {
    // Locks all active goals in a cycle
    const result = await prisma.goal.updateMany({
      where: { cycle },
      data: { isLocked: true }
    });
    return result;
  }

  static async unlockQuarter(cycle: string) {
    const result = await prisma.goal.updateMany({
      where: { cycle },
      data: { isLocked: false }
    });
    return result;
  }
}
