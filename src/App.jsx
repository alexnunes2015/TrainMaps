import { useEffect, useMemo, useRef, useState } from 'react';
import { divIcon } from 'leaflet';
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import trainCatalog from './data/trainCatalog.json';
import trainCardFallbackBg from './assets/train-card-bg.svg';
import cp3400Photo from './assets/trains/cp3400.jpg';
import cp2240Photo from './assets/trains/cp2240.jpg';
import cp2200Photo from './assets/trains/cp2200.jpg';
import cp2300Photo from './assets/trains/cp2300.jpg';
import cp0450Photo from './assets/trains/cp0450.jpg';
import cp1400Photo from './assets/trains/cp1400.jpg';
import fertagus3500Photo from './assets/trains/fertagus3500.jpg';
import celtaPhoto from './assets/trains/celta-internacional.jpg';
import alphaPendularPhoto from './assets/trains/alpha-pendular.jpg';
import cp5600Photo from './assets/trains/cp5600-ic.jpg';
import captrainEuro4000Photo from './assets/trains/captrain-euro4000.jpg';

const PT_MAINLAND_BBOX = {
  south: 36.9,
  west: -9.6,
  north: 42.2,
  east: -6
};
const OVERPASS_ENDPOINTS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter'
];
const OVERPASS_COOLDOWN_MS = 10 * 60 * 1000;
const overpassEndpointCooldownUntil = new Map();
const CARRIAGE_SPACING_METERS = 13;
const CARRIAGE_COUNT = 4;
const RAIL_CACHE_KEY = 'trainmaps:rail-cache:v1';
const RAIL_CACHE_TTL_MS = 1 * 60 * 60 * 1000;
const MAX_SPEED_KMH = 110;
const MAX_POWER_NOTCH = 5;
const MAX_BRAKE_NOTCH = 8;
const HEADING_SMOOTHING_ALPHA = 0.85;
const STATION_STOP_SCORE_RADIUS_METERS = 100;
const STATION_STOP_MAX_SPEED_KMH = 1;
const TRAIN_CARD_PHOTOS = {
  cp3400: cp3400Photo,
  cp2240: cp2240Photo,
  cp2200: cp2200Photo,
  cp2300: cp2300Photo,
  cp0450: cp0450Photo,
  cp1400: cp1400Photo,
  fertagus3500: fertagus3500Photo,
  'celta-internacional': celtaPhoto,
  'alpha-pendular': alphaPendularPhoto,
  'cp5600-ic': cp5600Photo,
  'captrain-euro4000': captrainEuro4000Photo
};
const HISTORICAL_BASE_FACTS = [
  'A 28 de outubro de 1856 partiu de Lisboa para o Carregado o primeiro comboio em Portugal.',
  'A estacao de Santa Apolonia foi a primeira estacao ferroviaria portuguesa.',
  'A Linha de Cascais foi pioneira na eletrificacao ferroviaria em Portugal, em 1926.',
  'A Ponte D. Maria Pia, inaugurada em 1877, marcou a engenharia ferroviaria europeia.',
  'A Linha do Douro foi aberta em 1875 e chegou a Barca d\'Alva em 1887.'
];
const HISTORICAL_SERVICE_FACTS = {
  urban: [
    'Os servicos urbanos cresceram para responder ao aumento pendular nas grandes areas metropolitanas.',
    'A eletrificacao das linhas suburbanas acelerou a modernizacao da oferta de proximidade.',
    'A evolucao da sinalizacao aumentou frequencia e regularidade nos trocos urbanos.',
    'Interfaces como Campanha, Oriente e Rossio foram decisivas na integracao modal.',
    'A exploracao suburbana tornou-se central na historia recente da CP.'
  ],
  regional: [
    'Os regionais mantiveram a coesao territorial quando muitas ligacoes rodoviarias ainda eram limitadas.',
    'Linhas regionais preservaram corredores historicos para passageiros e mercadorias.',
    'A renovacao de estacoes secundarias foi essencial para manter servico local.',
    'Muitos trocos regionais herdaram tracados ferroviarios do seculo XIX.',
    'A continuidade dos regionais ajudou a manter atividade economica em cidades medias.'
  ],
  interregional: [
    'Os InterRegionais nasceram para encurtar tempos sem perder cobertura de cidades medias.',
    'A categoria InterRegional consolidou ligacoes entre polos fora dos principais eixos AP/IC.',
    'Muitos servicos InterRegionais aproveitam infraestrutura historica modernizada.',
    'A operacao InterRegional equilibra oferta de media distancia e custo operacional.',
    'Paragens selecionadas em IR seguem uma logica historica de procura acumulada.'
  ],
  intercidades: [
    'A marca Intercidades modernizou a media/longa distancia em Portugal no final do seculo XX.',
    'Os eixos Lisboa-Porto e Lisboa-Algarve foram centrais na afirmacao dos IC.',
    'A eletrificacao de corredores principais permitiu ganhar regularidade nos Intercidades.',
    'A reorganizacao de horarios IC acompanhou a evolucao da procura nacional.',
    'Os IC ajudaram a reduzir isolamento relativo de varias capitais de distrito.'
  ],
  alpha: [
    'O Alpha Pendular simboliza a entrada de Portugal na alta performance ferroviaria comercial.',
    'A melhoria progressiva da Linha do Norte foi chave para tempos competitivos do Alpha.',
    'Servicos Alpha reforcaram a ligacao rapida entre os principais centros urbanos.',
    'A introducao de material dedicado de longo curso elevou conforto e fiabilidade.',
    'A marca AP consolidou um novo padrao de viagem ferroviaria em Portugal.'
  ],
  international: [
    'As ligacoes internacionais retomam uma tradicao historica de atravessar fronteiras por ferrovia.',
    'Os servicos transfronteiricos ibericos fortaleceram intercambio economico e cultural.',
    'A cooperacao entre operadores de paises vizinhos marcou varias fases da historia ferroviaria.',
    'Corredores internacionais exigiram harmonizacao tecnica e operacional ao longo do tempo.',
    'A ligacao ao noroeste iberico manteve relevancia historica para mobilidade regional.'
  ],
  freight: [
    'O transporte ferroviario de mercadorias foi decisivo para industria e portos portugueses.',
    'Corredores de carga ligaram zonas industriais a terminais logisticos desde cedo.',
    'A modernizacao de terminais intermodais renovou a relevancia historica da carga ferroviaria.',
    'Ligacoes a Sines, Leixoes e Aveiro ganharam peso estrategico na rede de mercadorias.',
    'A historia da ferrovia em Portugal tambem se escreve nos comboios de carga.'
  ]
};
const HISTORICAL_TRAIN_FACTS = {
  'alpha-pendular': [
    'A familia Pendular introduziu inclinacao ativa no servico comercial em Portugal.',
    'O material AP foi pensado para explorar corredores eletrificados de longa distancia.',
    'A entrada do Pendular marcou uma nova fase de competitividade ferroviaria.',
    'As composicoes AP consolidaram o servico premium de passageiros da CP.',
    'A frota AP e referencia na historia recente do longo curso nacional.'
  ],
  'cp5600-ic': [
    'A tracao eletrica moderna de longa distancia reforcou o papel dos Intercidades.',
    'Locomotivas eletricas de nova geracao elevaram desempenho e fiabilidade da oferta IC.',
    'Composicoes rebocadas por locomotiva mantiveram papel importante no longo curso.',
    'A renovacao deste material acompanhou a evolucao da Linha do Norte e do Sul.',
    'Este tipo de composicao atravessa varias decadas da historia recente da CP.'
  ],
  cp2240: [
    'As unidades da serie 2240 ficaram associadas a uma fase de renovacao dos suburbanos de Lisboa.',
    'A familia 2240 ajudou a estabilizar a oferta pendular em corredores de elevada procura.',
    'A modernizacao deste material acompanhou a evolucao da rede eletrificada lisboeta.',
    'A serie 2240 tornou-se uma presenca regular em servicos urbanos e suburbanos.',
    'Este material representa a transicao para operacoes metropolitanas mais consistentes.'
  ],
  cp2300: [
    'As series 2300/2400 marcaram varias decadas dos servicos urbanos na area de Lisboa.',
    'Este material esteve ligado historicamente a corredores estruturantes como a Linha de Sintra.',
    'A longevidade operacional da serie 2300/2400 mostra a sua importancia na oferta suburbana.',
    'As unidades 2300/2400 atravessaram diferentes fases de modernizacao da infraestrutura.',
    'A serie e uma referencia historica do transporte pendular lisboeta.'
  ],
  cp0450: [
    'As automotoras diesel da serie 0450 ficaram ligadas a servicos regionais em linhas nao eletrificadas.',
    'A serie 0450 respondeu a necessidades de mobilidade em corredores de menor densidade.',
    'Este material ilustra a importancia historica da tracao diesel no interior do pais.',
    'A operacao regional com 0450 ajudou a manter ligacoes territoriais fora dos grandes eixos.',
    'A serie integra a fase de renovacao do parque regional diesel da CP.'
  ],
  cp2200: [
    'As automotoras da serie 2200 reforcaram a oferta regional em trocos nao eletrificados.',
    'A serie 2200 representa uma geracao de material focada em simplicidade e robustez operacional.',
    'Este material teve papel relevante na continuidade de servicos locais e regionais.',
    'A presenca da serie 2200 acompanhou a modernizacao gradual de varias linhas secundarias.',
    'A historia recente dos regionais portugueses tambem passa pela serie 2200.'
  ],
  fertagus3500: [
    'As unidades da serie 3500 marcaram a entrada da Fertagus no eixo da Ponte 25 de Abril.',
    'Este material ficou associado ao crescimento da mobilidade suburbana entre as duas margens do Tejo.',
    'A operacao com serie 3500 consolidou um modelo pendular de elevada regularidade.',
    'As composicoes 3500 tornaram-se iconicas no corredor Setubal-Lisboa.',
    'A serie integra a historia da concessao ferroviaria suburbana no eixo sul.'
  ],
  'celta-internacional': [
    'O Celta Internacional representa a continuidade historica da ligacao Porto-Vigo.',
    'A cooperacao CP-Renfe e um marco recorrente da mobilidade ferroviaria iberica.',
    'Servicos internacionais no Minho ligam historicamente Galicia e Norte de Portugal.',
    'A rota transfronteirica manteve relevancia turistica e economica ao longo do tempo.',
    'A ligacao internacional moderna recupera uma tradicao antiga de viagem por ferrovia.'
  ],
  cp1400: [
    'As locomotivas da serie 1400 representam uma fase classica da tracao diesel em Portugal.',
    'A serie 1400 ficou ligada a servicos locais, regionais e manobras em diferentes epocas.',
    'Este material testemunha a transicao entre a era do vapor e a dieselizacao plena.',
    'A presenca historica da 1400 atravessou varias decadas de operacao ferroviaria.',
    'A serie 1400 permanece uma referencia no imaginario ferroviario portugues.'
  ],
  'captrain-euro4000': [
    'A Euro 4000 simboliza a modernizacao contemporanea da tracao diesel de mercadorias.',
    'Este tipo de locomotiva reforcou a competitividade da carga ferroviaria em Portugal.',
    'A operacao de mercadorias com material potente acompanha a evolucao dos corredores logisticos.',
    'A Euro 4000 esta ligada a servicos de carga de longo alcance na Peninsula Iberica.',
    'A presenca desta locomotiva marca uma nova fase historica no segmento freight.'
  ],
  cp3400: [
    'As unidades da serie 3400 renovaram fortemente os suburbanos do Porto.',
    'O material suburbano moderno permitiu cadencias mais estaveis na area metropolitana.',
    'Frotas urbanas eletricas foram chave na evolucao recente dos servicos do Porto.',
    'A serie 3400 tornou-se imagem habitual da operacao pendular no Norte.',
    'A modernizacao deste parque aumentou conforto e eficiencia operacional.'
  ]
};

