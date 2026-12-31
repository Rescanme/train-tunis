/**
 * DEBO Radar — veille des prix de vols (Tunisie ↔ Europe)
 * Version réparée le 2026-12-31 (décision R-074).
 *
 * Corrige les 3 défauts de la version d'origine :
 *   1. "Authorization is required to perform that action." → re-autorisation + garde-fou
 *      (une seule alerte par jour au lieu de 49 emails d'échec).
 *   2. Parsing de l'API Travelpayouts faux : la réponse est
 *      data.data.<DEST>.<index> = {price, airline, departure_at, transfers}.
 *      L'ancienne boucle lisait data.data.<DEST>.length (undefined) → jamais d'offre.
 *   3. Recherche figée : "TUN → PAR, 2026-09" (mois passé). Les mois sont
 *      maintenant calculés à partir de la date du jour (Africa/Tunis).
 *
 * Bonus : secrets sortis du code (Script Properties), seuil de prix,
 * anti-doublon Telegram, triggers gérés par script.
 */

var TZ = 'Africa/Tunis';
var API_CHEAP = 'https://api.travelpayouts.com/v1/prices/cheap';

var DEFAULTS = {
  RADAR_ROUTES: 'TUN-PAR,TUN-LYS,TUN-MRS,TUN-CDG',
  RADAR_MAX_PRICE_EUR: '250',
  RADAR_LEAD_MONTHS: '3',
  RADAR_MIN_DROP_PCT: '5',
  RADAR_ALERT_ON_EMPTY: 'false',
  TELEGRAM_CHAT_ID: ''
};

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

/** Écrit la configuration par défaut dans les Script Properties. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  Object.keys(DEFAULTS).forEach(function (k) {
    if (!props.getProperty(k)) props.setProperty(k, DEFAULTS[k]);
  });

  var token = props.getProperty('TELEGRAM_BOT_TOKEN');
  var chatId = props.getProperty('TELEGRAM_CHAT_ID');
  if (!token || !chatId) {
    throw new Error(
      'Renseigne TELEGRAM_BOT_TOKEN et TELEGRAM_CHAT_ID dans Paramètres du projet > ' +
      'Script Properties, puis relance setup().'
    );
  }
  sendTelegram_('🤖 Radar réparé et reconfiguré (v2, 2026-12-31). Test OK.');
}

function prop_(key) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  return (v === null || v === '') ? (DEFAULTS[key] || '') : v;
}

/* ------------------------------------------------------------------ */
/* Point d'entrée (trigger)                                            */
/* ------------------------------------------------------------------ */

function checkFlightPrices() {
  var startedAt = new Date();
  try {
    var routes = String(prop_('RADAR_ROUTES')).split(',')
      .map(function (r) { return r.trim().toUpperCase(); })
      .filter(function (r) { return /^[A-Z]{3}-[A-Z]{3}$/.test(r); });

    var months = nextMonths_(Number(prop_('RADAR_LEAD_MONTHS')) || 3, startedAt);
    var offers = [];

    routes.forEach(function (route) {
      var parts = route.split('-');
      months.forEach(function (month) {
        try {
          offers = offers.concat(fetchCheapest_(parts[0], parts[1], month));
        } catch (err) {
          handleRunError_(err, route + ' ' + month);
          return; // une route en erreur ne bloque pas les autres
        }
      });
    });

    offers.sort(function (a, b) { return a.price - b.price; });
    notify_(offers);

  } catch (err) {
    handleRunError_(err, 'global');
  }
}

/* ------------------------------------------------------------------ */
/* API Travelpayouts                                                   */
/* ------------------------------------------------------------------ */

/**
 * Renvoie les offres normalisées pour un couple origine/destination et un mois.
 * @param {string} origin code IATA (ex. TUN)
 * @param {string} destination code IATA (ex. PAR)
 * @param {string} month YYYY-MM
 * @return {Array<Object>} [{price, airline, departure_at, transfers, route, month}]
 */
