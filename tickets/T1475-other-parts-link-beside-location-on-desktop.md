# T1475 — Desktop: "Other parts of this water" link sits beside the location line, not under it

Status: DONE — 1.0.1 (#1033: 0fe0ad193): on a wide screen the link sits at the right end of the location's row; it wraps under the location when they do not fit; the phone is unchanged

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1475 | Desktop: "Other parts" link beside the location line, not under it | DONE | 0fe0ad193 | — |

Source: owner 2026-12-09, web desktop screenshot of Coquitlam River (`T1475-files/desktop-coquitlam-header.png`).
The location line ("From the Mary Hill Bypass Bridge up to the Lougheed Highway Bridge") is short and the link
"Other parts of this water have different rules ›" (T1140) wraps onto its own line under it, which leaves empty space
on the right and makes the header taller.

## Work
On a wide screen, put the link on the same line as the location, at the right end. When the two do not fit on one
line (a long location, a narrow window, the phone), the link stays on its own line under the location, as today.
Code: `app/packages/ui-native/src/regs/RegsHeader.tsx` (the T1140 line, ~L96 and ~L239). Load the ui-change skill
(AGENTS 34c); web first (owner rule: proposals web first), then check the phone is unchanged. Size: S.
