import {
  DEFAULT_PATH,
  type LearningPath,
  learningPath,
  type LearningPathId,
  type SelfLevel,
} from '@open-lang/shared';
import { useAuth } from '@/auth/auth-context';
import { useSettings } from '@/auth/use-settings';

/** The path the Member follows, and how they choose another one. */
interface ChosenPath {
  readonly path: LearningPath;
  /** Whether they have not chosen yet; `path` is the default one till then. */
  readonly isUnchosen: boolean;
  /** How well they said they speak, when the questions led to the choice. */
  readonly choose: (id: LearningPathId, selfLevel?: SelfLevel) => void;
  /** Whether the last choice is not kept for the next visit. */
  readonly hasSaveFailed: boolean;
}

export function useLearningPath(): ChosenPath {
  const { user } = useAuth();
  const { change, hasSaveFailed } = useSettings();
  return {
    path: learningPath(user?.learningPath ?? DEFAULT_PATH),
    isUnchosen: user !== null && user.learningPath === null,
    choose: (id, selfLevel) => {
      change({ learningPath: id, ...(selfLevel && { selfLevel }) });
    },
    hasSaveFailed,
  };
}