function fetchCheapest_(origin, destination, month) {
  var token = PropertiesService.getScriptProperties().getProperty('TRAVELPAYOUTS_TOKEN');
  if (!token) throw new Error('TRAVELPAYOUTS_TOKEN absent des Script Properties.');

  var url = API_CHEAP +
    '?origin=' + encodeURIComponent(origin) +
    '&destination=' + encodeURIComponent(destination) +
    '&depart_date=' + encodeURIComponent(month) +
    '&currency=eur&token=' + encodeURIComponent(token);

  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  var code = res.getResponseCode();
  var body = res.getContentText();

  if (code !== 200) {
    throw new Error('HTTP ' + code + ' sur ' + origin + '-' + destination + ' ' + month +
      ' — ' + body.substring(0, 180));
  }

  var payload;
  try { payload = JSON.parse(body); } catch (e) {
    throw new Error('Réponse non JSON sur ' + origin + '-' + destination + ' : ' + body.substring(0, 180));
  }
  if (payload.success === false) {
    throw new Error('API success=false (' + origin + '-' + destination + ') : ' + body.substring(0, 180));
  }

  // Forme réelle : data.data.<DEST>.<index> = {price, airline, departure_at, transfers}
  var byDest = (payload.data && payload.data.data) || payload.data || {};
  var out = [];
  Object.keys(byDest).forEach(function (dest) {
    var bucket = byDest[dest];
    if (!bucket || typeof bucket !== 'object') return;
    Object.keys(bucket).forEach(function (key) {
      var f = bucket[key];
      if (f && typeof f.price === 'number' && f.price > 0) {
        out.push({
          price: f.price,
          airline: f.airline || '?',
          departure_at: f.departure_at || f.date || '?',
          transfers: (f.transfers === undefined ? '?' : f.transfers),
          route: origin + '→' + dest,
          month: month
        });
      }
    });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Notification Telegram (avec anti-doublon)                           */
/* ------------------------------------------------------------------ */

function notify_(offers) {
  var maxPrice = Number(prop_('RADAR_MAX_PRICE_EUR')) || 250;
  var minDropPct = Number(prop_('RADAR_MIN_DROP_PCT')) || 5;
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');

  var best = offers.length ? offers[0] : null;

  if (!best) {
    if (String(prop_('RADAR_ALERT_ON_EMPTY')) === 'true') {
      sendOnceADay_('empty', today, '🔍 Radar : aucune offre renvoyée par l\'API pour ' +
        prop_('RADAR_ROUTES') + '.');
    }
    return;
  }

  var stateKey = 'LAST_BEST_' + best.route;
  var props = PropertiesService.getScriptProperties();
  var last = null;
  try { last = JSON.parse(props.getProperty(stateKey) || 'null'); } catch (e) { last = null; }

  var belowCeiling = best.price <= maxPrice;
  var realDrop = last && best.price <= Math.round(last.price * (1 - minDropPct / 100));
  var sameDay = last && last.date === today;

  if (!belowCeiling && !realDrop) return;
  if (sameDay && !realDrop) return;

  var lines = ['✈️ Radar vols — meilleur prix ' + best.route,
    best.price + ' € · ' + best.airline + ' · ' + best.departure_at +
    (best.transfers === 0 ? ' · direct' : ' · ' + best.transfers + ' escale(s)')];
  if (last && last.price) lines.push('Précédent : ' + last.price + ' € (' + last.date + ')');

  var top = offers.slice(0, 4).map(function (o) {
    return '• ' + o.route + ' ' + o.price + ' € (' + o.airline + ', ' + o.departure_at + ')';
  });
  lines = lines.concat(['', 'Top du jour :'], top);

  sendTelegram_(lines.join('\n'));
  props.setProperty(stateKey, JSON.stringify({ date: today, price: best.price }));
}

function sendOnceADay_(key, today, text) {
  var props = PropertiesService.getScriptProperties();
  var k = 'ALERTED_' + key;
  if (props.getProperty(k) === today) return;
  sendTelegram_(text);
  props.setProperty(k, today);
}

function sendTelegram_(text) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TELEGRAM_BOT_TOKEN');
  var chatId = props.getProperty('TELEGRAM_CHAT_ID') || DEFAULTS.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error('Telegram non configuré (token ou chat_id manquant).');

  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ chat_id: chatId, text: text, disable_web_page_preview: true }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('Telegram HTTP ' + res.getResponseCode() + ' — ' + res.getContentText().substring(0, 180));
  }
}

