"""
Generate realistic multi-well production data for PetroFlow testing.

Physics-based decline curves with real-world operational noise:
- Hyperbolic decline (Arps) with b-factor variation
- Water cut increase over time (aquifer encroachment / water breakthrough)
- GOR increase as pressure drops below bubble point
- Shut-in events (workovers, pump failures, weather)
- Choke management in early life
- Measurement noise (meter drift, allocation errors)
- Seasonal effects (winter freeze-offs in Permian)
- Workover bumps (re-stimulation, artificial lift changes)
"""

import csv
import random
import math
from datetime import date, timedelta
from typing import Optional

random.seed(42)  # Reproducible but realistic


def arps_decline(qi: float, di: float, b: float, t_months: int) -> float:
    """Arps hyperbolic decline: q = qi / (1 + b*Di*t)^(1/b)"""
    if b < 0.001:  # Exponential
        return qi * math.exp(-di * t_months)
    return qi / ((1 + b * di * t_months) ** (1 / b))


def add_noise(value: float, noise_pct: float = 0.08) -> float:
    """Add Gaussian noise to a value."""
    return max(0, value * (1 + random.gauss(0, noise_pct)))


def seasonal_factor(month: int) -> float:
    """Winter slowdown (freeze-offs, holidays) in Permian Basin."""
    # Jan-Feb: ~5-12% reduction, Dec: slight reduction
    factors = {1: 0.91, 2: 0.93, 3: 0.98, 4: 1.0, 5: 1.0, 6: 1.0,
               7: 0.99, 8: 0.99, 9: 1.0, 10: 1.0, 11: 0.98, 12: 0.95}
    return factors.get(month, 1.0)


# ──────────────────────────────────────────────────
# Well definitions with physics parameters
# ──────────────────────────────────────────────────

