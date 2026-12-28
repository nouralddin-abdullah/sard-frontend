// What the visitor's own token says of them, for the page alone: who may do what is the server's to say, at every request.

const ROLE_CLAIMS = ["role", "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
const ID_CLAIMS = ["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier", "sub"];

/** The claims of a token, or {} for none and for one that can't be read. Letters outside ASCII (a name) come out garbled. */
const claimsOf = (token) => {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) ?? {};
  } catch {
    return {};
  }
};

/** Whether the token was given to an admin. False for a guest, and for a token that can't be read. */
export const isAdminToken = (token) => {
  const claims = claimsOf(token);
  return ROLE_CLAIMS.some((claim) => [claims[claim]].flat().includes("Admin"));
};

/** Whose the token is (the member's id), or null for a guest and for a token that can't be read. */
export const userIdOf = (token) => {
  const claims = claimsOf(token);
  return ID_CLAIMS.map((claim) => claims[claim]).find((id) => typeof id === "string") ?? null;
};
