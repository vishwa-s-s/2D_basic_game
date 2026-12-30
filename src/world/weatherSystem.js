import * as THREE from 'three';

const SEASONS = [
  { name: 'Spring', icon: '🌸', foliage: '#3da842', weights: { sunny: 0.45, cloudy: 0.30, rain: 0.15, fog: 0.10 } },
  { name: 'Summer', icon: '☀️', foliage: '#2d9936', weights: { sunny: 0.65, cloudy: 0.20, rain: 0.08, fog: 0.07 } },
  { name: 'Monsoon', icon: '🌧️', foliage: '#237530', weights: { sunny: 0.18, cloudy: 0.30, rain: 0.42, fog: 0.10 } },
  { name: 'Winter', icon: '❄️', foliage: '#4f8f5a', weights: { sunny: 0.30, cloudy: 0.30, rain: 0.05, fog: 0.35 } },
];

const WEATHER_META = {
  sunny: { label: 'Sunny', icon: '☀️', turnout: 1.0, deliveryMult: 1.0 },
  cloudy: { label: 'Cloudy', icon: '⛅', turnout: 0.94, deliveryMult: 1.05 },
  rain: { label: 'Rain', icon: '🌧️', turnout: 0.82, deliveryMult: 1.18 },
  fog: { label: 'Fog', icon: '🌫️', turnout: 0.86, deliveryMult: 1.12 },
};

const REAL_SEC_PER_GAME_MIN = 0.6;