wells = [
    {
        "name": "MESA VERDE 1-24H",
        "first_prod": date(2019, 2, 1),
        "qi_oil": 1150,      # bbl/d initial peak
        "di": 0.085,          # monthly nominal decline
        "b": 1.15,            # hyperbolic exponent
        "initial_gor": 1.8,   # Mcf/bbl
        "gor_increase_rate": 0.008,  # monthly GOR growth rate
        "initial_wc": 0.18,   # initial water cut fraction
        "wc_growth": 0.003,   # monthly water cut growth
        "max_wc": 0.72,
        "choke_months": 3,    # months of choke management
        "choke_factor": 0.75, # rate reduction during choke
        "events": [
            # (month_offset, type, duration_months, rate_multiplier, note)
            (14, "pump_failure", 1, 0.0, "ESP failure — waiting on parts"),
            (15, "restart", 0, 0.85, "ESP replaced, lower rate"),
            (36, "workover", 1, 0.0, "Planned workover — tubing change"),
            (37, "restart", 0, 0.92, "New tubing, better flow"),
            (60, "choke_change", 0, 1.08, "Opened choke 32/64 to 40/64"),
        ],
        "noise_pct": 0.07,
    },
    {
        "name": "COPPER RIDGE 2-15H",
        "first_prod": date(2019, 7, 1),
        "qi_oil": 780,        # Lower IP - child well frac interference
        "di": 0.095,
        "b": 1.05,
        "initial_gor": 2.1,
        "gor_increase_rate": 0.010,
        "initial_wc": 0.25,
        "wc_growth": 0.004,
        "max_wc": 0.68,
        "choke_months": 2,
        "choke_factor": 0.80,
        "events": [
            (8, "pump_issue", 1, 0.15, "Rod pump failure — low rate"),
            (24, "interference", 0, 0.88, "Frac hit from offset well"),
            (38, "restim", 1, 0.0, "Re-stimulation workover"),
            (39, "restim_bump", 0, 1.65, "Post-restim bump — 65% rate increase"),
            # Restim effect decays faster
        ],
        "restim_month": 39,   # Track for faster post-restim decline
        "restim_di": 0.12,    # Higher decline after restim
        "noise_pct": 0.09,
    },
    {
        "name": "DIAMOND CREEK 3-8H",
        "first_prod": date(2020, 4, 1),
        "qi_oil": 620,        # More gassy well, lower oil
        "di": 0.070,
        "b": 1.30,            # Higher b — flatter decline (gas well behavior)
        "initial_gor": 4.5,   # High GOR — near bubble point
        "gor_increase_rate": 0.018,  # Rapid GOR increase
        "initial_wc": 0.12,
        "wc_growth": 0.002,
        "max_wc": 0.45,
        "choke_months": 4,
        "choke_factor": 0.70,
        "events": [
            (13, "gas_lift", 0, 1.12, "Gas lift installed — rate increase"),
            (28, "freeze_off", 1, 0.0, "Feb 2023 freeze-off — 3 weeks down"),
            (42, "slugging", 0, 0.90, "Liquid loading / slugging issues"),
        ],
        "noise_pct": 0.10,    # More noise — gas well allocation issues
    },
    {
        "name": "SUNSET PEAK 4-12H",
        "first_prod": date(2018, 12, 1),
        "qi_oil": 540,        # Lower IP — poor well
        "di": 0.110,          # Steeper decline
        "b": 0.85,
        "initial_gor": 1.4,
        "gor_increase_rate": 0.006,
        "initial_wc": 0.38,   # High initial water cut — cement issue
        "wc_growth": 0.005,   # Rapid water cut increase
        "max_wc": 0.88,       # Gets very watery
        "choke_months": 1,
        "choke_factor": 0.85,
        "events": [
            (5, "water_spike", 0, 0.80, "Water breakthrough — casing leak suspected"),
            (23, "squeeze", 1, 0.0, "Remedial cement squeeze"),
            (24, "post_squeeze", 0, 1.15, "Post-squeeze — water cut reduced temporarily"),
            (48, "waterout", 0, 0.70, "Severe water production — considering P&A"),
        ],
        "noise_pct": 0.08,
    },
    {
        "name": "EAGLE BLUFF 5-31V",
        "first_prod": date(2019, 8, 1),
        "qi_oil": 185,        # Low IP — vertical well
        "di": 0.045,          # Slower decline — conventional vertical
        "b": 0.60,            # Lower b — more exponential behavior
        "initial_gor": 0.9,
        "gor_increase_rate": 0.004,
        "initial_wc": 0.22,
        "wc_growth": 0.003,
        "max_wc": 0.65,
        "choke_months": 0,
        "choke_factor": 1.0,
        "events": [
            (18, "rod_pump_fail", 1, 0.0, "Rod pump failure"),
            (19, "restart", 0, 0.95, "Rod pump replaced"),
            (42, "decline_steepen", 0, 0.85, "Accelerated decline — depletion"),
            # Shut in at month 63 (Q4 2024)
            (63, "shut_in", 99, 0.0, "Shut in — uneconomic at current prices"),
        ],
        "noise_pct": 0.06,
    },
    {
        "name": "THUNDERHAWK 6-22H",
        "first_prod": date(2018, 7, 1),
        "qi_oil": 2100,       # Monster well — highest IP
        "di": 0.075,
        "b": 1.25,
        "initial_gor": 2.3,
        "gor_increase_rate": 0.009,
        "initial_wc": 0.14,
        "wc_growth": 0.0025,
        "max_wc": 0.55,
        "choke_months": 5,    # Long choke management
        "choke_factor": 0.65, # Heavy choke
        "events": [
            (10, "esp_trip", 1, 0.05, "ESP tripped — vibration alarm"),
            (11, "restart", 0, 0.93, "ESP restarted after inspection"),
            (30, "gas_lift_conv", 0, 1.05, "Converted ESP to gas lift"),
            (45, "coil_tubing", 1, 0.0, "Coiled tubing cleanout"),
            (46, "restart", 0, 0.97, "Post-cleanout — minor improvement"),
            (72, "choke_open", 0, 1.06, "Opened choke for rate test"),
        ],
        "noise_pct": 0.07,
    },
    {
        "name": "IRON HORSE 7-5H",
        "first_prod": date(2021, 9, 1),
        "qi_oil": 1380,       # Strong modern completion
        "di": 0.080,
        "b": 1.20,
        "initial_gor": 2.0,
        "gor_increase_rate": 0.007,
        "initial_wc": 0.16,
        "wc_growth": 0.003,
        "max_wc": 0.60,
        "choke_months": 4,
        "choke_factor": 0.72,
        "events": [
            (6, "flowback_end", 0, 1.10, "Flowback period ended — cleaner oil"),
            (22, "freeze_off", 1, 0.0, "Winter storm — 3 weeks offline"),
            (36, "plunger_lift", 0, 1.08, "Plunger lift installed"),
        ],
        "noise_pct": 0.08,
    },
]


