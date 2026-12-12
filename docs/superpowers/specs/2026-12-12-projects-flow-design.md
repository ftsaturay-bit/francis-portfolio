# Projects section: continue the hero's drawing

## Intent

Scrolling from the hero into Projects should read as one continuous engineering drawing, not as a boxed panel dropped under an open hero. The hero's guide lines and corner crosses carry on down into Projects, and Projects' content snaps to them.

## Goals

- The hero's three vertical guides keep running, unbroken, through the whole Projects section:
  1. **Text edge**: the faint line at `--pad` from the frame's left (`.hero__edge`).
  2. **Photo left**: the photo frame's left edge (`.cline--left`).
  3. **Photo right**: the photo frame's right edge (`.cline--right`).
- Projects loses its outer box (`.frame > section` border). Its title, featured card, filters and grid sit between guide 1 and guide 3.
- The featured card mirrors the hero: text on the left, image on the right, with the image's left edge on guide 2 and its right edge on guide 3.
- Projects' horizontal rules (under the title, above and below the filters) become faint full-width guide lines like `.cline--top`, with a cross wherever one meets a vertical guide.
- The hero's status line drops "PROJECTS 07", since the section title says it right below (`· MNL time · status: building` stays).

## Non-goals

- Experience and Contact stay boxed for now; they get the same treatment later.
- The cards' own inner design (tags, stats, arrow button) is unchanged, apart from the featured card's text/image split.
- No new animation.

## Anti-goals

- Lines that visibly break, jump or double up at the hero/Projects seam.
- Guides that drift out of line with the hero when the window resizes or the nav is pinned open.

## Constraints

- The hero is a 55fr / 45fr grid inside `.frame`; the photo sits 44px in from the 45fr column's start and `--pad` from its end. Projects must compute the same x positions (same grid or the same variables), so the guides line up at every desktop width and with the rail pinned or not.
- Guide lines use `--grid` (`rgb(17 17 17 / 0.1)`); crosses reuse `.cross`.
- The splash and refine-photo effects are untouched.

## Approaches

- **A. Open up Projects (picked).** Remove the box, run the hero's guides through, snap content to them. Most continuous; costs a re-layout of the featured card and grid, and Projects then differs from the still-boxed sections below.
- **B. Keep the box, align it** to the guides, with crosses at its corners. Smaller and consistent with Experience/Contact, but Projects still reads as a separate panel.
- **C. Stitch only the seam**: status line becomes Projects' top rule, guides reach only into the title. Least work; the cards and grid stay unrelated.

Francis picked A for flow over alignment.

## Left to the builder (my calls, flagged)

- **Grid columns**: the regular project grid stays 3 equal columns spanning guide 1 to guide 3; its column gutters are not forced onto guide 2.
- **Where the verticals end**: they stop at the bottom of Projects, with a cross where each meets the top border of Experience.
- **Tablet (≤1100px) and mobile (≤767px)**: the hero changes layout there, so Projects just drops its box and aligns to the text-edge guide; the photo guides don't carry on.
- **How the guides are drawn**: the hero's lines end at the hero's bottom; Projects draws its own matching lines starting at its top, so no element spans both sections.
