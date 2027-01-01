import type { PathOutline, PathSummary, SelfLevel } from '@open-lang/shared';
import { useAuth } from '@/auth/auth-context';
import { useSettings } from '@/auth/use-settings';
import { useOutline, usePaths } from './use-catalog';

/** The path of one who has not chosen, when it is there. */
const DEFAULT_SLUG = 'work';

/** The path the Member follows, and how they choose another one. */
export interface ChosenPath {
  /** The paths to choose from, then the ones to dip into. */
  readonly mainPaths: readonly PathSummary[];
  readonly extraPaths: readonly PathSummary[];
  /** None while it loads, when that fails, or when nothing is published. */
  readonly path: PathOutline | undefined;
  readonly isLoading: boolean;
  readonly hasFailed: boolean;
  /** Loads again what failed. */
  readonly retry: () => void;
  /**
   * Whether they have yet to choose one of the paths there are; `path` is the
   * default one till then.
   */
  readonly isUnchosen: boolean;
  /** How well they said they speak, when the questions led to the choice. */
  readonly choose: (slug: string, selfLevel?: SelfLevel) => void;
  /** Whether the last choice is not kept for the next visit. */
  readonly hasSaveFailed: boolean;
}

export function useLearningPath(): ChosenPath {
  const { user } = useAuth();
  const { change, hasSaveFailed } = useSettings();
  const paths = usePaths();
  const mainPaths = (paths.data ?? []).filter(({ kind }) => kind === 'main');
  const pathOf = (slug: string | null | undefined) =>
    mainPaths.find((path) => path.slug === slug);
  const chosen = pathOf(user?.learningPath);
  const shown = chosen ?? pathOf(DEFAULT_SLUG) ?? mainPaths.at(0);
  const outline = useOutline(shown?.slug);
  return {
    mainPaths,
    extraPaths: (paths.data ?? []).filter(({ kind }) => kind === 'extra'),
    path: outline.data ?? undefined,
    isLoading: paths.isLoading || outline.isLoading,
    hasFailed: paths.isError || outline.isError,
    retry: () => {
      void paths.refetch();
      if (outline.isError) void outline.refetch();
    },
    isUnchosen: user !== null && shown !== undefined && chosen === undefined,
    choose: (slug, selfLevel) => {
      change({ learningPath: slug, ...(selfLevel && { selfLevel }) });
    },
    hasSaveFailed,
  };
}