def generate_well_production(well: dict) -> list[dict]:
    """Generate monthly production records for a single well."""
    records = []
    end_date = date(2025, 12, 1)  # Generate through end of 2025

    current_date = well["first_prod"]
    t = 0  # Month counter
    cum_oil = 0.0
    cum_gas = 0.0
    cum_water = 0.0

    # Track active events
    rate_multiplier = 1.0
    is_shut_in = False
    post_restim_t: Optional[int] = None  # Track months since restimulation

    while current_date <= end_date:
        month = current_date.month

        # ── Check for events ──
        for evt in well.get("events", []):
            evt_month, evt_type, evt_duration, evt_mult, evt_note = evt
            if t == evt_month:
                if evt_mult == 0.0 and evt_duration > 0:
                    is_shut_in = True
                elif evt_mult == 0.0 and evt_duration >= 90:
                    is_shut_in = True  # Permanent shut-in
                elif evt_type == "restim_bump":
                    rate_multiplier = evt_mult
                    post_restim_t = 0
                else:
                    is_shut_in = False
                    rate_multiplier = evt_mult
            elif t == evt_month + evt_duration and evt_duration > 0 and evt_mult == 0.0:
                # End of shut-in (check next event for restart rate)
                is_shut_in = False

        # ── Calculate base decline rate ──
        if post_restim_t is not None and "restim_di" in well:
            # After restimulation: use restim parameters on top of base
            base_at_restim = arps_decline(well["qi_oil"], well["di"], well["b"],
                                           well.get("restim_month", t) - 1)
            restim_qi = base_at_restim * rate_multiplier
            oil_rate = arps_decline(restim_qi, well["restim_di"], 0.9, post_restim_t)
            post_restim_t += 1
        else:
            oil_rate = arps_decline(well["qi_oil"], well["di"], well["b"], t)

        # ── Apply choke management ──
        if t < well.get("choke_months", 0):
            # Gradual choke opening
            choke_progress = t / well["choke_months"]
            choke_mult = well["choke_factor"] + (1 - well["choke_factor"]) * choke_progress
            oil_rate *= choke_mult

        # ── Apply rate multiplier from events ──
        if post_restim_t is None:  # Don't double-apply for restim
            oil_rate *= rate_multiplier

        # ── Handle shut-in ──
        if is_shut_in:
            days_on = 0
            oil_rate_final = 0
            gas_rate = 0
            water_rate = 0
            gor = 0
            water_cut = 0
        else:
            # ── Seasonal effects ──
            oil_rate *= seasonal_factor(month)

            # ── Add measurement noise ──
            oil_rate_final = round(add_noise(oil_rate, well["noise_pct"]), 1)
            oil_rate_final = max(0, oil_rate_final)

            # ── GOR calculation (increases over time) ──
            base_gor = well["initial_gor"] * (1 + well["gor_increase_rate"] * t)
            # Add some non-linearity — GOR accelerates as pressure drops
            if t > 24:
                base_gor *= (1 + 0.003 * (t - 24))
            gor = round(add_noise(base_gor, 0.05), 2)

            # ── Gas rate from GOR ──
            gas_rate = round(oil_rate_final * gor, 1)

            # ── Water cut calculation ──
            wc = min(well["max_wc"],
                     well["initial_wc"] + well["wc_growth"] * t)
            # Water breakthrough events
            for evt in well.get("events", []):
                if evt[1] == "water_spike" and t >= evt[0]:
                    wc = min(well["max_wc"], wc * 1.15)
                elif evt[1] == "post_squeeze" and evt[0] <= t < evt[0] + 8:
                    wc *= 0.82  # Temporary reduction after squeeze
                elif evt[1] == "waterout" and t >= evt[0]:
                    wc = min(well["max_wc"], wc * 1.25)

            water_cut = round(add_noise(wc, 0.04), 3)
            water_cut = min(0.95, max(0, water_cut))

            # ── Water rate from water cut: wc = Qw / (Qo + Qw) ──
            if water_cut < 0.99:
                water_rate = round(oil_rate_final * water_cut / (1 - water_cut), 1)
            else:
                water_rate = round(oil_rate_final * 50, 1)
            water_rate = max(0, add_noise(water_rate, 0.06))
            water_rate = round(water_rate, 1)

            # ── Days on production ──
            # Some months not full — equipment, weather
            if month == 2:
                max_days = 28
            elif month in [4, 6, 9, 11]:
                max_days = 30
            else:
                max_days = 31

            # Occasional partial months
            if random.random() < 0.08:  # 8% chance of partial month
                days_on = random.randint(int(max_days * 0.5), max_days - 2)
            else:
                days_on = max_days

        # ── Cumulative calculations ──
        if not is_shut_in:
            monthly_oil = oil_rate_final * days_on
            monthly_gas = gas_rate * days_on
            monthly_water = water_rate * days_on
            cum_oil += monthly_oil
            cum_gas += monthly_gas
            cum_water += monthly_water

        # ── Build record ──
        record = {
            "well_name": well["name"],
            "date": current_date.strftime("%Y-%m-%d"),
            "oil_rate": oil_rate_final if not is_shut_in else 0,
            "gas_rate": round(gas_rate, 1) if not is_shut_in else 0,
            "water_rate": round(water_rate, 1) if not is_shut_in else 0,
            "days_on": days_on if not is_shut_in else 0,
            "gor": gor if not is_shut_in else 0,
            "water_cut": round(water_cut, 3) if not is_shut_in else 0,
        }

        # ── Sparse data — not every field every month (realistic) ──
        # Pressures: only reported every few months
        if not is_shut_in and (t % 3 == 0 or t < 6):
            # Tubing pressure declines over time
            base_tbg = random.uniform(250, 450) * (1 - 0.005 * t)
            record["tubing_pressure"] = round(max(80, add_noise(base_tbg, 0.05)), 0)
            record["casing_pressure"] = round(record["tubing_pressure"] * random.uniform(1.3, 1.8), 0)
        else:
            record["tubing_pressure"] = ""
            record["casing_pressure"] = ""

        records.append(record)

        # ── Advance to next month ──
        if current_date.month == 12:
            current_date = date(current_date.year + 1, 1, 1)
        else:
            current_date = date(current_date.year, current_date.month + 1, 1)
        t += 1

    return records


def main():
    all_records = []
    for well in wells:
        print(f"Generating: {well['name']} ({well['first_prod']} to 2025-12)")
        records = generate_well_production(well)
        all_records.extend(records)

        # Stats
        producing = [r for r in records if r["oil_rate"] > 0]
        if producing:
            peak = max(r["oil_rate"] for r in producing)
            last = producing[-1]["oil_rate"]
            total_months = len(records)
            shut_months = sum(1 for r in records if r["oil_rate"] == 0)
            print(f"  -> {total_months} months, peak {peak} bbl/d, "
                  f"last {last} bbl/d, {shut_months} months shut-in")

    # Write CSV
    fieldnames = ["well_name", "date", "oil_rate", "gas_rate", "water_rate",
                  "days_on", "gor", "water_cut", "tubing_pressure", "casing_pressure"]

    output_path = "test_data/production_data.csv"
    with open(output_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(all_records)

    print(f"\nTotal records: {len(all_records)}")
    print(f"Written to: {output_path}")


if __name__ == "__main__":
    main()
