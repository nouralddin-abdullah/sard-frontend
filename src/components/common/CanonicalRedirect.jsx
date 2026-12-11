import { Navigate, useLocation } from "react-router-dom";

// React Router also matches "/about" with its "/about/" route. Compare the actual pathname so the canonical
// route renders its page, while only a different legacy pathname is redirected (with its query intact).
const CanonicalRedirect = ({ to, children }) => {
  const { pathname, search } = useLocation();

  if (pathname === to) return children ?? null;
  return <Navigate replace to={{ pathname: to, search }} />;
};

export default CanonicalRedirect;
