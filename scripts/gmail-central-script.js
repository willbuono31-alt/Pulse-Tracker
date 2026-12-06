/**
 * Pulse Gmail Central Ingest — Google Apps Script
 *
 * Install this ONE script on adsbybone@gmail.com.
 * Each store Gmail forwards eBay emails to adsbybone+storeslug@gmail.com.
 * This script reads the +tag from the To: header to identify the store.
 *
 * Script Properties (Project Settings → Script Properties):
 *   INGEST_URL    – https://pulse-tracker-pearl.vercel.app/api/ingest
 *   INGEST_SECRET – the secret set in Vercel as INGEST_SECRET
 *
 * Trigger: Time-driven → Every 5 minutes
 */

var LABEL_PROCESSED = 'PulseProcessed'
var LABEL_FAILED    = 'PulseFailed'

function installTrigger() {
  ScriptApp.newTrigger('processNewEmails')
    .timeBased()
    .everyMinutes(5)
    .create()
}

function processNewEmails() {
  var props     = PropertiesService.getScriptProperties()
  var ingestUrl = props.getProperty('INGEST_URL')
  var secret    = props.getProperty('INGEST_SECRET')

  if (!ingestUrl || !secret) {
    Logger.log('ERROR: Missing script properties. Set INGEST_URL and INGEST_SECRET.')
    return
  }

  var processedLabel = getOrCreateLabel(LABEL_PROCESSED)
  var failedLabel    = getOrCreateLabel(LABEL_FAILED)

  // Auto-forwards preserve From:ebay@ebay.com; manual forwards have From: = the store Gmail
  var query = [
    '(from:ebay@ebay.com OR from:willbuono31@gmail.com OR from:w21532033@gmail.com OR from:m71618026@gmail.com)',
    '-label:' + LABEL_PROCESSED,
    '-label:' + LABEL_FAILED,
    'newer_than:60d',
  ].join(' ')

  var threads = GmailApp.search(query, 0, 50)
  Logger.log('Found ' + threads.length + ' threads to process')

  threads.forEach(function(thread) {
    var messages = thread.getMessages()
    messages.forEach(function(message) {
      var labels = thread.getLabels().map(function(l) { return l.getName() })
      if (labels.indexOf(LABEL_PROCESSED) !== -1 || labels.indexOf(LABEL_FAILED) !== -1) return

      // Extract store slug from the +tag in the To: header
      // e.g. adsbybone+orvello@gmail.com → "orvello"
      var storeSlug = extractStoreSlug(message.getTo(), message.getFrom())
      if (!storeSlug) {
        Logger.log('No store slug found in To: ' + message.getTo() + ' — skipping ' + message.getId())
        thread.addLabel(failedLabel)
        return
      }

      var ok = sendToIngest(message, storeSlug, ingestUrl, secret)
      thread.addLabel(ok ? processedLabel : failedLabel)
    })
  })
}

// Map original recipient email → store slug
var EMAIL_TO_STORE = {
  'willbuono31@gmail.com': 'orvello',
  'w21532033@gmail.com':   'brumes',
  'm71618026@gmail.com':   'averra',
}

function extractStoreSlug(toHeader, fromHeader) {
  // Auto-forwards preserve To: = original store Gmail (e.g. willbuono31@gmail.com)
  // Manual forwards have From: = the store Gmail that forwarded it
  var headers = [toHeader, fromHeader]
  for (var i = 0; i < headers.length; i++) {
    var match = (headers[i] || '').match(/([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/)
    if (match) {
      var slug = EMAIL_TO_STORE[match[1].toLowerCase()]
      if (slug) return slug
    }
  }
  return null
}

function sendToIngest(message, storeSlug, ingestUrl, secret) {
  var payload = JSON.stringify({
    gmailMessageId: message.getId(),
    storeSlug:      storeSlug,
    source:         'ebay',
    from:           message.getFrom(),
    subject:        message.getSubject(),
    date:           message.getDate().toISOString(),
    textBody:       message.getPlainBody(),
    htmlBody:       message.getBody(),
  })

  var timestamp = Date.now().toString()
  var signature = computeHmac(secret, timestamp + '.' + payload)

  var options = {
    method:      'post',
    contentType: 'application/json',
    payload:     payload,
    headers: {
      'x-pulse-signature': signature,
      'x-pulse-timestamp': timestamp,
    },
    muteHttpExceptions: true,
  }

  try {
    var response = UrlFetchApp.fetch(ingestUrl, options)
    var code     = response.getResponseCode()
    var body     = response.getContentText()
    Logger.log('[' + storeSlug + '] ' + message.getSubject() + ' → ' + code + ' ' + body)
    return code === 200
  } catch (e) {
    Logger.log('Fetch error: ' + e.message)
    return false
  }
}

function computeHmac(secret, message) {
  var key      = Utilities.newBlob(secret).getBytes()
  var msgBytes = Utilities.newBlob(message).getBytes()
  var raw      = Utilities.computeHmacSha256Signature(msgBytes, key)
  return raw.map(function(b) {
    var hex = (b & 0xff).toString(16)
    return hex.length === 1 ? '0' + hex : hex
  }).join('')
}

function getOrCreateLabel(name) {
  var label = GmailApp.getUserLabelByName(name)
  if (!label) label = GmailApp.createLabel(name)
  return label
}