function getActiveConsistCarCount(train, service) {
  if (!train) return 1;
  if (Number.isFinite(service?.consistCarriageCount) && service.consistCarriageCount > 0) {
    return service.consistCarriageCount;
  }
  if (Number.isFinite(train?.carriageCount) && train.carriageCount > 0) return train.carriageCount;
  const composition = train?.composition || {};
  const fallbackCount =
    (composition.locomotiveCount || 0) + (composition.coachCount || 0) + (composition.motorCarCount || 0);
  return Math.max(1, fallbackCount || 1);
}

function getStationDwellTimeMs(train, service) {
  const consistCars = getActiveConsistCarCount(train, service);
  const serviceType = service?.serviceType || 'regional';

  const baseByServiceSec = {
    urban: 16,
    regional: 22,
    interregional: 28,
    intercidades: 36,
    alpha: 42
  };

  const baseSec = baseByServiceSec[serviceType] || 55;
  const extraCars = Math.max(0, consistCars - 2);
  const perExtraCarSec = serviceType === 'urban' ? 3 : serviceType === 'alpha' ? 5 : 4;
  const longTrainPenaltySec = consistCars >= 8 ? 5 : 0;
  const dwellSec = baseSec + extraCars * perExtraCarSec + longTrainPenaltySec;

  return Math.round(dwellSec * 1000);
}

