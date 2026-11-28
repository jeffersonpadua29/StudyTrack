# StudyTrack design system

An academic workspace centered on the student's next action, with a calm indigo identity and restrained course colors.

- Base: #F8F9FC canvas, #FFFFFF surface, #263147 text, #758095 secondary text, #E7EAF1 dividers, #4F46E5 primary action.
- Geist for all type. Page headings 25–28px; section headings 16px; forms/body 14px; compact dashboard supporting text 10–12px. Mobile scales to fit without truncating task names.
- Left-aligned content. Desktop sidebar and two-column dashboard. Task queue before analytics. Narrow screens put attention items before study planning.
- One expressive element: a quiet lilac academic-momentum panel with a completion ring. Remaining panels use borders and minimal shadow.
- Rounded corners: 4px tags, 6px controls, 8–9px panels, 12px dialogs. No decorative motion.
- Icons: Lucide, consistent outline weight. Color is accompanied by labels.
- Dialogs use the native modal dialog focus trap, Escape dismissal, and focus restoration. Visible focus, semantic labels, reduced motion, mobile drawer, and non-drag planner editing.
- Demo labels remain visible. Role-dependent controls reflect frontend permissions only; future Express routes must enforce authorization independently.

The initial skill search returned flat styling but an unsuitable landing-page pattern. The student-dashboard retry found no specific match. Layout follows the supplied brief and general UX guidance, not the unmatched recommendation.
