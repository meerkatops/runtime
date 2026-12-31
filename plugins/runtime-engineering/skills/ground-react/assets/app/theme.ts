"use client";

import { createTheme } from "@mui/material/styles";
import type { PaletteOptions, Theme } from "@mui/material/styles";

// Both schemes share one palette because tokens.css switches the values for dark; `var()` here needs `nativeColor`.
const palette: PaletteOptions = {
  primary: { main: "var(--color-primary)" },
  error: { main: "var(--color-danger)" },
  background: { default: "var(--color-bg)", paper: "var(--color-surface)" },
  text: { primary: "var(--color-text)", secondary: "var(--color-text-muted)" },
  divider: "var(--color-border)",
};

export const theme: Theme = createTheme({
  cssVariables: { nativeColor: true },
  colorSchemes: { light: { palette }, dark: { palette } },
  typography: { fontFamily: "var(--font-body)" },
  spacing: "var(--space-unit)",
  shape: { borderRadius: "var(--radius-unit)" },
});