/* ------------------------------------------------------------------ */
/* Gestion des erreurs (dont "Authorization is required")              */
/* ------------------------------------------------------------------ */

function handleRunError_(err, context) {
  var msg = (err && err.message) ? err.message : String(err);
  Logger.log('[' + context + '] ' + msg);

  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var authIssue = /authoriz|permission|denied|scope/i.test(msg);

  if (authIssue) {
    sendOnceADay_('auth', today,
      '🚫 Radar bloqué : autorisation Google manquante (' + msg.substring(0, 120) + ').\n' +
      'Ouvre le projet Apps Script > exécute setup() à la main > accepte l\'écran de consentement.\n' +
      'Cette alerte n\'est envoyée qu\'une fois par jour.');
  } else {
    sendOnceADay_('err_' + context, today, '⚠️ Radar — erreur (' + context + ') : ' + msg.substring(0, 200));
  }
}

/* ------------------------------------------------------------------ */
/* Déclencheurs                                                        */
/* ------------------------------------------------------------------ */

/** Supprime les déclencheurs existants de checkFlightPrices et crée 1 run/jour à 08:00. */
function installTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'checkFlightPrices') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('checkFlightPrices').timeBased().atHour(8).everyDays(1).inTimezone(TZ).create();
  Logger.log('Trigger quotidien 08:00 (' + TZ + ') installé.');
}

/** À exécuter pour arrêter complètement la veille. */
function removeTriggers() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'checkFlightPrices') { ScriptApp.deleteTrigger(t); n++; }
  });
  Logger.log(n + ' trigger(s) supprimé(s).');
}

/** Test de portée OAuth + configuration, à lancer après la re-autorisation. */
function selfTest() {
  var props = PropertiesService.getScriptProperties();
  var report = [];
  report.push('TRAVELPAYOUTS_TOKEN : ' + (props.getProperty('TRAVELPAYOUTS_TOKEN') ? 'présent' : 'ABSENT'));
  report.push('TELEGRAM_BOT_TOKEN : ' + (props.getProperty('TELEGRAM_BOT_TOKEN') ? 'présent' : 'ABSENT'));
  report.push('TELEGRAM_CHAT_ID : ' + (props.getProperty('TELEGRAM_CHAT_ID') ? 'présent' : 'ABSENT'));
  report.push('RADAR_ROUTES : ' + prop_('RADAR_ROUTES'));

  var res = UrlFetchApp.fetch('https://api.telegram.org', { muteHttpExceptions: true });
  report.push('UrlFetchApp (scope external_request) : OK (HTTP ' + res.getResponseCode() + ')');

  var trig = ScriptApp.getProjectTriggers().filter(function (t) {
    return t.getHandlerFunction() === 'checkFlightPrices';
  }).length;
  report.push('Triggers checkFlightPrices : ' + trig);

  var txt = report.join('\n');
  Logger.log(txt);
  return txt;
}

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

/** Les n prochains mois (mois courant inclus) au format YYYY-MM. */
function nextMonths_(n, fromDate) {
  var base = fromDate || new Date();
  var y = Number(Utilities.formatDate(base, TZ, 'yyyy'));
  var m = Number(Utilities.formatDate(base, TZ, 'MM'));
  var out = [];
  for (var i = 0; i < n; i++) {
    var yy = y + Math.floor((m - 1 + i) / 12);
    var mm = ((m - 1 + i) % 12) + 1;
    out.push(yy + '-' + (mm < 10 ? '0' + mm : String(mm)));
  }
  return out;
}
