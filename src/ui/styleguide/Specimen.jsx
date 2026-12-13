const LAYOUTS = {
  row: "flex flex-wrap items-center gap-3",
  stats: "flex flex-wrap items-center gap-x-4 gap-y-2",
  stack: "flex flex-col gap-3",
  tight: "flex flex-col",
  block: "min-w-0",
};

/** A labelled group of examples in the /__ui style guide. */
const Specimen = ({ label, layout = "row", children }) => (
  <div className="flex min-w-0 flex-col gap-2">
    <p className="text-label-md text-on-surface-variant">{label}</p>
    <div className={LAYOUTS[layout]}>{children}</div>
  </div>
);

export default Specimen;
