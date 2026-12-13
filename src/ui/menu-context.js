import { createContext } from "react";

/** What a MenuItem needs from its Menu: close({ restoreFocus }) after it is chosen. */
export const MenuContext = createContext(null);
