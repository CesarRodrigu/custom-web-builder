import { Moon, Sun } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEffect, useState } from "react";

import {
  DARK_THEME_CLASS,
  isTheme,
  THEME_STORAGE_KEY,
  Theme,
} from "@/config/theme";

/** Media query that reports the operating system preference. */
const DARK_SCHEME_QUERY = `(prefers-color-scheme: ${Theme.Dark})`;

/**
 * Reads the stored preference, falling back to following the system.
 * @returns The preference to start from.
 */
function readThemePreference(): Theme {
  if (typeof document === "undefined") return Theme.Light;
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  return isTheme(stored) ? stored : Theme.System;
}

/**
 * Tells whether one preference resolves to the dark palette.
 * @param preference Theme preference selected by the user.
 * @returns Whether the dark palette applies right now.
 */
function isDark(preference: Theme): boolean {
  if (preference === Theme.System) {
    return window.matchMedia(DARK_SCHEME_QUERY).matches;
  }
  return preference === Theme.Dark;
}

/**
 * Theme dropdown of the top bar: renders the sun/moon trigger and applies the
 * selected theme to the document root.
 * @returns The theme toggle markup.
 */
export function ModeToggle() {
  const [theme, setTheme] = useState<Theme>(readThemePreference);

  useEffect(() => {
    document.documentElement.classList[isDark(theme) ? "add" : "remove"](
      DARK_THEME_CLASS,
    );
  }, [theme]);

  /**
   * Stores the preference the bootstrap reads after a client navigation.
   * @param preference Theme chosen in the menu.
   */
  function selectTheme(preference: Theme): void {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
    setTheme(preference);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={buttonVariants({ variant: "outline", size: "icon" })}
      >
        <Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
        <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
        <span className="sr-only">Toggle theme</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => selectTheme(Theme.Light)}>
          Light
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => selectTheme(Theme.Dark)}>
          Dark
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => selectTheme(Theme.System)}>
          System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
