# Wattr local CAD workspace — dark design contract

Scope: an integrated, dense professional CAD editor (Operate mode), not a marketing page. The existing CAD ribbon, tool tree, geometry viewport, command/status lines and actual property inspector remain functional. The conversation rail belongs to the editor; it does not have an independent light theme.

## Visual foundation

- Inter-first system sans stack, installed fonts only, consistent throughout editor controls and conversations; tabular figures for numeric entries, measurements and machine state. Desktop tool labels 11–12 px, chat 13 px / 1.65 line-height, section hierarchy through weight and spacing rather than uppercase tracking. No private fonts or third-party UI assets incorporated.
- Canvas #141718, base #171A1B, rail #1B1E20, raised #222729, hover #292F31; rules #353C3E, quiet rules #282F31. Foreground #E0E6E4, muted #A8B3B1, dim #83918E. Restrained depth and hairline boundaries, no blue-tinted base surfaces.
- Accent #80C6B7 indicates selection, confirmation and focus; warm hue reserved for live activity/attention, error surface for actionable failures. Real CAD geometry and selected user-provided material colors remain unchanged. Detached preview is translucent teal, not an applied part. Other explicitly selected scene presets remain available.
- Dense ribbon and narrow navigation preserve CAD affordances. Default assistant width 27% (310–390px), drag or Arrow keys resize. Mobile sheet opens independently while drawing controls stay accessible. Native properties view remains available.

## Motion and states

Hover/focus transitions are short and low-key (130 ms ease). Only actual work has the warm, gently breathing activity orb; expanding it shows genuine operations, not fabricated reasoning. Reduced-motion turns off the orb animation and control transitions. Stop, retry, exact-preview approval, save and connection errors retain real state. Keyboard focus uses the same teal accent throughout.

## First run

The local desktop first-use path ultimately needs: clean install and trustworthy signing; clear runner/model availability and size; no login for local editing; deliberate sample or empty design choice; a helpful first conversation without invented geometry; exact preview, Apply, save and reopen; understandable offline/recovery and clean uninstall. Installer/release deliverables are intentionally separate. The current prototype retains the native new-part choice, local model discovery, conversation, and actual exact primitive workflow.

Verification focuses on the full desktop canvas, title/ribbon, model tree, conversation, status and mobile sheet, with actual local inference and CAD operations in smoke tests. It does not imply that every upstream dialog or engineering workflow has been independently audited.
