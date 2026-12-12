# Map content also as lists: A20 and A21

**A20. Every fact on a map is also in a list.**
- Each map layer a person can turn on has a list or table of the same records, under the same filters. For example hydrants, vehicles, stations, closures and routes.
- The list is reachable from the map by keyboard, and choosing a row selects the same feature on the map, and back.
- The list is the map's text alternative (1.1.1, https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html). Its structure is real table or list markup (1.3.1, https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html).
- A value the map shows only by symbol or color, such as a hydrant's class or flow in gpm, is a column in the list. A5 holds on the map as well.
- Distances and flows are in imperial units, the unit in the column name.

**A21. Every map action works without the map gestures.**
- Pan, zoom, select and measure each have a named control or keyboard path, so dragging is never the only way (2.5.7, https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html; 2.1.1, https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html).
- Map buttons meet A6 against the map beneath them, in both themes. A translucent button is measured over the busiest map ground it can sit on.
- A map is two-dimensional content, so A8's reflow exception covers the map itself and never the panels around it (https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).
