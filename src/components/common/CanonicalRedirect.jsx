import { Navigate, useLocation } from "react-router-dom";

const CanonicalRedirect = ({ to, children }) => {
  const { pathname, search } = useLocation();

  if (pathname === to) return children ?? null;
  return <Navigate replace to={{ pathname: to, search }} />;
};

export default CanonicalRedirect;
