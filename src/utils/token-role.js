// What the visitor's own token says of them, for the words of a page alone: who may do what is the server's to say, at
// every request.

const ROLE_CLAIMS = ["role", "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];

/** Whether the token was given to an admin. False for a guest, and for a token that can't be read. */
export const isAdminToken = (token) => {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    // Letters outside ASCII (a name) come out garbled, which the role doesn't mind.
    const claims = JSON.parse(atob(payload));
    return ROLE_CLAIMS.some((claim) => [claims[claim]].flat().includes("Admin"));
  } catch {
    return false;
  }
};
