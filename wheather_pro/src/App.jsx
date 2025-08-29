import { useState } from "react";
import "./styles.css";

// WMO weather codes used by Open-Meteo
// Source: Open-Meteo docs — WMO Weather interpretation codes
// https://open-meteo.com/en/docs
const WMO = {
  0: ["Clear sky", "☀️"],
  1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Rime fog", "🌫️"],
  51: ["Drizzle (light)", "🌦️"],
  53: ["Drizzle (moderate)", "🌦️"],
  55: ["Drizzle (dense)", "🌧️"],
  56: ["Freezing drizzle (light)", "🌧️"],
  57: ["Freezing drizzle (dense)", "🌧️"],
  61: ["Rain (slight)", "🌧️"],
  63: ["Rain (moderate)", "🌧️"],
  65: ["Rain (heavy)", "🌧️"],
  66: ["Freezing rain (light)", "🌧️"],
  67: ["Freezing rain (heavy)", "🌧️"],
  71: ["Snow (slight)", "🌨️"],
  73: ["Snow (moderate)", "🌨️"],
  75: ["Snow (heavy)", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Rain showers (slight)", "🌦️"],
  81: ["Rain showers (moderate)", "🌦️"],
  82: ["Rain showers (violent)", "🌧️"],
  85: ["Snow showers (slight)", "🌨️"],
  86: ["Snow showers (heavy)", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm (slight hail)", "⛈️"],
  99: ["Thunderstorm (heavy hail)", "⛈️"],
};

export default function App() {
  const [query, setQuery] = useState("");
  const [units, setUnits] = useState({
    temperature: "celsius", // "celsius" | "fahrenheit"
    wind: "kmh",            // "kmh" | "mph" | "ms" | "kn"
  });
  const [city, setCity] = useState(null);        // { name, country, lat, lon, timezone }
  const [weather, setWeather] = useState(null);  // { temp, code, wind, windDir, time }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch(e) {
    e.preventDefault();
    setError("");
    setWeather(null);
    setCity(null);

    const q = query.trim();
    if (!q) {
      setError("Type a city name, e.g., London or Bengaluru.");
      return;
    }

    setLoading(true);
    try {
      // 1) Geocode city -> lat/lon (Open-Meteo Geocoding API)
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          q
        )}&count=1&language=en`
      );
      if (!geoRes.ok) throw new Error("Geocoding failed");
      const geo = await geoRes.json();

      if (!geo.results || geo.results.length === 0) {
        setError("No matching city found.");
        setLoading(false);
        return;
      }
      const g = geo.results[0];
      const meta = {
        name: g.name,
        country: g.country,
        lat: g.latitude,
        lon: g.longitude,
        timezone: g.timezone,
      };
      setCity(meta);

      // 2) Fetch current weather (Open-Meteo forecast API)
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", meta.lat);
      url.searchParams.set("longitude", meta.lon);
      // Newer API style: use `current=` to request specific variables
      url.searchParams.set(
        "current",
        "temperature_2m,weather_code,wind_speed_10m,wind_direction_10m"
      );
      url.searchParams.set("temperature_unit", units.temperature);
      url.searchParams.set("wind_speed_unit", units.wind);
      url.searchParams.set("timezone", "auto");

      const wxRes = await fetch(url);
      if (!wxRes.ok) throw new Error("Weather fetch failed");
      const data = await wxRes.json();

      // Support both new `current.*` and legacy `current_weather.*` keys
      const cur = data.current || data.current_weather || {};
      const w = {
        temp:
          cur.temperature_2m ??
          cur.temperature ??
          null,
        code:
          cur.weather_code ??
          cur.weathercode ??
          null,
        wind:
          cur.wind_speed_10m ??
          cur.windspeed ??
          null,
        windDir:
          cur.wind_direction_10m ??
          cur.winddirection ??
          null,
        time: cur.time || null,
      };
      setWeather(w);
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const unitSymbol = units.temperature === "celsius" ? "°C" : "°F";
  const windSymbol = { kmh: "km/h", mph: "mph", ms: "m/s", kn: "kn" }[units.wind];

  return (
    <div className="app">
      <header className="header">
        <h1>Weather Now</h1>
        <p className="sub">Fast current conditions for any city.</p>
      </header>

      <form className="search" onSubmit={handleSearch}>
        <input
          placeholder="Search city (e.g., London, Bengaluru, Tokyo)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="City name"
        />
        <button type="submit" disabled={loading}>
          {loading ? "Searching…" : "Get Weather"}
        </button>
      </form>

      <div className="row">
        <label className="picker">
          Temp unit:
          <select
            value={units.temperature}
            onChange={(e) =>
              setUnits((u) => ({ ...u, temperature: e.target.value }))
            }
          >
            <option value="celsius">°C (Celsius)</option>
            <option value="fahrenheit">°F (Fahrenheit)</option>
          </select>
        </label>

        <label className="picker">
          Wind unit:
          <select
            value={units.wind}
            onChange={(e) => setUnits((u) => ({ ...u, wind: e.target.value }))}
          >
            <option value="kmh">km/h</option>
            <option value="mph">mph</option>
            <option value="ms">m/s</option>
            <option value="kn">knots</option>
          </select>
        </label>
      </div>

      {error && <div className="error">{error}</div>}

      {city && weather && (
        <div className="card">
          <div className="card-head">
            <div>
              <h2>
                {city.name}, {city.country}
              </h2>
              <p className="muted">
                {city.lat.toFixed(2)}, {city.lon.toFixed(2)} • {city.timezone}
              </p>
            </div>
            <div className="icon">
              {(WMO[weather.code]?.[1] || "🌍")}
            </div>
          </div>

          <div className="stats">
            <div className="stat">
              <div className="label">Temperature</div>
              <div className="value">
                {weather.temp != null ? `${Math.round(weather.temp)}${unitSymbol}` : "—"}
              </div>
            </div>

            <div className="stat">
              <div className="label">Condition</div>
              <div className="value">
                {WMO[weather.code]?.[0] || `Code ${weather.code ?? "—"}`}
              </div>
            </div>

            <div className="stat">
              <div className="label">Wind</div>
              <div className="value">
                {weather.wind != null ? `${Math.round(weather.wind)} ${windSymbol}` : "—"}
                {weather.windDir != null ? (
                  <span className="muted small"> • {Math.round(weather.windDir)}°</span>
                ) : null}
              </div>
            </div>
          </div>

          {weather.time && (
            <p className="muted small">As of: {new Date(weather.time).toLocaleString()}</p>
          )}
        </div>
      )}

      <footer className="footer">
        <p className="muted small">
          Data: Open-Meteo Forecast & Geocoding APIs (no API key required).
        </p>
      </footer>
    </div>
  );
}
