import { createTheme } from "@mui/material/styles";
const notch = (color) => ({ "& .MuiOutlinedInput-notchedOutline": { borderColor: color, borderWidth: 1 } });
const lit = { backgroundColor: "var(--bg-active)" };
const chosen = { backgroundColor: "var(--accent-sub-soft)" };
export const uiTheme = createTheme({
    motion: { reducedMotion: "system" },
    typography: { fontFamily: "var(--font-display)" },
    components: {
        MuiButtonBase: { defaultProps: { disableRipple: true } },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    height: 36, width: "100%", minWidth: 0, borderRadius: 8, background: "var(--bg-field)", color: "var(--text-strong)",
                    font: "400 14px/20px var(--font-display)",
                    ...notch("var(--border-line-strong)"),
                    "&:hover": notch("var(--text-faint)"),
                    "&.Mui-focused": notch("var(--border-focus)"),
                },
            },
        },
        MuiSelect: {
            styleOverrides: {
                select: {
                    "&&&&": { display: "block", boxSizing: "border-box", height: "100%", minHeight: 0, padding: "8px 29px 8px 10px", borderRadius: 8 },
                    "&:focus-visible": { outline: "2px solid var(--border-focus)", outlineOffset: -1 },
                    "& .pick-value": { display: "flex", alignItems: "baseline", minWidth: 0 },
                    "& .pick-name, & .pick-hint": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
                    "& .pick-name": { minWidth: 0 },
                    "& .pick-hint": { flex: "none", maxWidth: "50%", whiteSpace: "pre", color: "var(--text-mid)" },
                },
                icon: { top: 9, right: 6, width: 18, height: 18, display: "flex", color: "var(--text-mid)", "& .sym": { width: 18, height: 18 } },
            },
        },
        MuiMenu: {
            styleOverrides: {
                paper: {
                    marginTop: 4, maxHeight: "min(360px, calc(100% - 32px))", maxWidth: "min(360px, calc(100vw - 32px))",
                    background: "var(--bg-elevated)", color: "var(--text-strong)", border: "1px solid var(--border-line-strong)", borderRadius: 8,
                    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
                },
                list: { paddingTop: 4, paddingBottom: 4 },
            },
        },
        MuiMenuItem: {
            styleOverrides: {
                root: {
                    display: "block", padding: "6px 9px", font: "400 14px/20px var(--font-display)", whiteSpace: "normal", overflowWrap: "anywhere",
                    "@media (min-width: 0px)": { minHeight: 32 },
                    "& .tb-faint": { whiteSpace: "pre-wrap" },
                    "&:hover": lit,
                    "&.Mui-focusVisible": { ...lit, outline: "2px solid var(--border-focus)", outlineOffset: -2 },
                    "&.Mui-selected": { ...chosen, boxShadow: "inset 2px 0 0 var(--accent-sub)", "& .tb-faint": { color: "var(--text-mid)" } },
                    "&.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": chosen,
                },
            },
        },
    },
});
//# sourceMappingURL=ui-theme.js.map