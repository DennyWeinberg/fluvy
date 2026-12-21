Use the **Battery monitor** for one battery management system (BMS). It reads the sensors your integration
already exposes. It sends no commands to the BMS. For a combined view of several batteries, see
[Batteries](batteries.md).

Start with the sensor that reports the pack’s state of charge in percent. When you add a card from the picker,
Fluvy looks for a sensor ending in `_state_of_charge` with a matching `_cell_voltage_1` or a BMS name. It fills in
the sensors it recognises by their common prefix. These are ordinary editable entries. Check the pack, add any
sensors with different names and put them in the order you want.

### Reading a pack

Use the subtitle for runtime, the indicators for on/off sensors and the readouts for numbers. Add as many
measurements as you need, such as capacity, cycle count, balancing current and individual temperatures.
Each reading uses its sensor’s unit. You can rename it and choose a colour in the visual editor.

```yaml
type: custom:fluvy-bms-card
entity: sensor.bank_state_of_charge
name: Solar battery
subtitle: sensor.bank_total_runtime_formatted
statuses:
  - entity: binary_sensor.bank_charging
    name: Charge
    color: green
  - binary_sensor.bank_discharging
  - binary_sensor.bank_balancing
readouts:
  - sensor.bank_total_voltage
  - sensor.bank_current
  - sensor.bank_capacity_remaining
  - sensor.bank_charging_cycles
cells:
  - entity: sensor.bank_cell_voltage_1
    resistance: sensor.bank_cell_resistance_1
  - entity: sensor.bank_cell_voltage_2
    resistance: sensor.bank_cell_resistance_2
columns: 2
low_color: orange
high_color: blue
```

### Comparing cells

Give each cell its voltage sensor, optionally its own resistance sensor and a name. A bare voltage sensor works
too. The card numbers unnamed cells in list order. Give each cell its physical number as a name if you skip cells
or change the order. The grid fits the available width, up to the number of columns you choose.

Voltages in mV are converted to V. A voltage sensor without a unit is read in V. **Δ** is the difference
between the highest and lowest listed voltages, in mV. With at least two cells, arrows and colour mark all cells
at either extreme unless all readings agree. If any listed voltage is missing or has an incompatible unit, the
other readings stay visible and the comparison waits. Set `show_delta: false` to hide the difference.

The arrows compare the listed cells with each other. Consult your BMS for limits and alarms.
