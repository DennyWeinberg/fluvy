![Alerts as tiles, chips, rows under a head, and a banner](../images/1.9/alerts-tiles-chips-banner-rows.webp)

Each alert is one line: a ready-made `preset`, or a matcher of your own. That one line drives its count, its list in the
sheet and its buttons.

```yaml
type: custom:fluvy-alerts-card
alerts:
  - preset: unavailable
    domain: light          # a preset narrowed to the lights
    name: Lights unavailable
  - preset: low_battery
  - preset: open
    for: { minutes: 15 }   # only once open for 15 minutes
  - preset: errors
  - preset: updates
```

- **Presets**: `low_battery`, `unavailable`, `open`, `unlocked`, `hazards`, `errors`, `updates`, `lights_on`,
  `ha_alerts` (Home Assistant's `alert` entities), `repairs` (for administrators), `notifications` (Home Assistant's
  notifications, as its bell lists them).
- **Notifications**: a row each, with Dismiss; a tap opens the whole message, and Dismiss all clears the ones the alert
  lists. `notification_id: washer_*` keeps one automation's; `split: true` gives each its own tile.

![Home Assistant's notifications in the Alerts card. In light, a card with Notifications, 5, and Updates, 3, and under it one notification opened in its sheet, Nightly backup to the NAS failed, with Dismiss and Close. In dark, the notifications sheet, each with its message, its age and Dismiss, then Snooze and Dismiss all](../images/1.28/alerts-notifications.webp)

- **Waiting**: `unavailable` and `open` show after five minutes, `unlocked` after ten. `for` sets your own; `for: 0`
  shows at once.
- **Your own matcher** (`preset: custom`, or no `preset`): ids, `entity_id` patterns, `domain`, `device_class`,
  `integration`, `area`, `floor`, `label`, `device`, `state`, `above`, `below`, `attribute`, `for` …; `conditions` take
  Home Assistant's visibility shapes.
- **Leaving things out**: `exclude` never counts these entities (ids, patterns or clauses); `exclude_device` never
  counts any entity of these devices, by id or by name, those a device gains later too. Both win over what the alert
  counts, in its count, its list and its buttons.
- **A slip**: an alert written wrong shows as a "Configuration error" saying why; the other alerts keep working.

![An alert written wrong, in light and dark: in light the Alerts card keeps its Hazards, Left open and Low batteries tiles and shows the slip in its own place as a Configuration error tile; in dark that tile's sheet says the whole of it, the unknown preset "doors" and the presets the card knows](../images/1.28/alerts-slip.webp)

- **Severity**: `critical`, `warning`, `info`. `escalate` raises an alert after a while or past a count.
- **Layout**: `variant` is `tiles` (the default), `mini`, `chips`, `rows` under a head, or a `banner` that turns
  through them.
- **All clear**: the card hides itself; `hide_empty: false` keeps an "All clear" tile.
- **A tap** opens the alert's sheet, with a button for each entity (Lock, Close, Install) and one for all. A long press
  opens every alert.
- **Snooze** for an hour, eight hours, until tomorrow morning or until it changes. It follows you to every device;
  `snooze: device` keeps it on this one.
