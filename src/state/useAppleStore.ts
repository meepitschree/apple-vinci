import { create } from 'zustand';
import { goTo, record, redo, startHistory, undo, currentState, type History } from '../lib/history';
import { clampAim, DEFAULT_AIM, type SliceDirection } from '../lib/slice';
import {
  appleReducer,
  initialAppleState,
  type AppleAction,
  type AppleState,
  type Striations,
} from './appleState';
import { describeChange } from './describeChange';

/** Navigate: orbit and zoom only. Select: pick a piece. Slice: aim and make a cut. */
export type Tool = 'navigate' | 'select' | 'slice';

interface AppleStore {
  /** The version of the apple being shown. Every change goes through `dispatch`. */
  state: AppleState;
  dispatch: (action: AppleAction) => void;
  /** Every recorded version, newest last. `state` is always the one at `history.index`. */
  history: History<AppleState>;
  goToVersion: (index: number) => void;
  undo: () => void;
  redo: () => void;

  // Transient UI state below: not recorded in the history.
  /** The piece under the pointer (a fragment mesh name), if any. */
  hovered: string | null;
  setHovered: (piece: string | null) => void;
  /** The piece picked with the select tool. A view choice, so not recorded. */
  selected: string | null;
  setSelected: (piece: string | null) => void;
  tool: Tool;
  setTool: (tool: Tool) => void;
  /** Where the knife is aimed while the slice tool is active. */
  aim: { direction: SliceDirection; offset: number };
  setAimDirection: (direction: SliceDirection) => void;
  setAimOffset: (offset: number) => void;
  nudgeAim: (delta: number) => void;
  /** Whether the knife line is showing: the pointer is over the apple, or keys moved it. */
  aimShown: boolean;
  setAimShown: (shown: boolean) => void;
  /**
   * Bumped by the toolbar's Cut button. The 3D scene owns the camera (lengthwise cuts
   * face the viewer), so it turns the request into an actual cut.
   */
  cutRequest: number;
  requestCut: () => void;
  /** Why the knife can't cut where it's aimed (e.g. "Too close to cut 2"), or null. */
  aimProblem: string | null;
  setAimProblem: (problem: string | null) => void;
  /**
   * Live values while a color picker or slider is being dragged. The 3D view shows them
   * at once; they are recorded (via dispatch) only when the drag ends, as one step.
   */
  preview: { color?: string; striations?: Partial<Striations>; gap?: number } | null;
  setPreview: (preview: AppleStore['preview']) => void;
}

export const useAppleStore = create<AppleStore>()((set) => {
  /** Move through the history and show whatever version it lands on. */
  const travel = (move: (h: History<AppleState>) => History<AppleState>) =>
    set((store) => {
      const history = move(store.history);
      return history === store.history ? store : { history, state: currentState(history) };
    });

  return {
    state: initialAppleState,
    dispatch: (action) =>
      set((store) => {
        const next = appleReducer(store.state, action);
        // Any real change ends a live preview, so a leftover one can't hide it.
        if (next === store.state) return store.preview ? { preview: null } : store;
        const label = describeChange(store.state, next, action);
        return { state: next, history: record(store.history, next, label), preview: null };
      }),
    history: startHistory(initialAppleState, 'Original'),
    goToVersion: (index) => travel((h) => goTo(h, index)),
    undo: () => travel(undo),
    redo: () => travel(redo),

    hovered: null,
    setHovered: (hovered) => set((store) => (store.hovered === hovered ? store : { hovered })),
    selected: null,
    setSelected: (selected) => set((store) => (store.selected === selected ? store : { selected })),
    tool: 'navigate',
    // A selection belongs to the select tool: switching to another tool clears it.
    setTool: (tool) =>
      set((store) => ({ tool, selected: tool === 'select' ? store.selected : null })),
    aim: { direction: 'across', offset: DEFAULT_AIM.across },
    setAimDirection: (direction) => set({ aim: { direction, offset: DEFAULT_AIM[direction] } }),
    setAimOffset: (offset) =>
      set((store) => ({ aim: { ...store.aim, offset: clampAim(store.aim.direction, offset) } })),
    nudgeAim: (delta) =>
      set((store) => ({
        aim: { ...store.aim, offset: clampAim(store.aim.direction, store.aim.offset + delta) },
        aimShown: true,
      })),
    aimShown: false,
    setAimShown: (aimShown) => set((store) => (store.aimShown === aimShown ? store : { aimShown })),
    cutRequest: 0,
    requestCut: () => set((store) => ({ cutRequest: store.cutRequest + 1 })),
    aimProblem: null,
    setAimProblem: (aimProblem) =>
      set((store) => (store.aimProblem === aimProblem ? store : { aimProblem })),
    preview: null,
    setPreview: (preview) => set({ preview }),
  };
});
