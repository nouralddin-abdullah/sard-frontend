import Container from "../../ui/Container";

/**
 * The column of a sign-in page (docs/design/web-design-system.md §12, auth): max-w-form; from 768 the page sits in a
 * panel (radius 24, padding 32; `panel`: surface-container-low in dark, surface-container in light, D19), flat on the
 * surface on a phone. `title` is the page's one h1
 * (headline-sm) with `subtitle` under it; a state page (AuthStatus) brings its own. `footer` is the one prompt for the
 * other screen («ليس لديك حساب؟ إنشاء حساب»), at the panel's end.
 */
const AuthPanel = ({ title, subtitle, children, footer }) => (
  <Container width="form" className="pt-6 pb-10 md:pt-10">
    <div className="md:rounded-sheet md:bg-panel md:p-8">
      {title && (
        <div className="mb-8 flex flex-col gap-2 text-center">
          <h1 className="text-headline-sm text-on-surface">{title}</h1>
          {subtitle && <p className="text-body-md text-on-surface-variant">{subtitle}</p>}
        </div>
      )}
      {children}
      {footer && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 text-body-md text-on-surface-variant">
          {footer}
        </div>
      )}
    </div>
  </Container>
);

export default AuthPanel;
