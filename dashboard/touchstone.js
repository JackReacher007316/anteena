(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AnteenaTouchstone = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FREQUENCY_TO_GHZ = {
    hz: 1e-9,
    khz: 1e-6,
    mhz: 1e-3,
    ghz: 1,
  };

  function parse(text, filename) {
    const portMatch = String(filename || '').match(/\.s([12])p$/i);
    if (!portMatch) return null;
    const ports = Number(portMatch[1]);
    const valuesPerPoint = 1 + 2 * ports * ports;
    let frequencyUnit = 'ghz';
    let dataFormat = 'ma';
    let hasNetworkSection = false;
    let inNetworkSection = true;
    const values = [];

    for (const rawLine of String(text || '').split(/\r?\n/)) {
      const line = rawLine.replace(/!.*/, '').trim();
      if (!line) continue;
      if (/^\[noise data\]/i.test(line) || /^\[end\]/i.test(line)) break;
      if (/^\[network data\]/i.test(line)) {
        hasNetworkSection = true;
        inNetworkSection = true;
        continue;
      }
      if (/^\[[^\]]+\]/.test(line)) {
        hasNetworkSection = true;
        inNetworkSection = false;
        continue;
      }
      if (line.startsWith('#')) {
        const options = line.slice(1).trim().toLowerCase().split(/\s+/);
        const unit = options.find(token => Object.hasOwn(FREQUENCY_TO_GHZ, token));
        const format = options.find(token => ['db', 'ma', 'ri'].includes(token));
        if (unit) frequencyUnit = unit;
        if (format) dataFormat = format;
        continue;
      }
      if (hasNetworkSection && !inNetworkSection) continue;
      for (const token of line.split(/\s+/)) {
        const value = Number(token.replace(/[dD]/, 'e'));
        if (!Number.isFinite(value)) return null;
        values.push(value);
      }
    }

    if (!values.length || values.length % valuesPerPoint !== 0) return null;
    const points = [];
    for (let offset = 0; offset < values.length; offset += valuesPerPoint) {
      const frequency = values[offset] * FREQUENCY_TO_GHZ[frequencyUnit];
      const first = values[offset + 1];
      const second = values[offset + 2];
      if (!Number.isFinite(frequency) || frequency <= 0) continue;
      let s11;
      if (dataFormat === 'db') {
        s11 = first;
      } else if (dataFormat === 'ri') {
        s11 = 20 * Math.log10(Math.max(Math.hypot(first, second), 1e-12));
      } else {
        s11 = 20 * Math.log10(Math.max(Math.abs(first), 1e-12));
      }
      if (Number.isFinite(s11)) points.push({ frequency, s11 });
    }
    points.sort((a, b) => a.frequency - b.frequency);
    return points.length >= 3
      ? { f: points.map(point => point.frequency), s11: points.map(point => point.s11), name: filename }
      : null;
  }

  return Object.freeze({ parse });
});
