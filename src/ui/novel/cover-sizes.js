/**
 * The `sizes` of each place a cover appears (docs/design/web-design-system.md §11.8), so the browser downloads the
 * smallest stored file that is sharp enough.
 */
export const COVER_SIZES = {
  shelf: "(min-width:1024px) 148px, (min-width:768px) 128px, 112px",
  grid: "(min-width:1280px) 160px, (min-width:1024px) 150px, (min-width:768px) 20vw, 30vw",
  row: "64px",
  ranked: "48px",
  hero: "(min-width:1024px) 240px, 144px",
  /** The home's «مميزة اليوم» cards (w-28, md:w-32, lg:w-36). */
  featured: "(min-width:1024px) 144px, (min-width:768px) 128px, 112px",
  /** «مختارات لك»: the tall cover of a group, and the small ones. */
  picksLarge: "(min-width:1024px) 300px, 50vw",
  picksSmall: "(min-width:1024px) 140px, 25vw",
};
