/**
 * Pulse Gmail Ingest — Google Apps Script
 *
 * Deploy one copy of this script per Gmail account (one per store).
 * Set the script properties below for each deployment.
 *
 * Script Properties (Project Settings → Script Properties):
 *   INGEST_URL   – https://pulse-tracker-pearl.vercel.app/api/ingest
 *   INGEST_SECRET – the same secret set in Vercel as INGEST_SECRET
 *   STORE_SLUG   – e.g. "orvello", "brumes", "averra"
 *   SOURCE       – "ebay"  (change to "amazon" for an Amazon account)
 *
 * Trigger: Time-driven → Every 5 minutes (or every 10 minutes to stay in quota)
 */

var LABEL_PROCESSED = 'PulseProcessed'
var LABEL_FAILED    = 'PulseFailed'

function installTrigger() {
  // Run once manually to set up the 5-minute trigger
  ScriptApp.newTrigger('processNewEmails')
    .timeBased()
    .everyMinutes(5)
    .create()
}

function processNewEmails() {
  var props       = PropertiesService.getScriptProperties()
  var ingestUrl   = props.getProperty('INGEST_URL')
  var secret      = props.getProperty('INGEST_SECRET')
  var storeSlug   = props.getProperty('STORE_SLUG')
  var source      = props.getProperty('SOURCE') || 'ebay'

  if (!ingestUrl || !secret || !storeSlug) {
    Logger.log('ERROR: Missing script properties. Set INGEST_URL, INGEST_SECRET, STORE_SLUG.')
    return
  }

  var processedLabel = getOrCreateLabel(LABEL_PROCESSED)
  var failedLabel    = getOrCreateLabel(LABEL_FAILED)

  // Search for eBay sale emails that haven't been processed yet
  var query = buildSearchQuery(source)
  var threads = GmailApp.search(query, 0, 50)

  Logger.log('Found ' + threads.length + ' threads to process')

  threads.forEach(function(thread) {
    var messages = thread.getMessages()
    messages.forEach(function(message) {
      // Skip already-labelled messages
      var labels = message.getThread().getLabels().map(function(l) { return l.getName() })
      if (labels.indexOf(LABEL_PROCESSED) !== -1 || labels.indexOf(LABEL_FAILED) !== -1) return

      var ok = sendToIngest(message, storeSlug, source, ingestUrl, secret)
      if (ok) {
        thread.addLabel(processedLabel)
      } else {
        thread.addLabel(failedLabel)
      }
    })
  })
}

function buildSearchQuery(source) {
  if (source === 'ebay') {
    return [
      'from:ebay.com',
      '-label:' + LABEL_PROCESSED,
      '-label:' + LABEL_FAILED,
      'newer_than:7d',
      '(',
        'subject:"You made the sale"',
        'OR subject:"Your item has sold"',
        'OR subject:"payout"',
        'OR subject:"return request"',
        'OR subject:"cancellation request"',
        'OR subject:"refund"',
      ')',
    ].join(' ')
  }
  // Amazon
  return [
    'from:amazon.com OR from:marketplace.amazon.com',
    '-label:' + LABEL_PROCESSED,
    '-label:' + LABEL_FAILED,
    'newer_than:7d',
    '(subject:"Sold" OR subject:"order" OR subject:"shipped")',
  ].join(' ')
}

function sendToIngest(message, storeSlug, source, ingestUrl, secret) {
  var payload = JSON.stringify({
    gmailMessageId: message.getId(),
    storeSlug:      storeSlug,
    source:         source,
    from:           message.getFrom(),
    subject:        message.getSubject(),
    date:           message.getDate().toISOString(),
    textBody:       message.getPlainBody(),
    htmlBody:       message.getBody(),
  })

  var timestamp = Date.now().toString()
  var signature = computeHmac(secret, timestamp + '.' + payload)

  var options = {
    method:  'post',
    contentType: 'application/json',
    payload: payload,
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
    Logger.log('Ingest ' + message.getId() + ' → ' + code + ' ' + body)
    return code === 200
  } catch (e) {
    Logger.log('Ingest fetch error: ' + e.message)
    return false
  }
}

function computeHmac(secret, message) {
  var key     = Utilities.newBlob(secret).getBytes()
  var msgBytes = Utilities.newBlob(message).getBytes()
  var raw     = Utilities.computeHmacSha256Signature(msgBytes, key)
  // Convert byte array to hex string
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
