/**
 * Context chia sẻ trình độ hiện tại của học viên cho các trang con (do MainLayout cung cấp).
 */
import { createContext, useContext } from 'react';

const DEFAULT_LEARNER_LEVEL_STATE = Object.freeze({
  learnerLevel: null,
  levelLoaded: false,
  provided: false,
});

export const LearnerLevelContext = createContext(DEFAULT_LEARNER_LEVEL_STATE);

// Hook đọc trình độ học viên từ context.
export function useLearnerLevel() {
  return useContext(LearnerLevelContext);
}
