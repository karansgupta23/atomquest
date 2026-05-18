import { CheckInStatus } from '@/lib/progress-scoring';
import { ProgressUpdate } from '@/types';

export function parseEmployeeStatusFromUpdate(
  update?: ProgressUpdate | null
): CheckInStatus {
  if (!update?.managerComment) return 'ON_TRACK';

  try {
    const parsed = JSON.parse(update.managerComment) as { employeeStatus?: CheckInStatus };
    if (
      parsed.employeeStatus === 'NOT_STARTED' ||
      parsed.employeeStatus === 'ON_TRACK' ||
      parsed.employeeStatus === 'COMPLETED'
    ) {
      return parsed.employeeStatus;
    }
  } catch {
    // Legacy plain-text comments
  }

  return 'ON_TRACK';
}
