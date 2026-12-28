/**
 * (T1736) THE SPACE KEY ON EVERY CONTROL, on the web. react-native-web presses on Enter for any role but on Space only for a button, so a
 * round choice, a tick box, a switch, a tab and a menu row did nothing on Space, the key the web's own rules give them. Every press in
 * `ui-native` goes through `Pressable`, which adds this: Space presses, once however long it is held, and the page does not scroll.
 */
import type { SpaceKey } from "./spaceKey";

const TAKES_SPACE = new Set(["radio", "checkbox", "switch", "tab", "menuitem", "togglebutton"]);

export const spaceKey: SpaceKey = ({ role, disabled, onPress, onKeyDown }) => {
  if (!role || !TAKES_SPACE.has(role) || disabled || !onPress) return {};
  return { onKeyDown: (e) => {
    onKeyDown?.(e);
    // a control inside this one answers its own key
    if (e.key !== " " || e.target !== e.currentTarget) return;
    e.preventDefault();
    if (!e.repeat) onPress(e);
  } };
};