export function createWeatherSystem(scene, sun, hemi, envRefs = {}) {
  let day = 1;
  let timeMinutes = 480; // 08:00 AM
  let seasonIndex = 0;
  let weather = 'sunny';
  let timerSec = 110;
  let weatherEffectsEnabled = true;
  let rainCount = 320;

  // Lightweight outdoor rain particle field visible both outside and through glass doors/windows
  const maxDrops = 480;
  const rainPositions = new Float32Array(maxDrops * 3);
  for (let i = 0; i < maxDrops; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 46;
    rainPositions[i * 3 + 1] = Math.random() * 14;
    rainPositions[i * 3 + 2] = -13.5 - Math.random() * 18;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  rainGeo.setDrawRange(0, rainCount);
  const rainMat = new THREE.PointsMaterial({
    color: '#bae6fd',
    size: 0.16,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  scene.add(rainPoints);

  const skyColor = new THREE.Color('#a6d8f8');
  const fogColor = new THREE.Color('#dcecf8');
  const sunColor = new THREE.Color('#fff8eb');

  function pickNextWeather() {
    const weights = SEASONS[seasonIndex].weights;
    const r = Math.random();
    let acc = 0;
    for (const key of ['sunny', 'cloudy', 'rain', 'fog']) {
      acc += weights[key];
      if (r <= acc) {
        weather = key;
        return;
      }
    }
    weather = 'sunny';
  }

  function formatClock() {
    const h24 = Math.floor(timeMinutes / 60) % 24;
    const m = Math.floor(timeMinutes % 60);
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  function getHourFloat() {
    return (timeMinutes % 1440) / 60;
  }

  function applyVisuals(dt = 0) {
    const hr = getHourFloat();
    // Daylight curve: 0 at night, 1 at noon, warm transitions at sunrise (5.5-7.5) & sunset (17.5-19.5)
    let dayFactor = 0;
    if (hr >= 6 && hr <= 19) {
      dayFactor = Math.sin(((hr - 6) / 13) * Math.PI);
    }
    const isTwilight = (hr >= 5.2 && hr < 7.5) || (hr >= 17.2 && hr <= 19.6);
    const isNight = hr < 5.8 || hr >= 18.8;

    // Sun orbital arc
    const arc = Math.max(0.05, Math.min(0.95, (hr - 5.5) / 13.5));
    sun.position.set(Math.cos(arc * Math.PI) * -24, 6 + Math.sin(arc * Math.PI) * 24, -18);

    // Base sky & light tint
    if (isNight) {
      skyColor.set('#0f1c33');
      fogColor.set('#14233c');
      sunColor.set('#93b4e8');
      sun.intensity = 0.35;
      hemi.intensity = 0.65;
    } else if (isTwilight) {
      skyColor.set('#f59e6d');
      fogColor.set('#f2c09d');
      sunColor.set('#ffcf99');
      sun.intensity = 0.65;
      hemi.intensity = 0.85;
    } else {
      skyColor.set('#8fd0f7');
      fogColor.set('#d8ecf8');
      sunColor.set('#fff9ec');
      sun.intensity = 0.72 + dayFactor * 0.35;
      hemi.intensity = 0.92 + dayFactor * 0.22;
    }

    // Weather adjustments
    if (weather === 'cloudy') {
      skyColor.lerp(new THREE.Color('#7c8fa3'), 0.55);
      fogColor.lerp(new THREE.Color('#a8b6c7'), 0.55);
      sun.intensity *= 0.72;
    } else if (weather === 'rain') {
      skyColor.lerp(new THREE.Color('#475569'), 0.68);
      fogColor.lerp(new THREE.Color('#64748b'), 0.62);
      sun.intensity *= 0.56;
    } else if (weather === 'fog') {
      skyColor.lerp(new THREE.Color('#cbd5e1'), 0.72);
      fogColor.lerp(new THREE.Color('#cbd5e1'), 0.85);
      sun.intensity *= 0.65;
    }

    scene.background = skyColor;
    if (scene.fog) {
      scene.fog.color.copy(fogColor);
      scene.fog.near = weather === 'fog' ? 14 : weather === 'rain' ? 22 : 34;
      scene.fog.far = weather === 'fog' ? 42 : weather === 'rain' ? 60 : 88;
    }
    sun.color.copy(sunColor);

    // Streetlamps & glowing building windows at dusk/night
    if (envRefs.streetLights) {
      const lampOn = isNight || isTwilight || weather === 'rain';
      for (const lamp of envRefs.streetLights) {
        if (lamp.bulbMat) lamp.bulbMat.color.set(lampOn ? '#fef08a' : '#e2e8f0');
        if (lamp.light) lamp.light.intensity = lampOn ? 18 : 0;
      }
    }
    if (envRefs.buildingWindowMat) {
      envRefs.buildingWindowMat.emissiveIntensity = isNight ? 0.55 : isTwilight ? 0.28 : 0.0;
    }
    if (envRefs.treeMaterials) {
      const tint = SEASONS[seasonIndex].foliage;
      for (const tm of envRefs.treeMaterials) {
        tm.color.set(tint);
      }
    }
    if (envRefs.wetMaterials) {
      const wet = weather === 'rain';
      for (const wm of envRefs.wetMaterials) {
        wm.roughness = wet ? 0.16 : 0.88;
        wm.metalness = wet ? 0.35 : 0.04;
      }
    }

    // Rain animation
    const showRain = weather === 'rain' && weatherEffectsEnabled;
    rainPoints.visible = showRain;
    if (showRain && dt > 0) {
      const posArr = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        const yIdx = i * 3 + 1;
        posArr[yIdx] -= 19.0 * dt;
        if (posArr[yIdx] < 0) posArr[yIdx] = 14.0;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
  }

  applyVisuals(0);

  return {
    update(dt) {
      if (dt <= 0) return;
      timeMinutes += dt / REAL_SEC_PER_GAME_MIN;
      if (timeMinutes >= 1440) {
        timeMinutes -= 1440;
        day++;
        seasonIndex = Math.floor((day - 1) / 3) % SEASONS.length;
      }
      timerSec -= dt;
      if (timerSec <= 0) {
        timerSec = 95 + Math.random() * 45;
        pickNextWeather();
      }
      applyVisuals(dt);
    },
    setQuality(quality, weatherFx = true) {
      weatherEffectsEnabled = !!weatherFx;
      rainCount = quality === 'low' ? 140 : quality === 'high' ? 460 : 300;
      rainGeo.setDrawRange(0, rainCount);
      rainPoints.visible = weather === 'rain' && weatherEffectsEnabled;
    },
    getTurnoutMultiplier: () => WEATHER_META[weather]?.turnout || 1.0,
    getDeliveryTimeMultiplier: () => WEATHER_META[weather]?.deliveryMult || 1.0,
    getHourFloat,
    formatClock,
    getDay: () => day,
    getTimeMinutes: () => timeMinutes,
    getWeather: () => weather,
    getWeatherMeta: () => WEATHER_META[weather] || WEATHER_META.sunny,
    getSeason: () => SEASONS[seasonIndex] || SEASONS[0],
    getState: () => ({
      day,
      timeMinutes,
      weather,
      seasonIndex,
      timerSec,
    }),
    restoreState(st) {
      if (!st) return;
      if (typeof st.day === 'number') day = Math.max(1, Math.round(st.day));
      if (typeof st.timeMinutes === 'number') timeMinutes = Math.max(0, Math.min(1439.9, st.timeMinutes));
      if (typeof st.seasonIndex === 'number') seasonIndex = Math.max(0, Math.min(SEASONS.length - 1, Math.round(st.seasonIndex)));
      if (['sunny', 'cloudy', 'rain', 'fog'].includes(st.weather)) weather = st.weather;
      if (typeof st.timerSec === 'number') timerSec = Math.max(5, st.timerSec);
      applyVisuals(0);
    },
  };
}
