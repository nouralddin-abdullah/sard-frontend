import { createContext } from "react";

/** What a MenuItem needs from its Menu: close({ restoreFocus }) after it is chosen, and `sheet` (shown as a sheet). */
export const MenuContext = createContext(null);
