import math
from dataclasses import dataclass, asdict


@dataclass
class AntennaSpec:
    name: str
    frequency_mhz: float
    gain_dbi: float
    beamwidth_deg: float
    impedance_ohm: float
    vswr: float
    polarization: str

    def to_dict(self):
        return asdict(self)


ANTENNA_TYPES = ["dipole", "yagi", "patch", "monopole", "parabolic"]


def calculate_wavelength(freq_mhz):
    """Return wavelength in metres for a given frequency in MHz."""
    return 3e8 / (freq_mhz * 1e6)


def analyze_antenna(antenna_type, freq_mhz, num_elements=1, height_m=None):
    """Return an AntennaSpec for the requested antenna type.

    Parameters
    ----------
    antenna_type : str  one of dipole / yagi / patch / monopole / parabolic
    freq_mhz     : float  operating frequency in MHz
    num_elements : int    number of elements (Yagi only, default 1)
    height_m     : float  height above ground in metres (monopole only)
    """
    t = antenna_type.lower().strip()
    if t == "dipole":
        return AntennaSpec("Half-Wave Dipole", freq_mhz, 2.15, 78.0, 73.0, 1.0, "Linear")
    elif t == "yagi":
        gain = 2.15 + (num_elements - 1) * 3.5
        bw = 78.0 / (10 ** (gain / 20))
        return AntennaSpec(
            str(num_elements) + "-Element Yagi-Uda",
            freq_mhz, round(gain, 2), round(bw, 1), 50.0, 1.2, "Linear"
        )
    elif t == "patch":
        return AntennaSpec("Microstrip Patch", freq_mhz, 7.0, 65.0, 50.0, 1.5, "Linear")
    elif t == "monopole":
        return AntennaSpec("Quarter-Wave Monopole", freq_mhz, 5.19, 45.0, 36.5, 1.0, "Vertical")
    elif t == "parabolic":
        return AntennaSpec("Parabolic Dish", freq_mhz, 35.0, 2.0, 50.0, 1.1, "Circular")
    else:
        raise ValueError("Unknown antenna type: " + t + ". Choose from: " + ", ".join(ANTENNA_TYPES))


def radiation_pattern_points(antenna_type, num_points=36):
    """Return list of dicts {angle_deg, gain_dbi} for a full 360-degree sweep.

    Parameters
    ----------
    antenna_type : str   one of dipole / yagi / patch / monopole / parabolic
    num_points   : int   angular samples (default 36 = every 10 degrees)
    """
    points = []
    t = antenna_type.lower().strip()
    for i in range(num_points):
        angle_rad = math.radians(i * (360.0 / num_points))
        if t == "dipole":
            gain = 2.15 * (math.sin(angle_rad) ** 2)
        elif t == "yagi":
            gain = 10.0 * max(0.0, math.cos(angle_rad)) ** 4
        elif t == "parabolic":
            gain = 35.0 * max(0.0, math.cos(angle_rad)) ** 20
        else:
            gain = 2.15 * abs(math.sin(angle_rad))
        points.append({
            "angle_deg": round(i * (360.0 / num_points), 1),
            "gain_dbi":  round(gain, 3),
        })
    return points
