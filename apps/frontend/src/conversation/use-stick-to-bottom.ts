import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/** How far above its bottom a box can be scrolled and still be at the bottom. */
const AT_BOTTOM_PIXELS = 24;

/**
 * Keeps a scrolling box on its newest content, like a chat. Attach `ref` to
 * the box. It follows the bottom until a scroll leaves it more than 24px
 * above the bottom: the Member scrolled up to read, and the view stays where
 * they put it, however much arrives. Scrolling back to the bottom, or
 * `scrollToBottom`, follows again.
 *
 * `changeKey` is what changes when there is new content: the box goes to the
 * bottom whenever it changes, while following. A box that is not `isShown`,
 * for instance hidden by a layout, cannot scroll; it goes to the bottom when
 * it is shown, if it is following. `isAtBottom` says whether the box is
 * following, for a button that scrolls back down.
 */
export function useStickToBottom(
  changeKey: unknown,
  isShown: boolean,
): {
  readonly ref: RefObject<HTMLDivElement | null>;
  readonly isAtBottom: boolean;
  readonly scrollToBottom: () => void;
} {
  const ref = useRef<HTMLDivElement>(null);
  // Read when the content changes, which can be before a render shows a scroll
  // that just happened, so it is a ref that the scroll updates at once.
  const isFollowing = useRef(true);
  const [isAtBottom, setIsAtBottom] = useState(true);

  useEffect(() => {
    const box = ref.current;
    if (box === null) {
      return;
    }
    let { clientHeight, clientWidth } = box;
    const onScroll = () => {
      // The box changed size, as when a phone is turned: nobody scrolled.
      const isLaidOut = clientHeight > 0 && box.clientHeight > 0;
      if (
        isLaidOut &&
        (box.clientHeight !== clientHeight || box.clientWidth !== clientWidth)
      ) {
        onResize();
        return;
      }
      ({ clientHeight, clientWidth } = box);
      const distanceFromBottom =
        box.scrollHeight - box.scrollTop - box.clientHeight;
      const isNowAtBottom = distanceFromBottom <= AT_BOTTOM_PIXELS;
      isFollowing.current = isNowAtBottom;
      setIsAtBottom(isNowAtBottom);
    };
    const onResize = () => {
      ({ clientHeight, clientWidth } = box);
      if (isFollowing.current) box.scrollTop = box.scrollHeight;
    };
    const sizes = new ResizeObserver(onResize);
    sizes.observe(box);
    box.addEventListener('scroll', onScroll);
    return () => {
      sizes.disconnect();
      box.removeEventListener('scroll', onScroll);
    };
  }, []);

  // A layout effect, so the scroll happens in the same task that puts the new
  // content in the DOM. A passive effect can run after the browser has fired
  // the scroll event of the scroll before, which then reads the new content as
  // distance from the bottom and stops following, and after it has painted the
  // new line below the fold.
  useLayoutEffect(() => {
    const box = ref.current;
    if (box !== null && isShown && isFollowing.current) {
      box.scrollTop = box.scrollHeight;
    }
  }, [changeKey, isShown]);

  const scrollToBottom = useCallback(() => {
    const box = ref.current;
    if (box === null) {
      return;
    }
    box.scrollTop = box.scrollHeight;
    isFollowing.current = true;
    setIsAtBottom(true);
  }, []);

  return { ref, isAtBottom, scrollToBottom };
}