function getTrainOperationalSpeedKmh(train) {
  if (!train) return null;
  const operational = Number(train.operationalMaxSpeedKmh);
  if (Number.isFinite(operational) && operational > 0) return operational;
  const max = Number(train.maxSpeedKmh);
  return Number.isFinite(max) && max > 0 ? max : null;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeStationName(value) {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isLisboaOrienteName(value) {
  const normalized = normalizeStationName(value);
  if (!normalized) return false;
  return (
    normalized === 'lisboa oriente' ||
    normalized === 'oriente' ||
    normalized.includes('oriente')
  );
}

function isVilaFrancaDeXiraName(value) {
  const normalized = normalizeStationName(value);
  if (!normalized) return false;
  return normalized === 'vila franca de xira' || normalized.includes('vila franca de xira');
}

function shouldForceVilaFrancaForService(service) {
  if (!service || service.serviceType !== 'intercidades') return false;
  const endpointNames = [service.from, service.to].map((name) => normalizeStationName(name));
  const hasLisbonNorthEndpoint = endpointNames.some(
    (name) => name === 'lisboa santa apolonia' || name === 'lisboa oriente'
  );
  if (!hasLisbonNorthEndpoint) return false;

  const northCorridorHints = [
    'porto campanha',
    'vila nova de gaia devesas',
    'aveiro',
    'coimbra b',
    'pombal',
    'entroncamento'
  ];
  const stops = Array.isArray(service.stops) ? service.stops : [];
  const vias = Array.isArray(service.via) ? service.via : [];
  const allNames = [...stops, ...vias].map((name) => normalizeStationName(name));
  return allNames.some((name) => northCorridorHints.includes(name));
}

function stationNameVariants(value) {
  const base = normalizeStationName(value);
  if (!base) return [];
  const variants = new Set([base]);
  variants.add(base.replace(/\bde\b/g, '').replace(/\s+/g, ' ').trim());
  variants.add(base.replace(/\bdo\b/g, '').replace(/\s+/g, ' ').trim());
  variants.add(base.replace(/\bda\b/g, '').replace(/\s+/g, ' ').trim());
  variants.add(base.replace(/\bdos\b/g, '').replace(/\s+/g, ' ').trim());
  variants.add(base.replace(/\bdas\b/g, '').replace(/\s+/g, ' ').trim());
  return Array.from(variants).filter(Boolean);
}

function serviceStationNames(service) {
  if (!service) return [];
  const names = [service.from, ...(Array.isArray(service.stops) ? service.stops : []), service.to].filter(Boolean);
  const seen = new Set();
  const result = [];
  for (const name of names) {
    const normalized = normalizeStationName(name);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(name);
  }
  return result;
}

function findBestStationMatch(stations, targetName) {
  if (!Array.isArray(stations) || !targetName) return null;
  const targets = stationNameVariants(targetName);
  const normalizedTargets = new Set(targets);

  let exact = null;
  let contains = null;
  let reverseContains = null;

  for (const station of stations) {
    const stationName = station?.tags?.name;
    if (!stationName) continue;
    const normalizedStation = normalizeStationName(stationName);
    if (!normalizedStation) continue;

    if (normalizedTargets.has(normalizedStation)) {
      exact = station;
      break;
    }

    if (!contains) {
      const hasContains = targets.some((target) =>
        normalizedStation.includes(target) || target.includes(normalizedStation)
      );
      if (hasContains) contains = station;
    }

    if (!reverseContains) {
      const stationParts = normalizedStation.split(' ').filter(Boolean);
      const targetParts = targets.flatMap((target) => target.split(' ').filter(Boolean));
      const shared = stationParts.filter((part) => targetParts.includes(part)).length;
      if (shared >= 2) reverseContains = station;
    }
  }

  return exact || contains || reverseContains || null;
}

function filterStationsByService(stations, service, train, fromName, toName) {
  if (!Array.isArray(stations) || !service) return [];
  const fromNorm = normalizeStationName(fromName || service.from);
  const toNorm = normalizeStationName(toName || service.to);
  const explicitStops = Array.isArray(service.stops) ? service.stops : [];
  const explicitNormSet = new Set(explicitStops.map((stop) => normalizeStationName(stop)));
  const allowedStopTypes = train?.stopRailwayTypes || ['station', 'halt'];
  const trainStopStations = Array.isArray(train?.stopStations) ? train.stopStations : [];
  const trainStopNormSet = new Set(trainStopStations.map((stop) => normalizeStationName(stop)));
  const isLongDistance = service.serviceType === 'intercidades' || service.serviceType === 'alpha';

  return stations.filter((station) => {
    const nameNorm = normalizeStationName(station.name);
    const isEndpoint = nameNorm === fromNorm || nameNorm === toNorm;
    if (isEndpoint) return true;

    if (trainStopNormSet.size > 0 && !trainStopNormSet.has(nameNorm)) {
      const isOrienteException =
        (service.serviceType === 'intercidades' || service.serviceType === 'alpha') &&
        isLisboaOrienteName(station.name);
      const isVilaFrancaException =
        service.serviceType === 'intercidades' && isVilaFrancaDeXiraName(station.name);
      if (!isOrienteException && !isVilaFrancaException) return false;
    }

    if (explicitNormSet.size > 0) {
      if (explicitNormSet.has(nameNorm)) return true;
      if (
        (service.serviceType === 'intercidades' || service.serviceType === 'alpha') &&
        isLisboaOrienteName(station.name)
      ) {
        return true;
      }
      if (service.serviceType === 'intercidades' && isVilaFrancaDeXiraName(station.name)) {
        return true;
      }
      return false;
    }
    if (isLongDistance) return false;
    return allowedStopTypes.includes(station.stopType || 'station');
  });
}

function trimStationsToEndpoints(stations, fromName, toName) {
  if (!Array.isArray(stations) || stations.length === 0) return [];
  const matchEndpoint = (stationName, endpointName) => {
    if (!endpointName) return false;
    const stationNorm = normalizeStationName(stationName);
    const endpointNorm = normalizeStationName(endpointName);
    if (!stationNorm) return false;
    if (stationNorm === endpointNorm) return true;
    return areLikelySameStationByName(stationName, endpointName);
  };

  const fromIdx = stations.findIndex((station) => matchEndpoint(station.name, fromName));
  const toIdx = stations.findIndex((station) => matchEndpoint(station.name, toName));
  if (fromIdx < 0 || toIdx < 0) return stations;

  const start = Math.min(fromIdx, toIdx);
  const end = Math.max(fromIdx, toIdx);
  return stations.slice(start, end + 1);
}

function areLikelySameStationByName(nameA, nameB) {
  if (!nameA || !nameB) return false;
  const a = normalizeStationName(nameA);
  const b = normalizeStationName(nameB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (isLisboaOrienteName(nameA) && isLisboaOrienteName(nameB)) return true;
  return a.includes(b) || b.includes(a);
}

function preferStationDisplayName(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (isLisboaOrienteName(a) && isLisboaOrienteName(b)) {
    return a.length >= b.length ? a : b;
  }
  return a.length >= b.length ? a : b;
}

function dedupeNearbyAliasStations(stations) {
  if (!Array.isArray(stations) || stations.length < 2) return Array.isArray(stations) ? stations : [];
  const sorted = [...stations].sort((a, b) => a.distanceOnPath - b.distanceOnPath);
  const result = [];
  const mergeDistanceMeters = 1000;

  for (const station of sorted) {
    const duplicateIndex = result.findIndex((existing) => {
      if (!areLikelySameStationByName(existing.name, station.name)) return false;
      const existingCoords = Array.isArray(existing.coords) ? existing.coords : null;
      const stationCoords = Array.isArray(station.coords) ? station.coords : null;
      if (existingCoords && stationCoords) {
        return distanceMeters(existingCoords, stationCoords) <= mergeDistanceMeters;
      }
      return Math.abs((station?.distanceOnPath || 0) - (existing?.distanceOnPath || 0)) <= mergeDistanceMeters;
    });

    if (duplicateIndex >= 0) {
      const existing = result[duplicateIndex];
      existing.name = preferStationDisplayName(existing.name, station.name);
      if ((station.distanceToPath ?? Infinity) < (existing.distanceToPath ?? Infinity)) {
        existing.distanceToPath = station.distanceToPath;
        existing.distanceOnPath = station.distanceOnPath;
        existing.stopType = station.stopType || existing.stopType;
      }
      continue;
    }
    result.push({ ...station });
  }

  return result;
}

function buildRailOverpassQuery(bbox) {
  const active = bbox || PT_MAINLAND_BBOX;
  return `
[out:json][timeout:60];
(
  way["railway"="rail"](${active.south},${active.west},${active.north},${active.east});
  nwr["railway"~"station|halt"]["name"](${active.south},${active.west},${active.north},${active.east});
);
out body geom;
`;
}

function parseSpeedValueToKmh(value) {
  if (!value) return null;
  const raw = String(value).trim().toLowerCase();
  if (!raw) return null;
  const match = raw.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const amount = Number.parseFloat(match[1].replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (raw.includes('mph')) return amount * 1.60934;
  return amount;
}

function parseWayMaxSpeedKmh(tags = {}) {
  const candidates = [
    tags['railway:maxspeed'],
    tags.maxspeed,
    tags['maxspeed:forward'],
    tags['maxspeed:backward']
  ]
    .map(parseSpeedValueToKmh)
    .filter((value) => Number.isFinite(value));
  if (!candidates.length) return null;
  return Math.min(...candidates);
}

function parseRetryAfterMs(response) {
  const retryAfter = response.headers.get('retry-after');
  if (!retryAfter) return OVERPASS_COOLDOWN_MS;
  const asNumber = Number.parseInt(retryAfter, 10);
  if (Number.isFinite(asNumber) && asNumber > 0) return asNumber * 1000;
  const asDateMs = Date.parse(retryAfter);
  if (Number.isFinite(asDateMs)) return Math.max(60_000, asDateMs - Date.now());
  return OVERPASS_COOLDOWN_MS;
}

async function fetchOverpassJsonWithFallback(query, signal) {
  let response = null;
  let lastError = null;
  const now = Date.now();
  const endpointsToTry = OVERPASS_ENDPOINTS.filter(
    (endpoint) => (overpassEndpointCooldownUntil.get(endpoint) || 0) <= now
  );
  const endpoints = endpointsToTry.length > 0 ? endpointsToTry : OVERPASS_ENDPOINTS;

  for (const endpoint of endpoints) {
    if (signal?.aborted) return null;
    try {
      const attempt = await fetch(endpoint, { method: 'POST', body: query, signal });
      if (attempt.ok) {
        response = attempt;
        overpassEndpointCooldownUntil.delete(endpoint);
        break;
      }
      if (attempt.status === 429 || attempt.status >= 500) {
        overpassEndpointCooldownUntil.set(endpoint, Date.now() + parseRetryAfterMs(attempt));
      }
      lastError = new Error(`Overpass indisponível: ${attempt.status}`);
    } catch (error) {
      lastError = error;
    }
  }

  if (!response) throw lastError || new Error('Falha ao obter dados do OpenStreetMap.');
  return response.json();
}

function keyFromPoint(point) {
  return `${point.lat.toFixed(6)},${point.lon.toFixed(6)}`;
}

function distance(a, b) {
  const dx = a.lat - b.lat;
  const dy = a.lon - b.lon;
  return Math.sqrt(dx * dx + dy * dy);
}

function distanceMeters(a, b) {
  const toRad = (value) => (value * Math.PI) / 180;
  const lat1 = toRad(a[0]);
  const lon1 = toRad(a[1]);
  const lat2 = toRad(b[0]);
  const lon2 = toRad(b[1]);
  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function stationPointFromElement(element) {
  if (!element) return null;
  if (element.type === 'node' && typeof element.lat === 'number' && typeof element.lon === 'number') {
    return [element.lat, element.lon];
  }
  const p = element.geometry?.[0];
  if (p && typeof p.lat === 'number' && typeof p.lon === 'number') return [p.lat, p.lon];
  return null;
}

function pickStationWithPoint(candidates) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  return candidates.find((station) => stationPointFromElement(station)) || candidates[0] || null;
}

function getNearestDistanceOnPath(path, metrics, point) {
  if (!path || !metrics || !point || path.length < 2) return null;
  const refLatRad = (point[0] * Math.PI) / 180;
  const scaleX = 111320 * Math.cos(refLatRad);
  const scaleY = 110540;
  const toXY = (p) => [p[1] * scaleX, p[0] * scaleY];
  const pxy = toXY(point);

  let best = null;
  let bestSegmentIndex = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const a = path[i];
    const b = path[i + 1];
    const axy = toXY(a);
    const bxy = toXY(b);
    const abx = bxy[0] - axy[0];
    const aby = bxy[1] - axy[1];
    const apx = pxy[0] - axy[0];
    const apy = pxy[1] - axy[1];
    const ab2 = abx * abx + aby * aby || 1;
    const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / ab2));
    const projx = axy[0] + abx * t;
    const projy = axy[1] + aby * t;
    const dx = pxy[0] - projx;
    const dy = pxy[1] - projy;
    const distToPath = Math.sqrt(dx * dx + dy * dy);
    const distanceOnPath = metrics.cumulative[i] + metrics.segmentLengths[i] * t;

    if (!best || distToPath < best.distanceToPath) {
      best = { distanceToPath: distToPath, distanceOnPath };
      bestSegmentIndex = i;
    }
  }

  if (!best) return null;
  return { ...best, segmentIndex: bestSegmentIndex };
}

function angleBetweenSegments(path, index) {
  if (!path || index <= 0 || index >= path.length - 2) return 0;
  const a = path[index - 1];
  const b = path[index];
  const c = path[index + 1];
  const v1 = [b[1] - a[1], b[0] - a[0]];
  const v2 = [c[1] - b[1], c[0] - b[0]];
  const n1 = Math.hypot(v1[0], v1[1]) || 1;
  const n2 = Math.hypot(v2[0], v2[1]) || 1;
  const dot = (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2);
  const clamped = Math.max(-1, Math.min(1, dot));
  return (Math.acos(clamped) * 180) / Math.PI;
}

function isReversalZone(path, segmentIndex) {
  const start = Math.max(1, segmentIndex - 2);
  const end = Math.min(path.length - 2, segmentIndex + 2);
  let maxAngle = 0;
  for (let i = start; i <= end; i += 1) {
    const angle = angleBetweenSegments(path, i);
    if (angle > maxAngle) maxAngle = angle;
  }
  return maxAngle >= 150;
}

function nearestGraphNode(target, nodeMap) {
  let best = null;
  for (const [key, point] of nodeMap.entries()) {
    const d = distance(target, point);
    if (!best || d < best.distance) {
      best = { key, distance: d };
    }
  }
  return best?.key || null;
}

function shortestPath(graph, startKey, endKey) {
  const distances = new Map();
  const previous = new Map();
  const visited = new Set();

  for (const key of graph.keys()) distances.set(key, Infinity);
  distances.set(startKey, 0);

  while (true) {
    let current = null;
    let currentDistance = Infinity;

    for (const [key, dist] of distances.entries()) {
      if (!visited.has(key) && dist < currentDistance) {
        current = key;
        currentDistance = dist;
      }
    }

    if (!current || current === endKey) break;
    visited.add(current);

    const neighbors = graph.get(current) || [];
    for (const neighbor of neighbors) {
      const alt = currentDistance + neighbor.weight;
      if (alt < (distances.get(neighbor.key) || Infinity)) {
        distances.set(neighbor.key, alt);
        previous.set(neighbor.key, current);
      }
    }
  }

  if ((distances.get(endKey) || Infinity) === Infinity) return [];

  const path = [];
  let cursor = endKey;
  while (cursor) {
    path.unshift(cursor);
    if (cursor === startKey) break;
    cursor = previous.get(cursor);
  }
  return path[0] === startKey ? path : [];
}

function buildPathMetrics(path) {
  if (!Array.isArray(path) || path.length < 2) return null;
  const segmentLengths = [];
  const cumulative = [0];
  let total = 0;

  for (let i = 1; i < path.length; i += 1) {
    const prev = path[i - 1];
    const curr = path[i];
    const len = distanceMeters(prev, curr);
    segmentLengths.push(len);
    total += len;
    cumulative.push(total);
  }

  return { segmentLengths, cumulative, total };
}

function getPositionAtDistance(path, metrics, traveled) {
  if (!path?.length) return null;
  if (!metrics || metrics.total <= 0) return path[0];

  const clamped = Math.max(0, Math.min(traveled, metrics.total));
  if (clamped <= 0) return path[0];

  for (let i = 0; i < metrics.segmentLengths.length; i += 1) {
    const segStart = metrics.cumulative[i];
    const segEnd = metrics.cumulative[i + 1];
    if (clamped <= segEnd) {
      const ratio = (clamped - segStart) / (segEnd - segStart || 1);
      const a = path[i];
      const b = path[i + 1];
      const lat = a[0] + (b[0] - a[0]) * ratio;
      const lon = a[1] + (b[1] - a[1]) * ratio;
      return [lat, lon];
    }
  }

  return path[path.length - 1];
}

function getPositionAndHeading(path, metrics, traveled) {
  const position = getPositionAtDistance(path, metrics, traveled);
  if (!position) return null;

  const sampleOffsetMeters = 65;
  const before = getPositionAtDistance(path, metrics, traveled - sampleOffsetMeters) || position;
  const after = getPositionAtDistance(path, metrics, traveled + sampleOffsetMeters) || position;
  const dLat = after[0] - before[0];
  const dLon = after[1] - before[1];
  const meanLatRad = (((before[0] + after[0]) / 2) * Math.PI) / 180;
  const x = dLon * Math.cos(meanLatRad);
  const y = -dLat;
  const heading = (Math.atan2(y, x) * 180) / Math.PI;

  return { position, heading };
}

function headingFromPoints(from, to) {
  if (!from || !to) return 0;
  const dLat = to[0] - from[0];
  const dLon = to[1] - from[1];
  const meanLatRad = (((from[0] + to[0]) / 2) * Math.PI) / 180;
  const x = dLon * Math.cos(meanLatRad);
  const y = -dLat;
  return (Math.atan2(y, x) * 180) / Math.PI;
}

function normalizeAngle(angle) {
  let a = angle;
  while (a <= -180) a += 360;
  while (a > 180) a -= 360;
  return a;
}

function smoothAngle(previous, target, alpha = HEADING_SMOOTHING_ALPHA) {
  const prev = normalizeAngle(previous);
  const next = normalizeAngle(target);
  const delta = normalizeAngle(next - prev);
  return normalizeAngle(prev + delta * alpha);
}

function quantizeAngle(angle, step = 2) {
  return Math.round(angle / step) * step;
}

function FollowTrain({ position, zoom }) {
  const map = useMap();
  const lastCenterRef = useRef(null);

  useEffect(() => {
    if (!position) return;
    const prev = lastCenterRef.current;
    if (prev && distanceMeters(prev, position) < 0.35) return;
    map.setView(position, zoom, { animate: false });
    lastCenterRef.current = position;
  }, [map, position, zoom]);

  return null;
}

function FitBounds({ bounds }) {
  const map = useMap();

  useEffect(() => {
    if (!Array.isArray(bounds) || bounds.length < 2) return;
    map.fitBounds(bounds, { padding: [28, 28], animate: false });
  }, [map, bounds]);

  return null;
}

function buildVehicleVisualSpecs(train, serviceType, count) {
  const safeCount = Math.max(0, Number(count) || 0);
  const hasLocomotive = Boolean(train?.hasLocomotive);
  const isLongDistance = serviceType === 'intercidades' || serviceType === 'alpha';
  const baseSpacingMeters = train?.carriageSpacingMeters || CARRIAGE_SPACING_METERS;
  const defaultWidthPx = 30;
  const visualLengthScale = 0.95;
  const coachWidthPx = isLongDistance ? 44 : 30;
  const coachHeightPx = 12;
  const couplingGapMeters = Math.max(0.08, baseSpacingMeters * 0.006);

  const widthsPx = [];
  const heightsPx = [];
  const lengthsMeters = [];
  for (let i = 0; i < safeCount; i += 1) {
    const isLocomotive = hasLocomotive && i === 0;
    const widthPx =
      isLocomotive && serviceType === 'intercidades'
        ? Math.round(coachWidthPx * 0.5) // 50% apenas no comprimento
        : coachWidthPx;
    widthsPx.push(widthPx);
    heightsPx.push(coachHeightPx);
    lengthsMeters.push(baseSpacingMeters * (widthPx / defaultWidthPx) * visualLengthScale);
  }

  const offsetsMeters = [];
  for (let i = 0; i < safeCount; i += 1) {
    if (i === 0) {
      offsetsMeters.push(0);
      continue;
    }
    const prevLength = lengthsMeters[i - 1] || baseSpacingMeters;
    const currLength = lengthsMeters[i] || baseSpacingMeters;
    const centerDistanceBase = prevLength / 2 + currLength / 2 + couplingGapMeters;
    const isLocoToFirstCoach = hasLocomotive && i === 1;
    const centerDistance = isLocoToFirstCoach ? centerDistanceBase * 1.08 : centerDistanceBase;
    offsetsMeters.push((offsetsMeters[i - 1] || 0) + centerDistance);
  }

  return { widthsPx, heightsPx, lengthsMeters, offsetsMeters };
}

function App() {
  const trains = trainCatalog.trains || [];
  const services = trainCatalog.services || [];
  const [selectedTrainId, setSelectedTrainId] = useState(trains[0]?.id || '');
  const selectedTrain = useMemo(
    () => trains.find((train) => train.id === selectedTrainId) || trains[0] || null,
    [trains, selectedTrainId]
  );
  const compatibleServices = useMemo(() => {
    if (!selectedTrain) return [];
    return services.filter((service) => service.allowedTrainIds.includes(selectedTrain.id));
  }, [selectedTrain, services]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const selectedService = useMemo(
    () => compatibleServices.find((service) => service.id === selectedServiceId) || compatibleServices[0] || null,
    [compatibleServices, selectedServiceId]
  );
  const activeCarriageCount = selectedService?.consistCarriageCount || selectedTrain?.carriageCount || CARRIAGE_COUNT;
  const [direction, setDirection] = useState('forward');
  const [lines, setLines] = useState([]);
  const [routeStations, setRouteStations] = useState([]);
  const [routeSpeedLimits, setRouteSpeedLimits] = useState([]);
  const [useFallbackTiles, setUseFallbackTiles] = useState(false);
  const [status, setStatus] = useState('A calcular linha...');
  const [speed, setSpeed] = useState(0);
  const [powerNotch, setPowerNotch] = useState(0);
  const [brakeNotch, setBrakeNotch] = useState(0);
  const [traveled, setTraveled] = useState(0);
  const [scoredStationNames, setScoredStationNames] = useState([]);
  const [stationDwell, setStationDwell] = useState(null);
  const [showStations, setShowStations] = useState(false);
  const [showRouteMap, setShowRouteMap] = useState(false);
  const [showDesktopKeyboardHint, setShowDesktopKeyboardHint] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(true);
  const [menuStep, setMenuStep] = useState(1);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const [routeLoadingTipIndex, setRouteLoadingTipIndex] = useState(0);
  const [marqueeMode, setMarqueeMode] = useState(0);
  const [nextStationNeedsMarquee, setNextStationNeedsMarquee] = useState(false);
  const lastFrameRef = useRef(null);
  const speedRef = useRef(0);
  const traveledRef = useRef(0);
  const powerNotchRef = useRef(0);
  const brakeNotchRef = useRef(0);
  const routeCompletedRef = useRef(false);
  const stationDwellRef = useRef(null);
  const mapShellRef = useRef(null);
  const wakeLockRef = useRef(null);
  const wakeLockRequestedRef = useRef(false);
  const nextStationMarqueeRef = useRef(null);
  const nextStationTextRef = useRef(null);
  const stopEvent = (event) => event.stopPropagation();
  const maxPowerNotch = selectedTrain?.powerNotches || MAX_POWER_NOTCH;
  const maxBrakeNotch = selectedTrain?.brakeNotches || MAX_BRAKE_NOTCH;
  const canStart = Boolean(selectedTrain && selectedService);
  const loadingMessages = useMemo(() => {
    const serviceFacts = HISTORICAL_SERVICE_FACTS[selectedService?.serviceType] || HISTORICAL_SERVICE_FACTS.regional;
    const trainFacts = HISTORICAL_TRAIN_FACTS[selectedTrain?.id] || [
      'A renovacao do material circulante foi decisiva na modernizacao do caminho de ferro em Portugal.',
      'Cada geracao de comboios trouxe ganhos de seguranca, conforto e regularidade.',
      'A especializacao de frotas por servico marcou a evolucao operacional das ultimas decadas.',
      'Material eletrico e diesel coexistiram em diferentes fases da expansao da rede.',
      'O operador ferroviario adaptou frotas a contextos urbanos, regionais e de longo curso.'
    ];
    const routeContext = `Rota em carga: ${selectedService?.from || 'Origem'} -> ${selectedService?.to || 'Destino'} (${direction === 'reverse' ? 'sentido inverso' : 'sentido principal'}).`;
    return [routeContext, ...HISTORICAL_BASE_FACTS, ...serviceFacts, ...trainFacts];
  }, [direction, selectedService, selectedTrain]);

  useEffect(() => {
    if (!compatibleServices.length) {
      setSelectedServiceId('');
      return;
    }
    const hasCurrent = compatibleServices.some((service) => service.id === selectedServiceId);
    if (!hasCurrent) {
      setSelectedServiceId(compatibleServices[0].id);
    }
  }, [compatibleServices, selectedServiceId]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    traveledRef.current = traveled;
  }, [traveled]);

  useEffect(() => {
    powerNotchRef.current = powerNotch;
  }, [powerNotch]);

  useEffect(() => {
    brakeNotchRef.current = brakeNotch;
  }, [brakeNotch]);

  useEffect(() => {
    stationDwellRef.current = stationDwell;
  }, [stationDwell]);

  useEffect(() => {
    if (!isRouteLoading) {
      setRouteLoadingTipIndex(0);
      return undefined;
    }
    const timer = window.setInterval(() => {
      setRouteLoadingTipIndex((current) => (current + 1) % loadingMessages.length);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [isRouteLoading, loadingMessages]);

  const onPowerSlider = (value) => {
    if (stationDwellRef.current) return;
    const next = Math.max(0, Math.min(maxPowerNotch, Number(value)));
    setPowerNotch(next);
    if (next > 0) setBrakeNotch(0);
  };

  const onBrakeSlider = (value) => {
    if (stationDwellRef.current) return;
    const next = Math.max(0, Math.min(maxBrakeNotch, Number(value)));
    setBrakeNotch(next);
    if (next > 0) setPowerNotch(0);
  };

  useEffect(() => {
    const hasDesktopPointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    setShowDesktopKeyboardHint(Boolean(hasDesktopPointer));
    if (!hasDesktopPointer) return undefined;

    const isEditableTarget = (target) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return target.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };

    const onKeyDown = (event) => {
      if (event.repeat || menuOpen || showRouteMap || isEditableTarget(event.target)) return;
      const key = event.key.toLowerCase();

      if (event.key === 'ArrowUp' || key === 'q') {
        event.preventDefault();
        onPowerSlider(powerNotchRef.current + 1);
      } else if (event.key === 'ArrowLeft' || key === 'a') {
        event.preventDefault();
        onPowerSlider(powerNotchRef.current - 1);
      } else if (event.key === 'ArrowDown' || key === 'w') {
        event.preventDefault();
        onBrakeSlider(brakeNotchRef.current + 1);
      } else if (event.key === 'ArrowRight' || key === 's') {
        event.preventDefault();
        onBrakeSlider(brakeNotchRef.current - 1);
      } else if (event.key === ' ') {
        event.preventDefault();
        onPowerSlider(0);
        onBrakeSlider(0);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, showRouteMap, maxPowerNotch, maxBrakeNotch]);

  const onEnterGame = () => {
    if (!canStart) return;
    setGameStarted(true);
    setMenuOpen(false);
  };
  const goNextStep = () => setMenuStep((s) => Math.min(3, s + 1));
  const goPrevStep = () => setMenuStep((s) => Math.max(1, s - 1));

  useEffect(() => {
    const onFullscreenChange = () => {
      const fullscreenActive =
        document.fullscreenElement === mapShellRef.current ||
        document.webkitFullscreenElement === mapShellRef.current;
      setIsFullscreen(Boolean(fullscreenActive));
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    const shell = mapShellRef.current;
    if (!shell) return;

    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      return;
    }

    if (shell.requestFullscreen) await shell.requestFullscreen();
    else if (shell.webkitRequestFullscreen) shell.webkitRequestFullscreen();
  };

  const requestWakeLock = async () => {
    if (!('wakeLock' in navigator) || wakeLockRef.current) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      wakeLockRef.current = lock;
      wakeLockRequestedRef.current = true;
      lock.addEventListener('release', () => {
        wakeLockRef.current = null;
      });
    } catch {
      // Some browsers/devices deny Wake Lock without a fresh gesture.
    }
  };

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && wakeLockRequestedRef.current) {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!gameStarted) {
      setIsRouteLoading(false);
      setStatus('Escolhe composição e linha no menu para entrar.');
      return undefined;
    }
    if (menuOpen) {
      setIsRouteLoading(false);
      return undefined;
    }
    if (!selectedService) {
      setIsRouteLoading(false);
      setLines([]);
      setRouteStations([]);
      setRouteSpeedLimits([]);
      setStatus('Sem serviços disponíveis para este comboio.');
      return undefined;
    }

    const controller = new AbortController();
    const fromName = direction === 'forward' ? selectedService.from : selectedService.to;
    const toName = direction === 'forward' ? selectedService.to : selectedService.from;
    const routeLabel = `${fromName} -> ${toName}`;
    const cacheKey = `${RAIL_CACHE_KEY}:v11:${selectedService.id}:${selectedTrain?.id || 'unknown'}:${direction}`;
    setIsRouteLoading(true);
    setStatus(`A calcular linha ${routeLabel}...`);

    async function loadRailways() {
      try {
        const query = buildRailOverpassQuery(selectedService.bbox);
        const data = await fetchOverpassJsonWithFallback(query, controller.signal);
        if (!data) return false;
        const railwayWays = (data.elements || []).filter(
          (element) =>
            element.type === 'way' &&
            Array.isArray(element.geometry) &&
            element.tags?.railway === 'rail'
        );
        const stations = (data.elements || []).filter((element) => {
          const railwayType = element.tags?.railway;
          if (!(element.tags?.name && (railwayType === 'station' || railwayType === 'halt'))) {
            return false;
          }
          return ['node', 'way', 'relation'].includes(element.type);
        });

        const fromRegex = new RegExp(`^${escapeRegExp(fromName)}$`, 'i');
        const toRegex = new RegExp(`^${escapeRegExp(toName)}$`, 'i');
        const fromNormalized = normalizeStationName(fromName);
        const toNormalized = normalizeStationName(toName);
        const stationMatches = (stationName, targetRegex, targetNormalized) =>
          targetRegex.test(stationName) || normalizeStationName(stationName) === targetNormalized;
        const findStationByName = (targetName) => {
          const normalized = normalizeStationName(targetName);
          const regex = new RegExp(`^${escapeRegExp(targetName)}$`, 'i');
          const exactCandidates = stations.filter((s) => stationMatches(s.tags.name, regex, normalized));
          if (exactCandidates.length) return pickStationWithPoint(exactCandidates);
          const best = findBestStationMatch(stations, targetName);
          if (best && stationPointFromElement(best)) return best;
          const variantMatches = stations.filter((s) =>
            stationNameVariants(targetName).includes(normalizeStationName(s?.tags?.name))
          );
          return pickStationWithPoint(variantMatches) || best || null;
        };

        const getServiceEndpointCoords = (endpointKey) => {
          const prop = endpointKey === 'from' ? 'fromCoords' : 'toCoords';
          const raw = selectedService?.[prop];
          if (!Array.isArray(raw) || raw.length < 2) return null;
          const [lat, lon] = raw;
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
          return { lat, lon };
        };

        const fromStation = findStationByName(fromName);
        const toStation = findStationByName(toName);
        const fromCoordsFallback = direction === 'forward' ? getServiceEndpointCoords('from') : getServiceEndpointCoords('to');
        const toCoordsFallback = direction === 'forward' ? getServiceEndpointCoords('to') : getServiceEndpointCoords('from');

        if ((!fromStation && !fromCoordsFallback) || (!toStation && !toCoordsFallback)) {
          setLines([]);
          setRouteSpeedLimits([]);
          setStatus(`Não foi possível localizar as estações ${fromName} e ${toName}.`);
          return false;
        }

        const nodeMap = new Map();
        const graph = new Map();
        const edgeSpeedKmhMap = new Map();
        const edgeKey = (aKey, bKey) => {
          const [first, second] = aKey < bKey ? [aKey, bKey] : [bKey, aKey];
          return `${first}|${second}`;
        };

        for (const way of railwayWays) {
          const waySpeedKmh = parseWayMaxSpeedKmh(way.tags || {});
          const geometry = way.geometry.filter(
            (point) => typeof point.lat === 'number' && typeof point.lon === 'number'
          );
          for (let i = 0; i < geometry.length; i += 1) {
            const current = geometry[i];
            const currentKey = keyFromPoint(current);
            if (!nodeMap.has(currentKey)) nodeMap.set(currentKey, current);
            if (!graph.has(currentKey)) graph.set(currentKey, []);

            if (i === 0) continue;

            const prev = geometry[i - 1];
            const prevKey = keyFromPoint(prev);
            if (!nodeMap.has(prevKey)) nodeMap.set(prevKey, prev);
            if (!graph.has(prevKey)) graph.set(prevKey, []);

            const weight = distance(prev, current);
            graph.get(currentKey).push({ key: prevKey, weight });
            graph.get(prevKey).push({ key: currentKey, weight });
            if (Number.isFinite(waySpeedKmh) && waySpeedKmh > 0) {
              const k = edgeKey(currentKey, prevKey);
              const existing = edgeSpeedKmhMap.get(k);
              edgeSpeedKmhMap.set(k, existing ? Math.min(existing, waySpeedKmh) : waySpeedKmh);
            }
          }
        }

        const fromPoint = fromStation
          ? (fromStation.type === 'node' ? fromStation : fromStation.geometry?.[0])
          : fromCoordsFallback;
        const toPoint = toStation
          ? (toStation.type === 'node' ? toStation : toStation.geometry?.[0])
          : toCoordsFallback;

        if (!fromPoint || !toPoint || nodeMap.size === 0) {
          setLines([]);
          setRouteSpeedLimits([]);
          setStatus('Dados insuficientes para calcular o percurso.');
          return false;
        }

        const startKey = nearestGraphNode(fromPoint, nodeMap);
        const endKey = nearestGraphNode(toPoint, nodeMap);

        if (!startKey || !endKey) {
          setLines([]);
          setRouteSpeedLimits([]);
          setStatus('Não foi possível ligar as estações à rede ferroviária.');
          return false;
        }

        const routeViaNames = Array.isArray(selectedService.via) && selectedService.via.length > 0
          ? [...selectedService.via]
          : [];
        if (
          shouldForceVilaFrancaForService(selectedService) &&
          !routeViaNames.some((name) => isVilaFrancaDeXiraName(name))
        ) {
          routeViaNames.unshift('Vila Franca de Xira');
        }
        const orderedViaNames = direction === 'forward' ? routeViaNames : [...routeViaNames].reverse();
        const cleanedStopNames = orderedViaNames.filter(Boolean);
        const withEndpoints = [];
        if (!cleanedStopNames.some((name) => normalizeStationName(name) === fromNormalized)) withEndpoints.push(fromName);
        withEndpoints.push(...cleanedStopNames);
        if (!cleanedStopNames.some((name) => normalizeStationName(name) === toNormalized)) withEndpoints.push(toName);
        const orderedUniqueStopNames = withEndpoints.filter((name, index, arr) => {
          const normalized = normalizeStationName(name);
          return arr.findIndex((other) => normalizeStationName(other) === normalized) === index;
        });

        const waypointKeys = [];
        for (const stopName of orderedUniqueStopNames) {
          const stopStation = findStationByName(stopName);
          const stopPoint = stopStation ? stationPointFromElement(stopStation) : null;
          if (!stopPoint) continue;
          const waypointKey = nearestGraphNode(stopPoint, nodeMap);
          if (waypointKey) waypointKeys.push(waypointKey);
        }
        if (!waypointKeys.length) {
          waypointKeys.push(startKey, endKey);
        } else {
          if (waypointKeys[0] !== startKey) waypointKeys.unshift(startKey);
          if (waypointKeys[waypointKeys.length - 1] !== endKey) waypointKeys.push(endKey);
        }

        const stitchedPathKeys = [];
        for (let i = 0; i < waypointKeys.length - 1; i += 1) {
          const legStart = waypointKeys[i];
          const legEnd = waypointKeys[i + 1];
          const legPath = shortestPath(graph, legStart, legEnd);
          if (!legPath.length) continue;
          if (stitchedPathKeys.length > 0 && stitchedPathKeys[stitchedPathKeys.length - 1] === legPath[0]) {
            stitchedPathKeys.push(...legPath.slice(1));
          } else {
            stitchedPathKeys.push(...legPath);
          }
        }

        const pathKeys = stitchedPathKeys.length > 0 ? stitchedPathKeys : shortestPath(graph, startKey, endKey);
        const pathCoords = pathKeys
          .map((key) => nodeMap.get(key))
          .filter(Boolean)
          .map((point) => [point.lat, point.lon]);
        const segmentSpeedLimits = [];
        for (let i = 0; i < pathKeys.length - 1; i += 1) {
          segmentSpeedLimits.push(edgeSpeedKmhMap.get(edgeKey(pathKeys[i], pathKeys[i + 1])) || null);
        }

        if (pathCoords.length < 2) {
          setLines([]);
          setRouteSpeedLimits([]);
          setStatus('Não foi encontrado caminho ferroviário entre Aveiro e Porto São Bento.');
          return false;
        }

        const pathMetrics = buildPathMetrics(pathCoords);

        const stationsAlongRoute = [];
        const byName = new Map();
        const explicitStops = Array.isArray(selectedService.stops) ? selectedService.stops : [];
        const normalizedExplicitStops = new Set(explicitStops.map((stop) => normalizeStationName(stop)));
        const forceIncludeOriente = selectedService.serviceType === 'intercidades' || selectedService.serviceType === 'alpha';
        const forceIncludeVilaFranca = selectedService.serviceType === 'intercidades';
        for (const station of stations) {
          const name = station.tags?.name?.trim();
          if (!name || !pathMetrics) continue;
          const point = stationPointFromElement(station);
          if (!point) continue;
          const nearest = getNearestDistanceOnPath(pathCoords, pathMetrics, point);
          if (!nearest) continue;
          if (nearest.distanceToPath > 120) continue;
          const isEndpoint =
            stationMatches(name, fromRegex, fromNormalized) ||
            stationMatches(name, toRegex, toNormalized);
          const allowedStopTypes = selectedTrain?.stopRailwayTypes || ['station', 'halt'];
          const stopType = station.tags?.railway;
          if (!isEndpoint && !allowedStopTypes.includes(stopType)) continue;
          if (!isEndpoint && normalizedExplicitStops.size > 0) {
            const normalizedName = normalizeStationName(name);
            const isOriente = isLisboaOrienteName(name);
            const isVilaFranca = isVilaFrancaDeXiraName(name);
            if (
              !normalizedExplicitStops.has(normalizedName) &&
              !(forceIncludeOriente && isOriente) &&
              !(forceIncludeVilaFranca && isVilaFranca)
            ) {
              continue;
            }
          }
          if (!isEndpoint && isReversalZone(pathCoords, nearest.segmentIndex)) continue;
          const key = name.toLowerCase();
          const current = byName.get(key);
          if (!current || nearest.distanceToPath < current.distanceToPath) {
            byName.set(key, {
              name,
              distanceOnPath: nearest.distanceOnPath,
              distanceToPath: nearest.distanceToPath,
              stopType,
              coords: [point.lat, point.lon]
            });
          }
        }
        for (const station of byName.values()) stationsAlongRoute.push(station);
        const forceStationNames = [fromName, ...(Array.isArray(selectedService.via) ? selectedService.via : []), toName];
        if (
          shouldForceVilaFrancaForService(selectedService) &&
          !forceStationNames.some((name) => isVilaFrancaDeXiraName(name))
        ) {
          forceStationNames.splice(1, 0, 'Vila Franca de Xira');
        }
        for (const forceName of forceStationNames) {
          const normalizedForce = normalizeStationName(forceName);
          if (!normalizedForce) continue;
          const exists = stationsAlongRoute.some(
            (station) => normalizeStationName(station.name) === normalizedForce
          );
          if (exists) continue;
          const forcedStation = findStationByName(forceName);
          let forcedPoint = forcedStation ? stationPointFromElement(forcedStation) : null;
          if (!forcedPoint) {
            const endpointCoords =
              normalizeStationName(forceName) === normalizeStationName(fromName)
                ? fromPoint
                : normalizeStationName(forceName) === normalizeStationName(toName)
                  ? toPoint
                  : null;
            if (endpointCoords) forcedPoint = endpointCoords;
          }
          if (!forcedPoint || !pathMetrics) continue;
          const forcedNearest = getNearestDistanceOnPath(pathCoords, pathMetrics, forcedPoint);
          if (!forcedNearest) continue;
          stationsAlongRoute.push({
            name: forcedStation?.tags?.name?.trim() || forceName,
            distanceOnPath: forcedNearest.distanceOnPath,
            distanceToPath: forcedNearest.distanceToPath,
            stopType: forcedStation?.tags?.railway || 'station',
            coords: [forcedPoint.lat, forcedPoint.lon]
          });
        }
        stationsAlongRoute.sort((a, b) => a.distanceOnPath - b.distanceOnPath);
        const dedupedStationsAlongRoute = dedupeNearbyAliasStations(stationsAlongRoute);
        const filteredStations = filterStationsByService(
          dedupedStationsAlongRoute,
          selectedService,
          selectedTrain,
          fromName,
          toName
        );
        const clippedStations = trimStationsToEndpoints(filteredStations, fromName, toName);

        setRouteStations(clippedStations);
        setRouteSpeedLimits(segmentSpeedLimits);
        setLines([pathCoords]);
        localStorage.setItem(
          cacheKey,
          JSON.stringify({
            timestamp: Date.now(),
            route: pathCoords,
            stations: clippedStations,
            speedLimits: segmentSpeedLimits
          })
        );
        setStatus(`Percurso ${routeLabel} carregado.`);
        return true;
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (!lines[0]?.length) {
          setRouteStations([]);
          setRouteSpeedLimits([]);
        }
        setStatus('Erro ao carregar os dados ferroviários.');
        return false;
      }
    }

    let cancelled = false;
    let retryTimer = null;
    let retryCount = 0;
    const maxRetries = 2;

    const runWithRetry = async () => {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        try {
          const cached = JSON.parse(cachedRaw);
          const isFresh =
            typeof cached?.timestamp === 'number' && Date.now() - cached.timestamp < RAIL_CACHE_TTL_MS;
          if (Array.isArray(cached?.route) && cached.route.length > 1 && Array.isArray(cached?.stations)) {
            const filteredCachedStations = filterStationsByService(
              cached.stations,
              selectedService,
              selectedTrain,
              fromName,
              toName
            );
            const clippedCachedStations = trimStationsToEndpoints(
              filteredCachedStations,
              fromName,
              toName
            );
            setLines([cached.route]);
            setRouteStations(clippedCachedStations);
            setRouteSpeedLimits(Array.isArray(cached?.speedLimits) ? cached.speedLimits : []);
            setStatus(`Percurso ${routeLabel} carregado (cache local).`);
            if (isFresh) return;
          }
        } catch {
          // ignore invalid cache
        }
      }

      while (!cancelled && retryCount <= maxRetries) {
        const loaded = await loadRailways();
        if (loaded) {
          return;
        }
        retryCount += 1;
        if (retryCount > maxRetries) return;
        const delayMs = 4000 * retryCount + Math.floor(Math.random() * 1500);
        await new Promise((resolve) => {
          retryTimer = window.setTimeout(resolve, delayMs);
        });
      }
    };

    (async () => {
      try {
        await runWithRetry();
      } finally {
        if (!cancelled) setIsRouteLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      setIsRouteLoading(false);
      controller.abort();
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [direction, gameStarted, menuOpen, selectedService, selectedTrain]);

  const center = useMemo(() => [41.05, -8.67], []);
  const fixedZoom = 18;
  const route = lines[0] || null;
  const routeMetrics = useMemo(() => buildPathMetrics(route), [route]);
  const currentSpeedLimitKmh = useMemo(() => {
    if (!routeMetrics || routeMetrics.total <= 0 || !Array.isArray(routeSpeedLimits)) return null;
    const clamped = Math.max(0, Math.min(traveled, routeMetrics.total));
    let segmentIndex = routeSpeedLimits.length - 1;
    for (let i = 0; i < routeMetrics.segmentLengths.length; i += 1) {
      if (clamped <= routeMetrics.cumulative[i + 1]) {
        segmentIndex = i;
        break;
      }
    }
    const limit = routeSpeedLimits[segmentIndex];
    return Number.isFinite(limit) && limit > 0 ? limit : null;
  }, [routeMetrics, routeSpeedLimits, traveled]);
  const trainOperationalSpeedKmh = useMemo(() => getTrainOperationalSpeedKmh(selectedTrain), [selectedTrain]);
  const operationalSpeedLimitKmh = useMemo(
    () => currentSpeedLimitKmh || trainOperationalSpeedKmh || null,
    [currentSpeedLimitKmh, trainOperationalSpeedKmh]
  );

  const vehicleSpecs = useMemo(
    () => buildVehicleVisualSpecs(selectedTrain, selectedService?.serviceType, activeCarriageCount),
    [activeCarriageCount, selectedService?.serviceType, selectedTrain]
  );

  useEffect(() => {
    const initialOffset =
      vehicleSpecs.offsetsMeters.length > 0 ? vehicleSpecs.offsetsMeters[vehicleSpecs.offsetsMeters.length - 1] : 0;
    routeCompletedRef.current = false;
    setSpeed(0);
    speedRef.current = 0;
    setPowerNotch(0);
    setBrakeNotch(0);
    setTraveled(initialOffset);
    setScoredStationNames([]);
    setStationDwell(null);
    traveledRef.current = initialOffset;
    lastFrameRef.current = null;
  }, [route, vehicleSpecs.offsetsMeters]);

  const destinationName = useMemo(() => {
    if (!selectedService) return '';
    return direction === 'forward' ? selectedService.to : selectedService.from;
  }, [direction, selectedService]);

  useEffect(() => {
    if (!routeMetrics || routeMetrics.total <= 0) return undefined;

    let rafId = 0;
    const animate = (timestamp) => {
      if (lastFrameRef.current == null) lastFrameRef.current = timestamp;
      const deltaMs = timestamp - lastFrameRef.current;
      lastFrameRef.current = timestamp;
      const deltaSec = Math.min(0.1, deltaMs / 1000);

      if (routeCompletedRef.current) {
        speedRef.current = 0;
        setSpeed(0);
        rafId = window.requestAnimationFrame(animate);
        return;
      }

      const activeDwell = stationDwellRef.current;
      if (activeDwell) {
        if (timestamp >= activeDwell.endsAt) {
          stationDwellRef.current = null;
          setStationDwell(null);
          setStatus(`Portas fechadas em ${activeDwell.stationName}.`);
        } else {
          speedRef.current = 0;
          setSpeed(0);
          if (powerNotchRef.current !== 0) setPowerNotch(0);
          if (brakeNotchRef.current !== 0) setBrakeNotch(0);
          rafId = window.requestAnimationFrame(animate);
          return;
        }
      }

      const currentSpeed = speedRef.current;
      const tractionAccel = 0.55 * powerNotchRef.current;
      const brakeDecel = 1.2 * brakeNotchRef.current;
      const rollingDrag = 0.09 + currentSpeed * 0.0022;
      const netAccel = tractionAccel - brakeDecel - rollingDrag;
      const maxTrainSpeed = selectedTrain?.maxSpeedKmh || MAX_SPEED_KMH;
      const effectiveMaxSpeed = operationalSpeedLimitKmh
        ? Math.min(maxTrainSpeed, operationalSpeedLimitKmh)
        : maxTrainSpeed;
      const nextSpeed = Math.max(0, Math.min(effectiveMaxSpeed, currentSpeed + netAccel * deltaSec * 3.6));

      speedRef.current = nextSpeed;
      setSpeed(nextSpeed);

      const step = (nextSpeed * 1000 * deltaSec) / 3600;
      const nextDistance = Math.min(routeMetrics.total, traveledRef.current + step);
      traveledRef.current = nextDistance;
      setTraveled(nextDistance);
      if (nextDistance >= routeMetrics.total - 0.5) {
        routeCompletedRef.current = true;
        speedRef.current = 0;
        setSpeed(0);
        setPowerNotch(0);
        setBrakeNotch(0);
        setStatus(`Chegou ao destino: ${destinationName}`);
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [destinationName, operationalSpeedLimitKmh, routeMetrics, selectedTrain]);

  const carriageStates = useMemo(() => {
    if (!route || !routeMetrics) return [];
    const count = vehicleSpecs.offsetsMeters.length;
    const carriageSamples = [];
    const total = routeMetrics.total || 0;
    for (let i = 0; i < count; i += 1) {
      const distanceBack = vehicleSpecs.offsetsMeters[i] || 0;
      const carriageDistance = total > 0 ? Math.max(0, traveled - distanceBack) : 0;
      carriageSamples.push(getPositionAndHeading(route, routeMetrics, carriageDistance));
    }
    const validSamples = carriageSamples.filter(Boolean);
    const validPositions = validSamples.map((sample) => sample.position);
    if (validPositions.length === 0) return [];

    const rawStates = validSamples.map((sample, index) => {
      if (!sample) {
        const fallbackPos = validPositions[index] || validPositions[0];
        const front = validPositions[Math.max(0, index - 1)] || fallbackPos;
        return { position: fallbackPos, heading: headingFromPoints(fallbackPos, front) };
      }
      return { position: sample.position, heading: quantizeAngle(sample.heading, 2) };
    });

    return rawStates;
  }, [route, routeMetrics, selectedTrain, traveled, vehicleSpecs.offsetsMeters]);

  const couplerSegments = useMemo(() => {
    if (carriageStates.length < 2) return [];
    const segments = [];
    for (let i = 0; i < carriageStates.length - 1; i += 1) {
      segments.push([carriageStates[i].position, carriageStates[i + 1].position]);
    }
    return segments;
  }, [carriageStates]);

  const trainIcons = useMemo(() => {
    const bodyColor = selectedTrain?.colors?.body || '#facc15';
    const locoColor = selectedTrain?.colors?.locomotive || '#eab308';
    const borderColor = selectedTrain?.colors?.border || '#713f12';
    const hasLocomotive = Boolean(selectedTrain?.hasLocomotive);
    return carriageStates.map((state, index) => {
      const isLocomotive = hasLocomotive && index === 0;
      const markerWidth = vehicleSpecs.widthsPx[index] || 30;
      const markerHeight = vehicleSpecs.heightsPx[index] || 12;
      return divIcon({
        className: 'train-icon-wrapper',
        html: `
          <div class="carriage-marker ${isLocomotive ? 'locomotive' : ''}" style="--carriage-body:${bodyColor}; --carriage-locomotive:${locoColor}; --carriage-border:${borderColor}; --carriage-width:${markerWidth}px; --carriage-height:${markerHeight}px; transform: rotate(${state.heading}deg);"></div>
        `,
        iconSize: [markerWidth + 2, markerHeight + 2],
        iconAnchor: [Math.round((markerWidth + 2) / 2), Math.round((markerHeight + 2) / 2)]
      });
    });
  }, [carriageStates, selectedTrain, vehicleSpecs.heightsPx, vehicleSpecs.widthsPx]);

  const leadCarriagePosition = carriageStates[0]?.position || null;
  const leadTrainPosition = useMemo(() => {
    if (!route || !routeMetrics) return null;
    return getPositionAtDistance(route, routeMetrics, traveled);
  }, [route, routeMetrics, traveled]);
  const tileUrl = useFallbackTiles
    ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
    : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const tileAttribution = useFallbackTiles
    ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    : 'Tiles &copy; Esri';
  const totalMeters = routeMetrics?.total || 0;
  const clampedTraveledMeters = totalMeters > 0 ? Math.max(0, Math.min(traveled, totalMeters)) : 0;
  const totalKm = totalMeters / 1000;
  const traveledKm = clampedTraveledMeters / 1000;
  const progressPct = totalMeters > 0 ? Math.min(100, (clampedTraveledMeters / totalMeters) * 100) : 0;
  const passedStations = useMemo(() => new Set(scoredStationNames), [scoredStationNames]);
  const hudPassedStations = useMemo(() => {
    const current = new Set();
    for (const station of routeStations) {
      if ((station.distanceOnPath || 0) <= clampedTraveledMeters + 12) {
        current.add(station.name);
      }
    }
    return current;
  }, [clampedTraveledMeters, routeStations]);

  useEffect(() => {
    if (!routeMetrics || routeMetrics.total <= 0 || routeStations.length === 0) return;
    if (speed > STATION_STOP_MAX_SPEED_KMH) return;

    const stationsToScore = [];
    for (const station of routeStations) {
      const delta = Math.abs(station.distanceOnPath - traveled);
      if (delta <= STATION_STOP_SCORE_RADIUS_METERS) {
        stationsToScore.push(station.name);
      }
    }
    if (stationsToScore.length === 0) return;

    setScoredStationNames((current) => {
      const next = new Set(current);
      let changed = false;
      let firstNewStation = null;
      for (const name of stationsToScore) {
        if (!next.has(name)) {
          next.add(name);
          changed = true;
          if (!firstNewStation) firstNewStation = name;
        }
      }
      if (changed && firstNewStation && !stationDwellRef.current && !routeCompletedRef.current) {
        const endsAt = performance.now() + getStationDwellTimeMs(selectedTrain, selectedService);
        const dwell = { stationName: firstNewStation, endsAt };
        stationDwellRef.current = dwell;
        setStationDwell(dwell);
        setPowerNotch(0);
        setBrakeNotch(0);
        setStatus(`Parado em ${firstNewStation}: portas a abrir/fechar...`);
      }
      return changed ? Array.from(next) : current;
    });
  }, [routeMetrics, routeStations, selectedService, selectedTrain, speed, traveled]);

  const nearbyStation = useMemo(() => {
    if (!routeMetrics || routeMetrics.total <= 0 || routeStations.length === 0) return null;
    let nearest = null;
    for (const station of routeStations) {
      const delta = Math.abs(station.distanceOnPath - traveled);
      if (!nearest || delta < nearest.distance) {
        nearest = { name: station.name, distance: delta };
      }
    }
    if (!nearest || nearest.distance > 450) return null;
    return nearest;
  }, [routeStations, routeMetrics, traveled]);
  const nextStation = useMemo(() => {
    if (!routeMetrics || routeMetrics.total <= 0 || routeStations.length === 0) return null;
    let best = null;
    for (const station of routeStations) {
      const ahead = station.distanceOnPath - traveled;
      if (ahead < 0) continue;
      if (!best || ahead < best.distance) {
        best = { name: station.name, distance: ahead };
      }
    }
    return best;
  }, [routeStations, routeMetrics, traveled]);
  const remainingStationsText = useMemo(() => {
    if (!routeMetrics || routeMetrics.total <= 0 || routeStations.length === 0) return '';
    const ordered = routeStations
      .map((station) => {
        const ahead = station.distanceOnPath - traveled;
        return { name: station.name, ahead };
      })
      .filter((item) => item.ahead >= 0)
      .sort((a, b) => a.ahead - b.ahead);
    return ordered.map((item) => item.name).join(' • ');
  }, [routeStations, routeMetrics, traveled]);
  const stationServicesByName = useMemo(() => {
    if (!Array.isArray(routeStations) || routeStations.length === 0) return new Map();
    const byStation = new Map();
    for (const station of routeStations) {
      const stationNorm = normalizeStationName(station.name);
      if (!stationNorm) continue;
      const matchingServices = [];
      for (const service of services) {
        const servedStationNames = serviceStationNames(service);
        const hasMatch = servedStationNames.some(
          (servedStation) => normalizeStationName(servedStation) === stationNorm
        );
        if (!hasMatch) continue;
        matchingServices.push({
          id: service.id,
          label: service.name
        });
      }
      byStation.set(station.name, matchingServices);
    }
    return byStation;
  }, [routeStations, services]);
  const shouldBlinkNextStation = Boolean(nextStation && nextStation.distance <= 1500);
  const nextStationDistanceMeters = nextStation ? Math.max(0, Math.round(nextStation.distance)) : null;
  const nextStationDistanceLabel =
    nextStationDistanceMeters == null
      ? ''
      : nextStationDistanceMeters >= 1000
        ? `${(nextStationDistanceMeters / 1000).toFixed(1)} km`
        : `${nextStationDistanceMeters} m`;
  const directionOptions = selectedService
    ? [
        { value: 'forward', label: `${selectedService.from} -> ${selectedService.to}` },
        { value: 'reverse', label: `${selectedService.to} -> ${selectedService.from}` }
      ]
    : [];
  const isGameplayVisible = Boolean(gameStarted && !menuOpen && !isRouteLoading && routeMetrics && routeMetrics.total > 0);
  const showIntegratedLobby = !gameStarted || menuOpen;
  const showIntegratedLoading = gameStarted && !menuOpen && isRouteLoading;
  const showIntegratedStandby = gameStarted && !menuOpen && !isRouteLoading && !isGameplayVisible;
  const routeBounds = useMemo(() => {
    if (!Array.isArray(route) || route.length < 2) return null;
    let minLat = Infinity;
    let minLon = Infinity;
    let maxLat = -Infinity;
    let maxLon = -Infinity;
    for (const point of route) {
      if (!Array.isArray(point) || point.length < 2) continue;
      const [lat, lon] = point;
      minLat = Math.min(minLat, lat);
      minLon = Math.min(minLon, lon);
      maxLat = Math.max(maxLat, lat);
      maxLon = Math.max(maxLon, lon);
    }
    if (!Number.isFinite(minLat) || !Number.isFinite(minLon) || !Number.isFinite(maxLat) || !Number.isFinite(maxLon)) {
      return null;
    }
    return [
      [minLat, minLon],
      [maxLat, maxLon]
    ];
  }, [route]);

  useEffect(() => {
    if (!nextStation) {
      setNextStationNeedsMarquee(false);
      return undefined;
    }

    const measure = () => {
      const wrapper = nextStationMarqueeRef.current;
      const text = nextStationTextRef.current;
      if (!wrapper || !text) {
        setNextStationNeedsMarquee(false);
        return;
      }
      setNextStationNeedsMarquee(text.scrollWidth > wrapper.clientWidth);
    };

    const rafId = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
    };
  }, [nextStation?.name]);

  useEffect(() => {
    if (!nextStation) {
      setMarqueeMode(0);
      return undefined;
    }
    if (shouldBlinkNextStation) {
      setMarqueeMode(0);
      return undefined;
    }
    if (marqueeMode !== 0) return undefined;
    const switchDelayMs = nextStationNeedsMarquee ? 9000 : 2600;
    const timeoutId = window.setTimeout(() => {
      setMarqueeMode(1);
    }, switchDelayMs);
    return () => window.clearTimeout(timeoutId);
  }, [marqueeMode, nextStation, nextStationNeedsMarquee, shouldBlinkNextStation]);

  useEffect(() => {
    if (!isGameplayVisible && showRouteMap) {
      setShowRouteMap(false);
    }
  }, [isGameplayVisible, showRouteMap]);

  useEffect(() => {
    if (!useFallbackTiles) return undefined;

    let cancelled = false;
    const testEsriAvailability = () =>
      new Promise((resolve) => {
        const img = new Image();
        const done = (ok) => {
          img.onload = null;
          img.onerror = null;
          resolve(ok);
        };
        img.onload = () => done(true);
        img.onerror = () => done(false);
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/6/26/30?ts=${Date.now()}`;
      });

    const tryRestore = async () => {
      const ok = await testEsriAvailability();
      if (!cancelled && ok) setUseFallbackTiles(false);
    };

    const intervalId = window.setInterval(tryRestore, 15000);
    tryRestore();

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [useFallbackTiles]);

  return (
    <main className="app">
      <section className="map-shell" ref={mapShellRef} onPointerDown={requestWakeLock}>
        {isGameplayVisible ? (
          <MapContainer
            center={center}
            zoom={fixedZoom}
            className="map"
            zoomSnap={1}
            zoomDelta={1}
            zoomAnimation={false}
            fadeAnimation={false}
            zoomControl={false}
            dragging={false}
            touchZoom={false}
            doubleClickZoom={false}
            scrollWheelZoom={false}
            boxZoom={false}
            keyboard={false}
          >
            <FollowTrain position={leadTrainPosition || leadCarriagePosition} zoom={fixedZoom} />
            <TileLayer
              key={useFallbackTiles ? 'osm-fallback' : 'esri-primary'}
              url={tileUrl}
              attribution={tileAttribution}
              updateWhenIdle
              updateWhenZooming={false}
              keepBuffer={6}
              eventHandlers={{
                tileerror: () => {
                  setUseFallbackTiles((current) => (current ? current : true));
                }
              }}
            />
            {couplerSegments.map((segment, index) => (
              <Polyline
                key={`coupler-${index}`}
                positions={segment}
                pathOptions={{ color: '#111827', weight: 2, opacity: 0.9 }}
              />
            ))}
            {carriageStates.map((state, index) => (
              <Marker key={`carriage-${index}`} position={state.position} icon={trainIcons[index]} />
            ))}
          </MapContainer>
        ) : null}
        {showIntegratedLobby ? (
          <section className="pregame-screen" onPointerDown={stopEvent} onMouseDown={stopEvent}>
            <div className="start-menu">
              <div className="start-menu-head">
                <div>
                  <h1>Train Maps</h1>
                </div>
                <button type="button" className="menu-cancel-btn" onClick={toggleFullscreen}>
                  {isFullscreen ? 'Sair Fullscreen' : 'Entrar Fullscreen'}
                </button>
              </div>
              <div className="menu-summary">
                <span className="menu-summary-chip">{selectedTrain?.name || 'Sem comboio'}</span>
                <span className="menu-summary-chip">{selectedService?.name || 'Sem linha'}</span>
                <span className="menu-summary-chip">
                  {directionOptions.find((item) => item.value === direction)?.label || 'Sem direção'}
                </span>
              </div>

              <div className="menu-stepper" aria-label="Passos do assistente">
                <span className={`step-pill ${menuStep === 1 ? 'active' : ''}`}>1. Comboio</span>
                <span className={`step-pill ${menuStep === 2 ? 'active' : ''}`}>2. Linha</span>
                <span className={`step-pill ${menuStep === 3 ? 'active' : ''}`}>3. Sentido</span>
              </div>

              <div className="menu-layout wizard">
                {menuStep === 1 ? (
                  <div className="menu-group">
                    <h2>1. Escolher Comboio</h2>
                    <div className="menu-cards">
                      {trains.map((train) => (
                        (() => {
                          const photoUrl = TRAIN_CARD_PHOTOS[train.id] || trainCardFallbackBg;
                          const tintColor = train?.colors?.locomotive || train?.colors?.body || '#0ea5e9';
                          return (
                        <button
                          key={train.id}
                          type="button"
                          className={`menu-card train-menu-card ${selectedTrain?.id === train.id ? 'active' : ''}`}
                          style={{
                            '--train-card-photo': `url(${photoUrl})`,
                            '--train-card-tint': tintColor
                          }}
                          onClick={() => setSelectedTrainId(train.id)}
                        >
                          <strong>{train.name}</strong>
                          <span>{train.operator}</span>
                          <span>{train.formationType === 'locomotiva' ? 'Com locomotiva' : 'Automotora'}</span>
                          <small>{`Vmax ${train.maxSpeedKmh} km/h`}</small>
                          <small>
                            {train.formationType === 'locomotiva'
                              ? `${train.composition?.locomotiveCount || 1} locomotiva + ${train.composition?.coachCount || Math.max(0, train.carriageCount - 1)} carruagens`
                              : `${(selectedService?.consistCarriageCount && selectedTrain?.id === train.id
                                  ? selectedService.consistCarriageCount
                                  : train.composition?.motorCarCount || train.carriageCount)} veiculos motores`}
                          </small>
                        </button>
                          );
                        })()
                      ))}
                    </div>
                  </div>
                ) : null}

                {menuStep === 2 ? (
                  <div className="menu-group">
                    <h2>2. Escolher Linha</h2>
                    <div className="menu-cards">
                      {compatibleServices.map((service) => (
                        <button
                          key={service.id}
                          type="button"
                          className={`menu-card ${selectedService?.id === service.id ? 'active' : ''}`}
                          onClick={() => setSelectedServiceId(service.id)}
                        >
                          <strong>{service.name}</strong>
                          <span>{`${service.from} ↔ ${service.to}`}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {menuStep === 3 ? (
                  <div className="menu-group">
                  <h2>3. Escolher Direção</h2>
                  <div className="menu-cards menu-cards-direction">
                    {directionOptions.map((item) => (
                      <button
                          key={item.value}
                          type="button"
                          className={`menu-card ${direction === item.value ? 'active' : ''}`}
                          onClick={() => setDirection(item.value)}
                        >
                          <strong>Direção</strong>
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="menu-actions">
                {menuStep > 1 ? (
                  <button type="button" className="menu-cancel-btn" onClick={goPrevStep}>
                    Anterior
                  </button>
                ) : null}
                {menuStep < 3 ? (
                  <button type="button" className="menu-enter-btn" onClick={goNextStep}>
                    Seguinte
                  </button>
                ) : (
                  <button type="button" className="menu-enter-btn" disabled={!canStart} onClick={onEnterGame}>
                    {gameStarted ? 'Aplicar e Fechar' : 'Entrar no Jogo'}
                  </button>
                )}
                {gameStarted ? (
                  <button type="button" className="menu-cancel-btn" onClick={() => setMenuOpen(false)}>
                    Fechar
                  </button>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}
        {showIntegratedLoading ? (
          <section className="loading-screen" aria-live="polite" aria-busy="true">
            <div className="route-loading-card">
              <div className="route-loading-header">
                <span className="route-loading-spinner" />
                <strong>A calcular percurso</strong>
              </div>
              <p key={routeLoadingTipIndex} className="route-loading-tip">
                {loadingMessages[routeLoadingTipIndex]}
              </p>
              <small>{status}</small>
            </div>
          </section>
        ) : null}
        {showIntegratedStandby ? (
          <section className="loading-screen" aria-live="polite">
            <div className="route-loading-card">
              <div className="route-loading-header">
                <strong>Pronto para nova configuração</strong>
              </div>
              <p className="route-loading-tip">{status}</p>
              <button type="button" className="menu-enter-btn" onClick={() => setMenuOpen(true)}>
                Abrir menu
              </button>
            </div>
          </section>
        ) : null}
        {isGameplayVisible && showRouteMap ? (
          <div className="line-map-overlay" onPointerDown={stopEvent} onMouseDown={stopEvent}>
            <div className="line-map-header">
              <strong>{selectedService ? selectedService.name : 'Mapa da Linha'}</strong>
              <button
                type="button"
                className="line-map-close"
                onPointerDown={stopEvent}
                onMouseDown={stopEvent}
                onTouchStart={stopEvent}
                onClick={() => setShowRouteMap(false)}
              >
                Fechar
              </button>
            </div>
            <div className="line-map-canvas">
              <MapContainer
                center={center}
                zoom={11}
                className="line-map"
                zoomControl={false}
                dragging
                touchZoom
                doubleClickZoom
                scrollWheelZoom
              >
                {routeBounds ? <FitBounds bounds={routeBounds} /> : null}
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution={tileAttribution} />
                {route ? <Polyline positions={route} pathOptions={{ color: '#38bdf8', weight: 5, opacity: 0.9 }} /> : null}
                {routeStations.map((station) => {
                  const stationPoint = getPositionAtDistance(route, routeMetrics, station.distanceOnPath);
                  if (!stationPoint) return null;
                  const stationServices = stationServicesByName.get(station.name) || [];
                  return (
                    <CircleMarker
                      key={`line-map-station-${station.name}`}
                      center={stationPoint}
                      radius={5}
                      pathOptions={{
                        color: '#0f172a',
                        weight: 1,
                        fillColor: passedStations.has(station.name) ? '#22c55e' : '#f8fafc',
                        fillOpacity: 1
                      }}
                    >
                      <Popup>
                        <div className="station-popup">
                          <strong>{station.name}</strong>
                          {stationServices.length > 0 ? (
                            <div className="station-popup-services">
                              {stationServices.map((service) => (
                                <span key={`${station.name}-popup-${service.id}`} className="station-popup-chip">
                                  {service.label}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <small>Sem serviços associados.</small>
                          )}
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}
                {leadCarriagePosition ? (
                  <CircleMarker
                    center={leadTrainPosition || leadCarriagePosition}
                    radius={8}
                    pathOptions={{
                      color: '#7f1d1d',
                      weight: 2,
                      fillColor: '#fb7185',
                      fillOpacity: 0.95
                    }}
                  />
                ) : null}
              </MapContainer>
            </div>
          </div>
        ) : null}

        {isGameplayVisible ? (
        <>
        <header className="hud">
          <div className="hud-bar" aria-live="polite">
            <span className="hud-pill speed hud-pill-speed">{Math.round(speed)} km/h</span>
            <span className="hud-pill hud-pill-limit">
              {`LIM ${Math.round(operationalSpeedLimitKmh || (selectedTrain?.maxSpeedKmh || MAX_SPEED_KMH))}`}
            </span>
            <span className="hud-pill hud-pill-distance">{traveledKm.toFixed(1)} / {totalKm.toFixed(1)} km</span>
            {stationDwell ? (
              <span className="hud-pill hud-pill-dwell" aria-label={`A recolher passageiros em ${stationDwell.stationName}`}>
                <span className="hud-pill-dwell-dot" aria-hidden="true" />
                Embarque
              </span>
            ) : null}
            {selectedTrain ? <span className="hud-pill hud-pill-compact hud-pill-train">{selectedTrain.name}</span> : null}
            <button
              type="button"
              className="hud-menu-toggle hud-action-btn"
              onPointerDown={stopEvent}
              onMouseDown={stopEvent}
              onTouchStart={stopEvent}
              onClick={() => setMenuOpen(true)}
            >
              Menu
            </button>
            <button
              type="button"
              className="stations-toggle hud-action-btn"
              onPointerDown={stopEvent}
              onMouseDown={stopEvent}
              onTouchStart={stopEvent}
              onClick={() => setShowStations((current) => !current)}
            >
              {showStations ? 'Estações: ON' : 'Estações: OFF'}
            </button>
            <button
              type="button"
              className="fullscreen-toggle hud-action-btn"
              onPointerDown={stopEvent}
              onMouseDown={stopEvent}
              onTouchStart={stopEvent}
              onClick={toggleFullscreen}
            >
              {isFullscreen ? 'Sair' : 'Fullscreen'}
            </button>
            <button
              type="button"
              className="line-map-toggle hud-action-btn"
              onPointerDown={stopEvent}
              onMouseDown={stopEvent}
              onTouchStart={stopEvent}
              onClick={() => setShowRouteMap((current) => !current)}
            >
              {showRouteMap ? 'Mapa: ON' : 'Mapa da Linha'}
            </button>
            {nextStation ? (
              marqueeMode === 0 || shouldBlinkNextStation ? (
                <div
                  ref={nextStationMarqueeRef}
                  className={`next-station-marquee static ${shouldBlinkNextStation ? 'near-blink' : ''} ${nextStationNeedsMarquee ? 'long-name' : ''}`}
                  aria-label="Próxima estação"
                >
                  <span ref={nextStationTextRef}>{`Proxima Paragem: ${nextStation.name}`}</span>
                </div>
              ) : (
                <div className="next-station-marquee" aria-label="Estações em falta">
                  <span key={marqueeMode} onAnimationEnd={() => setMarqueeMode(0)}>
                    {`Paragens: ${remainingStationsText}`}
                  </span>
                </div>
              )
            ) : null}
            {nextStation && marqueeMode === 0 ? <span className="hud-pill hud-distance">{nextStationDistanceLabel}</span> : null}
          </div>

          <div className="hud-progress" aria-hidden="true">
            <div className="progress-cursor" style={{ left: `${progressPct}%` }} />
            <div className="progress-stations">
              {routeStations.map((station) => {
                const leftPct =
                  routeMetrics && routeMetrics.total > 0
                    ? (station.distanceOnPath / routeMetrics.total) * 100
                    : 0;
                const passed = hudPassedStations.has(station.name);
                return (
                  <div
                    key={`progress-station-${station.name}`}
                    className={`progress-station ${passed ? 'passed' : ''}`}
                    style={{ left: `${Math.max(0, Math.min(100, leftPct))}%` }}
                  >
                    <span className="progress-station-dot" />
                  </div>
                );
              })}
            </div>
          </div>
        </header>

        <aside className={`station-panel ${showStations ? 'open' : 'hidden'}`}>
          <h2>Estações</h2>
          <div className="station-list">
            {routeStations.map((station) => {
              const passed = hudPassedStations.has(station.name);
              return (
                <div key={station.name} className={`station-item ${passed ? 'passed' : ''}`}>
                  <span>{station.name}</span>
                </div>
              );
            })}
          </div>
        </aside>

        <div className="drive-controls">
          <section className="hand-control traction" aria-label="Controlo de tração">
            <div className="control-readout">P{powerNotch}</div>
            <input
              type="range"
              className="control-slider vertical-slider power-slider"
              min="0"
              max={maxPowerNotch}
              step="1"
              value={powerNotch}
              disabled={Boolean(stationDwell)}
              onPointerDown={stopEvent}
              onMouseDown={stopEvent}
              onTouchStart={stopEvent}
              onChange={(event) => onPowerSlider(event.target.value)}
              aria-label="Slider vertical de tração"
            />
          </section>

          <section className="hand-control brake" aria-label="Controlo de freio">
            <div className="control-readout">B{brakeNotch}</div>
            <input
              type="range"
              className="control-slider vertical-slider brake-slider"
              min="0"
              max={maxBrakeNotch}
              step="1"
              value={brakeNotch}
              disabled={Boolean(stationDwell)}
              onPointerDown={stopEvent}
              onMouseDown={stopEvent}
              onTouchStart={stopEvent}
              onChange={(event) => onBrakeSlider(event.target.value)}
              aria-label="Slider vertical de freio"
            />
          </section>
        </div>

        <p className="status-banner">
          {stationDwell
            ? `Estação: ${stationDwell.stationName} (portas abertas / passageiros a entrar e sair)`
            : nearbyStation
            ? `Estação: ${nearbyStation.name} (${Math.round(nearbyStation.distance)} m)`
            : status}
        </p>
        {showDesktopKeyboardHint ? (
          <p className="status-banner" aria-label="Controlos de teclado no desktop">
            Desktop: Q/↑ tração+, A/← tração-, W/↓ freio+, S/→ freio-, Espaço neutro
          </p>
        ) : null}
        </>
        ) : null}
      </section>
    </main>
  );
}

export default App;
