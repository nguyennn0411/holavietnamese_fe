import { createContext, useContext } from 'react';

const DEFAULT_LEARNER_LEVEL_STATE = Object.freeze({
  learnerLevel: null,
  levelLoaded: false,
  provided: false,
});

export const LearnerLevelContext = createContext(DEFAULT_LEARNER_LEVEL_STATE);

export function useLearnerLevel() {
  return useContext(LearnerLevelContext);
}
