# Dictionary — API

## GET /lookup?w=word&locale=en
Returns word entry with definitions.

## GET /suggest?prefix=rec&k=10&locale=en
Returns up to k suggestions.

## GET /correct?w=recive&locale=en
Returns top-k spell-corrected candidates.

## Rate Limits
- 30 rps/IP.
