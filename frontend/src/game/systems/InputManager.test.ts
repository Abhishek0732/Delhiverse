import { describe, expect, it, vi } from 'vitest';
import { InputManager, isEditableTarget } from './InputManager';

describe('isEditableTarget', () => {
  it('detects form inputs, textareas, selects, and contentEditable elements', () => {
    expect(isEditableTarget({ tagName: 'input' })).toBe(true);
    expect(isEditableTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isEditableTarget({ tagName: 'SELECT' })).toBe(true);
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: 'CANVAS' })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe('InputManager', () => {
  it('clears held keys and stops horn when paused or cleared', () => {
    const input = new InputManager();
    const onHornStart = vi.fn();
    const onHornStop = vi.fn();
    input.setHotkeys({ onHornStart, onHornStop });

    input.processKeyDown({ code: 'KeyW' });
    input.processKeyDown({ code: 'KeyH' });
    expect(onHornStart).toHaveBeenCalledTimes(1);
    expect(input.getSnapshot().forward).toBe(true);

    input.setPaused(true);
    expect(onHornStop).toHaveBeenCalledTimes(1);
    expect(input.getSnapshot().forward).toBe(false);

    input.setPaused(false);
    expect(input.getSnapshot().forward).toBe(false);
  });

  it('ignores gameplay movement and hotkeys when an editable element has focus', () => {
    const input = new InputManager();
    const onCycleTime = vi.fn();
    input.setHotkeys({ onCycleTime });

    input.processKeyDown({ code: 'KeyW' }, { tagName: 'INPUT' });
    input.processKeyDown({ code: 'KeyT' }, { tagName: 'TEXTAREA' });

    expect(input.getSnapshot().forward).toBe(false);
    expect(onCycleTime).not.toHaveBeenCalled();
  });

  it('debounces Escape immediately after pointer-lock exit and prevents button Space activation', () => {
    const input = new InputManager();
    const onTogglePause = vi.fn();
    const onToggleDebug = vi.fn();
    input.setHotkeys({ onTogglePause, onToggleDebug });

    input.notifyPointerUnlocked(1000);
    input.processKeyDown({ code: 'Escape' }, null, 1050);
    expect(onTogglePause).not.toHaveBeenCalled();

    input.processKeyDown({ code: 'Escape' }, null, 1250);
    expect(onTogglePause).toHaveBeenCalledTimes(1);

    const preventDefault = vi.fn();
    input.processKeyDown({ code: 'Space', target: { tagName: 'BUTTON' }, preventDefault }, null, 1300);
    expect(preventDefault).toHaveBeenCalledTimes(1);

    const f3Prevent = vi.fn();
    input.processKeyDown({ code: 'F3', preventDefault: f3Prevent }, null, 1310);
    expect(f3Prevent).toHaveBeenCalledTimes(1);
    expect(onToggleDebug).toHaveBeenCalledTimes(1);
  });

  it('supports virtual touch axes, directional overrides, actions, horn, look deltas, and clears them on pause', () => {
    const input = new InputManager();
    const onHornStart = vi.fn();
    const onHornStop = vi.fn();
    input.setHotkeys({ onHornStart, onHornStop });

    input.setTouchAxes(0.5, 0.75);
    let snap = input.getSnapshot();
    expect(snap.moveX).toBeCloseTo(0.5, 5);
    expect(snap.moveY).toBeCloseTo(0.75, 5);
    expect(snap.forward).toBe(true);
    expect(snap.right).toBe(true);
    expect(snap.backward).toBe(false);
    expect(snap.left).toBe(false);

    input.setTouchDirectional('backward', true);
    input.triggerAction('interact');
    input.triggerAction('reset');
    snap = input.getSnapshot();
    expect(snap.backward).toBe(true);
    expect(snap.interact).toBe(true);
    expect(snap.reset).toBe(true);

    input.setTouchHorn(true);
    expect(onHornStart).toHaveBeenCalledTimes(1);
    input.setTouchHorn(false);
    expect(onHornStop).toHaveBeenCalledTimes(1);

    input.addTouchLookDelta(12, -8);
    input.addTouchZoom(2.5);
    expect(input.consumeLookDelta()).toEqual({ dx: 12, dy: -8, zoom: 2.5 });

    input.setTouchHorn(true);
    input.setPaused(true);
    snap = input.getSnapshot();
    expect(snap.moveX).toBe(0);
    expect(snap.moveY).toBe(0);
    expect(snap.forward).toBe(false);
    expect(snap.backward).toBe(false);
    expect(onHornStop).toHaveBeenCalledTimes(2);
  });

  it('persists toggle sprint across pause/unpause, auto-runs forward when idle, and yields to manual input', () => {
    const input = new InputManager();
    input.setTouchSprintEnabled(true);
    let snap = input.getSnapshot();
    expect(snap.sprint).toBe(true);
    expect(snap.forward).toBe(true);
    expect(snap.moveY).toBe(1);

    input.setTouchAxes(0.6, -0.5);
    snap = input.getSnapshot();
    expect(snap.sprint).toBe(true);
    expect(snap.moveX).toBeCloseTo(0.6, 5);
    expect(snap.moveY).toBeCloseTo(-0.5, 5);

    input.setPaused(true);
    snap = input.getSnapshot();
    expect(snap.sprint).toBe(false);
    expect(snap.forward).toBe(false);

    input.setPaused(false);
    expect(input.isTouchSprintEnabled()).toBe(true);
    snap = input.getSnapshot();
    expect(snap.sprint).toBe(true);
    expect(snap.forward).toBe(true);
    expect(snap.moveY).toBe(1);

    input.setTouchSprintEnabled(false);
    snap = input.getSnapshot();
    expect(snap.sprint).toBe(false);
    expect(snap.forward).toBe(false);
    expect(snap.moveY).toBe(0);
  });
});
