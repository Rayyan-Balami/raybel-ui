/**
 * Semantic icon registry.
 * Only this file talks to the icon library (Remix Icon, remixicon.com).
 * Swap imports here to change libraries later.
 */

import caretDown from "remixicon/icons/Arrows/arrow-down-s-fill.svg?raw";
import arrowLeft from "remixicon/icons/Arrows/arrow-left-line.svg?raw";
import caretLeft from "remixicon/icons/Arrows/arrow-left-s-fill.svg?raw";
import chevronLeft from "remixicon/icons/Arrows/arrow-left-s-line.svg?raw";
import arrowRight from "remixicon/icons/Arrows/arrow-right-line.svg?raw";
import caretRight from "remixicon/icons/Arrows/arrow-right-s-fill.svg?raw";
import chevronRight from "remixicon/icons/Arrows/arrow-right-s-line.svg?raw";
import caretUp from "remixicon/icons/Arrows/arrow-up-s-fill.svg?raw";
import calendar from "remixicon/icons/Business/calendar-line.svg?raw";
import dot from "remixicon/icons/Design/circle-fill.svg?raw";
import panelLeft from "remixicon/icons/Design/layout-left-2-line.svg?raw";
import panelRight from "remixicon/icons/Design/layout-right-2-line.svg?raw";
import terminal from "remixicon/icons/Development/terminal-box-line.svg?raw";
import copy from "remixicon/icons/Document/file-copy-line.svg?raw";
import file from "remixicon/icons/Document/file-line.svg?raw";
import fileText from "remixicon/icons/Document/file-text-line.svg?raw";
import markdown from "remixicon/icons/Document/markdown-line.svg?raw";
import claude from "remixicon/icons/Logos/claude-line.svg?raw";
import github from "remixicon/icons/Logos/github-fill.svg?raw";
import chatgpt from "remixicon/icons/Logos/openai-line.svg?raw";
import fitScreen from "remixicon/icons/Media/fullscreen-line.svg?raw";
import bell from "remixicon/icons/Media/notification-3-line.svg?raw";
import box from "remixicon/icons/Others/box-3-line.svg?raw";
import plus from "remixicon/icons/System/add-line.svg?raw";
import warning from "remixicon/icons/System/alert-line.svg?raw";
import check from "remixicon/icons/System/check-line.svg?raw";
import close from "remixicon/icons/System/close-line.svg?raw";
import info from "remixicon/icons/System/information-line.svg?raw";
import circleNotch from "remixicon/icons/System/loader-4-line.svg?raw";
import lock from "remixicon/icons/System/lock-line.svg?raw";
import dotsThree from "remixicon/icons/System/more-line.svg?raw";
import refresh from "remixicon/icons/System/refresh-line.svg?raw";
import search from "remixicon/icons/System/search-line.svg?raw";
import share from "remixicon/icons/System/share-2-line.svg?raw";
import shield from "remixicon/icons/System/shield-line.svg?raw";
import minus from "remixicon/icons/System/subtract-line.svg?raw";
import zoomIn from "remixicon/icons/System/zoom-in-line.svg?raw";
import zoomOut from "remixicon/icons/System/zoom-out-line.svg?raw";
import user from "remixicon/icons/User & Faces/user-line.svg?raw";
import moon from "remixicon/icons/Weather/moon-line.svg?raw";
import sun from "remixicon/icons/Weather/sun-line.svg?raw";

/** Friendly name → raw 24 × 24 SVG. Add new icons here with plain names. */
export const icons = {
  "arrow-left": arrowLeft,
  "arrow-right": arrowRight,
  bell,
  calendar,
  "caret-down": caretDown,
  "caret-left": caretLeft,
  "caret-right": caretRight,
  "caret-up": caretUp,
  check,
  copy,
  "chevron-left": chevronLeft,
  "chevron-right": chevronRight,
  chatgpt,
  claude,
  close,
  dot,
  file,
  "file-text": fileText,
  box,
  github,
  "dots-three": dotsThree,
  "fit-screen": fitScreen,
  info,
  markdown,
  lock,
  minus,
  moon,
  plus,
  refresh,
  search,
  share,
  shield,
  "panel-left": panelLeft,
  "panel-right": panelRight,
  spinner: circleNotch,
  sun,
  terminal,
  user,
  warning,
  "zoom-in": zoomIn,
  "zoom-out": zoomOut,
} as const;

/** Every name you can pass to <Icon name>. */
export type IconName = keyof typeof icons;
