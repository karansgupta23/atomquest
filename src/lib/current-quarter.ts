import { Quarter } from '@/types';

/** Calendar quarter for the current date. */
export function getCurrentQuarter(): Quarter {
  const month = new Date().getMonth();
  if (month < 3) return Quarter.Q1;
  if (month < 6) return Quarter.Q2;
  if (month < 9) return Quarter.Q3;
  return Quarter.Q4;
}

export const QUARTER_OPTIONS: Quarter[] = [
  Quarter.Q1,
  Quarter.Q2,
  Quarter.Q3,
  Quarter.Q4,
];
