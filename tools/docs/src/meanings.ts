/**
 * What each key of a card does, in a plain sentence: the docs' own words, the one thing a card's page says of a key
 * beside its default and its values, so each is short and whole by itself (`cards.ts` reads them for every key of a
 * card and every field of its lists' items). A key is looked up as `<card>.<key>` (one card's own, the card by its
 * short name), then `<key>` (what it does on every card that has it); a list as `<card>.<list>[]`, then `<list>[]`; a
 * field of its items as `<card>.<list>[].<field>`, then `[].<field>`. `pnpm check` fails on a key or a field with no
 * sentence here, and on a sentence no key reads (`checkMeanings`).
 */

/** A card's key, or a field of its lists' items, by the names above. */
export const MEANINGS: Readonly<Record<string, string>> = {
  // ---- what a key does on every card that has it ----
  active: 'Decides when the card looks on: its colour and its switch follow it.',
  allow:
    'What the embedded page is allowed, as an iframe’s permissions policy (fullscreen by default).',
  allow_open_top_navigation: 'Lets a link in the page send the whole browser tab elsewhere.',
  animate: 'Lets the chart or the gauge move as it draws; off, it shows its resting frame at once.',
  apps_style: 'Draws the apps as rounds with their logos, or as chips.',
  apps_tint: 'Paints each app in its own colour while it is open, or always.',
  area: 'Limits the card to the entities of this area.',
  area_entity: 'The robot’s sensor of the area it has cleaned, shown as a readout.',
  aspect_ratio:
    'The picture’s shape, so that the card keeps its height before the picture arrives.',
  attribute: 'The attribute of the sensor that holds the list of items.',
  badge_entity: 'An entity whose value the head’s badge shows.',
  badge_label: 'The words before the badge entity’s value ("Health 92 %").',
  badge_ok:
    'The head’s badge while no row is outside its range: your own words, an entity’s state or a template.',
  badge_warn:
    'The head’s badge while rows are outside their range, as `badge_ok`; {count} is how many.',
  battery_entity: 'The battery sensor the card reads its charge from.',
  camera_view: 'Shows still pictures that refresh by themselves, or Home Assistant’s live stream.',
  card_blur:
    'Whether what shows through a see-through card is blurred. Left out, the house’s, and none at 0 %.',
  card_border: 'Whether the card draws its hairline border. Left out, the house’s.',
  card_color: 'Paints the card’s surface in a colour of your own.',
  card_opacity:
    'How solid the card’s surface is, in percent: under 100 the view’s background shows through. Left out, the house’s.',
  chart: 'The chart’s style; left out, the style set for the whole house.',
  chevron_position: 'Where the chevron that opens and folds it stands.',
  chevron_size: 'How large the chevron is.',
  close_after:
    'Folds the card again by itself this many minutes after it was opened; 0 never does.',
  closed_label:
    'The word at the closed end of the position ruler and of its presets; left out, "Closed".',
  co2: 'A sensor of the grid’s fossil share, in percent, for the low-carbon ring.',
  co2_factor: 'Kilograms of CO₂ a kWh of grid power costs, for the CO₂ and the trees.',
  collection_key: 'Makes the card follow an Energy date picker on the same dashboard.',
  color:
    'The card’s colour: its circle, its accents and its tints wear it. Left out, the colour of what it shows.',
  color_action:
    'What a tap on the colour round opens: Fluvy’s sheet for the room, or Home Assistant’s details.',
  color_control: 'How the colour sheet picks a hue: a ruler, or a wheel.',
  columns: 'How many items stand side by side in a row.',
  commands: 'The command this device takes for a key, where it is not the one Fluvy knows.',
  compact: 'Draws shorter rows that leave out who is at fault.',
  compare: 'Draws the period before as faint columns behind the bars.',
  confirm: 'The actions the card asks about before it runs them.',
  control: 'What the round in the head switches.',
  cost_entity: 'A price or cost sensor shown beside the main figure.',
  current_color: 'Paints the bar still in progress in a colour of its own.',
  current_entity:
    'A temperature sensor of what the room measures (a humidifier’s: a humidity sensor), said in the thermostat’s own place; its own while the sensor cannot be read.',
  curve: 'How the line joins its readings: smooth, straight, or in steps.',
  date_double_tap_action: 'What two taps on the date do.',
  date_format: 'How each bar’s date is written under it.',
  date_hold_action: 'What a long press on the date does.',
  date_tap_action:
    'What a tap on the date does, such as opening a calendar’s view; nothing until one is set.',
  day: 'The day the card shows: today’s production, tomorrow’s forecast, or the days ahead.',
  decimals: 'How many decimals the figures have; automatic decides by their size.',
  default_zoom: 'How close the map is drawn while it fits nobody in particular.',
  device: 'The device the card reads: every entity it has is found on it.',
  direction: 'What the position counts: how far the cover is open, or how far it has come down.',
  domains: 'The kinds of entity a new schedule can switch.',
  done_for: 'How many minutes a finished cycle keeps saying it is done.',
  door_alert: 'How many seconds a door may stand open before the card warns of it.',
  double_tap_action: 'What two taps on the card do.',
  dpad: 'Draws the arrow keys round a ring, or in a grid.',
  drinks: 'The drinks the card offers, in this order.',
  drive: 'The actions that start, move and stop a robot whose integration Fluvy does not know.',
  drive_entity: 'The robot the drive pad moves, where it is not the card’s own entity.',
  drive_speed: 'How far a press on the drive pad moves the robot.',
  drive_style: 'Opens the drive pad on the card, or in a sheet.',
  duration_entity: 'The robot’s sensor of how long it has been cleaning, shown as a readout.',
  empty_text: 'What the card says while it has nothing to show.',
  end_hour: 'The hour the timeline ends at.',
  entity: 'The entity the card is about: what it shows, and what its controls act on.',
  exact_colors:
    'Wears the colours the card names as Home Assistant draws them and a hex as typed, not the palette’s tones. Left out, the house’s.',
  exclude: 'Leaves these entities, devices or domains out of what the card counts.',
  expanded: 'Opens the card as the page loads; off, it starts folded.',
  export: 'A sensor of the power going out to the grid, positive.',
  face: 'Draws the time on a dial, or in large digits.',
  fan_style: 'Draws the fan speeds as chips that fill the row, or as content-sized chips.',
  favorites_style: 'Draws the favourites as chips that fill the row, or as content-sized chips.',
  feed_amount: 'The amount of a meal the feeder gives from the card.',
  fill: 'What lies under the line: a gradient, a flat fill, or nothing.',
  finished_after:
    'How many minutes under its running power a plug’s appliance waits before its cycle is done.',
  first_weekday: 'The day the weeks and the months start on.',
  fit_mode: 'Fills the shape and crops the picture, or shows the whole picture inside it.',
  fit_zones: 'Fits the map round the zones as well as the people.',
  flow_style: 'How the lanes between the sources and the house are drawn.',
  forecast: 'What the forecast under the weather shows: days, hours, or both.',
  forecast_entity:
    'A sensor of today’s forecast: its state is the day’s total, its attributes may hold the hours.',
  gap: 'The room between the cards it holds, in pixels.',
  gauge: 'The gauge’s style.',
  glow: 'Draws a soft shadow under the line.',
  group_by: 'Groups the items under the name of their room or their floor.',
  group_order: 'The order of the groups: the house’s order of its rooms, or by name.',
  groups: 'The groups of keys the remote shows, in this order.',
  head_cards:
    'Cards that stand in the head in place of its icon and title, and stay while it is folded.',
  heading_style: 'The heading’s size: a page’s title, a group’s, or a quiet label.',
  height: 'The page’s height in pixels: it wins over the shape.',
  hero_double_tap_action: 'What two taps on the battery or the tank do.',
  hero_hold_action: 'What a long press on the battery or the tank does.',
  hero_tap_action: 'What a tap on the battery or the tank does.',
  hide_empty: 'Hides the whole card while it has nothing to show.',
  high: 'The top of the comfortable band, in percent.',
  highlight: 'Marks out readings on the chart: the lowest, the highest, both, or the current one.',
  highlight_hours: 'How many hours each marked window lasts.',
  hold_action: 'What a long press on the card does.',
  home: 'The house’s own power meter; left out, the card adds up the sources.',
  hour12: 'Writes the time on a 12-hour clock; left out, as Home Assistant’s profile says.',
  hourly_step: 'How many hours apart the hour columns stand.',
  hours: 'How many hours of history the card draws, up to now.',
  hours_to_show: 'How many hours of each person’s path the map draws.',
  humidifier_entity: 'A humidifier, a dehumidifier or a switch shown as a row with its switch.',
  humidity_entity: 'The humidity sensor the card reads, where it is not the one found by itself.',
  icon: 'The card’s icon, in place of the entity’s own.',
  icon_color: 'Paints the icon’s circle in a colour of its own.',
  icon_double_tap_action: 'What two taps on the icon do.',
  icon_hold_action: 'What a long press on the icon does.',
  icon_tap_action: 'What a tap on the icon does.',
  id: 'A name other cards use to open, fold or toggle this one.',
  image:
    'A picture of your own in place of the card’s drawing: an address, or an entity whose picture it is.',
  image_mode: 'Shows your own picture only while the player has no artwork, or always.',
  image_position: 'Where the car’s picture stands: over its battery or its tank, or in the head.',
  import: 'A sensor of the power coming in from the grid, positive.',
  include: 'Counts these entities, devices or domains as the room’s too.',
  include_today: 'Adds the period still in progress as the last bar.',
  invert_position:
    'Reads the position the other way round, for a cover that reports 100 % when it is closed.',
  invert_tilt:
    'Reads the tilt the other way round: its figure, its slats, its presets and what it sends.',
  item_icon: 'Where each item’s icon comes from.',
  item_image: 'Where each item’s picture comes from.',
  item_name: 'Where each item’s name comes from.',
  item_secondary: 'Where the line under each item’s name comes from.',
  item_tap: 'What a tap on an item does: open its sheet, or nothing.',
  item_unit: 'Where each item’s unit comes from.',
  item_url: 'Where each item’s link comes from.',
  item_value: 'Where each item’s value comes from.',
  items_template: 'Makes the list from a template, so that any sensor can be a list of items.',
  keys: 'The keys the compact remote shows in its row, in this order.',
  lamp_switches:
    'Counts a switch whose name says it is a lamp, such as Workbench lamp, among the room’s lights.',
  level: 'A sensor of the car’s state of charge.',
  light_colors: 'Shows each light that is on in its bulb’s own colour.',
  light_whites: 'Draws a lit white by its colour temperature, or as the palette’s light.',
  lights:
    'The lights the room counts and its lights action switches; a lamp on a plug may be one of them.',
  line_width: 'How thick the line is.',
  line_readouts:
    'How many readouts the tile’s line says: the first, or every one that can be read.',
  live_update: 'Sends the value while the slider is dragged, not only when it is let go.',
  look: 'Shows the page as it is, inverted to dark, or following the card’s mode.',
  loop: 'Goes round from the last page to the first, and back.',
  low: 'The bottom of the comfortable band, in percent.',
  low_days: 'Says a part is soon due within this many days.',
  low_level: 'The level, in percent, below which a tank or a filter reads low.',
  low_range: 'The range below which the car reads low; left out, a charge of 20 % or less does.',
  map_path: 'Where the map button goes.',
  map_shape: 'The map’s shape: wide, or square.',
  max_alerts: 'The most alerts shown at once; the rest fold into a "+N".',
  max_devices: 'How many devices are drawn by name before the rest join "Other devices".',
  max_entity: 'An entity that holds the top of the scale, such as an inverter’s rated power.',
  max_live: 'How many cameras stream at once; the rest show stills.',
  max_power: 'The house’s peak power in watts: each flow moves at its share of it.',
  max_rows:
    'How many rows show before the rest fold behind a "N more" row that opens them in place; one more is a row of its own. Left out, every row.',
  max_sources: 'How many sources keep their own name before the rest fold into "Other".',
  mode: 'A select entity of the charging mode, shown as tiles to choose from.',
  modes: 'The modes the card offers, in this order; left out, every mode the device has.',
  mode_descriptions:
    'What each mode covers in your own words, under its name on its tile, held under this key: a line for each mode, empty while it keeps the card’s. A line too long for its tile leaves every tile with its name alone.',
  mode_names:
    'The modes in your own words, on their tiles, their chips and the badge while one is in force, held under this key: a name for each mode, empty while it keeps the card’s. A name too long for its tile ends in its ellipsis.',
  modes_style: 'How the modes are drawn.',
  more: 'How many more entities the "More" row says there are.',
  more_path: 'Where the "More" row goes.',
  motion: 'How the flows move: fully, calmly, or not at all.',
  name: 'The name the card shows, in place of the entity’s own.',
  name_lines:
    'Lets the name in the card’s head take two balanced lines where one would cut it; the head is a line taller whatever the name. 0 hides the name: the head keeps its circle and its line.',
  name_position: 'Where the photo carries the room’s name: at its foot, or at its top.',
  nav: 'Which keys stand round the arrow pad, in this order.',
  names:
    'How a row is named where it has no name of its own: the entity’s full name, its own, or its device’s.',
  negative_color: 'Paints the bars below zero in a colour of their own.',
  numerals: 'The numbers drawn round the dial.',
  off_keys: 'Keeps every key alive while the device is off, or only the power key.',
  ok_label: 'Writes "OK" on the middle key, or leaves it plain.',
  open_label:
    'The word at the open end of the position ruler and of its presets; left out, "Open".',
  open_when: 'A condition that opens the card by itself while it holds.',
  options_style: 'Draws a select’s options as chips that fill the row, or as content-sized chips.',
  order: 'Orders the alerts by severity, or as they are listed.',
  peak_entity: 'A sensor of today’s peak power; left out, the best hour stands in.',
  periods: 'The periods the card offers to choose from, in this order.',
  person: 'The person the card greets; left out, whoever is signed in.',
  phases: 'One sensor per phase, each signed and summed, in place of a single grid sensor.',
  picture: 'The picture each appliance shows: its drawing, its icon, or none.',
  picture_min: 'The smallest the picture becomes before a long name is shortened.',
  plot_height: 'The chart’s height in pixels.',
  points: 'How far apart the line’s points are drawn.',
  position_presets: 'Positions offered as chips under the ruler, each a tap away.',
  power: 'One signed sensor of the grid’s power: positive while it comes in.',
  power_action: 'What the power round does.',
  power_decimals: 'How many decimals the charging power has.',
  power_unit: 'The unit the charging power is written in.',
  preset: 'Reads the items as a known kind of list (flights), or by the fields below.',
  preset_style: 'Draws the presets as chips that fill the row, or as content-sized chips.',
  price: 'A sensor of the price of power right now.',
  progress_style: 'Draws the cycle’s progress as a bar, or in steps.',
  quick_state_position:
    'Where the quick actions’ states stand: under their icons, their line taller, or beside them, the rounds wider.',
  range_decimals: 'How many decimals the range has.',
  range_unit: 'The unit the range is written in.',
  reading_scale: 'Writes the scale’s figures under the reading; left out, it does.',
  reading_style:
    'Draws the reading as a needle on the ruler or as a thin bar, the card as tall either way; left out, as set for every reading.',
  readout_labels: 'How the readouts are labelled: words, icons, or nothing.',
  readout_style: 'Keeps the readouts on one row, or lets them wrap.',
  readouts_layout: 'Where a compact tile’s readouts stand: on its line, or as columns at its end.',
  ready_by: 'When the car should be charged: a time, or an entity that holds one.',
  refresh: 'How often a still picture is taken again, in seconds.',
  remaining_entity: 'The robot’s sensor of the time left, shown as a readout.',
  remember:
    'Where the way it was left open or folded is kept: this device, the person, or nowhere.',
  remote: 'Sends the keys through this remote entity.',
  reserve: 'The charge kept back, in percent: where "empty in" counts down to.',
  reset: 'When the meter starts again from zero, so the bars count each period once.',
  rest_icon:
    'The colour of a tile’s icon while it is at rest: the accent, or grey so only what is on is coloured. Left out, the house’s.',
  rotate: 'How many seconds the banner shows an alert before it turns to the next.',
  row_values:
    'Where a row’s value stands: beside its words, at the end, or in one phrase with them.',
  running_power: 'The power in watts from which a plug’s appliance counts as running.',
  sandbox: 'How much the embedded page is allowed to do.',
  scale: 'How large the page is drawn inside the card, as a factor.',
  scan: 'Searches the device for the rest of its entities; off, the card reads only those named.',
  sections:
    'The card’s parts to draw, in this order; a part left out is not drawn. Left out, all of them as they stand.',
  session_energy: 'A sensor of the energy this charging session has added.',
  setpoint_style: 'Shows each compartment’s temperature as a readout, or with − and + to set it.',
  sheet_dial:
    'Whether the details sheet the card opens keeps its dial; off, its control is a ruler across the sheet. Left out, the house’s.',
  short_names: 'Shortens a name inside a group by the group’s own name.',
  show_action: 'Says on its line what a climate is doing and what it is set to.',
  show_actions: 'Shows the start, pause and cancel buttons.',
  show_add: 'Shows the + button that adds one.',
  show_arrow: 'Shows the arrows that say the room opens.',
  show_audio:
    'Shows a speaker on a live picture whose stream has sound: muted until tapped, one camera heard at a time.',
  show_avatar: 'Shows the person’s picture.',
  show_axis: 'Shows the scale’s labels beside the chart.',
  show_badge: 'Shows the badge at the end of the head, such as the card’s state or a count.',
  show_brightness: 'Shows the brightness ruler.',
  show_chevron: 'Shows the chevron that opens and folds the card.',
  show_climate: 'Shows the room’s temperature and humidity.',
  show_color: 'Shows the colour controls.',
  show_compare: 'Shows the Compare button, which adds the period before.',
  show_completed: 'Keeps the ticked items, quieted at the end of the list.',
  show_controls: 'Shows the buttons.',
  show_culprit: 'Names what each alert is about ("Hall sensor, Porch +1").',
  show_current: 'Shows the room’s temperature beside the target.',
  show_date: 'Shows the date.',
  show_dates: 'Writes each bar’s date under it.',
  show_direction: 'Shows the fan’s direction.',
  show_distance: 'Says how far from home each person who is away is.',
  show_drinks: 'Shows the drinks to choose from.',
  show_drive: 'Shows the drive pad that moves the robot by hand.',
  show_due: 'Shows each item’s due date.',
  show_duration: 'Says how long each alert has held ("Front door · 6 min").',
  show_empty: 'Keeps a zone with nobody in it.',
  show_entity_picture:
    'Draws the entity’s own picture in its circle where it has one: a person’s face, a player’s artwork.',
  show_facts: 'Shows the strip of facts under the bars.',
  show_fan: 'Shows the fan speeds.',
  show_favorites: 'Shows the favourite positions.',
  show_filament: 'Shows the filament unit’s trays, the one in use marked.',
  show_filters: 'Shows the All · Schedules · On chips under the head.',
  show_forecast: 'Shows the forecast; hidden, the card is the weather now alone.',
  show_fullscreen: 'Shows the button that opens it full screen.',
  show_gauge: 'Shows the elapsed time’s gauge.',
  show_grid: 'Draws gridlines across the chart.',
  show_head: 'Shows the head; off, the card is its list alone, its name still read aloud.',
  show_hero: 'Shows the large figures: the time left, the temperature, the compartments.',
  show_house: 'Draws the house’s use as a line over the sources.',
  show_icon: 'Shows the icon, hides it, or lets the card decide.',
  show_indicators: 'Shows the page marks under the cards, each a button to its page.',
  show_last: 'Says when each automation last ran.',
  show_legend: 'Shows the legend under the chart.',
  show_level: 'Shows the lights’ brightness: the average, and a ring round each round.',
  show_limit: 'Marks the charge limit on the battery’s ruler.',
  show_live: 'Marks a streaming picture "Live".',
  show_maintenance: 'Shows the reminders, such as salt or a filter.',
  show_mode_descriptions: 'Shows under each mode’s name what it covers.',
  show_modes: 'Shows the modes to choose from.',
  show_name: 'Shows the entity’s name; hidden, the condition says what the card is.',
  show_next: 'Says when each automation next runs.',
  show_notify: 'Shows "Tell me when it’s done", which sets up a phone notification.',
  show_now: 'Marks the present moment on the chart.',
  show_open: 'Shows the button that opens the page in a new tab.',
  show_oscillation: 'Shows the oscillation switch.',
  show_peak: 'Shows the day’s peak and its hour.',
  show_period: 'Shows the chips that choose the period.',
  show_phases: 'Adds a row per phase for a grid read by phase.',
  show_points: 'Draws points on the line: none, the last one, or every reading.',
  show_power: 'Shows the power button.',
  show_presets: 'Shows the presets.',
  show_programs: 'Shows the programmes to choose from while it is at rest.',
  show_progress: 'Shows the cycle’s progress.',
  show_quick_actions:
    'Shows the quick actions at the end of the room’s head, its row or its photo.',
  show_quick_states:
    'Shows every quick action’s state in its round, unless the action says otherwise.',
  show_range: 'Shows the range.',
  show_reload: 'Shows the button that loads the page again.',
  show_returns: 'Shows what went into the battery and out to the grid, under the line.',
  show_rows: 'Shows the rows under the main control.',
  show_rows_when:
    'A condition for the rows: while it holds they show, else only the rows that ask to.',
  show_seconds: 'Shows the seconds: the second hand on a dial, the seconds after the digits.',
  show_soc: 'Draws the batteries’ state of charge as a dashed line.',
  show_source: 'Shows the player’s sources to choose from.',
  show_stats: 'Shows the row of figures under the gauge.',
  show_stepper: 'Shows the − and + buttons.',
  show_subtitle: 'Shows the line under the name.',
  show_summary: 'Counts the entities on the line under the title ("2 of 5 on").',
  show_switch: 'Shows the switch.',
  show_temperature: 'Shows the colour temperature ruler.',
  show_tilt: 'Shows the tilt control.',
  show_time: 'Says under each name how long it has been so.',
  show_today: 'Shows the Today button, which comes back to the present period.',
  show_trend: 'Shows the trend row.',
  show_tyres: 'Shows the tyres’ pressures.',
  show_up_to_date: 'Keeps the entities that are already up to date in the list.',
  show_valve: 'Shows how far the valve is open beside what it is doing.',
  show_values: 'Writes each bar’s value over it.',
  show_volume: 'Shows the volume control.',
  show_weather: 'Shows the weather beside the date.',
  show_week: 'Shows the week’s number after the date.',
  show_window: 'Says "Window open" while a window of the room is.',
  show_zone: 'Says under each name the zone they are in.',
  show_zones: 'Shows the compartments or the zones.',
  side_keys: 'Where the keys round the pad stand.',
  since: 'Where the time of the last change is read from, in place of Home Assistant’s own.',
  since_pattern: 'Where every row’s last change is read from, as a pattern of sensor ids.',
  size: 'The tile’s size.',
  slider:
    'Makes the compact tile its own slider: a drag along it sets its brightness, position, speed, volume or value, and a tap still switches it.',
  slider_style: 'The slider’s style; left out, the style set for every slider.',
  slider_words: 'Writes the words at the slider’s ends, or none.',
  snooze:
    'Where snoozed alerts are remembered: each person’s, this device’s, the house’s, or nowhere.',
  solar_share: 'A sensor of how much of the charge comes from the sun, in percent.',
  sort_order: 'Sorts the items up or down.',
  source_style: 'Draws the sources as chips that fill the row, or as content-sized chips.',
  span: 'The window of time the chart shows.',
  stack: 'Stacks the sources on top of each other.',
  stale_after: 'Says when the car last reported, once it has said nothing for this many minutes.',
  start_hour: 'The hour the timeline starts at.',
  start: 'The page the card opens on, counted from 1.',
  stat: 'What each bar shows: what the meter gained, its reading, the mean, the highest or the lowest.',
  state_colors:
    'A colour for each of the device’s states, held under this key: a tone, none, or a colour of your own.',
  state_entity: 'Another entity whose state says what the thermostat is doing.',
  stats: 'The figures shown in the row under the gauge, in this order.',
  status: 'What each camera’s line says.',
  stretch:
    'Makes the card as tall as its row in a section, so the cards beside each other end level; with Home Assistant’s `grid_options.rows`, as tall as that many rows (the editor’s Height). Left out, the house’s.',
  style: 'Draws the card on its own surface, or plain on the page.',
  subtitle: 'The line under the title: your own words, an entity’s state or a template.',
  suction_style: 'Draws the suction speeds as chips that fill the row, or as content-sized chips.',
  switch_style: 'Draws the switch as a toggle, or as a wall rocker that only switches.',
  tap_action: 'What a tap on the card does.',
  target: 'Where the charge should stop: a percentage, or an entity that holds one.',
  temperature_tint: 'Tints the colour temperature ruler from warm to cool.',
  temperature_unit:
    'The unit its temperatures are shown in, Celsius (`c`) or Fahrenheit (`f`), whatever each person chose; left out, each person’s, else the house’s.',
  tile: 'What the tile shows: the date, or the next event.',
  tilt_presets: 'Tilts offered as chips under the tilt control, each a tap away.',
  tilt_angle: 'The slats’ angle at 100 % tilt: the tilt then reads in degrees.',
  tilt_style: 'How the tilt is set: its figure with − and +, or its slats on a ruler.',
  time: 'Which times the card says: the time left, the time it ends, or both.',
  time_step: 'How many minutes the time arrows of a schedule move by.',
  time_zone: 'The time zone the clock shows, as an IANA name.',
  tint: 'When the card shows its colour beyond its circle: never, while it is on or active, or at rest too.',
  tint_strength:
    'How much colour the card shows: a soft wash, the whole fill, or as much as the light is bright.',
  tint_style:
    'How the colour is shown: a wash over the card, the card’s edge, or the control alone.',
  title: 'The title at the top of the card.',
  toggle: 'A switch shown under the list.',
  toggle_entity: 'Another entity whose switch stands in the head, such as a soundbar’s power.',
  toggle_secondary: 'The line under that switch.',
  tone: 'The card’s colour from the palette’s tones; left out, the tone of what it shows.',
  transport: 'The playback keys, in this order.',
  unavailable:
    'How the card looks while its entity is unavailable: dashed, or quiet as when it is off. Left out, the house’s.',
  unit: 'The unit the figures are written in; automatic keeps the sensor’s.',
  unload_after: 'How many minutes after a finish the card says it waits to be unloaded.',
  unload_reminder: 'Says when a finished cycle waits to be unloaded.',
  url: 'The address of the page the card embeds.',
  valve_attribute: 'The climate’s attribute that holds the valve’s opening.',
  valve_entity: 'A sensor of the valve’s opening.',
  variant: 'The card’s layout.',
  vehicle: 'The car’s name, said after the status.',
  voltages: 'A voltage sensor per phase, in the phases’ order.',
  volume: 'How the volume is set: a ruler, keys, or − and +.',
  volume_entity: 'Sends the volume to another device than the player.',
  weather: 'The weather entity whose condition and temperature the card shows.',
  weather_double_tap_action: 'What two taps on the weather do.',
  weather_hold_action: 'What a long press on the weather does.',
  weather_tap_action:
    'What a tap on the weather does, for the weather entity; nothing until one is set.',
  when_off: 'What the card shows while the device is off: everything, or only what turns it on.',
  window_entity: 'The window sensor the card reads.',
  window_entities: 'More window and door sensors the card reads: "Window open" while any is open.',
  workday: 'The house’s workday sensor, for schedules that run on working days.',

  // ---- one card's own ----
  'alerts.columns': 'How many tiles stand in a row.',
  'alerts.show_count': 'Shows how many each alert matches.',
  'appliance.controls': 'The buttons the card shows, in this order; left out, the kind’s.',
  'appliance.entity':
    'An entity in place of the device, such as a plug’s switch: the card reads the appliance from it.',
  'appliance.kind': 'What the appliance is, where the card should not find it by itself.',
  'appliance.modes': 'The fridge’s quick modes the card offers, in this order.',
  'appliance.picture': 'The card’s picture: the kind’s drawing, its icon, or none.',
  'appliance.readouts': 'The readouts the card shows, in this order; left out, the kind’s.',
  'appliance.show_modes': 'Shows the fridge’s quick modes as chips.',
  'appliance.show_power': 'Shows the round that switches it on and off.',
  'appliance.unit': 'Which drum or cavity the card shows, where it has two.',
  'appliances.confirm': 'The actions every appliance asks about before it runs them.',
  'appliances.max_rows': 'How many rows the card shows before a "more" row takes the rest.',
  'appliances.show': 'Shows every appliance, or only those running, waiting or done.',
  'appliances.show_count': 'Says on the head’s line how many run, are done and rest.',
  'appliances.sort': 'Orders them by what they are doing, by name, or as listed.',
  'automations.area': 'Limits the card to the automations of this area.',
  'automations.entities': 'The automations the card lists; left out, every one of the house.',
  'automations.max_rows': 'How many rows the card shows before a "more" row takes the rest.',
  'automations.show': 'Lists every automation, or only Fluvy’s schedules.',
  'automations.show_switch': 'Shows each automation’s switch.',
  'automations.sort': 'Orders the automations by name, by the next run, or by the last.',
  'bars.badge':
    'The head’s badge whatever the rows say: your own words, an entity’s state or a template; {count} is how many rows are outside their range. Where it says nothing, `badge_ok` or `badge_warn` does.',
  'bars.chart': 'The bars’ style.',
  'bms.columns':
    'The most cells in one row. A narrow card draws fewer so each voltage stays legible.',
  'bms.entity': 'The battery’s state of charge, in percent.',
  'bms.statuses[]': 'Binary indicators for the pack, such as charging, discharging and balancing.',
  'bms.cells[]': 'One voltage sensor per cell, in pack order.',
  'bms.cells[].entity': 'The cell’s voltage in V or mV.',
  'bms.cells[].resistance': 'The resistance sensor belonging to this cell.',
  'bms.low_color': 'The colour of the lowest cell voltage.',
  'bms.high_color': 'The colour of the highest cell voltage.',
  'bms.show_delta': 'Shows the difference between the highest and lowest cell voltages in mV.',
  'batteries.mode': 'A select entity of the batteries’ mode, shown as tiles to choose from.',
  'calendar.days': 'How many days ahead the agenda shows.',
  'cameras.aspect_ratio': 'Every picture’s shape, so that a row of pictures is level.',
  'cameras.columns': 'How many pictures stand in a row.',
  'cameras.show_status': 'Shows the line under each camera.',
  'chart.highlight': 'Marks the windows to come: the cheapest, the dearest, or both.',
  'chart.readouts': 'Gives each series a readout over the chart, in place of the legend.',
  'chart.show_head': 'Shows the value now, large, over the chart.',
  'chart.history_all':
    'Opens History for all distinct entities over the chart window. Custom actions take priority.',
  'chart.legend_actions':
    'Makes each legend entry a full-size button that opens that entity’s details.',
  'chart.day_marks':
    'Marks midnight in an hourly forecast or shades the weekend in a daily forecast.',
  'chart.show_legend': 'Shows the legend under the chart.',
  'chart.show_values':
    'Which columns have their value written over them: as the style does (`auto`), every column of every series, beside lines too, where all of them have room (`all`; else as `auto`), or only the lowest and highest a series marks (`none`).',
  'chart.y_max':
    'The top of the scale, in the first series’ unit; a reading over it still stretches the scale, so nothing is cut.',
  'chart.y_min':
    'The bottom of the scale, in the first series’ unit; a reading under it still stretches the scale, so nothing is cut.',
  'chips.tint': 'When each chip shows its colour.',
  'chips.style':
    'Draws each chip as a pill, or plain on the page with no pill at rest, the open view’s chip keeping its own.',
  'chips.show_name':
    'Shows each chip’s name; hidden, a chip with an icon shows it alone, its name read aloud and shown under the pointer.',
  'clock.temperature_entity':
    'A temperature sensor said in the weather’s place (an outdoor probe), the forecast still the weather’s; the weather’s own while it cannot be read.',
  'clock.title': 'A title over the clock, such as the city it shows.',
  'clock.weather':
    'A weather entity: its condition and temperature, and the sky’s tone on the face.',
  'distribution.chart': 'The bar’s style.',
  'distribution.max_rows': 'How many rows are drawn before the rest become "Other".',
  'distribution.total': 'The whole’s own meter: the card shows what the rows do not measure.',
  'energy.chart': 'The chart’s style.',
  'energy.entity': 'The power sensor the card shows and charts.',
  'energy.invert':
    'Reads the sensor the other way round, for a meter that counts going out as positive.',
  'energy.show_cost': 'Shows the cost sensor beside the main figure.',
  'energy-balance.period': 'Shows the power now, or a period’s totals.',
  'energy-balance.show_cost': 'Shows what the grid cost and what feeding it paid, over a period.',
  'energy-devices.max_rows': 'How many devices are drawn before the rest become "Other devices".',
  'energy-devices.period':
    'What the rows read: each sensor now, or each row’s energy over the day, the week or the month (its meter’s change, or its Energy dashboard device’s), never a lifetime counter’s state. Left out, rows of your own read live and the Energy dashboard’s devices the day.',
  'energy-devices.sort': 'Orders the devices by what they use, the biggest first.',
  'energy-devices.total':
    'The house’s own meter: the card then shows what the rows do not measure.',
  'energy-flow.badge':
    'What the head’s badge says: the solar share, how self-powered the house is, the grid, or nothing.',
  'energy-flow.home_icon': 'The icon of the node the flows end in, in place of the house.',
  'energy-flow.home_name':
    'The name of the node the flows end in (a heat pump, a garage), in place of "House"; a long one ends in an ellipsis.',
  'energy-flow.period': 'Shows the power now, or a period’s totals.',
  'energy-flow.ways':
    'How a figure says which way it flows: in words after it ("in", "charging"), by its lane’s head, or not at all.',
  'energy-score.period': 'The span the rings count.',
  'energy-sankey.period': 'The span the diagram shows.',
  'energy-usage.kind': 'What the card charts: energy, water, or gas.',
  'energy-usage.mode': 'Shows what the house used from each source, or every flow between them.',
  'energy-usage.period': 'The span the columns show.',
  'entities.number_control':
    'How a number’s row ends: its value, its value between − and +, or a value you tap to type.',
  'entities.show_count': 'Says on the head’s line how many are on.',
  'entities.state_display':
    'How a row that ends in its state says it: in words, as the icon its state names in Icons by state, or not at all (a row that only opens something, or whose values say it all).',
  'entities.show_names':
    'Puts each value’s name over it, as a multiple-entity-row does; a row may say its own. Never in a compact row, where the names are read aloud.',
  'entities.state_icons':
    'An icon for each state, by the state as Home Assistant writes it (ok: mdi:check-circle-outline); a state left out keeps its words.',
  'entities.state_colors':
    'The colour of each state’s icon: a tone, a colour of your own, or none; ok, warning and critical have theirs.',
  'ev-charger.entity': 'The charger’s power sensor, positive while it charges the car.',
  'ev-charger.invert':
    'Reads the charger’s sensor the other way round, for one that counts charging as negative.',
  'ev-charger.status': 'A sensor that says whether the car is charging or connected.',
  'expander.cards':
    'The cards the Expander holds and shows while it is open: any card, Fluvy’s or not.',
  'expander.columns': 'How many of its cards stand side by side.',
  'expander.entities': 'The entities the head’s line counts ("2 of 5 on").',
  'expander.title': 'The title in the head.',
  'gauge.badge': 'The words in the head’s badge: your own, an entity’s state or a template.',
  'gauge.label': 'The words inside the ring, over the figure.',
  'gauge.max': 'The top of the ring, in the sensor’s unit.',
  'gauge.min': 'The bottom of the ring, in the sensor’s unit.',
  'gauge.tint':
    'Whether the card itself takes the colour of the threshold its reading is past: never, or while it is past one.',
  'gauge.tint_style': 'How that colour is shown: a wash over the card, or the card’s edge.',
  'grid.invert':
    'Reads the grid’s sensors the other way round, for a meter that counts export as positive.',
  'heading.variant':
    'The title with its count at its end (`bar`), alone (`plain`), or with each of its entities as a badge (`badges`).',
  'heading.path': 'Where a tap on the heading goes.',
  'heading.title': 'The heading’s words.',
  'hello.quick_state_position':
    'Where the quick actions’ states stand: under their icons, their line taller, or beside them, the rounds wider.',
  'hello.show_name': 'Shows the name after the greeting; hidden, the greeting alone.',
  'hello.temperature_entity':
    'A temperature sensor said in the weather’s place (an outdoor probe), the forecast still the weather’s; the weather’s own while it cannot be read.',
  'hello.show_quick_states':
    'Shows every quick action’s state in its round, unless the action says otherwise.',
  'history-bars.chart': 'The bars’ style.',
  'history-bars.days': 'How many bars the card draws.',
  'history-bars.entity':
    'The sensor whose history the bars show, which every card names: a meter, any reading, or a statistic an integration imports with no entity behind it (`linky:consumption`).',
  'history-bars.highlight': 'Marks out a bar: the lowest, the highest, both, or the current one.',
  'history-bars.period': 'What one bar stands for: a day, a week, or a month.',
  'history-bars.price': 'The price per unit the money is worked out with.',
  'history-bars.range':
    'What the bars span: the last days, weeks or months (`days` and `period`), this month or this year so far (the one in progress among them), last month or last year whole, or a chosen `year`.',
  'history-bars.show_grid': 'Draws gridlines behind the bars.',
  'history-bars.show_head': 'Shows the head’s figures over the bars.',
  'history-bars.source':
    'Reads the bars from Home Assistant’s statistics, or from the sensor’s history.',
  'history-bars.year':
    'The year `range: year` shows, its twelve months. Left out, last year; this year is the year so far.',
  'humidity.entity': 'The humidity sensor the card reads.',
  'humidity.temperature_entity': 'The room’s temperature: with it the card can say the dew point.',
  'items.entity': 'The sensor whose attribute holds the list of items.',
  'items.max_rows': 'How many rows the card has room for.',
  'items.show_columns': 'Draws the values’ names over their columns, as a table’s headings.',
  'items.show_count': 'Says on the head’s line how many items there are.',
  'items.show_image': 'Shows each item’s picture in its circle.',
  'items.show_item_icon':
    'Shows each item’s circle, its icon or its picture; off, the rows and tiles are its words alone, the head keeping its own.',
  'items.sort': 'Sorts the items by one of their fields.',
  'items.subtitle': 'The line under the title.',
  'light.confirm':
    'Asks before switching, changing brightness, colour or temperature, or applying an effect. Sliders ask once on release and suspend live updates.',
  'light.effects_style':
    'How the effects are drawn: chips that fill their row, content-sized chips, or the one running, whose list opens from it. Left out, chips for six or fewer listed on a whole card, the dropdown for the rest.',
  'light.show_effects':
    'Shows the light’s effects under its colours, the one running marked; a choice turns the light on in it.',
  'lights.control':
    'What ends the head over chips, tiles and rows: the room’s switch, a badge that says how many are on, or nothing. Left out, the switch, and the badge over rows.',
  'lights.name_lines':
    'Lets each light tile’s name take two lines where one would cut it, every tile a line taller.',
  'lights.show_brightness': 'Shows one brightness ruler for the whole room.',
  'lights.show_color': 'Shows a colour round in the head for the room’s colours.',
  'lights.show_count': 'Says on the head’s line how many lights are on.',
  'lights.show_mixed':
    'Gives the room’s switch a look of its own while only some lights are on: its thumb in the middle.',
  'lights.tint': 'When each light’s tile shows its colour.',
  'map.entities': 'The people and trackers the map shows.',
  'media.controls': 'The rounds of the mini layout’s row, in this order.',
  'media.secondary':
    'The line under the title, in place of what is playing: your own words, an entity’s state or a template.',
  'now-playing.controls': 'The rounds of the strip, in this order.',
  'openings.alert_classes':
    'Binary sensor classes whose on is an alert too, as an open door’s is: motion, occupancy, presence.',
  'openings.max_rows': 'How many rows the card shows before "All sensors".',
  'openings.show_count': 'Says on the head’s line how many are open.',
  'people.show_battery': 'Shows each person’s phone battery.',
  'people.line':
    'A line under everyone’s state: how long they have been as they are (`duration`), an entity’s reading, a template or words, with an icon and a colour; in a list, the first whose condition holds.',
  'printer.entity':
    'An entity of the printer, where its device is not named: the device is found from it.',
  'printer.image': 'What the picture shows: the camera, the print’s preview, or the card’s choice.',
  'printer.readouts': 'The readouts the card shows, up to six, in this order.',
  'printer.show_controls': 'Shows the pause, stop and light buttons.',
  'printer.show_image': 'Shows the camera or the print’s preview above the progress.',
  'production.badge':
    'What the head’s badge compares with the forecast: the day so far, or the hour under the pointer.',
  'production.chart': 'The bars’ style.',
  'production.days': 'How many days ahead the forecast shows.',
  'production.entity':
    'A sensor of what the panels made today: its state is the day’s total so far.',
  'remote.apps_names': 'Writes each app’s name under its round, or leaves the rounds alone.',
  'remote.controls': 'The rounds of the row layout, in this order.',
  'remote.entity': 'The media player the remote controls.',
  'remote.gamepad_keys':
    'The keys beside the controller’s A, B, X and Y, three at most, in this order.',
  'remote.gamepad_tint':
    'Letters the controller’s buttons in the console’s colours, or in the card’s ink.',
  'remote.icons':
    'An icon of your own for a key, by the key’s name (assistant: mdi:microsoft-xbox).',
  'room.controls': 'Draws the room’s controls as rows, as tiles, or not at all.',
  'room.names':
    'How a readout of a sensor is named where it has no name of its own: the entity’s full name, its own, or its device’s.',
  'room.picture': 'A picture of the room, as an address; left out, the area’s own.',
  'room.picture_fit':
    'Shows the square’s picture whole, or fills its corner with it (for a photo), at its top’s end.',
  'room.quick_align':
    'Stands the square’s quick actions in its line’s columns, the few from its start (a grid of rooms in line), or spreads them across it.',
  'room.show_divider': 'Draws the square’s hairline over its quick actions.',
  'room.square_style':
    'The square’s look: `picture`, its picture at its top’s end and its reading large under its name; or `icon`, the room’s icon in its circle with its reading beside it, the card lit while anything is on. Left out, `picture` wherever the room has a picture (its own or its area’s), else `icon` (the default shown is a room without one).',
  'room.show_second_readout':
    'Shows the square’s second readout small beside its first, where it holds.',
  'room.name_lines':
    'Lets the names of the room’s tiles take two lines where one would cut them, every tile a line taller.',
  'room.path': 'Where a tap on the room goes.',
  'room.quick_state_position':
    'Where the quick actions’ states stand: under their icons, the head a line taller, or beside them, the rounds wider.',
  'room.show_count': 'Says how many of the room’s devices are on.',
  'room.show_name': 'Shows the room’s name over its readouts alone.',
  'room.slider':
    'Makes the room’s tiles their own sliders, a drag along each setting its level; a tile may say otherwise.',
  'room.show_quick_states':
    'Shows every quick action’s state in its round, unless the action says otherwise.',
  'room.vacuum':
    'The robot vacuum the `vacuum` quick action sends to clean the room; left out, the house’s robot that cleans by area.',
  'room.temperature_entity':
    'The room’s temperature sensor, or a thermostat; left out, the area’s.',
  'rooms.active_states':
    'States that light a room’s icon, by domain. An empty list ignores that domain. Other domains keep their usual behaviour.',
  'rooms.active_template':
    'A live Jinja expression for each room. Its answer decides whether the icon lights up. The variable `area` holds the room’s ID.',
  'rooms.default_actions':
    'The quick actions of every room that names none of its own, each where the room has it: its lights, its thermostat, its blinds, its fans, its players, its robot vacuum cleaning it.',
  'rooms.max_rooms': 'Draws this many rooms at most, the first in their order.',
  'rooms.max_rows':
    'How many rooms show before the rest fold behind a "N more" row that opens them in place; one more is a row of its own. Within `max_rooms`; the head still counts and averages every room. Left out, every room.',
  'rooms.vacuum':
    'The robot vacuum a room’s `vacuum` quick action sends to clean the room; left out, the house’s robot that cleans by area.',
  'rooms.show_average': 'Says the rooms’ average temperature on the head’s line.',
  'rooms.show_count': 'Says how many of each room’s devices are on, after its readings.',
  'rooms.show_head':
    'Shows the head: its title, its icon, how many rooms and their average temperature.',
  'rounds.align':
    'Where the rounds stand on their line: in equal shares of it (rounds alone from its start), from its start, in its middle, or from edge to edge.',
  'rounds.columns': 'How many rounds stand on a line, at most as many as the width holds.',
  'rounds.show_count': 'Says on the head’s line how many are on.',
  'rounds.show_names': 'Shows each round’s name under it.',
  'scene.entity': 'The scene, script or button the tile runs.',
  'scenes.columns': 'How many scenes stand in a row.',
  'scenes.tint': 'When each scene’s tile shows its colour.',
  'schedule.entity': 'The thermostat the schedule sets.',
  'schedule.schedule':
    'The schedule helper the card draws and writes; left out, the one its automation follows.',
  'schedule.show_head':
    'Shows the head: the room, what the thermostat is doing, the preset in force and the schedule’s switch.',
  'schedule.show_presets': 'Shows the presets and their temperatures under the hours.',
  'schedule.show_switch': 'Shows the switch that turns the schedule on and off.',
  'schedule.variant':
    'The week, a line a day; today’s line alone; or a row: the room, the preset in force, its target and the next change.',
  'sensor.chart': 'The chart’s style.',
  'sensor.entity': 'The sensor the card charts and reads out.',
  'sensor.tint':
    'Whether the card itself takes the colour of the threshold its reading is past: never, or while it is past one.',
  'sensor.tint_style': 'How that colour is shown: a wash over the card, or the card’s edge.',
  'sensor.label': 'The sensor’s name on the chart, where other sensors share it.',
  'slider.entity': 'The player, number or fan the slider sets.',
  'slider.label': 'The words over the slider.',
  'slider.max': 'The top of the slider, in the entity’s unit.',
  'slider.min': 'The bottom of the slider, in the entity’s unit.',
  'slider.tint': 'When the card shows its colour on its surface.',
  'stack.cards': 'The cards it joins into one block, in their order: any card, Fluvy’s or not.',
  'stack.direction':
    'Stands its cards one under another, or side by side while the width holds them.',
  'stack.divider': 'Draws a hairline between its cards: across a column, down a row.',
  'stack.gap': 'The room between its cards, in pixels; the hairline stands in its middle.',
  'stack.keep_cards':
    'Leaves each card its own surface, joined to the next with no gap; off, they stand on the stack’s one surface.',
  'stack.title': 'A head over its cards with this title; without one, the cards stand alone.',
  'stack.weights':
    'Each card’s share of a row’s width, in their order ("2 1" makes the first twice as wide); equal where left out.',
  'stack.wrap':
    'The least width a card keeps in a row, in pixels; narrower, the cards stand one under another.',
  'stat-tiles.columns': 'How many tiles stand in a row.',
  'stat-tiles.entity': 'An entity whose value stands large over the tiles.',
  'template.confirm':
    'Asks first, in Home Assistant’s dialog, before anything switches it: its switch, its rocker, its circle, a tap that toggles it.',
  'template.name_lines':
    'Lets the tile’s name take two lines where one would cut it, the tile a line taller.',
  'template.picture':
    'A picture in the circle’s place: an address, an entity that has one, or a template that gives either.',
  'swipe.auto_height':
    'Makes the card as tall as the page in view, following it as it turns and as it grows; off, as tall as its tallest page.',
  'swipe.autoplay':
    'Turns to the next page by itself every this many seconds; 0, only a person turns it.',
  'swipe.cards': 'The cards it holds, one a page: any card, Fluvy’s or not.',
  'swipe.columns': 'How many of its cards stand side by side, as many as the width holds.',
  'swipe.header':
    'A row over the pages that turns them: a chip or a round a page, the one in view marked; or a card of your own, written as YAML.',
  'swipe.header_names': 'Shows each page’s name beside its chip’s icon, or under its round.',
  'swipe.header_position': 'Where the header stands: over the pages, or under them.',
  'swipe.indicators':
    'What each page mark is: a bar, the page’s icon, or its icon with its name under it.',
  'swipe.remember': 'Where the page it was left on is kept: this tab while it is open, or nowhere.',
  'template.secondary': 'The line under the name: a keyword, your own words, or a template.',
  'template.secondary_lines':
    'Choose two or three lines, or auto for the whole block of text, blank lines included.',
  'thermostat.focus':
    'The large figure of the compact and ruler layouts: the target, or the room’s temperature with the target as − and + beside it.',
  'thermostat.image':
    'A picture of your own in the dial’s circle: an address, or an entity whose picture it is.',
  'thermostat.modes':
    'The modes the card offers, in this order; left out, every mode the device has.',
  'thermostat.readouts[]':
    'Sensors read under the value, up to four on one row, in this order: the room’s humidity, the power, how long it ran.',
  'thermostat.show_battery': 'Warns of a low battery on the head’s line.',
  'thermostat.show_presets': 'Shows the presets.',
  'thermostats.area':
    'Lists the climates of this area where the card lists none; left out, every one of the house.',
  'thermostats.control':
    'What each row ends in: the room’s temperature, or the target between − and + (the room’s temperature then leads its line).',
  'thermostats.names':
    'How a row is named where it has no name of its own: by its area where it is the card’s only one there, else as Home Assistant says it; or by the entity’s full name, its own, or its device’s.',
  'thermostats.house_actions':
    'Chips over the list for every thermostat at once, in this order: All off, which asks first, and the presets they offer.',
  'thermostats.show_average': 'Says on the head’s line the average of what the rooms measure.',
  'thermostats.show_count':
    'Says on the head’s line how many heat (or cool, else are on) of those that can be read.',
  'thermostats.show_window':
    'Says "Window open" by each thermostat while its window is, where it says nothing of its own.',
  'thermostats.show_round':
    'Ends each row in a round that opens its details, before the row’s own rounds.',
  'tiles.confirm':
    'Asks first, in Home Assistant’s dialog, before anything switches a tile; a tile may say its own.',
  'tiles.name_lines':
    'Lets each tile’s name take two lines where one would cut it, every tile a line taller.',
  'tiles.show_stepper':
    'Gives each number its − and + on its tile, its value between them where the tile holds it; a tile may say otherwise.',
  'tiles.size': 'The tiles’ size.',
  'tiles.slider':
    'Makes the compact tiles their own sliders, a drag along each setting its level; a tile may say otherwise.',
  'tile.confirm':
    'Asks first, in Home Assistant’s dialog, before anything switches it: its switch, its rocker, its circle, a tap that toggles it.',
  'tile.name_lines':
    'Lets the tile’s name take two lines where one would cut it, the tile a line taller.',
  'tile.show_stepper':
    'Gives a number its − and + on the tile, its value between them where the tile holds it: each step is the entity’s own, sent once the taps stop.',
  'todo.display_order':
    'The order its items stand in: as the list has them, A to Z or Z to A, or by their due dates, soonest or latest first.',
  'todo.due_date_period':
    'Shows only the items due within a period, the overdue ones with them, written as Home Assistant’s own card writes it: `calendar: { period: day, offset: 6 }` is today and the next six days (a period is `day`, `week`, `month` or `year`).',
  'todo.entity': 'The to-do list the card shows.',
  'todo.show_undated': 'Keeps the items without a due date while a period filters the list.',
  'timer.entity': 'The timer the card shows and controls.',
  'updates.entities': 'The update entities the card lists; left out, every one of the house.',
  'waste.days': 'How many days the line ahead spans.',
  'waste.label':
    'What ends each row: the days to go ("In 4 days"), or the date, the days to go then under the name.',
  'waste.reminder':
    'Says to put a type out the evening before its collection, and on the day until `reminder_until`.',
  'waste.reminder_from': 'When the evening before a collection begins.',
  'waste.reminder_until':
    'Until when the reminder stays on the collection’s own day; left out, the evening before alone.',
  'waste.show_next': 'Shows the next collection in large type, with its day and the days to go.',
  'waste.show_rows': 'Shows a row a type, with its day and the days to go.',
  'waste.show_timeline': 'Shows the days ahead as a line, a marker on each day with a collection.',
  'waste.sort': 'Orders the rows by their next collection, the soonest first, or as written.',
  'waste.subtitle':
    'The line under the title: your own words, an entity’s state or a template. Left out, the house’s name.',
  'vacuum.show_battery': 'Shows the robot’s battery.',
  'vacuum.show_suction': 'Shows the suction’s chips.',
  'vacuum.map':
    'The robot’s map under the head, as a block: its picture (`image`: a camera, an image entity or an address), its `calibration`, its shape (`aspect_ratio`), its picture cropped to the map (`crop`), turned (`rotate`) and enlarged where it starts (`zoom`, `focus`), its `rooms`, what stands on it (`controls`) and how many times a pick is cleaned (`repeats`).',
  'vacuum.show_map': 'Shows the map; off, it is hidden and stays written.',
  'vacuum.presets_style':
    'Draws the presets as chips that fill their row, or as content-sized ones.',
  'vehicle.animate':
    'Lets the liquid move, its waves and its bubbles while the battery charges; off, it rests on its first frame.',
  'vehicle.badge':
    'Words, an entity’s state or a template of your own in the head’s badge, in place of what the car is doing.',
  'vehicle.energy':
    'What the car runs on: its battery, its tank, or both; automatic, its tank where it has one and no battery, else its battery.',
  'vehicle.entity':
    'An entity of the car, where its device is not named: the device is found from it.',
  'vehicle.hours_to_show': 'How many hours of the car’s trail its map draws.',
  'vehicle.image':
    'A picture of the car: an address, an entity whose picture it is, or the integration’s own.',
  'vehicle.image_size':
    'The picture’s size over the battery: a share of the card’s width (50%) or a height (120px), the card’s height following it.',
  'vehicle.map':
    'A mini map of where the car is, Home Assistant’s own: `auto` for the car’s own tracker, a tracker, or a list of them, the car’s first.',
  'vehicle.map_interactive':
    'Lets a finger pan and zoom the map; off, it is a still picture whose tap opens the car’s tracker.',
  'vehicle.map_size':
    'The map’s size: a share of the card’s width (50%) or a height (120px); left out, 2:1 across the card.',
  'vehicle.map_theme': 'The map’s colours: the card’s own mode, or always light or dark.',
  'vehicle.map_zoom': 'How close the map is drawn; left out, as Home Assistant fits its trackers.',
  'vehicle.quick_state_position':
    'Where the quick actions’ states stand: under their icons, their line taller, or beside them, the rounds wider.',
  'vehicle.reading_style':
    'Draws the battery and the tank as a needle on the ruler, a thin bar, a liquid or a ring, the card as tall in each; left out, as set for every reading.',
  'vehicle.sections':
    'The card’s parts to draw, in this order; a part left out is not drawn. Left out, all of them as they stand.',
  'vehicle.show_address':
    'Says where the car is in a pill over the map: its address where its integration gives one, else its place’s name.',
  'vehicle.show_head': 'Shows the head: the car, its name, where it is and what it is doing.',
  'vehicle.show_hero': 'Shows the battery or the tank, or a plug-in hybrid’s both.',
  'vehicle.show_quick_states':
    'Shows every quick action’s state in its round, unless the action says otherwise.',
  'vehicle.show_status':
    'Shows the line under the battery or the tank: when it is full, why it is not charging, a low range.',
  'vehicle.tank_size':
    'The tank’s size, so that a car which says only how much is in it shows its level.',
  'vehicle.tyre_decimals':
    'The decimals every tyre’s pressure is written with; automatic, their sensors’ own, else one under 10.',
  'vehicle.tyre_low':
    'The pressure under which a tyre is low, in the tyres’ unit: a number, an entity or a template; a low tyre is marked and said on the line.',
  'weather.days': 'How many days the forecast shows.',
  'weather.entity': 'The weather entity the card shows.',
  'weather.temperature_entity':
    'A temperature sensor said in the weather’s place (an outdoor probe), a tap on it opening the sensor; the forecast still the weather’s, and the weather’s own while it cannot be read.',
  'compass.arrow_points':
    'Which way an arrow or a chevron points, the bearing’s and the second’s: out from the centre to the bearing, as a compass needle’s head, or in at the figure, as the wind blows from it.',
  'compass.badge':
    'The words in the head’s badge: your own, an entity’s state or a template; none by default.',
  'compass.direction_attribute':
    'The attribute the bearing is read from, on any entity (a car tracker’s `heading`).',
  'compass.direction_entity':
    'The bearing: a state in degrees or in English letters (N, NNE … NNW), the sun’s azimuth, a weather entity’s wind.',
  'compass.entity':
    'The figure in the ring beside `direction_entity`, such as the wind’s speed; alone, it is read as the bearing.',
  'compass.face':
    'The ring’s look: a classic compass’s, a band with the ticks across it and the letters large outside it; or the ring of ticks alone, the letters small in their place.',
  'compass.indicator':
    'How the bearing is marked: an arrow across the ring, a chevron in a ringed circle on it, the knob on the ring, the ticks lit across it, or a dot.',
  'compass.label': 'The words inside the ring, over the figure.',
  'compass.north_offset':
    'Where north is drawn, in degrees clockwise from the top, for a window that does not face north.',
  'compass.secondary_direction_attribute': 'The attribute the second bearing is read from.',
  'compass.secondary_direction_entity':
    'A second bearing on the same ring, in the secondary ink: a 10-minute average, the sun.',
  'compass.secondary_indicator': 'How the second bearing is marked.',
  'compass.show_cardinals': 'Writes N, E, S and W in the ring, in the page’s language.',
  'compass.show_stats': 'Shows the row of readouts under the ring.',
  'compass.show_ticks': 'Draws the ring’s ticks, the cardinal points’ bars with them.',
  'compass.tint':
    'Whether the card itself takes the colour of the threshold its figure is past: never, or while it is past one.',
  'compass.tint_style': 'How that colour is shown: a wash over the card, or the card’s edge.',
  'web.aspect_ratio': 'The page’s shape inside the card.',
  'web.refresh': 'Loads the page again every this many minutes; 0 never does.',
  'web.title': 'The title over the page.',

  // ---- a list, on every card that has it ----
  'buttons[]':
    'Keys of your own under the card’s commands, each a round with its name: an entity pressed, switched or run by what it is, or an action.',
  'colors[]': 'Quick colours offered as rounds, in this order.',
  'quick_actions[]':
    'Small rounds across the card, each an entity with its own icon, colour and actions, lit while on: a tap switches what is safe to switch, a hold opens its details.',
  'readouts[]': 'The readouts under the card, in this order.',
  'roles[]':
    'Entities named by hand for a part the card does not find on the device, or should read otherwise.',
  'rows[]': 'The rows the card lists, in this order.',
  'sensors[]': 'More readouts from any of the device’s entities, after the card’s own.',
  'sources[]': 'The sources of energy, each with its sensors; left out, the Energy dashboard’s.',
  'thresholds[]':
    'Values past which the reading takes a colour, each with its tone, and a label and an icon of its own.',
  'thresholds[].below': 'The threshold claims what is under its value.',
  'tiles[]': 'The tiles, in the order they are drawn.',

  // ---- one card's list ----
  'actions.rows[]': 'The scenes, scripts and buttons the card runs, a row each.',
  'alarm.rows[]': 'Rows of other entities under the alarm’s modes, such as its sensors.',
  'alerts.alerts[]': 'The alerts, each a ready-made one or your own, by what it matches.',
  'appliance.maintenance[]': 'The reminders the card says, such as salt, a filter or descaling.',
  'appliance.rows[]': 'The rows the card shows, each a reading of the appliance chosen by its key.',
  'appliance.tiles[]':
    'The tiles the card shows, each a reading of the appliance chosen by its key.',
  'appliance.zones[]': 'The compartments the card shows, such as a fridge’s and its freezer’s.',
  'appliances.appliances[]': 'The appliances the card lists; left out, every one of the house.',
  'automations.targets[]': 'Only these entities may be the target of a new schedule.',
  'bars.rows[]': 'The rows, each a reading on its bar.',
  'batteries.batteries[]':
    'The batteries, each with its sensors; left out, the Energy dashboard’s.',
  'calendar.calendars[]': 'The calendars whose events the card shows.',
  'camera.rows[]': 'Rows of other entities under the picture, such as what the camera detects.',
  'cameras.cameras[]': 'The cameras, in the order they are drawn.',
  'chart.series[]': 'The series the chart draws, an entity each.',
  'chart.thresholds[]': 'Values from which the line takes another tone.',
  'chips.chips[]': 'The chips, each a tab that opens a path or runs an action.',
  'cover.confirm':
    'Asks before opening, closing, changing position or tilt, or applying a preset or favourite. Stop always works immediately.',
  'cover.favorites[]': 'Favourite positions, each a chip that moves the cover there.',
  'distribution.entities[]': 'The parts of the whole, a row and a share of the bar each.',
  'energy.legend[]': 'The rows of figures under the chart.',
  'energy-devices.rows[]': 'The devices whose power the card shows, a row each.',
  'energy-flow.consumers[]':
    'Where the house’s power goes, or a period’s energy: devices drawn under the house.',
  'energy-sankey.devices[]': 'The devices drawn by name; left out, the Energy dashboard’s.',
  'energy-usage.meters[]': 'The water or gas meters charted; left out, the Energy dashboard’s.',
  'hello.quick_actions[]':
    'Small rounds under the greeting, across its width, each an entity with its own icon, colour and actions: a lamp, a door, a scene.',
  'helpers.number_entry': 'Makes a number’s value a button that opens the keypad to type one.',
  'helpers.rows[]': 'The helpers the card sets, a row each.',
  'history-bars.entities[]':
    'Sensors added up bar by bar, such as several arrays, or statistics an integration imports.',
  'history-bars.facts[]': 'The facts under the chart, in this order.',
  'history-bars.head[]': 'The figures in the head, in this order.',
  'items.item_values[]':
    'The values that end each row, a column each, in this order; where it lists any, `item_value` and `item_unit` are not read.',
  'light.effects[]':
    'The effects offered, in this order, by the light’s own name for each or with a name of yours; left out, every one the light lists.',
  'lights.lights[]': 'The lights, in the order they are drawn; left out, the area’s.',
  'lock.rows[]':
    'Rows of other entities under the lock, such as the door’s sensor or an auto-lock switch.',
  'map.zones[]': 'The zones the card shows people in, in this order.',
  'meters.meters[]': 'The water and gas meters; left out, the Energy dashboard’s.',
  'meters.rows[]': 'Rows under the meters, such as a leak sensor or a valve.',
  'openings.rows[]': 'The doors, windows and sensors the card lists, in this order.',
  'people.people[]': 'The people the card shows, in this order.',
  'heading.entities[]':
    'The entities the heading counts at its end, or shows as badges (`variant: badges`), in this order.',
  'production.arrays[]': 'The arrays, each its own power or energy sensor, drawn on the same bars.',
  'readouts.rows[]': 'The sensors the card reads out, in this order.',
  'remote.apps[]': 'The apps the remote opens, as rounds or chips.',
  'remote.custom[]': 'Keys of your own, each a command the device takes or any action.',
  'room.quick_actions[]':
    'The quick actions in the room’s head, each on a group of its devices or on one entity.',
  'room.readouts[]':
    'What the room’s readouts say, in this order, under its photo or alone: its own by their words, or sensors. Left out, its temperature, its humidity and its devices on.',
  'room.rows[]':
    'The rows under the room’s head or its readouts, in this order, each where the room has what it stands for. Left out, its lights, its climate, its media and all its devices.',
  'room.tiles[]': 'Tiles of the room’s entities, in this order.',
  'rooms.rooms[]':
    'The rooms, in this order; left out, every area with something to show, in the house’s order.',
  'rounds.items[]': 'The entities the card draws as rounds, in this order.',
  'thermostats.thermostats[]':
    'The thermostats, in this order; left out, every climate of the area, else of the house.',
  'scenes.scenes[]': 'The scenes, in the order they are drawn.',
  'waste.types[]':
    'The types of waste, each a sensor that says its next collection (a date, or the days to it), a date helper or a calendar.',
  'schedule.presets[]': 'How a preset looks on this card: its name, icon and colour, by its key.',
  'sensor.entities[]': 'Up to two more sensors drawn on the same chart.',
  'stat-tiles.rows[]': 'Rows under the tiles.',
  'stat-tiles.tiles[]': 'The figures as tiles, in this order.',
  'template.quick_actions[]':
    'Small rounds at the compact tile’s end, as many as its width holds: `controls`, its entity’s own, or entities with their own icon, colour and actions, as the Tile card’s.',
  'template.readouts[]': 'Sensors shown as readouts on the tile, in this order.',
  'tile.quick_actions[]':
    'Small rounds at the compact tile’s end, as many as its width holds: `controls`, its entity’s own (a blind’s open, stop and close; a player’s play and next; a robot’s start and dock), or entities with their own icon, colour and actions (a scene, a script, a select’s next option).',
  'tile.readouts[]': 'Sensors shown as readouts on the tile, in this order.',
  'vacuum.presets[]':
    'Cleaning presets as chips, under the map where there is one: each cleans what it names, and one that names nothing is a full clean. `presets: areas` is one for each area the robot has mapped in Home Assistant.',
  'vacuum.rows[]':
    'Rows of other entities, such as the select that picks a floor’s map: under the map, or at the card’s foot where it has none.',
  'vehicle.controls[]':
    'The car’s controls, each a round that acts on it, and entities of your own among them.',
  'vehicle.quick_actions[]':
    'Small rounds at the card’s foot, each an entity with its own icon, colour and actions: a sensor, a door, a script.',
  'vehicle.rows[]': 'The rows of readings under the battery or the tank, in this order.',
  'compass.stats[]': 'Up to three sensors read out under the compass, in this order.',

  // ---- a field of a list's items, on every card that has it ----
  'energy-flow.consumers[].energy':
    'Its energy meter over a day, a week or a month, where neither its sensor (an energy meter) nor the Energy dashboard (a device whose power is its sensor) says it.',
  'vacuum.presets[].name': 'The preset’s name, on its chip and on the map.',
  'vacuum.presets[].icon': 'An icon before its name.',
  'vacuum.presets[].color':
    'The preset’s colour: its icon’s, its zone’s on the map, and its chip’s while the map shows it.',
  'vacuum.presets[].zone':
    'A rectangle the preset cleans, as the robot counts: `[x1, y1, x2, y2]`.',
  'vacuum.presets[].zones':
    'Several rectangles the preset cleans in one go: `[[x1, y1, x2, y2], …]`.',
  'vacuum.presets[].rooms':
    'The rooms the preset cleans, by the robot’s own numbers for them: `[16, 17]`.',
  'vacuum.presets[].areas': 'The areas of Home Assistant the preset cleans (`vacuum.clean_area`).',
  'vacuum.presets[].point': 'A place the preset sends the robot to: `[x, y]`.',
  'vacuum.presets[].repeats': 'How many times it cleans what it names; once where it says none.',
  'vacuum.presets[].confirmation': 'Asks before the preset runs, in Home Assistant’s own dialog.',
  'vacuum.presets[].on_map':
    'Draws the preset’s zone or point on the map; `false` leaves it to its chip.',
  'vacuum.presets[].tap_action':
    'What a tap does in the place of cleaning what it names; a call’s data may ask `[[selection]]`, `[[point_x]]`, `[[point_y]]` and `[[repeats]]`.',
  'vacuum.presets[].hold_action':
    'What a long press does in the place of showing the preset on the map.',
  '[].above': 'Counts an entity whose state, or the attribute named, is above this number.',
  '[].acknowledged': 'Counts Home Assistant’s alerts that were acknowledged too.',
  '[].actions':
    'Buttons the alert’s sheet offers, each with its words, its icon and the action it runs.',
  '[].activity': 'How an Android TV opens the app.',
  '[].admin_only': 'Shows the alert to administrators only.',
  '[].app': 'The streaming app it is: its logo, its colour and how the player opens it.',
  '[].area': 'Counts only the entities of this area.',
  '[].arrows': 'Draws arrows along the source’s lane as power arrives, or none.',
  '[].attribute': 'The attribute that is compared, in place of the state.',
  '[].attributes': 'Attributes each entity must have, with the values they may hold.',
  '[].audio': 'Shows this camera’s sound button, or leaves it out; empty, as the card says.',
  '[].battery': 'The person’s phone battery sensor.',
  '[].below': 'Counts an entity whose state, or the attribute named, is below this number.',
  '[].camera_view': 'Shows this camera’s stills, or its live stream.',
  '[].capacity': 'The battery’s usable capacity in kWh.',
  '[].color': 'The item’s colour, in place of the one the card gives it.',
  '[].conditions': 'Conditions under which the alert counts at all.',
  '[].confirm': 'Asks before the control acts.',
  '[].cost_entity': 'A cost sensor for this device, said after its share.',
  '[].current_entity':
    'A temperature sensor of what its room measures (a humidifier’s: a humidity sensor), said in the thermostat’s own place; its own while the sensor cannot be read.',
  '[].count_by': 'Counts the entities, or the devices they belong to.',
  '[].curve': 'How this series’ line joins its readings.',
  '[].decimals': 'How many decimals the figure has.',
  '[].device_class':
    'Reads the entity as this kind of sensor: its words, its icon and when it counts as open.',
  '[].diagnostic': 'Counts diagnostic entities too.',
  '[].display': 'Draws a select’s options as chips, or as a dropdown.',
  '[].domain': 'Counts only the entities of these domains.',
  '[].double_tap_action': 'What two taps on the item do.',
  '[].entity': 'The entity the item shows.',
  '[].entity_id': 'Counts the entities whose ids match these patterns.',
  '[].escalate':
    'Raises the alert to a graver severity once it has held for a while, or matched enough.',
  '[].exclude': 'Never counts these entities.',
  '[].exclude_device':
    'Never counts the entities of these devices, by id or by name, those they gain later too.',
  '[].export': 'A sensor of the power going out of it, positive.',
  '[].factor': 'The factor the figure is worked out with.',
  '[].fill': 'What lies under this series’ line.',
  '[].fit_mode': 'Fills the shape and crops the picture, or shows the whole picture.',
  '[].floor': 'Counts only the entities of these floors.',
  '[].for': 'Counts an entity only once it has matched for this long.',
  '[].group':
    'What the quick action acts on: the room’s lights, thermostat, covers, fans, media or robot vacuum, or one entity.',
  '[].hidden': 'Counts hidden entities too.',
  '[].high': 'Above this value the row turns to a warning: a figure, an entity or a template.',
  '[].highlight': 'Fills the tile with its tone: the one figure that matters most.',
  '[].hold_action': 'What a long press on the item does.',
  '[].icon': 'The item’s own icon, in place of the one the card would give it.',
  '[].icon_double_tap_action': 'What two taps on the tile’s icon do.',
  '[].icon_hold_action': 'What a long press on the tile’s icon does.',
  '[].icon_tap_action': 'What a tap on the tile’s icon does.',
  '[].id': 'The name the alert’s snoozes are remembered by.',
  '[].image': 'A picture of your own for the app.',
  '[].import': 'A sensor of the power coming in from it, positive.',
  '[].include_unavailable': 'Counts unavailable and unknown entities too.',
  '[].integration': 'Counts only the entities of these integrations.',
  '[].invert': 'Reads the sensor the other way round.',
  '[].key': 'Which key it is.',
  '[].kind': 'What the item is.',
  '[].label':
    'What the band is called, said beside the reading so that colour is never all that says it.',
  '[].labels': 'Names of your own for the options.',
  '[].level': 'A sensor of its state of charge.',
  '[].low': 'Below this value the row turns to a warning: a figure, an entity or a template.',
  '[].match': 'Further groups of conditions, any of which may match.',
  '[].max': 'The top of the row’s bar: a figure, an entity or a template.',
  '[].min': 'The bottom of the row’s bar: a figure, an entity or a template.',
  '[].min_count': 'Shows the alert from this many matches up.',
  '[].motion': 'The motion sensor the camera’s line reads.',
  '[].name': 'The item’s own name, in place of the one the card would give it.',
  '[].name_by': 'What each row is named by: the entity, its device, its area, or an attribute.',
  '[].not_state': 'Counts an entity whose state is none of these.',
  '[].notification_id':
    'Lists only Home Assistant’s notifications of these ids: one, a list, or patterns with `*` and `?`.',
  '[].of': 'The sensor the share is of.',
  '[].options': 'The select’s options offered, in this order.',
  '[].parent': 'Another row’s sensor this one is part of: it is drawn under it.',
  '[].path': 'Where a tap on the chip goes.',
  '[].phases': 'One sensor per phase, each signed and summed.',
  '[].phones': 'Counts phones’ batteries too.',
  '[].plain': 'Draws the row without a bar, its value at the end.',
  '[].position': 'The cover’s position the favourite moves it to, in percent.',
  '[].power': 'One signed sensor of its power: positive while it comes in.',
  '[].preset': 'A ready-made alert, or one of your own.',
  '[].presets': 'Times offered as chips to set the helper with.',
  '[].rate': 'A sensor of what flows right now.',
  '[].readouts': 'Sensors shown as readouts on the tile.',
  '[].refresh': 'How often this camera’s still picture is taken again, in seconds.',
  '[].rest_icon': 'The colour of the tile’s icon while it is at rest, whatever the card says.',
  '[].rgb': 'Any colour, picked in the colour well.',
  '[].role': 'What the entity stands for on the card.',
  '[].row': 'Which reading the row shows.',
  '[].row_action': 'What a tap on one of the alert’s rows does.',
  '[].row_button': 'A button on each of the alert’s rows.',
  '[].row_double_tap_action': 'What two taps on one of the alert’s rows do.',
  '[].row_hold_action': 'What a long press on one of the alert’s rows does.',
  '[].secondary_2': 'An optional second line of secondary text, including a template.',
  '[].secondary_colors':
    'A colour or template per reading on the first line, separated in the text by ·.',
  '[].secondary_2_colors': 'The colours for the readings on the second line.',
  '[].secondary': 'The line under the item’s name.',
  '[].severity': 'How grave the alert is: critical, a warning, or information.',
  '[].show': 'When the item is drawn.',
  '[].show_action': 'Shows what a climate entity is doing. Falls back to the selected mode.',
  '[].show_entity_picture':
    'Draws its entity’s own picture in its circle, or not, whatever the card says.',
  '[].show_stepper': 'Gives the number its − and + on its tile, or not, whatever the card says.',
  '[].show_switch': 'Shows the tile’s switch, hides it, or shows its level in its place.',
  '[].show_when': 'A condition under which the item shows.',
  '[].since': 'Where the time of the last change is read from.',
  '[].slider': 'Makes the compact tile its own slider, or not, whatever the card says.',
  '[].snooze': 'Lets the alert be snoozed.',
  '[].sort_rows': 'The order of the alert’s rows.',
  '[].source': 'Where the readings come from.',
  '[].split': 'Makes an alert of each entity it matches.',
  '[].state': 'Counts an entity whose state is one of these.',
  '[].states': 'Words of your own for the sensor’s states.',
  '[].status': 'What the camera’s line says.',
  '[].sub_entity': 'Entities whose states make the row’s second line.',
  '[].subtitle': 'The line under the scene’s name.',
  '[].switch_style': 'Draws the tile’s switch as a toggle, or as a wall rocker.',
  '[].gauge':
    'Draws the round’s reading on it as a gauge: an arc round its edge, an arc from zero, a sector or a flood.',
  '[].tap_action': 'What a tap on the item does.',
  '[].temperature': 'The temperature a new schedule sets.',
  '[].template': 'A template of your own for the figure.',
  '[].threshold': 'Below this many watts the source’s lane rests.',
  '[].thresholds': 'Thresholds of the item’s own: values past which its reading takes a colour.',
  '[].tilt': 'The tilt the favourite moves the slats to.',
  '[].time_key': 'The key of each entry that holds its time.',
  '[].tone': 'The item’s colour from the palette’s tones.',
  '[].type': 'What kind of source it is.',
  '[].typical': 'A typical day’s use, in the meter’s unit; left out, the last 7 days’ mean.',
  '[].unavailable': 'How the tile looks while its entity is unavailable.',
  '[].unchanged_for': 'Counts an entity whose state has not changed for this long.',
  '[].unit': 'The unit the figure is written in.',
  '[].value':
    'Where the threshold starts: a figure, an entity’s reading or a template’s answer, in the reading’s unit.',
  '[].value_key': 'The key of each entry that holds its value.',
  '[].verb': 'What a new schedule for it does: turn it on or off, open, close, or run it.',
  '[].way':
    'How the source’s figures say which way it flows: in words, by its lane’s head, or not at all; left out, the card’s.',

  // ---- a field of one card's list ----
  'alerts.alerts[].device': 'Counts only the entities of these devices.',
  'alerts.alerts[].device_class': 'Counts only the entities of these device classes.',
  'alerts.alerts[].entity': 'Counts only these entities.',
  'alerts.alerts[].label': 'Counts only the entities with this label.',
  'alerts.alerts[].name': 'The alert’s name.',
  'alerts.alerts[].secondary': 'The message under the alert’s name.',
  'alerts.alerts[].since': 'Where the time the alert began is read from.',
  'appliance.maintenance[].key': 'Which reminder it is.',
  'appliances.appliances[].device': 'The appliance’s device.',
  'appliances.appliances[].entity': 'An entity in place of the device, such as a plug’s switch.',
  'automations.targets[].entity': 'An entity a new schedule may switch.',
  'automations.targets[].level': 'The brightness a new schedule turns a light on to.',
  'chart.series[].attribute': 'The attribute that holds the list of readings.',
  'chart.series[].highlight':
    'Marks the series’ lowest and highest points with a dot, and says them in the value row.',
  'chart.series[].kind':
    'How the series is drawn: a line, an area, columns, a band, or its states as a strip under the chart.',
  'chart.series[].period': 'How long each statistic’s reading lasts.',
  'chart.series[].stat':
    'What each reading of the statistics is, or what each point and step of a history reads.',
  'chart.series[].state_colors':
    'A series of states’ colour for each of its states: a tone, none for the strip’s own fill, or a colour of your own.',
  'chart.series[].thresholds':
    'Thresholds of the series’ own, in its unit, in place of the card’s.',
  'chart.series[].unit': 'The unit this series is written in.',
  'chips.chips[].show_name': 'Shows this chip’s name, or its icon alone, whatever the card says.',
  'chips.chips[].style': 'Draws this chip as a pill, or plain, whatever the card says.',
  'energy.legend[].period': 'What the legend’s figure shows.',
  'energy-sankey.devices[].parent': 'Another device’s meter this device is part of.',
  'energy-usage.meters[].entity': 'The meter’s statistic.',
  'energy-usage.sources[].show': 'Draws this source.',
  'entities.rows[].number_control': 'How this number’s row ends, whatever the card says.',
  'entities.rows[].state_display': 'How this row says its state, whatever the card says.',
  'entities.rows[].state_icons': 'This row’s icon for each state, before the card’s.',
  'entities.rows[].state_colors': 'This row’s colour for each state’s icon, before the card’s.',
  'entities.rows[].values':
    'Readings after the row’s own, before what ends it: an entity, one of its attributes, a template or words, each with its name, icon, unit, decimals, colours, condition and actions.',
  'entities.rows[].show_names':
    'Whether this row’s values stand under their names, whatever the card says.',
  'heading.entities[].state_display':
    'How the badge says its entity: its icon and its words, its icon alone, or its words alone (where it says nothing, Home Assistant’s `show_state: false` and `show_icon: false` read as these).',
  'heading.entities[].state_content':
    'What the badge’s words say: its state, when it last changed, or an attribute by its name; a list joins them.',
  'heading.entities[].color':
    'The badge’s icon colour while its entity is on, as Home Assistant’s heading draws it; `none` keeps it quiet.',
  'heading.entities[].show_when': 'A condition under which the badge shows.',
  'people.people[].line': 'This person’s line under their state, over the card’s.',
  'history-bars.facts[].kind': 'What the fact says.',
  'history-bars.facts[].name': 'The fact’s name.',
  'history-bars.head[].kind': 'What the figure says.',
  'history-bars.head[].name': 'The figure’s name.',
  'items.item_values[].color':
    'The value’s colour: a tone, a colour of your own, a field of the item in braces or a template.',
  'items.item_values[].decimals': 'How many decimals its figures have, every one written.',
  'items.item_values[].name': 'Its column’s heading, and its label in the item’s details.',
  'items.item_values[].unit': 'The unit after it: words, or a field of the item in braces.',
  'items.item_values[].value': 'A field of the item, or words with {field} in them.',
  'light.colors[].color': 'The quick colour: a named one, or any colour of your own.',
  'light.colors[].kelvin':
    'A white at this temperature in kelvin (`kelvin: 2700`), kept to the bulb’s range; a `color` beside it only changes how its round looks.',
  'light.colors[].name': 'What the round says.',
  'light.effects[].effect': 'The effect, by the light’s own name for it (`candle`, `fire`).',
  'light.effects[].name': 'What its chip, or its line in the list, says.',
  'lights.colors[].color': 'The quick colour: a named one, or any colour of your own.',
  'lights.colors[].kelvin':
    'A white at this temperature in kelvin (`kelvin: 2700`), kept to the bulb’s range; a `color` beside it only changes how its round looks.',
  'hello.quick_actions[].show_state':
    'Shows this quick action’s state in its round, or hides it, whatever the card says.',
  'lights.colors[].name': 'What the round says.',
  'meters.meters[].kind': 'What the meter measures: water, or gas.',
  'openings.rows[].alert':
    'Makes the sensor’s on an alert whatever its class, or never one, before the card’s classes.',
  'openings.rows[].since': 'Where the time of the last change is read from.',
  'printer.roles[].role': 'What the entity is to the printer.',
  'remote.apps[].app_id':
    'What the player opens the app by: an Xbox’s store id, a Roku’s channel id. Left out, an Xbox opens the platforms Fluvy knows.',
  'remote.apps[].key': 'A key that opens the app.',
  'remote.apps[].source': 'The player’s source the app is.',
  'remote.custom[].key': 'The key it stands in for.',
  'room.quick_actions[].attribute': 'An attribute its gauge reads in place of the state.',
  'room.quick_actions[].decimals': 'How many decimals its gauge’s reading has.',
  'room.quick_actions[].max':
    'The top of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own, or 100 for a percentage.',
  'room.quick_actions[].min':
    'The bottom of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own or 0; from zero, the maximum below it.',
  'room.quick_actions[].thresholds':
    'Thresholds of its gauge: the band its reading is in colours it, gives the round its icon and is read out by its label.',
  'room.quick_actions[].show_state':
    'Shows this quick action’s state in its round, or hides it, whatever the card says.',
  'room.rows[].row':
    'What the row stands for: the room’s lights, climate, blinds, fans or media, all its devices, those no other row counts, or devices you choose.',
  'room.rows[].entities': 'The entities a row of your own counts, from anywhere in the house.',
  'room.rows[].domain': 'Counts the room’s devices of these domains, in a row of your own.',
  'room.rows[].label':
    'Counts the room’s devices with these labels, their own or their device’s, in a row of your own.',
  'thermostats.thermostats[].show_window':
    'On, says "Window open" while its window is; off, only by a sensor it names; empty, as the card says.',
  'thermostats.thermostats[].window_entity':
    'The window sensor it reads, in place of one found on its device.',
  'thermostats.thermostats[].window_entities':
    'More window and door sensors it reads: "Window open" while any is open.',
  'room.readouts[].readout':
    'What the readout says: the room’s temperature, its humidity, how many of its lights or of its devices are on, or a sensor’s reading.',
  'rooms.rooms[].active_states':
    'Overrides the listed domains for this room and takes precedence over the card’s template.',
  'rooms.rooms[].active_template':
    'A live Jinja expression that decides when this room’s icon lights up, ahead of all other rules.',
  'rooms.rooms[].area': 'The room: its area.',
  'rooms.rooms[].humidity_entity':
    'The room’s humidity sensor, or a thermostat or a humidifier; left out, the area’s.',
  'rooms.rooms[].path': 'Where a tap on the room goes, before its page on the automatic dashboard.',
  'rooms.rooms[].quick_actions':
    'The rounds at the room’s end: its lights, thermostat, blinds, fans, players or robot vacuum by their words, or any entity; `defaults` puts the card’s default actions in its place. Left out, the card’s default actions.',
  'rooms.rooms[].vacuum':
    'The robot vacuum the room’s `vacuum` quick action sends to clean it; left out, the card’s.',
  'rooms.rooms[].temperature_entity':
    'The room’s temperature sensor, or a thermostat; left out, the area’s.',
  'rounds.items[].attribute': 'An attribute its gauge reads in place of the state.',
  'rounds.items[].decimals': 'How many decimals its gauge’s reading has.',
  'rounds.items[].max':
    'The top of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own, or 100 for a percentage.',
  'rounds.items[].min':
    'The bottom of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own or 0; from zero, the maximum below it.',
  'rounds.items[].thresholds':
    'Thresholds of its gauge: the band its reading is in colours it, gives the round its icon and is read out by its label.',
  'rounds.items[].show_state':
    'Shows this round’s state under its icon, or hides it, whatever the layout says.',
  'schedule.presets[].preset':
    'The preset’s key: comfort, eco, away, home, sleep, boost, activity, or the name of one of your own.',
  'waste.types[].color':
    'The type’s colour, on its circle, its row, its marker and its days to go: `#rrggbb` or `rgb(…)` worn as typed, a colour’s name or a tone of the palette in the palette’s tone of it. Left out, the one its name tells.',
  'waste.types[].match':
    'Where one calendar or one sensor says several types: the words that tell this one (`Paper`). Left out, all of them.',
  'template.quick_actions[].attribute': 'An attribute its gauge reads in place of the state.',
  'template.quick_actions[].decimals': 'How many decimals its gauge’s reading has.',
  'template.quick_actions[].group':
    'What the round acts on: the tile’s own controls, or one entity.',
  'template.quick_actions[].max':
    'The top of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own, or 100 for a percentage.',
  'template.quick_actions[].min':
    'The bottom of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own or 0; from zero, the maximum below it.',
  'template.quick_actions[].show_state': 'Shows this round’s state beside its icon.',
  'template.quick_actions[].thresholds':
    'Thresholds of its gauge: the band its reading is in colours it, gives the round its icon and is read out by its label.',
  'thermostats.thermostats[].rounds':
    'Rounds of its own after the one that opens it, each an entity with its own icon and actions: a schedule’s view, a window.',
  'tile.quick_actions[].attribute': 'An attribute its gauge reads in place of the state.',
  'tile.quick_actions[].decimals': 'How many decimals its gauge’s reading has.',
  'tile.quick_actions[].group': 'What the round acts on: the tile’s own controls, or one entity.',
  'tile.quick_actions[].max':
    'The top of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own, or 100 for a percentage.',
  'tile.quick_actions[].min':
    'The bottom of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own or 0; from zero, the maximum below it.',
  'tile.quick_actions[].show_state': 'Shows this round’s state beside its icon.',
  'tile.quick_actions[].thresholds':
    'Thresholds of its gauge: the band its reading is in colours it, gives the round its icon and is read out by its label.',
  'tiles.tiles[].quick_actions':
    'Small rounds at the compact tile’s end, as many as its width holds: `controls`, its entity’s own, or entities with their own icon, colour and actions, as the Tile card’s.',
  'vehicle.controls[].control':
    'One of the car’s controls; `entity`, or none, for the item’s entity of your own.',
  'vehicle.controls[].entity':
    'An entity of your own in the row: a switch, a button, a script, a scene, its name under its round.',
  'vehicle.quick_actions[].attribute': 'An attribute its gauge reads in place of the state.',
  'vehicle.quick_actions[].decimals': 'How many decimals its gauge’s reading has.',
  'vehicle.quick_actions[].max':
    'The top of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own, or 100 for a percentage.',
  'vehicle.quick_actions[].min':
    'The bottom of its gauge’s range: a figure, an entity or a template. Left out, the entity’s own or 0; from zero, the maximum below it.',
  'vehicle.quick_actions[].thresholds':
    'Thresholds of its gauge: the band its reading is in colours it, gives the round its icon and is read out by its label.',
  'vehicle.quick_actions[].show_state':
    'Shows this quick action’s state in its round, or hides it, whatever the card says.',
  'vehicle.roles[].role': 'What the entity is to the car.',
};
