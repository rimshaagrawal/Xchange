import { createContext, useContext } from 'react';

export type MotionPreferences = { motion: boolean; finePointer: boolean };
export const MotionContext = createContext<MotionPreferences>({ motion: false, finePointer: false });

export function useMotionPreferences() {
  return useContext(MotionContext);
}
